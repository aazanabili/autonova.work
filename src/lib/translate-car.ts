/**
 * src/lib/translate-car.ts
 *
 * The automatic translation trigger for the MANUAL save path (admin form,
 * create and edit). The sync engine and the link-import route translate
 * through the same service (`translateFields`) and the same contract guard
 * (`guardTranslation` / `finalizeFieldContract`); this module gives the
 * admin save path the identical behaviour:
 *
 *  - every lexical slot of `description`, `specs`, `technicalData` and
 *    `features` (plus `brand` / `model`, exactly like the sync path) that
 *    still misses `en` or `ar` is sent to the translation service;
 *  - the car TITLE is never translated — `verbatim` by decree (see
 *    `ml-contract.ts`), and universal values (numbers, units, codes, brand
 *    codes) are filled verbatim without any service call;
 *  - text the admin already typed in a language is NEVER overwritten — only
 *    empty slots are filled;
 *  - failures are logged loudly (`console.error`) and never block the save:
 *    the German source is published behind the "original from the seller"
 *    badge and the record keeps `translationFailed` so the sync repair pass
 *    retries it later.
 */

import type { Car, CarSpec, CarTechnicalData, MultiLingualString } from '@/types';
import type { GermanOnlyFields } from '@/lib/translation-service';
import { translateFields } from '@/lib/translation-service';
import { applyAutomotiveDictionary } from '@/lib/automotive-dictionary';
import { collectUntranslated, finalizeFieldContract, guardTranslation } from '@/lib/import-pipeline';
import { canonicalizeVerbatim, fillMissingMl, needsMlTranslation } from '@/lib/ml-contract';

type Slot = string | MultiLingualString | undefined;

export interface TranslateCarOptions {
  signal?: AbortSignal;
  /** Stable translation-service session id — one per car, reused across saves/retries. */
  sessionId?: string;
  /** Test seam: replaces the translation-service call — the guard/merge stay real. */
  translate?: typeof translateFields;
}

export interface TranslateCarResult {
  car: Car;
  /**
   * True when the car still needs translation after this round: the service
   * failed, or ANY lexical slot (description, brand/model, specs, technical
   * data, features) is still missing `en` or `ar` (issue #20). This flag is
   * what makes the sync repair pass retry the car later — a partial round
   * must never look "done".
   */
  translationFailed: boolean;
  /** True when the translation service was actually called. */
  translationRan: boolean;
  warnings: string[];
}

/** A slot as the translation service sees it: German source, `en`/`ar` empty. */
function deMl(value: string | MultiLingualString): MultiLingualString {
  return {
    de: typeof value === 'string' ? value : String(value?.de ?? ''),
    en: '',
    ar: '',
  };
}

/** Legacy plain strings are `verbatim` by definition — identical in every language. */
function verbatim(value: string): MultiLingualString {
  return { de: value, en: value, ar: value };
}

function deRow<T extends CarSpec | CarTechnicalData>(row: T, sourceOnly: boolean): T {
  const slot = (value: string | MultiLingualString): string | MultiLingualString =>
    sourceOnly && typeof value === 'object' ? deMl(value) : value;
  return {
    ...row,
    ...(row.value != null && typeof row.value === 'object' ? { value: slot(row.value) } : {}),
    ...(row.label ? { label: slot(row.label) as MultiLingualString } : {}),
  };
}

/**
 * The German-only view of a car — the shape `translateFields` consumes.
 * `sourceOnly` strips the `en` / `ar` slots so the model fills them from
 * scratch; the full view keeps whatever is stored (used to enumerate the
 * remaining translation gaps for `Car.untranslated`).
 */
function fieldsOf(car: Car, sourceOnly: boolean): GermanOnlyFields {
  const slot = (value: Slot): MultiLingualString => {
    if (typeof value === 'string') return verbatim(value);
    return sourceOnly ? deMl(value as MultiLingualString) : {
      de: value?.de ?? '',
      en: value?.en ?? '',
      ar: value?.ar ?? '',
    };
  };
  return {
    brand: slot(car.brand),
    model: slot(car.model),
    // The title is part of the shape but NEVER translated (verbatim decree).
    title: slot(car.title),
    description: slot(car.description),
    price: typeof car.price === 'string' ? car.price : '',
    year: typeof car.year === 'string' ? car.year : '',
    mileage: typeof car.mileage === 'string' ? car.mileage : '',
    specs: (Array.isArray(car.specs) ? car.specs : []).map((r) => deRow(r, sourceOnly)),
    technicalData: (Array.isArray(car.technicalData) ? car.technicalData : []).map((r) => deRow(r, sourceOnly)),
    features: (Array.isArray(car.features) ? car.features : []).map(slot),
    images: Array.isArray(car.images) ? car.images : [],
  };
}

/** True when any translatable slot still misses `en` or `ar`. Title excluded. */
function hasLexicalGap(car: Car): boolean {
  const gap = (value: Slot) => needsMlTranslation(value);
  if (gap(car.brand) || gap(car.model) || gap(car.description)) return true;
  const rows = [...(Array.isArray(car.specs) ? car.specs : []), ...(Array.isArray(car.technicalData) ? car.technicalData : [])];
  if (rows.some((r) => gap(r.value) || gap(r.label))) return true;
  return (Array.isArray(car.features) ? car.features : []).some(gap);
}

