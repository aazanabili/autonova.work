/**
 * src/lib/image-ownership.ts
 *
 * WHO OWNS A PHOTO — the single answer to "which listing photos may this
 * website publish?" (ops-room decree: a photo is published because it is a
 * photo of THIS ad, never because it looks like a car photo).
 *
 * A kleinanzeigen ad page is a newspaper, not a gallery: below the ad it
 * prints OTHER ads ("Ähnliche Anzeigen", "andere Anzeigen des Verkäufers"),
 * each with its own `<img>` tags and its own `ImageObject` JSON-LD block —
 * same CDN (`img.kleinanzeigen.de`), real car photos, passing every
 * "is this a car photo?" filter. The old extractor scanned every `<img>` on
 * the page and published them all.
 *
 * Forensic ground truth (probed against live pages, 2026-10):
 *
 *   • Every photo of the ad is declared as a JSON-LD `ImageObject` node whose
 *     `title` equals the ad's `<h1 id="viewad-title">`. Foreign ads carry
 *     THEIR titles — a perfect ownership discriminator.
 *   • The ad's own blocks sit in the gallery region ABOVE the first
 *     boundary marker (`viewad-extra`, `id="viewad-description"`,
 *     "Anzeige melden", "Ähnliche Anzeigen", …). Every foreign block —
 *     seller's other ads and similar items — sits BELOW it.
 *
 * The extractor therefore combines both signals and degrades safely:
 *
 *   jsonld-title-zone  → title-matched ∩ above boundary   (normal)
 *   jsonld-title       → title match only                  (layout changed)
 *   dom-zone           → in-zone <img> URLs                (no JSON-LD at all)
 *   none               → nothing claimable                 (caller decides)
 *
 * And it reports what it REJECTED (`foreignDropped`) so the job journal can
 * say "12 photos from other ads were excluded" instead of silently shrinking
 * a gallery. Nothing here depends on page order of related modules, on
 * `?rule=` variants, or on any AI — ownership is decided before any model
 * sees a URL.
 *
 * This module is deliberately dependency-free (no `@/` imports): it is the
 * one piece that must also run under plain `node` in the acceptance tests.
 */

const IMG_HOST = /(?:^|\.)kleinanzeigen\.de$|(?:^|\.)ebayimg\.com$|(?:^|\.)ebaystatic\.com$/i;
/**
 * The UI-asset CDNs: marketing tiles, illustrations, tracking pixels. Never
 * photos, but hosted under the same domains — the forensic probe caught an
 * Akamai pixel and `feature-desc-*.png` tiles sneaking into candidate lists.
 */
const UI_HOST = /^static\./i;
/** Seller avatars / UI chrome that share the CDN with the car photos. */
const NON_PHOTO = /avatar|favicon|logo|sprite|icon|placeholder|profile|nopic|trans\.gif|pixel|feature-desc|illustration/i;
const TITLE_H1 = /<h1[^>]+id="viewad-title"[^>]*>([\s\S]*?)<\/h1>/i;

/**
 * The end of "this ad's own markup". Everything below one of these markers
 * is other people's inventory. The FIRST hit wins — the gallery always sits
 * above all of them. If none matches, the zone filter is skipped and the
 * title match alone decides (with a warning).
 */
const BOUNDARY_MARKERS = [
  'id="viewad-description"',
  "id='viewad-description'",
  'id="viewad-details"',
  "id='viewad-details'",
  'viewad-extra',
  'anzeige melden',
  'andere anzeige',
  'weitere anzeige',
  'ähnliche anzeige',
  'aehnliche anzeige',
  'das könnte',
  'das koennte',
  'seller_other_ads',
  'related-aditem',
  'class="aditem"',
];

// ─── tiny HTML text helpers (kept local so tests run under bare node) ────────

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  auml: 'ä', ouml: 'ö', uuml: 'ü', szlig: 'ß',
  Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü',
  euro: '€', ndash: '–', mdash: '—', hellip: '…',
  bdquo: '„', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’',
};

function decodeEntities(input: string): string {
  let out = input;
  for (const [name, ch] of Object.entries(NAMED_ENTITIES)) {
    out = out.replace(new RegExp(`&${name};`, 'g'), ch);
  }
  return out
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
}

