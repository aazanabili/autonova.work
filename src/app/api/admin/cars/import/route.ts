import { NextResponse } from 'next/server';
import path from 'path';
import { promises as fs } from 'fs';
import crypto from 'crypto';
import { isAuthenticated } from '@/lib/auth';
import { discardCarDraft } from '@/lib/cars-db';
import { processImage } from '@/lib/image-processing';
import { translateFields, GermanOnlyFields } from '@/lib/opencode';
import { parseKleinanzeigenListing, parsedListingToFields, ParsedListing } from '@/lib/kleinanzeigen-parser';
import { Car, MultiLingualString } from '@/types';

const CAR_ID_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/i;
const UUID_REGEX = /^[0-9a-f-]{36}$/i;
const KLEINANZEIGEN_HOSTS = new Set(['www.kleinanzeigen.de', 'kleinanzeigen.de']);

const TMP_ROOT = path.join(process.cwd(), 'data', 'import-tmp');
const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads', 'cars');

function mirrorMl(ml: MultiLingualString): MultiLingualString {
  return {
    de: ml.de,
    en: ml.en || ml.de,
    ar: ml.ar || ml.de,
  };
}

function normalizeGermanFields(fields: GermanOnlyFields): GermanOnlyFields {
  return {
    ...fields,
    brand: mirrorMl(fields.brand),
    model: mirrorMl(fields.model),
    title: mirrorMl(fields.title),
    description: mirrorMl(fields.description),
    specs: fields.specs.map(s => ({
      ...s,
      label: s.label ? mirrorMl(s.label) : s.label,
      value: s.value && typeof s.value === 'object' ? mirrorMl(s.value as MultiLingualString) : s.value,
    })),
    technicalData: fields.technicalData.map(td => ({
      ...td,
      label: td.label ? mirrorMl(td.label) : td.label,
      value: td.value && typeof td.value === 'object' ? mirrorMl(td.value as MultiLingualString) : td.value,
    })),
    features: fields.features.map(f => mirrorMl(f)),
  };
}

const BROWSER_USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
];

interface ImportResultFile {
  parsed: ParsedListing;
  fields: GermanOnlyFields;
  translationStatus: 'success' | 'failed';
  translationError?: string;
  sourceUrl: string;
  importedAt: string;
}

/**
 * Wire an external cancel signal into an AbortController so a client abort
 * (or server-side cancel) also aborts the in-flight fetch. Returns an unlink
 * cleanup function.
 */
function linkSignal(controller: AbortController, source?: AbortSignal): () => void {
  if (!source) return () => {};
  const onAbort = () => controller.abort();
  if (source.aborted) {
    controller.abort();
    return () => {};
  }
  source.addEventListener('abort', onAbort, { once: true });
  return () => source.removeEventListener('abort', onAbort);
}

async function fetchListing(url: string, externalSignal?: AbortSignal): Promise<string> {
  let lastError: unknown = null;
  for (const ua of BROWSER_USER_AGENTS) {
    if (externalSignal?.aborted) throw new Error('cancelled');
    const controller = new AbortController();
    const unlink = linkSignal(controller, externalSignal);
    const timeout = setTimeout(() => controller.abort(), 20_000);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': ua,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'de-DE,de;q=0.9,en;q=0.5',
          'Accept-Encoding': 'gzip, deflate, br',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
          'Sec-Fetch-Dest': 'document',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'none',
          'Sec-Fetch-User': '?1',
          'Upgrade-Insecure-Requests': '1',
        },
        redirect: 'follow',
      });
      if (!res.ok) {
        lastError = new Error(`Upstream returned ${res.status}`);
        continue;
      }
      const html = await res.text();
      if (/Just a moment|Attention Required|cf-chl|verify that you are human/i.test(html)) {
        lastError = new Error('Upstream bot challenge');
        break;
      }
      if (html.length < 20_000 || ! /Anzeige|Marke|Kilometerstand|Erstzulassung/i.test(html)) {
        lastError = new Error(
          'The upstream page did not include the listing markup (Cloudflare JS shell or empty response)',
        );
        break;
      }
      return html;
    } catch (err) {
      if (externalSignal?.aborted) throw new Error('cancelled');
      lastError = err;
    } finally {
      clearTimeout(timeout);
      unlink();
    }
  }
  throw new Error(
    `Could not fetch the kleinanzeigen listing: ${lastError instanceof Error ? lastError.message : String(lastError)}`,
  );
}

async function downloadImage(
  url: string,
  outputDir: string,
  index: number,
  externalSignal?: AbortSignal,
): Promise<string | null> {
  try {
    if (externalSignal?.aborted) throw new Error('cancelled');
    const controller = new AbortController();
    const unlink = linkSignal(controller, externalSignal);
    const timer = setTimeout(() => controller.abort(), 15_000);
    let res: Response;
    try {
      res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': BROWSER_USER_AGENTS[0],
          'Accept': 'image/avif,image/webp,image/png,image/jpeg,image/*,*/*;q=0.8',
          'Referer': 'https://www.kleinanzeigen.de/',
          'Accept-Language': 'de-DE,de;q=0.9',
        },
      });
    } finally {
      clearTimeout(timer);
      unlink();
    }
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > 25 * 1024 * 1024) return null;
    await fs.mkdir(outputDir, { recursive: true });
    // NOTE: outputDir must be the car's draft dir under public/uploads/cars
    // so the URL that processImage builds (/uploads/cars/{dir}/x.webp)
    // resolves for the browser AND the existing discard/finalize flows can
    // manage the files.
    const processed = await processImage(buffer, outputDir);
    console.log(
      `[import] image ${index + 1}: ${(buffer.byteLength / 1024).toFixed(0)}KB → ${(processed.processedSize / 1024).toFixed(0)}KB`,
    );
    return processed.url;
  } catch (err) {
    if (externalSignal?.aborted) throw new Error('cancelled');
    console.warn(`[import] image ${index + 1} failed:`, err instanceof Error ? err.message : err);
    return null;
  }
}

function isValidHttpUrl(input: string): URL | null {
  try {
    const u = new URL(input);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!KLEINANZEIGEN_HOSTS.has(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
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
  console.log(`[import ${importId}] step 3: download up to 6 images → uploads`);
  const sourceImages = (baseFields.images ?? []).slice(0, 6);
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
  let translated: GermanOnlyFields = baseFields;
  let translationStatus: 'success' | 'failed' = 'failed';
  let translationError: string | undefined;
  try {
    translated = await translateFields(baseFields, {
      signal,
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
    console.warn(`[import ${importId}] translation failed: ${translationError} — keeping German-only values`);
  }

  // ─── Step 5: populate the form fields + persist the result artifact ───
  if (signal.aborted) throw new Error('cancelled');
  emit({ type: 'progress', step: 'populate', progress: 92, message: 'admin.import.progress.populate' });
  const finalFields: GermanOnlyFields = normalizeGermanFields(translated ?? baseFields);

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
