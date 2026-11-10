/**
 * src/lib/import-pipeline.ts
 *
 * Shared building blocks for every kleinanzeigen.de ingestion path:
 * the single-listing import route and the seller-inventory sync both use
 * these helpers, so the fetching, image and number rules exist exactly once.
 *
 * Number formatting follows kleinanzeigen (and German commercial
 * convention): dot as thousands separator, currency symbol as a suffix —
 * "1.999 €" / "164.500 km". The site's legacy seed cars used the English
 * style ("€7,499"); every car created from here on uses one format.
 */

import path from 'path';
import { promises as fs } from 'fs';
import { processImage } from '@/lib/image-processing';
import type { GermanOnlyFields } from '@/lib/translation-service';
import type { CarSpec, CarTechnicalData, MultiLingualString } from '@/types';
import { classifySlot, isLanguageNeutral, MIN_LENGTH_FOR_RATIO_CHECK, pairRows, verbatimTitle, type PairableRow } from '@/lib/ml-contract';

export const BROWSER_USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/127.0.0.0 Safari/537.36',
];

export const KLEINANZEIGEN_HOSTS = new Set(['www.kleinanzeigen.de', 'kleinanzeigen.de']);

export const CAR_ID_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/i;
export const UUID_REGEX = /^[0-9a-f-]{36}$/i;

export function isValidHttpUrl(input: string): URL | null {
  try {
    const u = new URL(input);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    if (!KLEINANZEIGEN_HOSTS.has(u.hostname)) return null;
    return u;
  } catch {
    return null;
  }
}

// ─── Number formatting ────────────────────────────────────────────────────────

/** 1999 → "1.999 €" · 11100 → "11.100 €" */
export function formatPrice(digitsOnly: string): string {
  const n = parseInt(String(digitsOnly).replace(/[^\d]/g, ''), 10);
  if (!Number.isFinite(n)) return '';
  return `${n.toLocaleString('de-DE')}\u00A0€`;
}

/** "164.500" → "164.500 km" · "164.500 km" → "164.500 km" */
export function formatMileage(raw: string): string {
  const cleaned = raw.replace(/\s*km\s*$/i, '').trim();
  if (!cleaned) return '';
  return `${cleaned}\u00A0km`;
}

/** The price text as kleinanzeigen writes it, e.g. "11.100 € VB". */
export function isNegotiable(priceDisplay: string): boolean {
  return /\bVB\b/.test(priceDisplay);
}

// ─── Multilingual helpers (translation contract — see ml-contract.ts) ────────

/** Normalise a slot to a MultiLingualString; plain strings stay untouched. */
function asMl(value: string | MultiLingualString | undefined): MultiLingualString | undefined {
  if (value == null) return undefined;
  if (typeof value === 'string') return undefined; // legacy plain strings are stored verbatim
  return value;
}

/**
 * Applies the translation contract to a finished field set — whether the
 * model translated it (`translated` is passed in) or failed wholesale
 * (German-only fields):
 *
 *  - language-neutral values (numbers, units, codes, dates) become `verbatim`:
 *    the same string is correct in every language;
 *  - every lexical slot keeps whatever translation is filled in, and keeps
 *    EMPTY `en` / `ar` where there is none — the UI shows those behind the
 *    explicit "original from the seller" badge.
 *
 * German is never mirrored into `en` / `ar` — a mirrored slot hides the gap
 * and makes the inventory look translated when it is not.
 */
export function finalizeFieldContract(fields: GermanOnlyFields): GermanOnlyFields {
  const finalizeMl = (ml: MultiLingualString): MultiLingualString => {
    const de = ml.de ?? '';
    const en = ml.en?.trim() ?? '';
    const ar = ml.ar?.trim() ?? '';
    if (!de.trim()) return { de, en, ar };
    if (isLanguageNeutral(de)) return { de, en: en || de, ar: ar || de };
    return { de, en, ar };
  };
  const finalizeRow = <T extends CarSpec | CarTechnicalData>(row: T): T => {
    const out = { ...row };
    const value = asMl(row.value);
    if (value) out.value = finalizeMl(value);
    if (row.label) out.label = finalizeMl(row.label);
    return out;
  };
  return {
    ...fields,
    brand: finalizeMl(fields.brand),
    model: finalizeMl(fields.model),
    // The TITLE is `verbatim` by decree — identical in every language and
    // never translated (see ml-contract.ts `verbatimTitle`). No badge, no gap.
    title: verbatimTitle(fields.title?.de),
    description: finalizeMl(fields.description),
    specs: fields.specs.map(finalizeRow),
    technicalData: fields.technicalData.map(finalizeRow),
    features: fields.features.map(f => finalizeMl(f)),
  };
}

/**
 * Enumerates every slot that still shows German behind the language's slot —
 * `description.ar`, `specs.2.value.en`, … — so the record itself carries its
 * translation gaps (`Car.untranslated`) and the repair pass knows its scope.
 */
