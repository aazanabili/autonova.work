/**
 * src/lib/ml-contract.ts
 *
 * The translation contract (invariant I1 of the inventory):
 *
 *   Every multilingual slot ends in exactly one of three states —
 *     • `translated`  — `de`, `en`, `ar` all hold their own text;
 *     • `verbatim`    — language-neutral content (numbers, units, codes,
 *                       dates): the same string IS correct in every language,
 *                       so all three slots legitimately hold it;
 *     • `untranslated`— `en` / `ar` are EMPTY on purpose and the UI shows the
 *                       German source behind an explicit "original from the
 *                       seller" badge.
 *
 * German is NEVER copied into `en` / `ar` as a substitute for a translation
 * ("silent mirror"). An empty slot is a fact the UI can render honestly; a
 * mirrored slot is a lie that hides the gap forever.
 *
 * Row pairing: model output is matched back to source rows by
 * `(labelKey, de-value)` first and only falls back to `labelKey` alone when it
 * is unique on both sides. A `.find()` by labelKey alone cross-contaminates
 * rows that share a key (e.g. `cars.tech.mileage` appearing both as a chip and
 * as a technical row) and attaches a translation to the wrong row.
 */

import type { Car, MultiLingualString } from '@/types';

export type SlotStatus = 'empty' | 'translated' | 'verbatim' | 'untranslated' | 'partial';

/**
 * Text at least this long is prose: a real translation of it must differ
 * from the German source, so an `en` / `ar` value identical with (or much
 * shorter than) `de` is a lazy model echo, not a translation. Values shorter
 * than this may be legitimately identical across languages ("Mercedes Benz",
 * "Bluetooth") and are canonicalised as `verbatim` instead (see
 * `canonicalizeVerbatim`). One threshold shared by the guard's echo and
 * truncation checks (`checkMl` in `import-pipeline.ts`) and the verbatim
 * canonicalisation below.
 */
export const MIN_LENGTH_FOR_RATIO_CHECK = 40;

const NEUTRAL_UNITS = new Set([
  'km', 'kg', 'g', 'mg', 'ps', 'kw', 'nm', 'ccm', 'cm', 'mm', 'm', 'l', 'ml',
  'min', 'h', 'std', 'st', 'stk', 'co2', 'wltp', 'nefz', 'eur', 'vb', 'x',
  'hp', 'mi', 'mph', 'ah', 'v', 'w', 't', 'wh', 'kj',
]);

/**
 * True when the value is language-neutral: numbers, ranges, units, dates and
 * product codes ("98.210 km", "1.5 TSI", "04/2026", "164 kW"). Units are NEVER
 * translated or converted — 98.210 km must not become "98,210 mi".
 */
export function isLanguageNeutral(text: string): boolean {
  const t = String(text ?? '').trim();
  if (!t) return true;
  const tokens = t.split(/[\s,;/()[\]·•+|]+/).filter(Boolean);
  for (const tok of tokens) {
    if (/^[\d.,+\-–—:%°€$]+$/.test(tok)) continue; // numbers, ranges, currency
    if (/^\d{2}\/\d{4}$/.test(tok)) continue; // 04/2026
    if (/^\d+(?:[.,]\d+)?[a-z°µ%/]+$/i.test(tok)) continue; // 100km, 1.5l
    if (NEUTRAL_UNITS.has(tok.toLowerCase().replace(/\.$/, ''))) continue;
    if (/^[A-Z0-9][A-Z0-9.\-]*$/.test(tok)) continue; // codes: TSI, CDI, SUV
    return false;
  }
  return true;
}

/** The German source text of a slot (string or MultiLingualString). */
export function deOf(value: string | MultiLingualString | undefined): string {
  if (value == null) return '';
  if (typeof value === 'string') return value.trim();
  return String(value.de ?? '').trim();
}

/** A language-neutral value, correctly identical in all three languages. */
export function verbatimMl(de: string): MultiLingualString {
  return { de, en: de, ar: de };
}

/**
 * The car TITLE is `verbatim` by decree (dealer decision, 2026-11-02):
 * identical in every language, NEVER translated, and never badged as
 * "original from the seller" in the UI.
 *
 * This is the one lexical field where mirroring German into `en` / `ar` is
 * CORRECT — the contract's "no silent mirror" rule exists to expose missing
 * translations, and the title has none to expose. Every write path
 * (`saveCar`, `guardTranslation`, `finalizeFieldContract`) funnels through
 * this function, so `isSilentMirror` / `isSourceFallback` must never be
 * applied to a title slot.
 */
export function verbatimTitle(de: string | undefined): MultiLingualString {
  const text = String(de ?? '').trim();
  return { de: text, en: text, ar: text };
}

/**
 * Fills ONLY the empty `en` / `ar` slots of `target` from a translated
 * `source` — the merge rule for the manual save path (admin form), where the
 * admin may already have typed some languages by hand. Text the admin typed
 * is NEVER overwritten, `de` always stays the target's, and language-neutral
 * values bypass translation entirely (the same string is correct in every
 * language — the model's output is ignored so units/codes can never be
 * converted). A slot without German source text is left untouched: there is
 * nothing to translate from.
 *
 * A bare-string `source` is treated as an English translation (the same rule
 * `mergeTranslation` applies to model output).
 */
