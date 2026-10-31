/**
 * src/lib/kleinanzeigen-parser.ts
 *
 * Deterministic HTML parser for kleinanzeigen.de car listings. Pulls out the
 * structured fields the CarForm needs without depending on any AI / LLM:
 * title, price, mileage, year, fuel, power, transmission, category, features,
 * description, image URLs. Returns the data in the same shape as
 * `ExtractedCarFields` (German-only) so the caller can either use it as-is
 * or pass it through the AI translation step.
 *
 * The parser is regex-based on purpose: kleinanzeigen serves a stable HTML
 * shape (`.boxedarticle--title`, `.addetailslist--detail`, `.checktag`,
 * `viewad-description-text`, `galleryimage-element`), and avoiding a heavy
 * HTML/DOM dependency keeps the import pipeline fast and dependency-free.
 */

import { CarSpec, CarTechnicalData, MultiLingualString } from '@/types';
import { extractOwnedImages } from '@/lib/image-ownership';

export interface ParsedListing {
  title: string;
  brand?: string;           // "Marke"
  model?: string;           // "Modell"
  price: string;            // digits only, no thousand separators
  priceDisplay: string;     // original "23.990 €"
  year: string;             // MM/YYYY when available, else YYYY
  mileage: string;          // "98.210 km" / "98.210"
  condition?: string;
  category?: string;
  fuel?: string;
  power?: string;
  engine?: string;          // "Hubraum"
  owners?: string;          // "Anzahl Vorbesitzer" / "Fahrzeughalter"
  transmission?: string;
  doors?: string;
  interior?: string;
  environmentalBadge?: string;
  inspection?: string;
  airbags?: string;
  climate?: string;
  parking?: string;
  emissionClass?: string;
  driveUnit?: string;
  seats?: string;
  exteriorColor?: string;
  description: string;
  features: string[];
  /**
   * OWNED photos of THIS ad only — see `image-ownership.ts`. Photos of the
   * other ads printed below the listing ("Ähnliche Anzeigen", the seller's
   * other cars) are never included, however real they look.
   */
  imageUrls: string[];
  /** Photos the page declares for THIS ad — the parity ledger's expected count. */
  imagesDeclared: number;
  /** Foreign ad photos found on the page and excluded from `imageUrls`. */
  imagesForeign: number;
  /** How ownership was decided: 'jsonld-title-zone' | 'jsonld-title' | 'dom-zone' | 'none'. */
  imagesMethod: string;
  imageWarnings: string[];
  seller?: {
    name?: string;
    type?: string;          // "Privat"", / "Gewerblich"
    address?: string;
  };
  externalId?: string;      // ad id from URL
}

const PRICE_META = /<meta[^>]+itemprop="price"[^>]+content="([^"]+)"/i;
const TITLE_H1 = /<h1[^>]+id="viewad-title"[^>]*>([\s\S]*?)<\/h1>/i;
const PRICE_H2 = /<h2[^>]+id="viewad-price"[^>]*>([\s\S]*?)<\/h2>/i;

const SPEC_LI = /<li[^>]+class="addetailslist--detail"[^>]*>([\s\S]*?)<\/li>/gi;
const FEATURE_LI = /<li[^>]+class="checktag(?:\s[^"]*)?"[^>]*>([\s\S]*?)<\/li>/gi;
const DESCRIPTION_P = /<p[^>]+id="viewad-description-text"[^>]*>([\s\S]*?)<\/p>/i;
const IMPRINT_P = /<p[^>]+id="viewad-imprint-text"[^>]*>([\s\S]*?)<\/p>/i;

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  auml: 'ä', ouml: 'ö', uuml: 'ü', szlig: 'ß',
  Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü',
  euro: '€', ndash: '–', mdash: '—', hellip: '…',
  bdquo: '„', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’',
  times: '×', sup2: '²', sup3: '³', deg: '°', middot: '·', bull: '•',
  trade: '™', reg: '®', copy: '©', sect: '§', plusmn: '±',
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