/**
 * Merges the translated field set back into the car: empty `en` / `ar`
 * slots are filled, admin text is kept, the title and legacy plain-string
 * slots are untouched.
 */
function fillCarFromFields(car: Car, filled: GermanOnlyFields, translationFailed: boolean): Car {
  const slot = (
    target: string | MultiLingualString | undefined,
    source: string | MultiLingualString | undefined,
  ): string | MultiLingualString | undefined => {
    if (target == null || typeof target === 'string') return target;
    // A short value the translator legitimately kept identical in every
    // language ("Mercedes Benz", "Bluetooth") is canonised to a PLAIN STRING
    // — the canonical `verbatim` state. A triple with three identical German
    // strings would be flagged by `isSilentMirror` and re-translated on every
    // sync forever.
    return canonicalizeVerbatim(fillMissingMl(target, source));
  };
  // Labels stay multilingual objects — a mirrored label is a model echo the
  // guard rejects as a gap, never a canonical verbatim state.
  const labelSlot = (
    target: MultiLingualString,
    source: string | MultiLingualString | undefined,
  ): MultiLingualString => fillMissingMl(target, source) as MultiLingualString;
  const row = <T extends CarSpec | CarTechnicalData>(target: T, source: T | undefined): T => ({
    ...target,
    ...(target.value != null ? { value: slot(target.value, source?.value) } : {}),
    ...(target.label ? { label: labelSlot(target.label, source?.label) } : {}),
  });
  return {
    ...car,
    brand: slot(car.brand, filled.brand),
    model: slot(car.model, filled.model),
    description: slot(car.description, filled.description),
    // The TITLE stays exactly as entered — `verbatim` by decree; `saveCar`
    // enforces the same invariant as the last line of defence.
    specs: (Array.isArray(car.specs) ? car.specs : []).map((r, i) => row(r, filled.specs[i])),
    technicalData: (Array.isArray(car.technicalData) ? car.technicalData : []).map((r, i) => row(r, filled.technicalData[i])),
    features: (Array.isArray(car.features) ? car.features : []).map((f, i) => slot(f, filled.features[i]) ?? f),
    translationFailed,
  };
}

/**
 * Translates whatever the admin left empty on a car and returns the updated
 * record. Best-effort by design: a failing translation service is logged and
 * recorded (`translationFailed` + `untranslated`) but never rejects the save.
 */
export async function translateCarFields(car: Car, options: TranslateCarOptions = {}): Promise<TranslateCarResult> {
  const translate = options.translate ?? translateFields;
  const warnings: string[] = [];
  // Dictionary / static mapping (issue #16): known automotive enum values
  // (fuel, transmission, condition, category …) get their standard en/ar
  // terms immediately — no service roundtrip, consistent terminology. Only
  // EMPTY slots are filled, so admin-typed text is never touched.
  const seeded = applyAutomotiveDictionary(car);
  const source = fieldsOf(seeded, true);

  let filled: GermanOnlyFields;
  let translationFailed = false;
  let translationRan = false;

  if (!hasLexicalGap(seeded)) {
    // Nothing to ask the model — universal values are filled verbatim, the
    // dictionary covers the known enum values, and every remaining lexical
    // slot is already complete.
    filled = finalizeFieldContract(source);
  } else {
    translationRan = true;
    try {
      const translated = await translate(source, {
        signal: options.signal,
        sessionId: options.sessionId ?? `manual-${car.id}`,
      });
      const guarded = guardTranslation(source, translated);
      filled = guarded.fields;
      warnings.push(...guarded.warnings);
      // Every rejected slot (critical or not) leaves a gap in `untranslated`
      // below, and the gap list decides the final `translationFailed` — a
      // partial round must mark the car for repair (issue #20).
      translationFailed = false;
    } catch (err) {
      if (options.signal?.aborted) throw err instanceof Error ? err : new Error(String(err));
      const message = err instanceof Error ? err.message : String(err);
      console.error(
        `[translate-car] translation failed for car "${car.id}": ${message} — German kept with badge, retried on the next sync`,
      );
      warnings.push(`translation failed: ${message} — German kept`);
      // No silent mirror: lexical slots keep German with EMPTY en/ar (shown
      // behind the "original from the seller" badge), universal values are
      // filled verbatim.
      filled = finalizeFieldContract(source);
      translationFailed = true;
    }
  }

  // Merged onto the dictionary-seeded car so the standard enum terms survive
  // regardless of what the service returned (fill-only — admin text kept).
  const provisional = fillCarFromFields(seeded, filled, translationFailed);
  const untranslated = collectUntranslated(fieldsOf(provisional, false));
  // A round that left ANY gap is not done (issue #20): specs, technical data
  // and feature gaps used to be recorded but never marked the car as needing
  // another round — the sync repair pass ignored them forever. The gap list
  // is the single source of truth: zero gaps ⇔ translation complete.
  const needsRepair = translationFailed || untranslated.length > 0;
  return {
    car: { ...provisional, translationFailed: needsRepair, untranslated },
    translationFailed: needsRepair,
    translationRan,
    warnings,
  };
}
