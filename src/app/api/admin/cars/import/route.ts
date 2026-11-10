import { NextResponse } from 'next/server';
import path from 'path';
import { promises as fs } from 'fs';
import crypto from 'crypto';
import { isAuthenticated } from '@/lib/auth';
import { discardCarDraft } from '@/lib/cars-db';
import { applyAutomotiveDictionary } from '@/lib/automotive-dictionary';
import { translateFields, GermanOnlyFields } from '@/lib/translation-service';
import { parseKleinanzeigenListing, parsedListingToFields, ParsedListing } from '@/lib/kleinanzeigen-parser';
import {
  CAR_ID_REGEX,
  UUID_REGEX,
  collectUntranslated,
  downloadImage,
  fetchListing,
  isValidHttpUrl,
  finalizeFieldContract,
  guardTranslation,
} from '@/lib/import-pipeline';
import { Car } from '@/types';

const TMP_ROOT = path.join(process.cwd(), 'data', 'import-tmp');
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads', 'cars');

interface ImportResultFile {
  parsed: ParsedListing;
  fields: GermanOnlyFields;
  translationStatus: 'success' | 'failed';
  translationError?: string;
  sourceUrl: string;
  importedAt: string;
}

async function ensureTmpDir(importId: string): Promise<string> {
  const dir = path.join(TMP_ROOT, importId);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

async function rmTmp(importId: string): Promise<void> {
  const dir = path.join(TMP_ROOT, importId);
  await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
}

interface ImportRunResult {
  draft: Car;
  translationStatus: 'success' | 'failed';
  translationError?: string;
}

async function runImport(opts: {
  importId: string;
  parsedUrl: URL;
  tmpDir: string;
  draftId: string;
  draftUploadsDir: string;
  emit: (event: Record<string, unknown>) => void;
  signal: AbortSignal;
}): Promise<ImportRunResult> {
  const { importId, parsedUrl, tmpDir, draftId, draftUploadsDir, emit, signal } = opts;

  // ─── Step 1: fetch the listing HTML ───
  console.log(`[import ${importId}] step 1: fetch + save source.html`);
  emit({ type: 'progress', step: 'fetch', progress: 6, message: 'admin.import.progress.fetch' });
  const html = await fetchListing(parsedUrl.toString(), signal);
  await fs.writeFile(path.join(tmpDir, 'source.html'), html, 'utf-8');

  // ─── Step 2: deterministic HTML parser ───
  if (signal.aborted) throw new Error('cancelled');
  console.log(`[import ${importId}] step 2: deterministic parse → extracted.json`);
  emit({ type: 'progress', step: 'parse', progress: 30, message: 'admin.import.progress.parse' });
  const parsed = parseKleinanzeigenListing(html, parsedUrl.toString());
  const baseFields = parsedListingToFields(parsed);
  if (!baseFields.title || !baseFields.title.de) {
    throw new Error('The HTML did not contain a recognisable title — the page structure may have changed.');
  }
  await fs.writeFile(
    path.join(tmpDir, 'extracted.json'),
    JSON.stringify(baseFields, null, 2),
    'utf-8',
  );

  // ─── Step 3: download images (sequential so progress can be reported) ───
  // `baseFields.images` is the OWNED gallery of this ad — photos of the other
  // ads printed below the listing are excluded by the ownership extractor
  // (see src/lib/image-ownership.ts). 40 = the same cap the sync uses.
  if (parsed.imagesForeign > 0) {
    console.log(
      `[import ${importId}] ${parsed.imagesForeign} photo(s) from other ads were excluded (ownership rule)`,
    );
  }
  console.log(`[import ${importId}] step 3: download up to 40 owned images → uploads`);
  const sourceImages = (baseFields.images ?? []).slice(0, 40);
  emit({
    type: 'progress',
    step: 'images',
    progress: 35,
    message: 'admin.import.progress.images',
    done: 0,
    total: sourceImages.length,
  });
  const hostedTempPaths: string[] = [];
  for (let i = 0; i < sourceImages.length; i++) {
    if (signal.aborted) throw new Error('cancelled');
    const hosted = await downloadImage(sourceImages[i], draftUploadsDir, i, signal);
    if (hosted) hostedTempPaths.push(hosted);
    emit({
      type: 'progress',
      step: 'images',
      progress: 35 + Math.round(((i + 1) / Math.max(sourceImages.length, 1)) * 20),
      message: 'admin.import.progress.images',
      done: i + 1,
      total: sourceImages.length,
    });
  }
  await fs.writeFile(
    path.join(tmpDir, 'images.json'),
    JSON.stringify({ hosted: hostedTempPaths, source: sourceImages }, null, 2),
    'utf-8',
  );

  // ─── Step 4: AI translation (best-effort) ───
  if (signal.aborted) throw new Error('cancelled');
  console.log(`[import ${importId}] step 4: AI translation → result.json (best-effort)`);
  emit({ type: 'progress', step: 'translate', progress: 58, message: 'admin.import.progress.translate' });
  // Dictionary / static mapping (issue #16): known automotive enum values get
  // their standard en/ar terms immediately — consistent terminology and no
  // API roundtrip when the dictionary is all the draft needs.
  const seededFields = applyAutomotiveDictionary(baseFields);
  let translated: GermanOnlyFields | undefined;
  let translationStatus: 'success' | 'failed' = 'failed';
  let translationError: string | undefined;
  if (collectUntranslated(seededFields).length === 0) {
    // Nothing beyond the dictionary's standard terms was missing.
    translationStatus = 'success';
  } else {
    try {
      translated = await translateFields(seededFields, {
        signal,
        // One stable translation-service session per import run — required by
        // opencode.ai gateways and reused across retries so routing/prompt
        // caching stay effective (other gateways never see the header).
        sessionId: importId,
        onStatus: (status) => {
          if (!signal.aborted) {
            emit({ type: 'progress', step: 'translate', progress: 58, message: 'admin.import.progress.translate', detail: status });
          }
        },
      });
      translationStatus = 'success';
    } catch (err) {
      if (signal.aborted) throw new Error('cancelled');
      translationError = err instanceof Error ? err.message : 'translation failed';
      // Error logging (issue #14): a failure of the translation service must be
      // visible in the server log, not only in the streamed import events.
      console.error(`[import ${importId}] translation failed: ${translationError} — keeping German-only values`);
    }
  }

  // ─── Step 5: populate the form fields + persist the result artifact ───
  if (signal.aborted) throw new Error('cancelled');
  emit({ type: 'progress', step: 'populate', progress: 92, message: 'admin.import.progress.populate' });
  // Apply the same translation contract as the sync path: the guard merges the
  // model's rows back row-by-row (never mirroring German into en/ar), and a
  // failed translation ends as explicit `untranslated` slots, not fake text.
  // The dictionary is enforced LAST so known enum values keep their standard
  // terminology (`enforce` — this path holds machine text only).
  const finalFields: GermanOnlyFields =
    translationStatus === 'success' && translated
      ? applyAutomotiveDictionary(guardTranslation(seededFields, translated).fields, 'enforce')
      : applyAutomotiveDictionary(finalizeFieldContract(seededFields), 'enforce');

  const resultFile: ImportResultFile = {
    parsed,
    fields: finalFields,
    translationStatus,
    translationError,
    sourceUrl: parsedUrl.toString(),
    importedAt: new Date().toISOString(),
  };
  await fs.writeFile(
    path.join(tmpDir, 'result.json'),
    JSON.stringify(resultFile, null, 2),
    'utf-8',
  );

  const finalImage = hostedTempPaths[0] ?? '';
  const finalImages = hostedTempPaths;

  if (!UUID_REGEX.test(draftId) && !CAR_ID_REGEX.test(draftId)) {
    throw new Error('Internal error: invalid draft id');
  }

  const draft: Car = {
    id: draftId,
    brand: finalFields.brand,
    model: finalFields.model,
    title: finalFields.title,
    description: finalFields.description,
    badge: undefined,
    price: finalFields.price,
    year: finalFields.year,
    mileage: finalFields.mileage,
    image: finalImage,
    images: finalImages,
    specs: finalFields.specs,
    technicalData: finalFields.technicalData,
    features: finalFields.features,
    negotiable: false,
    featured: false,
  };

  console.log(`[import ${importId}] step 6: temp file is at ${tmpDir}/result.json (kept until save)`);

  return { draft, translationStatus, translationError };
}

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let body: { url?: unknown; previousId?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const urlRaw = typeof body.url === 'string' ? body.url.trim() : '';
  if (!urlRaw) {
    return NextResponse.json({ error: 'Missing URL' }, { status: 400 });
  }

  const parsedUrl = isValidHttpUrl(urlRaw);
  if (!parsedUrl) {
    return NextResponse.json(
      { error: 'URL must be a kleinanzeigen.de link (https://www.kleinanzeigen.de/...)' },
      { status: 400 },
    );
  }

  const previousId = typeof body.previousId === 'string' && CAR_ID_REGEX.test(body.previousId)
    ? body.previousId
    : undefined;

  const importId = crypto.randomUUID();
  const tmpDir = await ensureTmpDir(importId);
  const draftId = previousId ?? importId;
  const draftUploadsDir = path.join(UPLOADS_DIR, draftId);

  // Cancellation: the client aborts its fetch, which aborts request.signal.
  // We bridge that into a dedicated controller so every in-flight sub-request
  // (HTML fetch, image downloads, translation) can be interrupted too.
  const abortController = new AbortController();
  const cancel = () => abortController.abort();
  if (request.signal.aborted) cancel();
  else request.signal.addEventListener('abort', cancel, { once: true });

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: Record<string, unknown>) => {
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
        } catch {
          // Consumer disconnected; nothing to do.
        }
      };

      let success = false;
      try {
        emit({ type: 'start', importId, previousId });
        const result = await runImport({ importId, parsedUrl, tmpDir, draftId, draftUploadsDir, emit, signal: abortController.signal });
        success = true;
        emit({
          type: 'done',
          progress: 100,
          draft: result.draft,
          importId,
          previousId,
          translationStatus: result.translationStatus,
          translationError: result.translationError,
        });
      } catch (err) {
        if (abortController.signal.aborted) {
          emit({ type: 'cancelled' });
          console.log(`[import ${importId}] cancelled by client`);
        } else {
          const message = err instanceof Error ? err.message : 'Unexpected error';
          console.error(`[import ${importId}] unexpected error:`, err);
          emit({ type: 'error', message });
        }
      } finally {
        // Only clean up on failure/cancel. On success the temp dir is kept
        // until the save endpoint removes it (kept for debugging + it holds
        // the source HTML / extracted JSON the save step may reference).
        if (!success) {
          await rmTmp(importId);
          // Delete freshly downloaded draft images. discardCarDraft is a no-op
          // when the dir belongs to an already-saved car (re-sync case), so we
          // never destroy an existing car's assets on cancel.
          discardCarDraft(draftId);
        }
        request.signal.removeEventListener('abort', cancel);
        try { controller.close(); } catch { /* already closed */ }
      }
    },
    cancel() {
      cancel();
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}

/**
 * Delete the temp dir for a given import. Called by the save endpoint after
 * the car is written to disk. The temp dir is also useful for debugging
 * during development, so it is kept until then — no earlier TTL.
 */
export async function DELETE(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  let body: { importId?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }
  const importId = typeof body.importId === 'string' ? body.importId : '';
  if (!UUID_REGEX.test(importId)) {
    return NextResponse.json({ error: 'Invalid import id' }, { status: 400 });
  }
  await rmTmp(importId);
  return NextResponse.json({ success: true });
}