function stripTags(input: string): string {
  return decodeEntities(input.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
}

/** Title comparison key: tags and entities must not decide ownership. */
function normalizeTitle(input: string): string {
  return stripTags(input);
}

// ─── identity & de-duplication (moved from sync-engine; exported there too) ──

/**
 * The stable identity of an image: its path without the transformation
 * query. `?rule=$_59.JPG` and `?rule=$_2.AUTO` are the same photo — two runs
 * must agree on that, or the "unchanged" fast path and the parity ledger
 * both rot.
 */
export function imageIdentity(url: string): string {
  return url.split('?')[0];
}

/**
 * Collapses the image list down to one entry per photo identity, keeping the
 * FIRST variant encountered (document order — the gallery's own order).
 */
export function dedupeImageUrls(urls: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of urls) {
    if (!raw) continue;
    const key = imageIdentity(raw);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(raw);
  }
  return out;
}

// ─── candidate collection ────────────────────────────────────────────────────

interface Candidate {
  url: string;
  identity: string;
  at: number;
}

function toImageCandidate(raw: string | undefined, at: number): Candidate | null {
  if (!raw) return null;
  let url = raw.trim().replace(/&amp;/g, '&');
  if (url.startsWith('//')) url = `https:${url}`;
  if (!/^https?:\/\//i.test(url)) return null;
  try {
    const parsed = new URL(url);
    if (!IMG_HOST.test(parsed.hostname)) return null;
    if (UI_HOST.test(parsed.hostname)) return null;
    if (NON_PHOTO.test(parsed.pathname)) return null;
    return { url: parsed.toString(), identity: imageIdentity(parsed.toString()), at };
  } catch {
    return null;
  }
}

/** Every ad-image URL the page mentions — owned or not. For reporting only. */
function collectPageCandidates(html: string): Candidate[] {
  const out: Candidate[] = [];
  const seen = new Set<string>();

  const push = (c: Candidate | null) => {
    if (!c || seen.has(c.identity)) return;
    seen.add(c.identity);
    out.push(c);
  };

  // 1. JSON-LD ImageObject contentUrls — one per photo, for every ad on page.
  for (const block of iterJsonLdNodes(html)) {
    if (block.node['@type'] !== 'ImageObject') continue;
    const contentUrl = block.node.contentUrl;
    push(toImageCandidate(typeof contentUrl === 'string' ? contentUrl : undefined, block.at));
  }

  // 2. every <img> tag with eager, lazy and responsive sources.
  const imgTag = /<img\b[^>]*>/gi;
  let tag: RegExpExecArray | null;
  while ((tag = imgTag.exec(html)) !== null) {
    const attrs = tag[0];
    for (const attr of ['src', 'data-src', 'data-lazy-src', 'data-imgsrc']) {
      const m = attrs.match(new RegExp(`\\b${attr}="([^"]+)"`, 'i'));
      push(toImageCandidate(m?.[1], tag.index));
    }
    const srcset = attrs.match(/\b(?:data-)?srcset="([^"]+)"/i);
    if (srcset) {
      for (const part of srcset[1].split(',')) {
        push(toImageCandidate(part.trim().split(/\s+/)[0], tag.index));
      }
    }
  }

  return out;
}

interface JsonLdNode {
  node: Record<string, unknown>;
  at: number;
}

/**
 * Yields every parsed JSON-LD node with its document offset. Blocks are
 * parsed with `JSON.parse` — the old `"image":[…]` regex broke on nested
 * arrays and could not see `contentUrl` at all.
 */
function* iterJsonLdNodes(html: string): Generator<JsonLdNode> {
  const re = /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(m[1]);
    } catch {
      continue;
    }
    const nodes: unknown[] = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { '@graph'?: unknown[] })['@graph'])
        ? ((parsed as { '@graph': unknown[] })['@graph'])
        : [parsed];
    for (const node of nodes) {
      if (node && typeof node === 'object') {
        yield { node: node as Record<string, unknown>, at: m.index };
      }
    }
  }
}

// ─── the extractor ───────────────────────────────────────────────────────────

export type OwnedImagesMethod = 'jsonld-title-zone' | 'jsonld-title' | 'dom-zone' | 'none';