export function collectUntranslated(fields: GermanOnlyFields): string[] {
  const out: string[] = [];
  const check = (key: string, value: string | MultiLingualString | undefined) => {
    if (value == null || typeof value === 'string') return;
    const status = classifySlot(value);
    if (status !== 'untranslated' && status !== 'partial') return;
    for (const lang of ['en', 'ar'] as const) {
      if (!String(value[lang] ?? '').trim()) out.push(`${key}.${lang}`);
    }
  };
  // `title` is deliberately absent: it is `verbatim` by decree
  // (`verbatimTitle`) and can never carry a translation gap.
  check('description', fields.description);
  check('brand', fields.brand);
  check('model', fields.model);
  fields.specs.forEach((s, i) => {
    check(`specs.${i}.value`, s.value);
    check(`specs.${i}.label`, s.label);
  });
  fields.technicalData.forEach((t, i) => {
    check(`technicalData.${i}.value`, t.value);
    check(`technicalData.${i}.label`, t.label);
  });
  fields.features.forEach((f, i) => check(`features.${i}`, f));
  return out;
}

/**
 * Guarantees the translation layer never destroys the German source.
 *
 * The upstream model is instructed to echo `de` verbatim, but it does not
 * always comply: measured runs stored a 4,085-character description as
 * 49 characters. This guard is the last line of defence for every
 * ingestion path:
 *  - `de` is always restored from the source when the model altered it;
 *  - a translation that is empty or suspiciously short is rejected and the
 *    German original is used instead (the field is reported as untranslated).
 */
export interface TranslationGuard {
  fields: GermanOnlyFields;
  warnings: string[];
  rejected: string[];
}

function lengthRatio(candidate: string, source: string): number {
  if (!source) return 1;
  return candidate.length / source.length;
}

// `MIN_LENGTH_FOR_RATIO_CHECK` lives in `ml-contract.ts`, shared with
// `canonicalizeVerbatim` — one threshold for "prose vs. short value".

function checkMl(source: MultiLingualString, candidate: MultiLingualString | undefined, key: string) {
  const result: MultiLingualString = { ...source };
  const warnings: string[] = [];
  const rejected: string[] = [];

  // The source German is authoritative — never accept the model's version.
  if (candidate?.de && candidate.de !== source.de) {
    warnings.push(`${key}.de: model altered the German source — source restored`);
  }
  result.de = source.de;

  // Language-neutral content (units, codes, dates) is `verbatim`: the same
  // string is correct in every language — including never converting units
  // ("98.210 km" must never become "98,210 mi").
  const neutral = isLanguageNeutral(source.de);

  // Labels are strictly multilingual: a label still showing the German word
  // is a missing translation, never a legitimate verbatim value (unlike short
  // values such as "Bluetooth", canonised by `canonicalizeVerbatim`).
  const isLabel = key.endsWith('.label');

  for (const lang of ['en', 'ar'] as const) {
    const value = candidate?.[lang];
    const empty = !value || !value.trim();
    // A "translation" identical to the German source is a lazy model echo,
    // not a translation — for long prose (>= MIN_LENGTH_FOR_RATIO_CHECK) and
    // for labels it is treated exactly like an empty slot. Short VALUES may
    // legitimately be identical in every language ("Mercedes Benz",
    // "Bluetooth"): those pass here and are canonised to plain strings by
    // `canonicalizeVerbatim` at car-write boundaries.
    const echoed = !empty && value.trim() === source.de.trim() && (isLabel || source.de.length >= MIN_LENGTH_FOR_RATIO_CHECK);
    const truncated = !empty && !echoed && source.de.length >= MIN_LENGTH_FOR_RATIO_CHECK && lengthRatio(value, source.de) < 0.5;

    if (empty || echoed || truncated) {
      if (neutral && source.de.trim()) {
        result[lang] = source.de;
        continue; // verbatim — complete by contract, not a gap
      }
      // NO silent mirror: the slot stays empty and the UI shows the German
      // source behind the "original from the seller" badge.
      result[lang] = '';
      rejected.push(`${key}.${lang}`);
      warnings.push(
        empty
          ? `${key}.${lang}: untranslated — German shown with badge`
          : echoed
            ? `${key}.${lang}: still German (echo of the source) — German shown with badge`
            : `${key}.${lang}: translation too short (${Math.round(lengthRatio(value, source.de) * 100)}%) — German shown with badge`,
      );
      continue;
    }
    result[lang] = value;
  }

  return { result, warnings, rejected };
}

/**
 * Merges ONE row family (specs or technicalData) row-by-row.
 *
 * Pairing goes through `pairRows()` — `(labelKey, de-value)` first — so a
 * translation can never cross onto a different row that happens to share a
 * labelKey. Both the value AND the label carry translation. Rows the model
 * did not produce (or produced ambiguously) keep their German behind the
 * contract's explicit untranslated state.
 */
