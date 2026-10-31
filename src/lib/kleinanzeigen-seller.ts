/**
 * src/lib/kleinanzeigen-seller.ts — deterministic (no-AI) parser + paginated
 * fetcher for a kleinanzeigen.de seller's public inventory page ("Bestandsliste"):
 *   https://www.kleinanzeigen.de/s-bestandsliste.html?userId=<id>
 *
 * The page is server-rendered: one `<article class="aditem">` per ad, each
 * carrying a `data-adid`, a `data-href`, a JSON-LD `ImageObject`, the title
 * anchor, the price block and `<span class="simpletag">` quick facts.
 * `parseSellerList` is pure + synchronous; `fetchSellerListings` does the
 * HTTP request (browser-like headers, same conventions as the importer).
 *
 * ─── Pagination ───────────────────────────────────────────────────────────────
 * kleinanzeigen paginates the Bestandsliste with `?pageNum=N`. The page always
 * carries a hidden `<input name="pageNum">` (value 1), so its mere presence
 * says nothing — and the word "pagination" does not appear in the markup at
 * all. Detecting pagination by class name therefore proved useless: a seller
 * with 25 ads looked exactly like a seller with 10, and the sync would have
 * concluded "10 ads, list complete" and deleted 15 cars.
 *
 * So completeness is established the only trustworthy way: **walk the pages
 * until one comes back empty**. `?pageNum=2` for a single-page seller answers
 * HTTP 200 with the seller profile block and zero ads — a clean terminator.
 * Every page must carry the seller block, and the run must reach that empty
 * page, otherwise the list is NOT complete and nothing may be deleted.
 */

export interface SellerListing {
  externalId: string;        // data-adid, digits only ("3554541083")
  url: string;               // absolute ad url
  title: string;             // plain text title
  price: string;             // digits only ("11100"), "" when unknown
  priceDisplay: string;      // original price text ("11.100 € VB")
  negotiable: boolean;       // true when the price carries the "VB" marker
  mileage: string;           // "142.744 km" ("" when absent)
  firstRegistration: string; // "11/2015" from "EZ 11/2015" ("" when absent)
  teaser: string;            // plain text of the description teaser
  imageUrl: string | null;   // absolute CDN url of the first image
}

export interface SellerPage {
  pageNum: number;
  listings: SellerListing[];
  sellerName: string | null;
  hasSellerBlock: boolean;
  /** Highest page number the page itself advertises in its pagination links. */
  advertisedMaxPage: number;
  bytes: number;
  html: string;
}

export interface SellerListResult {
  listings: SellerListing[];
  sellerName: string | null;
  hasPagination: boolean;         // true when more than one page carried ads
  hasSellerBlock: boolean;        // seller profile block on every page
  complete: boolean;              // every page walked, seller block everywhere, terminator reached
  pagesFetched: number;
  fetchedAt: string;
  pages: SellerPage[];
}

const SELLER_LIST_URL = 'https://www.kleinanzeigen.de/s-bestandsliste.html';
const ORIGIN = 'https://www.kleinanzeigen.de';
/** Hard stop so a broken pagination loop can never spin forever. */
export const MAX_SELLER_PAGES = 40;
/** Split before every `<article class="aditem">`; each chunk is parsed on its own. */
const ADITEM_SPLIT = /(?=<article\b[^>]*\bclass\s*=\s*["'][^"']*\baditem\b[^"']*["'])/i;
const ADITEM_TAG = /<article\b[^>]*\bclass\s*=\s*["'][^"']*\baditem\b[^"']*["']/i;

// Copied from the single-listing importer (src/app/api/admin/cars/import).
const BROWSER_USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
];

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&', quot: '"', apos: "'", nbsp: ' ', lt: '<', gt: '>', euro: '€', hellip: '…',
  auml: 'ä', ouml: 'ö', uuml: 'ü', szlig: 'ß', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü',
};

function decodeEntities(input: string): string {
  return input
    .replace(/&([a-z]+);/gi, (match, name: string) => NAMED_ENTITIES[name] ?? match)
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)));
}

