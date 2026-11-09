/**
 * src/lib/automotive-dictionary.ts
 *
 * Dictionary / static mapping fallback for known automotive enum values
 * (issue #16): fuel types, transmission, vehicle condition and vehicle
 * categories get their standard `en` / `ar` terms IMMEDIATELY — without an
 * API roundtrip and with guaranteed consistent terminology across DE, EN
 * and AR.
 *
 * Two application modes:
 *  - `fill` (default) — only EMPTY `en` / `ar` slots are filled. Text the
 *    admin already typed is NEVER overwritten (the manual save path uses
 *    this mode).
 *  - `enforce` — the canonical term is written even when the slot holds
 *    another machine-produced translation, so the model can never diverge
 *    from the standard terminology. Only used on the machine-ingestion
 *    paths (scraper sync, link import) where no human text exists.
 *
 * Everything the dictionary does NOT recognise is left to the translation
 * service (`translateFields`) — see `translate-car.ts` / `sync-engine.ts`.
 * Legacy plain-string values and language-neutral values (numbers, units,
 * codes) are `verbatim` by contract (`ml-contract.ts`) and untouched here.
 */

import type { CarSpec, CarTechnicalData, MultiLingualString } from '@/types';

export interface AutomotiveTerm {
  en: string;
  ar: string;
}

/**
 * German source term → the standard English and Arabic terms. Keys are
 * matched case-insensitively with whitespace and "/" spacing normalised
 * (kleinanzeigen writes both "SUV/Geländewagen" and "SUV / Geländewagen").
 */
const AUTOMOTIVE_TERMS: Record<string, AutomotiveTerm> = {
  // ─── Kraftstoffart (fuel) ───────────────────────────────────────────────
  'benzin': { en: 'Petrol', ar: 'بنزين' },
  'diesel': { en: 'Diesel', ar: 'ديزل' },
  'elektro': { en: 'Electric', ar: 'كهربائي' },
  'hybrid (benzin/elektro)': { en: 'Hybrid (petrol/electric)', ar: 'هجين (بنزين/كهربائي)' },
  'hybrid (diesel/elektro)': { en: 'Hybrid (diesel/electric)', ar: 'هجين (ديزل/كهربائي)' },
  'plug-in-hybrid': { en: 'Plug-in hybrid', ar: 'هجين قابل للشحن' },
  'autogas (lpg)': { en: 'Autogas (LPG)', ar: 'غاز البترول المسال (LPG)' },
  'erdgas (cng)': { en: 'Natural gas (CNG)', ar: 'غاز طبيعي (CNG)' },
  'wasserstoff': { en: 'Hydrogen', ar: 'هيدروجين' },
  'sonstige': { en: 'Other', ar: 'أخرى' },

  // ─── Getriebe (transmission) ────────────────────────────────────────────
  'manuell': { en: 'Manual', ar: 'يدوي' },
  'automatik': { en: 'Automatic', ar: 'أوتوماتيك' },
  'halbautomatik': { en: 'Semi-automatic', ar: 'نصف أوتوماتيك' },

  // ─── Fahrzeugzustand (vehicle condition) ────────────────────────────────
  'unbeschadigtes fahrzeug': { en: 'Accident-free vehicle', ar: 'مركبة غير متضررة' },
  'unfallwagen': { en: 'Accident-damaged vehicle', ar: 'سيارة متضررة من حادث' },
  'beschadigtes fahrzeug': { en: 'Damaged vehicle', ar: 'مركبة متضررة' },
  'neuwagen': { en: 'New vehicle', ar: 'سيارة جديدة' },
  'gebrauchtwagen': { en: 'Used vehicle', ar: 'سيارة مستعملة' },
  'oldtimer': { en: 'Classic car', ar: 'سيارة كلاسيكية' },
  'jungwagen': { en: 'Nearly-new car', ar: 'سيارة شبه جديدة' },

  // ─── Fahrzeugtyp (vehicle category) ─────────────────────────────────────
  'suv/gelandewagen': { en: 'SUV/Off-road vehicle', ar: 'سيارة دفع رباعي/طرق وعرة' },
  'limousine': { en: 'Sedan', ar: 'سيدان' },
  'kombi': { en: 'Estate car', ar: 'سيارة عائلية (ستيشن واغن)' },
  'cabrio': { en: 'Convertible', ar: 'سيارة مكشوفة' },
  'coupe': { en: 'Coupe', ar: 'كوبيه' },
  'kleinwagen': { en: 'Small car', ar: 'سيارة صغيرة' },
  'van/minivan': { en: 'Van/Minivan', ar: 'فان/ميني فان' },
  'pick-up': { en: 'Pickup', ar: 'بيك أب' },
  'transporter': { en: 'Transporter', ar: 'سيارة نقل' },
  'andere': { en: 'Other', ar: 'أخرى' },

  // ─── Antriebsart (drive) ────────────────────────────────────────────────
  'frontantrieb': { en: 'Front-wheel drive', ar: 'دفع أمامي' },
  'heckantrieb': { en: 'Rear-wheel drive', ar: 'دفع خلفي' },
  'allradantrieb': { en: 'All-wheel drive', ar: 'دفع رباعي' },

  // ─── Common short spec answers ──────────────────────────────────────────
  'ja': { en: 'Yes', ar: 'نعم' },
  'nein': { en: 'No', ar: 'لا' },
};