function mergeRowFamily<T extends CarSpec | CarTechnicalData>(
  source: T[],
  candidates: T[] | undefined,
  base: string,
  warnings: string[],
  rejected: string[],
): T[] {
  const pairs = pairRows(source as unknown as PairableRow[], (candidates ?? []) as unknown as PairableRow[]);
  return source.map((row, i) => {
    const cand = pairs[i] as T | undefined;
    const out: T = { ...row };
    const srcValue = asMl(row.value);
    if (srcValue) {
      const v = checkMl(srcValue, cand ? asMl(cand.value) : undefined, `${base}.${i}.value`);
      out.value = v.result;
      warnings.push(...v.warnings);
      rejected.push(...v.rejected);
    }
    if (row.label) {
      const l = checkMl(row.label, cand ? asMl(cand.label) : undefined, `${base}.${i}.label`);
      out.label = l.result;
      warnings.push(...l.warnings);
      rejected.push(...l.rejected);
    }
    return out;
  });
}

/**
 * Applies the guard to a whole field set.
 *
 * `translated` is whatever `translateFields()` returned; `source` is the
 * German-only field set the parser produced.
 */
export function guardTranslation(source: GermanOnlyFields, translated: GermanOnlyFields): TranslationGuard {
  const warnings: string[] = [];
  const rejected: string[] = [];
  const merged = { ...source } as GermanOnlyFields;

  const mlKeys = ['brand', 'model', 'description'] as const;
  for (const key of mlKeys) {
    const src = source[key] as MultiLingualString;
    const cand = translated[key] as MultiLingualString | undefined;
    if (!src) continue;
    const out = checkMl(src, cand, key);
    (merged as unknown as Record<string, unknown>)[key] = out.result;
    warnings.push(...out.warnings);
    rejected.push(...out.rejected);
  }
  // The TITLE is never translated — `verbatim` by decree. Any model output
  // for it is discarded: en/ar hold the German string in all languages.
  merged.title = verbatimTitle(source.title?.de);

  // Features are paired by index — a count mismatch means the model dropped
  // or reordered them, so the German originals are kept as-is (en/ar empty,
  // shown behind the "original from the seller" badge).
  if (Array.isArray(translated.features) && translated.features.length === source.features.length) {
    merged.features = source.features.map((f, i) => {
      const out = checkMl(f, translated.features[i], `features.${i}`);
      warnings.push(...out.warnings);
      rejected.push(...out.rejected);
      return out.result;
    });
  } else {
    merged.features = source.features.map(f => ({ ...f }));
    if (Array.isArray(translated.features)) {
      warnings.push('features: count mismatch — German values kept');
    }
  }

  // Specs / technical data carry translation in their values AND labels.
  // The model's rows are merged back row-by-row (pairRows) instead of being
  // thrown away — this used to be `source.specs.map(s => ({...s}))`, which
  // silently discarded every translation the model produced.
  merged.specs = mergeRowFamily(source.specs, translated.specs, 'specs', warnings, rejected);
  merged.technicalData = mergeRowFamily(source.technicalData, translated.technicalData, 'technicalData', warnings, rejected);

  return { fields: merged, warnings, rejected };
}

// ─── Network ──────────────────────────────────────────────────────────────────

/**
 * Fetches a kleinanzeigen listing page with browser-like headers.
 * Returns the raw HTML, or throws with a human-readable reason.
 */
export async function fetchListing(url: string, externalSignal?: AbortSignal): Promise<string> {
  let lastError: unknown = null;
  for (const ua of BROWSER_USER_AGENTS) {
    if (externalSignal?.aborted) throw new Error('cancelled');
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) controller.abort();
      else externalSignal.addEventListener('abort', onAbort, { once: true });
    }
    const timer = setTimeout(() => controller.abort(), 20_000);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': ua,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
          'Accept-Language': 'de-DE,de;q=0.9,en;q=0.5',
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
      if (html.length < 20_000 || !/Anzeige|Marke|Kilometerstand|Erstzulassung/i.test(html)) {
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
      clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener('abort', onAbort);
    }
  }
  throw new Error(
    `Could not fetch the kleinanzeigen listing: ${lastError instanceof Error ? lastError.message : String(lastError)}`,
  );
}

/**
 * Downloads one listing image and re-hosts it through Sharp.
 * Returns the public URL of the processed image, or null when the image
 * could not be fetched (the caller simply gets fewer photos).
 */
export async function downloadImage(
  url: string,
  outputDir: string,
  index: number,
  externalSignal?: AbortSignal,
): Promise<string | null> {
  try {
    if (externalSignal?.aborted) throw new Error('cancelled');
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) controller.abort();
      else externalSignal.addEventListener('abort', onAbort, { once: true });
    }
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
      if (externalSignal) externalSignal.removeEventListener('abort', onAbort);
    }
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > 25 * 1024 * 1024) return null;
    await fs.mkdir(outputDir, { recursive: true });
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

/** Slugify a title into a site-compatible car id. */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
}

/** Ensure the generated id does not collide with an existing car id. */
export function uniqueSlug(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  let i = 2;
  while (used.has(`${base}-${i}`)) i += 1;
  return `${base}-${i}`;
}

export function uploadsDirFor(carId: string): string {
  return path.join(process.cwd(), 'public', 'uploads', 'cars', carId);
}