function normaliseWhitespace(input: string): string {
  return decodeEntities(input.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parsePrice(raw: string): { price: string; display: string } {
  const display = raw.replace(/\s+/g, ' ').trim();
  // Strip everything except digits, commas, and dots; the EU format uses
  // dots as thousand separators and commas as decimals.
  const cleaned = raw.replace(/[^\d.,]/g, '');
  if (!cleaned) return { price: '', display };
  // If the cleaned value contains both . and , the rightmost is the decimal
  // separator — drop everything past it.
  let normalised = cleaned;
  if (cleaned.includes('.') && cleaned.includes(',')) {
    if (cleaned.lastIndexOf('.') > cleaned.lastIndexOf(',')) {
      // EU: 23.990,00 — strip dots (thousand), convert comma to dot (decimal).
      normalised = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      // US: 23,990.00 — strip commas (thousand), keep dot (decimal).
      normalised = cleaned.replace(/,/g, '');
    }
  } else if (cleaned.includes(',')) {
    // Could be either decimal or thousand. If exactly 2 digits after the
    // last comma, treat as decimal; otherwise treat as thousand separator.
    const lastComma = cleaned.lastIndexOf(',');
    const after = cleaned.slice(lastComma + 1);
    if (after.length === 3 && !cleaned.includes('.')) {
      // Looks like thousand separator: "23,990"
      normalised = cleaned.replace(/,/g, '');
    } else {
      // Decimal: "2390,00" or "2390,5"
      normalised = cleaned.replace(',', '.');
    }
  }
  const num = parseFloat(normalised);
  return {
    price: Number.isFinite(num) ? String(Math.round(num)) : '',
    display,
  };
}

function parseYear(raw: string): string {
  const text = stripTags(raw);
  // German month names → numbers (also accept full month names).
  const months: Record<string, string> = {
    januar: '01', februar: '02', märz: '03', april: '04', mai: '05', juni: '06',
    juli: '07', august: '08', september: '09', oktober: '10', november: '11', dezember: '12',
  };
  const lower = text.toLowerCase();
  let month = '';
  for (const [name, num] of Object.entries(months)) {
    if (lower.includes(name)) {
      month = num;
      break;
    }
  }
  const yearMatch = text.match(/(19|20)\d{2}/);
  if (!yearMatch) return '';
  if (month) return `${month}/${yearMatch[0]}`;
  return yearMatch[0];
}

function parseMileage(raw: string): string {
  return stripTags(raw);
}

/**
 * PHOTO EXTRACTION lives in `src/lib/image-ownership.ts` and is OWNERSHIP-
 * based, not "every photo the page exposes". A kleinanzeigen page carries the
 * photos of OTHER ads too (related items, the seller's other cars) — same
 * CDN, real car photos. Scrolling through every `<img>` on the page used to
 * publish those foreign photos on this website. `extractOwnedImages()`
 * claims only the photos whose JSON-LD `ImageObject` is titled like THIS ad
 * and sits inside the ad's own markup region; see that module's header for
 * the forensic rule and its fallbacks.
 */

function parseSpecs(html: string): Record<string, string> {
  const map: Record<string, string> = {};
  let m: RegExpExecArray | null;
  SPEC_LI.lastIndex = 0;
  while ((m = SPEC_LI.exec(html)) !== null) {
    const raw = m[1];
    // The label sits before the value span (e.g. "Marke<span ...>Cupra</span>").
    // Split on the first <span ...> so the label is the text before it.
    const spanIdx = raw.search(/<span/i);
    if (spanIdx === -1) continue;
    const labelText = stripTags(raw.slice(0, spanIdx));
    const valueText = stripTags(raw.slice(spanIdx));
    if (!labelText || !valueText) continue;
    // Keys are lower-cased because lookups below use lower-case literals and
    // kleinanzeigen capitalises labels ("Erstzulassung", "Kilometerstand").
    map[labelText.toLocaleLowerCase('de')] = valueText;
  }
  return map;
}

function parseFeatures(html: string): string[] {
  const out: string[] = [];
  let m: RegExpExecArray | null;
  FEATURE_LI.lastIndex = 0;
  while ((m = FEATURE_LI.exec(html)) !== null) {
    const text = stripTags(m[1]);
    if (!text) continue;
    // Skip category headings like "Sonderausstattung" that sometimes appear
    // wrapped in <li class="checktag">.
    if (text === text.toLowerCase() && text.length < 30 && text.includes('ausstattung')) continue;
    out.push(text);
  }
  return out;
}

function parseDescription(html: string): string {
  const m = html.match(DESCRIPTION_P);
  if (!m) return '';
  return normaliseWhitespace(m[1]);
}

function parseImprint(html: string): { name?: string; type?: string; address?: string } {
  const m = html.match(IMPRINT_P);
  if (!m) return {};
  const text = decodeEntities(m[1].replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')).trim();
  // First non-empty line is the seller name (e.g. "Autohaus H.Löschen"). The
  // type ("privat" / "gewerblich") is encoded into the page separately.
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const name = lines[0];
  const address = lines.slice(1, 5).join(', ');
  return { name, address };
}

function parseSellerType(html: string): string | undefined {
  // Look for the small seller-type label that appears near the seller name.
  const m = html.match(/<span[^>]+class="[^"]*usertype[^"]*"[^>]*>([^<]+)<\/span>/i)
    ?? html.match(/Verk\u00e4ufer[^<]*<[^>]+>([^<]+)/i);
  if (!m) return undefined;
  return stripTags(m[1]);
}

function parseExternalId(url: string): string | undefined {
  const m = url.match(/\/(\d{6,})-/);
  return m?.[1];
}

/**
 * The German spec labels we recognise. Map them to the labelKey values the
 * CarForm expects. (Kept as a reference table for future extension — the
 * parser below already constructs the right `technicalData` entries directly
 * from the recognised fields.)
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const _SPEC_LABEL_MAP_DOC: Record<string, string> = {
  marke: 'cars.brand',
  modell: 'cars.model',
  kilometerstand: 'cars.tech.mileage',
  fahrzeugzustand: 'cars.tech.condition',
  erstzulassung: 'cars.registration',
  kraftstoffart: 'cars.fuel',
  leistung: 'cars.tech.power',
  getriebe: 'cars.transmission',
  fahrzeugtyp: 'cars.tech.category',
  'anzahl tueren': 'cars.tech.doors',
  umweltplakette: 'cars.tech.environmentalBadge',
  'material innenausstattung': 'cars.tech.interior',
  schadens: 'cars.tech.condition',
  hubraum: 'cars.tech.engine',
  antriebsart: 'cars.tech.drive',
  sitzplaetze: 'cars.tech.seats',
  airbag: 'cars.tech.airbags',
  hu: 'cars.tech.inspection',
  klimatisierung: 'cars.tech.ac',
  einparkhilfe: 'cars.tech.parking',
  farbe: 'cars.tech.color',
};

const ICON_HINTS: Record<string, string> = {
  'cars.fuel': 'fa-gas-pump',
  'cars.transmission': 'fa-cogs',
  'cars.tech.power': 'fa-horse',
  'cars.tech.mileage': 'fa-road',
  'cars.registration': 'fa-calendar-check',
  'cars.owners': 'fa-users',
};

export function parseKleinanzeigenListing(html: string, sourceUrl: string): ParsedListing {
  const titleMatch = html.match(TITLE_H1);
  const title = titleMatch ? stripTags(titleMatch[1]) : '';

  const priceMetaMatch = html.match(PRICE_META);
  const priceH2Match = html.match(PRICE_H2);
  let priceInfo = parsePrice('');
  if (priceMetaMatch) priceInfo = parsePrice(priceMetaMatch[1]);
  else if (priceH2Match) priceInfo = parsePrice(priceH2Match[1]);

  const specsMap = parseSpecs(html);
  const features = parseFeatures(html);
  const description = parseDescription(html);
  const owned = extractOwnedImages(html);
  const imageUrls = owned.images;
  const seller = parseImprint(html);
  const sellerType = parseSellerType(html);
  if (sellerType) seller.type = sellerType;
  const externalId = parseExternalId(sourceUrl);

  return {
    title,
    brand: specsMap['marke'],
    model: specsMap['modell'],
    price: priceInfo.price,
    priceDisplay: priceInfo.display,
    year: specsMap['erstzulassung'] ? parseYear(specsMap['erstzulassung']) : '',
    mileage: specsMap['kilometerstand'] ? parseMileage(specsMap['kilometerstand']) : '',
    condition: specsMap['fahrzeugzustand'],
    category: specsMap['fahrzeugtyp'],
    fuel: specsMap['kraftstoffart'],
    power: specsMap['leistung'],
    engine: specsMap['hubraum'],
    owners:
      specsMap['anzahl vorbesitzer'] ??
      specsMap['vorbesitzer'] ??
      specsMap['fahrzeughalter'] ??
      specsMap['anzahl der vorbesitzer'],
    transmission: specsMap['getriebe'],
    doors: specsMap['anzahl t\u00fcren'] ?? specsMap['anzahl der t\u00fcren'] ?? specsMap['anzahl_tueren'],
    interior: specsMap['material innenausstattung'],
    environmentalBadge: specsMap['umweltplakette'],
    inspection: specsMap['hu'] ?? specsMap['hu bis'] ?? specsMap['hauptuntersuchung'],
    airbags: specsMap['airbags'],
    climate: specsMap['klimatisierung'],
    parking: specsMap['einparkhilfe'],
    emissionClass: specsMap['schadstoffklasse'],
    driveUnit: specsMap['antriebsart'],
    seats: specsMap['anzahl sitzpl\u00e4tze'] ?? specsMap['anzahl der sitzpl\u00e4tze'],
    exteriorColor: specsMap['au\u00dfenfarbe'] ?? specsMap['farbe'],
    description,
    features,
    imageUrls,
    imagesDeclared: owned.declared,
    imagesForeign: owned.foreignDropped,
    imagesMethod: owned.method,
    imageWarnings: owned.warnings,
    seller,
    externalId,
  };
}

/**
 * Convert the raw `ParsedListing` into the structured `ExtractedCarFields`
 * shape (German-only multi-lingual values, with `de` populated and `en`/`ar`
 * left empty until the AI translation step fills them in).
 */
export function parsedListingToFields(p: ParsedListing): {
  brand: MultiLingualString;
  model: MultiLingualString;
  title: MultiLingualString;
  price: string;
  year: string;
  mileage: string;
  description: MultiLingualString;
  specs: CarSpec[];
  technicalData: CarTechnicalData[];
  features: MultiLingualString[];
  images: string[];
} {
  const multilangDe = (s: string | undefined): MultiLingualString => ({
    de: String(s ?? '').trim(),
    en: '',
    ar: '',
  });
  const mlText = multilangDe;

  // Build the small icon-strip specs (only those we have values for, mapped
  // through the icon hint table).
  const specs: CarSpec[] = [];
  const specChips: Array<{ labelKey: string; value: string }> = [];
  if (p.fuel) specChips.push({ labelKey: 'cars.fuel', value: p.fuel });
  if (p.transmission) specChips.push({ labelKey: 'cars.transmission', value: p.transmission });
  if (p.power) specChips.push({ labelKey: 'cars.tech.power', value: p.power });
  if (p.mileage) specChips.push({ labelKey: 'cars.tech.mileage', value: p.mileage });
  if (p.year) specChips.push({ labelKey: 'cars.registration', value: p.year });
  for (const chip of specChips) {
    specs.push({
      icon: ICON_HINTS[chip.labelKey] ?? 'fa-circle-info',
      labelKey: chip.labelKey,
      value: mlText(chip.value),
    });
  }

  // Build the full technical-data table from any of the recognised fields.
  const techEntries: Array<{ labelKey: string; value: string }> = [];
  if (p.mileage) techEntries.push({ labelKey: 'cars.tech.mileage', value: p.mileage });
  if (p.power) techEntries.push({ labelKey: 'cars.tech.power', value: p.power });
  if (p.engine) techEntries.push({ labelKey: 'cars.tech.engine', value: p.engine });
  if (p.owners) techEntries.push({ labelKey: 'cars.owners', value: p.owners });
  if (p.fuel) techEntries.push({ labelKey: 'cars.fuel', value: p.fuel });
  if (p.transmission) techEntries.push({ labelKey: 'cars.transmission', value: p.transmission });
  if (p.year) techEntries.push({ labelKey: 'cars.registration', value: p.year });
  if (p.condition) techEntries.push({ labelKey: 'cars.tech.condition', value: p.condition });
  if (p.category) techEntries.push({ labelKey: 'cars.tech.category', value: p.category });
  if (p.doors) techEntries.push({ labelKey: 'cars.tech.doors', value: p.doors });
  if (p.interior) techEntries.push({ labelKey: 'cars.tech.interior', value: p.interior });
  if (p.environmentalBadge) techEntries.push({ labelKey: 'cars.tech.environmentalBadge', value: p.environmentalBadge });
  if (p.driveUnit) techEntries.push({ labelKey: 'cars.tech.drive', value: p.driveUnit });
  if (p.seats) techEntries.push({ labelKey: 'cars.tech.seats', value: p.seats });
  if (p.airbags) techEntries.push({ labelKey: 'cars.tech.airbags', value: p.airbags });
  if (p.climate) techEntries.push({ labelKey: 'cars.tech.ac', value: p.climate });
  if (p.parking) techEntries.push({ labelKey: 'cars.tech.parking', value: p.parking });
  if (p.inspection) techEntries.push({ labelKey: 'cars.tech.inspection', value: p.inspection });
  if (p.emissionClass) techEntries.push({ labelKey: 'cars.tech.emission', value: p.emissionClass });
  if (p.exteriorColor) techEntries.push({ labelKey: 'cars.tech.color', value: p.exteriorColor });

  const technicalData: CarTechnicalData[] = techEntries.map(({ labelKey, value }) => ({
    labelKey,
    value: mlText(value),
  }));

  // Features: every short phrase becomes one multi-lingual row.
  const features: MultiLingualString[] = p.features.map(f => mlText(f));

  return {
    brand: multilangDe(p.brand),
    model: multilangDe(p.model),
    title: multilangDe(p.title),
    price: p.price,
    year: p.year,
    mileage: p.mileage,
    description: multilangDe(p.description),
    specs,
    technicalData,
    features,
    images: p.imageUrls,
  };
}