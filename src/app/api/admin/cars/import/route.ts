import { NextResponse } from 'next/server';
import path from 'path';
import { promises as fs } from 'fs';
import crypto from 'crypto';
import { isAuthenticated } from '@/lib/auth';
import { processImage } from '@/lib/image-processing';
import { extractCarFromListing } from '@/lib/opencode';
import { Car } from '@/types';

const CAR_ID_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/i;
const DRAFT_ID_REGEX = /^[0-9a-f-]{36}$/i;
const KLEINANZEIGEN_HOSTS = new Set(['www.kleinanzeigen.de', 'kleinanzeigen.de']);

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

interface FetchedListing {
  html: string;
  imageCandidates: string[];
}

async function fetchListing(url: string): Promise<FetchedListing> {
  let lastError: unknown = null;
  for (const ua of BROWSER_USER_AGENTS) {
    try {
      const res = await fetch(url, {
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
      // Cloudflare / bot challenge pages leak through as short HTML with a
      // sentinel phrase. If we see one, the next UA is unlikely to help, so
      // bail out and report a clean error.
      if (/Just a moment|Attention Required|cf-chl|verify that you are human/i.test(html)) {
        lastError = new Error('Upstream bot challenge');
        break;
      }
      const text = htmlToText(html);
      const imageCandidates = extractImageCandidates(html);
      return { html: text, imageCandidates };
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(
    `Could not fetch the kleinanzeigen listing: ${lastError instanceof Error ? lastError.message : String(lastError)}`,
  );
}

function htmlToText(html: string): string {
  return html
    // Drop script/style blocks first so their content doesn't leak in
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<!--([\s\S]*?)-->/g, ' ')
    .replace(/<\/?(p|div|section|article|header|footer|main|aside|nav|li|ul|ol|tr|td|th|h[1-6]|br|hr)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{2,}/g, '\n\n')
    .trim();
}

function extractImageCandidates(html: string): string[] {
  const out = new Set<string>();
  // Match src= and srcset= attributes
  const attrRegex = /\b(?:src|srcset|data-src|data-original)=("([^"]+)"|'([^']+)')/gi;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(html)) !== null) {
    const value = (match[2] ?? match[3] ?? '').trim();
    if (!value) continue;
    // srcset is comma-separated, with optional " 2x" descriptors
    for (const part of value.split(',')) {
      const url = part.trim().split(/\s+/)[0];
      if (!url) continue;
      try {
        const parsed = new URL(url, 'https://www.kleinanzeigen.de');
        if (CDN_HOSTS.has(parsed.hostname)) {
          // Drop querystring variations that aren't size hints (we keep the
          // base image so the AI can pick).
          out.add(parsed.toString());
        }
      } catch {
        // Skip malformed URLs
      }
    }
  }
  // JSON-LD often has image[] arrays
  const ldRegex = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
  while ((match = ldRegex.exec(html)) !== null) {
    try {
      const data = JSON.parse(match[1]);
      collectImagesFromJsonLd(data, out);
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return Array.from(out).slice(0, 40);
}

function collectImagesFromJsonLd(node: unknown, sink: Set<string>): void {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectImagesFromJsonLd(item, sink);
    return;
  }
  if (typeof node !== 'object') return;
  const obj = node as Record<string, unknown>;
  if (typeof obj['@type'] === 'string' || Array.isArray(obj['@type'])) {
    if (typeof obj.url === 'string') {
      try {
        const u = new URL(obj.url);
        if (CDN_HOSTS.has(u.hostname)) sink.add(u.toString());
      } catch {
        // ignore
      }
    }
  }
  if (typeof obj.image === 'string') {
    try {
      const u = new URL(obj.image);
      if (CDN_HOSTS.has(u.hostname)) sink.add(u.toString());
    } catch {
      // ignore
    }
  } else if (Array.isArray(obj.image)) {
    for (const item of obj.image) {
      if (typeof item === 'string') {
        try {
          const u = new URL(item);
          if (CDN_HOSTS.has(u.hostname)) sink.add(u.toString());
        } catch {
          // ignore
        }
      } else {
        collectImagesFromJsonLd(item, sink);
      }
    }
  }
  // Recurse into known object slots
  for (const key of ['@graph', 'mainEntity', 'item', 'subjectOf', 'offers', 'seller']) {
    if (obj[key]) collectImagesFromJsonLd(obj[key], sink);
  }
}

async function downloadImageToDraft(
  url: string,
  draftId: string,
  index: number,
): Promise<string | null> {
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': BROWSER_USER_AGENTS[0],
        'Accept': 'image/avif,image/webp,image/png,image/jpeg,image/*,*/*;q=0.8',
        'Referer': 'https://www.kleinanzeigen.de/',
        'Accept-Language': 'de-DE,de;q=0.9',
      },
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > 25 * 1024 * 1024) return null;
    const carDir = path.join(process.cwd(), 'public', 'uploads', 'cars', draftId);
    await fs.mkdir(carDir, { recursive: true });
    const processed = await processImage(buffer, carDir);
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

  // Reuse the previous draft id when re-syncing an existing car so any
  // further manual image uploads land in the same directory. The discard
  // path is skipped during re-sync (the car.json exists → discardCarDraft
  // is a no-op anyway).
  const previousId = typeof body.previousId === 'string' && CAR_ID_REGEX.test(body.previousId)
    ? body.previousId
    : undefined;

  let listing: FetchedListing;
  try {
    listing = await fetchListing(parsedUrl.toString());
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not fetch the listing';
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  let extracted;
  try {
    extracted = await extractCarFromListing({
      url: parsedUrl.toString(),
      listingText: listing.html,
      imageCandidates: listing.imageCandidates,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'OpenCode extraction failed';
    console.error('[import] extraction failed:', msg);
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  const draftId = previousId ?? crypto.randomUUID();
  if (!DRAFT_ID_REGEX.test(draftId) && !CAR_ID_REGEX.test(draftId)) {
    return NextResponse.json({ error: 'Internal error: invalid draft id' }, { status: 500 });
  }

  // Re-host the images server-side through the existing image pipeline.
  // Cap at 8 to avoid hammering the upstream and to keep draft size sane.
  const sourceImages = (extracted.images ?? []).slice(0, 8);
  const hosted: string[] = [];
  for (let i = 0; i < sourceImages.length; i += 1) {
    const url = sourceImages[i];
    const local = await downloadImageToDraft(url, draftId, i);
    if (local) hosted.push(local);
  }

  // If none of the AI-selected URLs came down, fall back to the AI's
  // declared `image` (could be a URL we haven't tried) and then to the
  // raw candidates scraped from the page.
  if (hosted.length === 0) {
    const fallback: string[] = [];
    if (extracted.image && /^https?:\/\//.test(extracted.image) && !extracted.images?.includes(extracted.image)) {
      fallback.push(extracted.image);
    }
    for (const c of listing.imageCandidates) {
      if (!fallback.includes(c)) fallback.push(c);
      if (fallback.length >= 8) break;
    }
    for (let i = 0; i < fallback.length; i += 1) {
      const local = await downloadImageToDraft(fallback[i], draftId, i);
      if (local) hosted.push(local);
    }
  }

  const finalImage = hosted[0] ?? '';
  const finalImages = hosted;

  // The discarded-draft endpoint deletes the directory only when no
  // car.json exists, so leaving the import result image-only is fine.
  const draft: Car = {
    id: draftId,
    title: extracted.title,
    description: extracted.description,
    badge: extracted.badge,
    price: extracted.price,
    year: extracted.year,
    mileage: extracted.mileage,
    image: finalImage,
    images: finalImages,
    specs: extracted.specs,
    technicalData: extracted.technicalData,
    features: extracted.features,
    negotiable: false,
    featured: false,
  };

  return NextResponse.json({ ok: true, draft, previousId });
}