/**
 * Normalised lookup key: case-insensitive, whitespace collapsed and "/"
 * spacing unified ("SUV / Geländewagen" → "suv/gelandewagen"). Umlauts are
 * folded to their base letters so "Geländewagen" and "Gelandewagen" match
 * the same entry.
 */
function normalizeTerm(raw: string): string {
  return String(raw ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .replace(/\s+/g, ' ')
    .replace(/\s*\/\s*/g, '/')
    .trim();
}

// Folded keys — built once from the canonical table above.
const NORMALIZED_TERMS: Record<string, AutomotiveTerm> = Object.fromEntries(
  Object.entries(AUTOMOTIVE_TERMS).map(([key, term]) => [normalizeTerm(key), term]),
);

/** The standard en/ar term for a German automotive enum value, if known. */
export function lookupAutomotiveTerm(de: string | undefined): AutomotiveTerm | undefined {
  const text = String(de ?? '').trim();
  if (!text) return undefined;
  return NORMALIZED_TERMS[normalizeTerm(text)];
}

/** Fill EMPTY `en` / `ar` slots of one value from the dictionary. */
function fillSlot(value: string | MultiLingualString | undefined): string | MultiLingualString | undefined {
  if (value == null || typeof value === 'string') return value; // legacy plain strings are verbatim — untouched
  const term = lookupAutomotiveTerm(value.de);
  if (!term) return value;
  const en = String(value.en ?? '').trim();
  const ar = String(value.ar ?? '').trim();
  if (en && ar) return value;
  return { ...value, en: en || term.en, ar: ar || term.ar };
}

/**
 * Write the canonical term even over another machine-produced translation.
 * Used on the ingestion paths where every `en` / `ar` slot is machine text —
 * never where the admin may have typed.
 */
function enforceSlot(value: string | MultiLingualString | undefined): string | MultiLingualString | undefined {
  if (value == null || typeof value === 'string') return value;
  const term = lookupAutomotiveTerm(value.de);
  if (!term) return value;
  return { ...value, en: term.en, ar: term.ar };
}

export type DictionaryMode = 'fill' | 'enforce';

export interface DictionaryFields {
  specs?: CarSpec[];
  technicalData?: CarTechnicalData[];
}

/**
 * Applies the automotive dictionary to the VALUE of every `specs` /
 * `technicalData` row of a field set (or a whole `Car` — same row shapes).
 * Row labels come from the trilingual `translations` dictionary via their
 * `labelKey` and are never touched; unknown values are left to the
 * translation service.
 */
export function applyAutomotiveDictionary<T extends DictionaryFields>(entity: T, mode: DictionaryMode = 'fill'): T {
  const apply = mode === 'enforce' ? enforceSlot : fillSlot;
  const mapRows = <R extends CarSpec | CarTechnicalData>(rows: R[]): R[] =>
    rows.map((row) => (row.value != null ? { ...row, value: apply(row.value) } : row));
  return {
    ...entity,
    ...(entity.specs ? { specs: mapRows(entity.specs) } : {}),
    ...(entity.technicalData ? { technicalData: mapRows(entity.technicalData) } : {}),
  };
}