export function fillMissingMl(
  target: string | MultiLingualString,
  source: string | MultiLingualString | undefined,
): MultiLingualString {
  // Legacy plain strings are language-neutral by definition (see
  // `classifySlot`) — the same text is correct in every language.
  if (typeof target === 'string') return { de: target, en: target, ar: target };
  const t: MultiLingualString = { de: target.de ?? '', en: target.en ?? '', ar: target.ar ?? '' };
  const de = String(t.de ?? '');
  if (!de.trim()) return t;
  const s: MultiLingualString | undefined = source == null
    ? undefined
    : typeof source === 'string'
      ? { de: '', en: source, ar: '' }
      : source;
  const keepOr = (own: string, fill: string): string => (own.trim() ? own : fill);
  if (isLanguageNeutral(de)) {
    // Universal value — verbatim in every language, never translated.
    return { de: t.de, en: keepOr(t.en, de), ar: keepOr(t.ar, de) };
  }
  return {
    de: t.de,
    en: keepOr(t.en, String(s?.en ?? '')),
    ar: keepOr(t.ar, String(s?.ar ?? '')),
  };
}

/**
 * True when a slot still needs the translation service: German source text,
 * a LEXICAL (translatable) value, and a missing `en` or `ar` slot. This is
 * the trigger gate for the automatic translation — the car title is
 * deliberately excluded (`verbatim` by decree), language-neutral values need
 * no service (they are filled verbatim by `fillMissingMl`), and legacy
 * plain-string slots are `verbatim` by definition (see `classifySlot`) and
 * never translated.
 */
export function needsMlTranslation(value: string | MultiLingualString | undefined): boolean {
  if (value == null || typeof value === 'string') return false;
  const de = deOf(value);
  if (!de || isLanguageNeutral(de)) return false;
  return !String(value.en ?? '').trim() || !String(value.ar ?? '').trim();
}

/** Classify one multilingual slot per the contract above. */
export function classifySlot(value: string | MultiLingualString | undefined): SlotStatus {
  const de = deOf(value);
  if (!de) return 'empty';
  if (typeof value === 'string' || value == null) return 'verbatim'; // legacy plain strings are language-neutral by definition
  const en = String(value.en ?? '').trim();
  const ar = String(value.ar ?? '').trim();
  if (!en && !ar) return isLanguageNeutral(de) ? 'verbatim' : 'untranslated';
  if (!en || !ar) return isLanguageNeutral(de) ? 'verbatim' : 'partial';
  return 'translated';
}

/**
 * True when the UI would currently show German behind the language's slot —
 * including legacy "silent mirror" records whose `en` / `ar` hold a German
 * copy that LOOKS translated but is not.
 */
export function isSourceFallback(value: string | MultiLingualString | undefined, lang: 'en' | 'ar' | 'de'): boolean {
  if (lang === 'de') return false;
  const status = classifySlot(value);
  return status === 'untranslated' || status === 'partial' || isSilentMirror(value);
}

/**
 * Legacy corruption detector: German copied into BOTH `en` and `ar` on
 * lexical text ("silent mirror"). Records written before the contract look
 * translated but are not — one mirrored value anywhere means the car needs a
 * translation repair pass.
 */
export function isSilentMirror(value: string | MultiLingualString | undefined): boolean {
  if (value == null || typeof value === 'string') return false;
  const de = String(value.de ?? '').trim();
  if (!de || isLanguageNeutral(de)) return false;
  return String(value.en ?? '').trim() === de && String(value.ar ?? '').trim() === de;
}

/**
 * The canonical `verbatim` state of a SHORT lexical value that is identical
 * in every language — brand names ("Mercedes Benz"), model codes and
 * loanwords ("Bluetooth"), exactly the values the translation prompt
 * mandates the model to keep verbatim: a PLAIN STRING. `classifySlot` reads
 * plain strings as `verbatim`, `isSilentMirror` never flags them and
 * `isSourceFallback` never badges them, so this form is at once the filled
 * EN/AR the UI shows and the end state that stops the repair pass.
 *
 * A TRIPLE with three identical German strings is NOT that state — it is
 * what `isSilentMirror` flags as legacy corruption, and a car carrying one
 * is re-translated on every sync forever. Every car write path
 * (`fillCarFromFields`, the sync assembly) therefore runs its value slots
 * through this function, which also heals legacy mirrors on their next
 * round.
 *
 * Deliberately never applied to LABELS (strictly `MultiLingualString`): a
 * mirrored label is a model echo that `checkMl` rejects as an explicit gap,
 * and long text (>= `MIN_LENGTH_FOR_RATIO_CHECK`) is left untouched for the
 * same reason — both must stay visible for repair instead of being
 * canonised as done.
 */