export interface OwnedImages {
  /** Owned photos only, in gallery order, one entry per identity. */
  images: string[];
  /**
   * What the page itself declares for THIS ad (its title-matched
   * `ImageObject` count) — the parity ledger's expected count.
   */
  declared: number;
  /** Ad-photo identities on the page that belong to OTHER ads — excluded. */
  foreignDropped: number;
  /** Every ad-photo identity the page mentions (owned + foreign). */
  pageImageCount: number;
  method: OwnedImagesMethod;
  warnings: string[];
}

/**
 * Extracts the photos that belong to THIS listing. See the module header for
 * the ownership rule and its forensic basis.
 */
export function extractOwnedImages(html: string): OwnedImages {
  const warnings: string[] = [];

  const h1 = html.match(TITLE_H1);
  const h1Title = h1 ? normalizeTitle(h1[1]) : '';

  // The ownership boundary: the gallery is above every marker.
  const hay = html.toLowerCase();
  let boundary: number | null = null;
  for (const marker of BOUNDARY_MARKERS) {
    const at = hay.indexOf(marker);
    if (at >= 0 && (boundary === null || at < boundary)) boundary = at;
  }

  const page = collectPageCandidates(html);
  const pageImageCount = page.length;
  if (!h1Title && pageImageCount > 0) {
    warnings.push('no <h1 id="viewad-title"> found — ownership falls back to in-zone images');
  }

  // Layer 1 — JSON-LD ImageObject nodes titled like this ad.
  const titleMatched: Candidate[] = [];
  for (const { node, at } of iterJsonLdNodes(html)) {
    if (node['@type'] !== 'ImageObject') continue;
    const title = normalizeTitle(String(node.title ?? ''));
    if (!h1Title || title !== h1Title) continue;
    const c = toImageCandidate(typeof node.contentUrl === 'string' ? node.contentUrl : undefined, at);
    if (c) titleMatched.push(c);
  }

  // Layer 2 — <img> URLs inside the ad's own region (before the boundary).
  // Only a fallback for pages without claimable JSON-LD, never a second
  // membership opinion next to the title match.
  const domZone = boundary === null ? page.slice() : page.filter(c => c.at < boundary);

  let owned: Candidate[];
  let method: OwnedImagesMethod;

  if (titleMatched.length > 0) {
    if (boundary === null) {
      owned = titleMatched;
      method = 'jsonld-title';
      warnings.push('no ownership boundary found in the page — title match alone decided');
    } else {
      const inZone = titleMatched.filter(c => c.at < boundary);
      if (inZone.length >= Math.ceil(titleMatched.length / 2)) {
        // Normal case. The title decides MEMBERSHIP; the in-zone <img> list
        // may ADD a photo whose JSON-LD block is missing (completeness —
        // invariant I2) but can never add one below the boundary.
        const ownedIds = new Set(inZone.map(c => c.identity));
        owned = [...inZone, ...domZone.filter(c => !ownedIds.has(c.identity))];
        method = 'jsonld-title-zone';
        if (inZone.length < titleMatched.length) {
          warnings.push(
            `${titleMatched.length - inZone.length} titled photo block(s) sat below the ownership boundary — dropped as unconfirmed`,
          );
        }
      } else {
        // The layout clearly changed (most titled blocks below the marker).
        // Dropping real photos would break invariant I2 — trust the title.
        owned = titleMatched;
        method = 'jsonld-title';
        warnings.push('ownership boundary contradicted the title match — zone filter relaxed');
      }
    }
  } else if (boundary !== null && domZone.length > 0) {
    owned = domZone;
    method = 'dom-zone';
    warnings.push('no title-matched JSON-LD photos — fell back to in-zone <img> URLs');
  } else {
    // Neither signal available. Claiming "every photo on the page" is exactly
    // the old bug — claim NOTHING and let the caller see why.
    owned = [];
    method = 'none';
    if (pageImageCount > 0) {
      warnings.push(
        `no owned photo could be claimed although the page carries ${pageImageCount} ad photo(s) — structure changed?`,
      );
    }
  }

  owned.sort((a, b) => a.at - b.at);
  const images = dedupeImageUrls(owned.map(c => c.url));
  const ownedIds = new Set(owned.map(c => c.identity));
  const foreignDropped = page.filter(c => !ownedIds.has(c.identity)).length;

  return {
    images,
    declared: titleMatched.length,
    foreignDropped,
    pageImageCount,
    method,
    warnings,
  };
}