function stripTags(input: string): string {
  return decodeEntities(input.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

/** Inner HTML of the first <tag> whose class attribute contains `cls`. */
function blockByClass(html: string, tag: string, cls: string): string {
  const match = html.match(new RegExp(`<${tag}\\b[^>]*class=["'][^"']*${cls}[^"']*["'][^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
  return match ? match[1] : '';
}

function buildHeaders(userAgent: string): Record<string, string> {
  return {
    'User-Agent': userAgent,
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': 'de-DE,de;q=0.9,en;q=0.5',
    'Accept-Encoding': 'gzip, deflate, br', 'Cache-Control': 'no-cache', 'Pragma': 'no-cache',
    'Sec-Fetch-Dest': 'document', 'Sec-Fetch-Mode': 'navigate', 'Sec-Fetch-Site': 'none',
    'Sec-Fetch-User': '?1', 'Upgrade-Insecure-Requests': '1',
  };
}

/** German price text -> integer string: "11.100 € VB" -> "11100" */
function parsePrice(raw: string): string {
  const cleaned = raw.replace(/[^\d.,]/g, '');
  if (!cleaned) return '';
  // "." is the German thousand separator, "," the decimal separator.
  const num = parseFloat(cleaned.replace(/\./g, '').replace(',', '.'));
  return Number.isFinite(num) ? String(Math.round(num)) : '';
}

function readImageObjectUrl(value: unknown): string | null {
  const list = Array.isArray(value) ? value : [value];
  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const rawType = obj['@type'];
    const types: unknown[] = Array.isArray(rawType) ? rawType : [rawType];
    if (!types.some((t) => t === 'ImageObject')) continue;
    const contentUrl = obj['contentUrl'];
    if (typeof contentUrl === 'string' && contentUrl) return contentUrl;
  }
  return null;
}

/** First image of the chunk: JSON-LD ImageObject first, then the first <img src>. */
function extractImageUrl(chunk: string): string | null {
  const scripts = chunk.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) || [];
  for (const script of scripts) {
    const body = script.replace(/^[\s\S]*?>/, '').replace(/<\/script>[\s\S]*$/, '');
    try {
      const url = readImageObjectUrl(JSON.parse(body));
      if (url) return decodeEntities(url);
    } catch {
      // Not valid JSON — fall back to the plain regex below.
    }
    const match = body.match(/"contentUrl"\s*:\s*"([^"]+)"/);
    if (match && match[1]) return decodeEntities(match[1]);
  }
  for (const img of chunk.match(/<img\b[^>]*>/gi) || []) {
    const match = img.match(/\ssrc\s*=\s*["']([^"']+)["']/i);
    if (match && /^https:\/\/img\.kleinanzeigen\.de\//i.test(match[1])) return decodeEntities(match[1]);
  }
  return null;
}

/**
 * Highest page number the page advertises in its pagination links
 * (`href="…?pageNum=3"`). Zero when the page has no pagination links at all.
 * Used as a cross-check: if page 1 says "there are 3 pages", the walk must
 * really reach page 3.
 */
export function parseAdvertisedMaxPage(html: string): number {
  let max = 0;
  for (const match of html.matchAll(/href\s*=\s*["']([^"']*[?&]pageNum=(\d+)[^"']*)["']/gi)) {
    const n = parseInt(match[2], 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return max;
}

function parseListingChunk(chunk: string): SellerListing | null {
  const adid = (chunk.match(/data-adid\s*=\s*["'](\d+)["']/) || [])[1] || '';
  if (!adid) return null;
  const titleHtml = blockByClass(chunk, 'h2', 'text-module-begin');
  const anchor = titleHtml.match(/<a\b[^>]*>([\s\S]*?)<\/a>/i);
  const href = (chunk.match(/data-href\s*=\s*["']([^"']+)["']/) || [])[1]
    || (titleHtml.match(/href\s*=\s*["']([^"']+)["']/i) || [])[1] || '';
  const priceDisplay = stripTags(blockByClass(chunk, 'p', 'aditem-main--middle--price-shipping--price'));
  const teaser = stripTags(blockByClass(chunk, 'p', 'aditem-main--middle--description'));
  let mileage = '', firstRegistration = '';
  const tags = chunk.match(/<span[^>]*class=["'][^"']*simpletag[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi) || [];
  for (const tag of tags) {
    const text = stripTags(tag);
    const km = text.match(/([\d.,]+)\s*km/i);
    if (!mileage && km) mileage = km[0];
    const ez = text.match(/EZ\s*(\d{1,2}\/\d{4})/i);
    if (!firstRegistration && ez) firstRegistration = ez[1];
  }
  return {
    externalId: adid,
    url: href ? (/^https?:\/\//i.test(href) ? href : ORIGIN + (href.startsWith('/') ? href : `/${href}`)) : '',
    title: stripTags(anchor ? anchor[1] : titleHtml),
    price: parsePrice(priceDisplay),
    priceDisplay,
    negotiable: /\bVB\b/.test(priceDisplay),
    mileage,
    firstRegistration,
    teaser,
    imageUrl: extractImageUrl(chunk),
  };
}

/** Parse one page of a seller's inventory (pure + synchronous). */
export function parseSellerPage(html: string, userId: string, pageNum = 1): SellerPage {
  const listings: SellerListing[] = [];
  for (const chunk of html.split(ADITEM_SPLIT)) {
    if (!ADITEM_TAG.test(chunk)) continue;
    try {
      const listing = parseListingChunk(chunk);
      if (listing) listings.push(listing);
    } catch {
      // Skip a broken chunk, keep the remaining ads.
    }
  }
  const rawName = stripTags(blockByClass(html, 'h2', 'userprofile--name'));
  const sellerName = rawName.replace(/^Profil\s+von\s*/i, '').trim() || null;
  const escapedId = userId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const followed = Boolean(userId) && new RegExp(`data-followed-user=["']${escapedId}["']`).test(html);
  return {
    pageNum,
    listings,
    sellerName,
    hasSellerBlock: followed || Boolean(sellerName),
    advertisedMaxPage: parseAdvertisedMaxPage(html),
    bytes: html.length,
    html,
  };
}

/**
 * Parse a single seller page (kept for backwards compatibility with the old
 * single-page API). It reports `complete` only when the page itself carries
 * the seller block AND no pagination is advertised on it.
 */
export function parseSellerList(html: string, userId: string): SellerListResult {
  const page = parseSellerPage(html, userId, 1);
  return {
    listings: page.listings,
    sellerName: page.sellerName,
    hasPagination: page.advertisedMaxPage > 1,
    hasSellerBlock: page.hasSellerBlock,
    complete: page.listings.length > 0 && page.advertisedMaxPage <= 1 && page.hasSellerBlock,
    pagesFetched: 1,
    fetchedAt: new Date().toISOString(),
    pages: [page],
  };
}

async function fetchSellerPage(url: string, externalSignal?: AbortSignal): Promise<string> {
  let lastError = 'unknown error';
  for (const userAgent of BROWSER_USER_AGENTS) {
    if (externalSignal?.aborted) throw new Error('cancelled');
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    if (externalSignal) externalSignal.addEventListener('abort', onAbort, { once: true });
    const timeout = setTimeout(() => controller.abort(), 20_000);
    try {
      const res = await fetch(url, { signal: controller.signal, headers: buildHeaders(userAgent), redirect: 'follow' });
      if (!res.ok) {
        lastError = `Upstream returned ${res.status}`;
        continue;
      }
      const html = await res.text();
      if (!/aditem|userprofile|ad-listitem/i.test(html)) {
        lastError = 'The upstream page did not contain the seller list markup';
        break;
      }
      return html;
    } catch (err) {
      if (externalSignal?.aborted) throw new Error('cancelled');
      lastError = err instanceof Error ? err.message : String(err);
    } finally {
      clearTimeout(timeout);
      externalSignal?.removeEventListener('abort', onAbort);
    }
  }
  console.warn('[kleinanzeigen-seller] fetch failed:', lastError);
  throw new Error(`Could not fetch the kleinanzeigen seller list: ${lastError}`);
}

/** Canonical Bestandsliste URL — always built from a validated numeric id. */
export function buildSellerListUrl(userId: string, pageNum?: number): string {
  const base = `${SELLER_LIST_URL}?userId=${encodeURIComponent(userId)}`;
  return pageNum && pageNum > 1 ? `${base}&pageNum=${pageNum}` : base;
}

/**
 * Fetch EVERY page of a seller's inventory.
 *
 * The walk stops at the first page that comes back without ads. The list is
 * only `complete` when
 *   - at least one page carried ads,
 *   - every fetched page carried the seller profile block, and
 *   - the empty terminator page was actually reached, and
 *   - no page advertised more pages than we walked through.
 *
 * Anything else means "we cannot prove the list is complete" — and then the
 * sync must not delete a single car.
 */
export async function fetchSellerListings(opts: { userId: string; signal?: AbortSignal }): Promise<SellerListResult> {
  const userId = (opts.userId || '').trim();
  if (!userId) throw new Error('userId is required');

  const pages: SellerPage[] = [];
  const seenIds = new Set<string>();
  const listings: SellerListing[] = [];
  let sellerName: string | null = null;
  let everyPageHadSellerBlock = true;
  let reachedTerminator = false;
  let advertisedMax = 0;
  let pageNum = 1;

  while (pageNum <= MAX_SELLER_PAGES) {
    const html = await fetchSellerPage(buildSellerListUrl(userId, pageNum), opts.signal);
    const page = parseSellerPage(html, userId, pageNum);
    pages.push(page);

    if (!page.hasSellerBlock) everyPageHadSellerBlock = false;
    if (!sellerName && page.sellerName) sellerName = page.sellerName;
    advertisedMax = Math.max(advertisedMax, page.advertisedMaxPage);

    if (page.listings.length === 0) {
      reachedTerminator = true;
      break;
    }

    for (const listing of page.listings) {
      if (seenIds.has(listing.externalId)) continue;
      seenIds.add(listing.externalId);
      listings.push(listing);
    }

    pageNum += 1;
  }

  const walkedAllAdvertisedPages = advertisedMax === 0 || advertisedMax <= pages.length;
  const complete =
    listings.length > 0 &&
    everyPageHadSellerBlock &&
    reachedTerminator &&
    walkedAllAdvertisedPages &&
    pages.length < MAX_SELLER_PAGES;

  return {
    listings,
    sellerName,
    hasPagination: pages.length > 1,
    hasSellerBlock: everyPageHadSellerBlock,
    complete,
    pagesFetched: pages.length,
    fetchedAt: new Date().toISOString(),
    pages,
  };
}