export function canonicalizeVerbatim(
  value: string | MultiLingualString | undefined,
): string | MultiLingualString | undefined {
  if (value == null || typeof value === 'string') return value;
  const de = String(value.de ?? '').trim();
  if (!de || de.length >= MIN_LENGTH_FOR_RATIO_CHECK || isLanguageNeutral(de)) return value;
  const en = String(value.en ?? '').trim();
  const ar = String(value.ar ?? '').trim();
  return en === de && ar === de ? String(value.de) : value;
}

/** Every translatable slot of a car, in one list (the title is never one). */
function carSlots(car: Car): (string | MultiLingualString | undefined)[] {
  // `car.title` is deliberately NOT included: the title is `verbatim` by
  // decree (`verbatimTitle`) — German in all three slots IS the correct
  // state, and flagging it would send every car through the translation AI
  // on every run looking for a gap that must never exist.
  const slots: (string | MultiLingualString | undefined)[] = [car.description, car.brand, car.model];
  for (const f of car.features ?? []) slots.push(f);
  for (const s of car.specs ?? []) {
    slots.push(s.value);
    if (s.label) slots.push(s.label);
  }
  for (const t of car.technicalData ?? []) {
    slots.push(t.value);
    if (t.label) slots.push(t.label);
  }
  return slots;
}

/** True when any slot of the car is a legacy silent mirror. */
export function hasSilentMirror(car: Car): boolean {
  return carSlots(car).some(isSilentMirror);
}

/**
 * True when a car on disk still needs a translation round (issue #20).
 *
 * EVERY recorded gap counts — specs, technical data and feature gaps used to
 * be excluded ("only the CRITICAL fields decide"), which left those bilingual
 * fields empty or untranslated through every later sync: the contract had
 * recorded the gap in `Car.untranslated`, and the repair pass ignored it.
 * `saveCar` strips `title.*` markers (a title is `verbatim` by decree), so a
 * recorded gap is always a real one.
 */
export function needsTranslationRepair(car: Car): boolean {
  return Boolean(car.translationFailed) ||
    (car.untranslated ?? []).length > 0 ||
    hasSilentMirror(car);
}

// ─── row pairing ─────────────────────────────────────────────────────────────

export interface PairableRow {
  labelKey?: string;
  label?: MultiLingualString;
  value?: string | MultiLingualString;
}

/**
 * Matches model-produced rows back to source rows, one candidate per source
 * row, without ever reusing a candidate.
 *
 * Pass 1 — exact `(labelKey, de-value)` pair (the common case).
 * Pass 2 — `labelKey` alone, only when it is unique on BOTH sides.
 * Pass 3 — `de-value` alone, only when it is unique on BOTH sides.
 * Anything left over stays unmatched (→ the source row keeps its German and
 * is reported as untranslated) rather than being force-paired.
 */
export function pairRows<T extends PairableRow>(source: T[], candidates: T[]): (T | undefined)[] {
  const used = new Set<number>();
  const result: (T | undefined)[] = new Array(source.length).fill(undefined);

  const deOfRow = (r: PairableRow) => deOf(r.value);

  const uniqueCounts = (rows: PairableRow[], pick: (r: PairableRow) => string) => {
    const counts = new Map<string, number>();
    for (const r of rows) {
      const k = pick(r);
      if (!k) continue;
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    return counts;
  };

  const passes: Array<(s: PairableRow, c: PairableRow) => boolean> = [
    (s, c) => Boolean(s.labelKey) && s.labelKey === c.labelKey && deOfRow(s) === deOfRow(c) && Boolean(deOfRow(s)),
    (s, c) => Boolean(s.labelKey) && s.labelKey === c.labelKey,
    (s, c) => Boolean(deOfRow(s)) && deOfRow(s) === deOfRow(c),
  ];

  // Uniqueness guards for the loose passes (computed once).
  const srcKeyCounts = uniqueCounts(source, r => r.labelKey ?? '');
  const candKeyCounts = uniqueCounts(candidates, r => r.labelKey ?? '');
  const srcDeCounts = uniqueCounts(source, deOfRow);
  const candDeCounts = uniqueCounts(candidates, deOfRow);

  for (let pass = 0; pass < passes.length; pass++) {
    for (let i = 0; i < source.length; i++) {
      if (result[i]) continue;
      const s = source[i];
      for (let j = 0; j < candidates.length; j++) {
        if (used.has(j)) continue;
        const c = candidates[j];
        if (!passes[pass](s, c)) continue;
        // Loose passes only pair unambiguous rows.
        if (pass === 1) {
          const k = s.labelKey ?? '';
          if (!k || (srcKeyCounts.get(k) ?? 0) !== 1 || (candKeyCounts.get(k) ?? 0) !== 1) continue;
        }
        if (pass === 2) {
          const k = deOfRow(s);
          if (!k || (srcDeCounts.get(k) ?? 0) !== 1 || (candDeCounts.get(k) ?? 0) !== 1) continue;
        }
        result[i] = c;
        used.add(j);
        break;
      }
    }
  }

  return result;
}
