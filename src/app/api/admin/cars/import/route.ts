import { NextResponse } from 'next/server';
import path from 'path';
import { promises as fs } from 'fs';
import crypto from 'crypto';
import { isAuthenticated } from '@/lib/auth';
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

const CDN_HOSTS = new Set([
  'img.kleinanzeigen.de',
  'kleinanzeigen.de',
  'www.kleinanzeigen.de',
]);

interface ImportResultFile {
  parsed: ParsedListing;
  fields: GermanOnlyFields;
  translationStatus: 'success' | 'failed';
  translationError?: string;
  sourceUrl: string;
  importedAt: string;
}

async function fetchListing(url: string): Promise<string> {
  let lastError: unknown = null;
  for (const ua of BROWSER_USER_AGENTS) {
    const controller = new AbortController();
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
      lastError = err;
    } finally {
      clearTimeout(timeout);
    }
  }
  throw new Error(
    `Could not fetch the kleinanzeigen listing: ${lastError instanceof Error ? lastError.message : String(lastError)}`,
  );
}

function extractImageCandidates(html: string): string[] {
  const out = new Set<string>();
  const attrRegex = /\b(?:src|srcset|data-src|data-original)=("([^"]+)"|'([^']+)')/gi;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(html)) !== null) {
    const value = (match[2] ?? match[3] ?? '').trim();
    if (!value) continue;
    for (const part of value.split(',')) {
      const url = part.trim().split(/\s+/)[0];
      if (!url) continue;
      try {
        const parsed = new URL(url, 'https://www.kleinanzeigen.de');
        if (CDN_HOSTS.has(parsed.hostname)) {
          out.add(parsed.toString());
        }
      } catch {
        // skip
      }
    }
  }
  return Array.from(out).slice(0, 40);
}

async function downloadImage(
  url: string,
  outputDir: string,
  index: number,
): Promise<string | null> {
  try {
    const controller = new AbortController();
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

  try {
    // ─── Step 1: fetch the listing HTML and save it to the temp file ───
    console.log(`[import ${importId}] step 1: fetch + save source.html`);
    let html: string;
    try {
      html = await fetchListing(parsedUrl.toString());
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not fetch the listing';
      return NextResponse.json({ error: msg }, { status: 502 });
    }
    await fs.writeFile(path.join(tmpDir, 'source.html'), html, 'utf-8');

    // ─── Step 2: deterministic HTML parser → save extracted.json ───
    console.log(`[import ${importId}] step 2: deterministic parse → extracted.json`);
    const parsed = parseKleinanzeigenListing(html, parsedUrl.toString());
    const baseFields = parsedListingToFields(parsed);

    if (!baseFields.title) {
      return NextResponse.json(
        { error: 'The HTML did not contain a recognisable title — the page structure may have changed.' },
        { status: 502 },
      );
    }

    await fs.writeFile(
      path.join(tmpDir, 'extracted.json'),
      JSON.stringify(baseFields, null, 2),
      'utf-8',
    );

    // ─── Step 3: download images (parallel) into the draft's uploads dir ───
    // The images must live under public/uploads/cars/{draftId}/ because
    // processImage builds URLs of the form /uploads/cars/{dirName}/file.webp
    // and only that location is served statically. They are cleaned up by
    // /api/admin/cars/discard when the import is cancelled, and renamed to
    // the final slug by finalizeCarDirectory on save.
    console.log(`[import ${importId}] step 3: download up to 6 images → uploads`);
    const sourceImages = (baseFields.images ?? []).slice(0, 6);
    const draftId = previousId ?? importId;
    const draftUploadsDir = path.join(UPLOADS_DIR, draftId);
    const imageDownloads = await Promise.all(
      sourceImages.map((url, i) => downloadImage(url, draftUploadsDir, i)),
    );
    const hostedTempPaths = imageDownloads.filter((u): u is string => !!u);

    // Save the (still-remote) image URL list alongside the locally-hosted
    // paths so the client can decide what to render in the form preview.
    await fs.writeFile(
      path.join(tmpDir, 'images.json'),
      JSON.stringify({ hosted: hostedTempPaths, source: sourceImages }, null, 2),
      'utf-8',
    );

    // ─── Step 4: AI translation (best-effort) → save result.json ───
    console.log(`[import ${importId}] step 4: AI translation → result.json (best-effort)`);
    let translated: GermanOnlyFields = baseFields;
    let translationStatus: 'success' | 'failed' = 'failed';
    let translationError: string | undefined;
    try {
      translated = await translateFields(baseFields);
      translationStatus = 'success';
    } catch (err) {
      translationError = err instanceof Error ? err.message : 'translation failed';
      console.warn(`[import ${importId}] translation failed: ${translationError} — keeping German-only values`);
    }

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

    // ─── Step 5: build the response. Images are already in the draft's
    //    uploads directory (step 3); the temp dir keeps only the JSON/HTML
    //    artifacts and is deleted after a successful save.
    const finalImage = hostedTempPaths[0] ?? '';
    const finalImages = hostedTempPaths;

    if (!UUID_REGEX.test(draftId) && !CAR_ID_REGEX.test(draftId)) {
      return NextResponse.json({ error: 'Internal error: invalid draft id' }, { status: 500 });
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

    return NextResponse.json({
      ok: true,
      draft,
      previousId,
      importId,
      tempPath: tmpDir,
      translationStatus,
      translationError,
    });
  } catch (err) {
    // Bubble up any unhandled error after the temp dir was created.
    console.error(`[import ${importId}] unexpected error:`, err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unexpected error' },
      { status: 500 },
    );
  }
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