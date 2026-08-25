/**
 * src/lib/opencode.ts
 *
 * Thin wrapper around the OpenCode Zen chat-completions endpoint used by
 * /api/admin/cars/import to extract a structured car listing from a
 * kleinanzeigen.de URL (already fetched server-side) and translate every
 * multi-lingual field into English, German, and Arabic.
 *
 * The endpoint is assumed to be OpenAI-compatible:
 *   POST {OPENCODE_ZEN_BASE_URL}/chat/completions
 *   Authorization: Bearer ${OPENCODE_ZEN_API_KEY}
 *
 * If the live gateway rejects that shape, the request logger in the import
 * route prints the status + body so we can swap to the real shape.
 */

import { CarSpec, CarTechnicalData, MultiLingualString } from '@/types';

export interface ExtractedCarFields {
  title: MultiLingualString;
  badge?: MultiLingualString;
  description: MultiLingualString;
  price: string;
  year: string;
  mileage: string;
  image: string;
  images?: string[];
  specs: CarSpec[];
  technicalData: CarTechnicalData[];
  features: MultiLingualString[];
}

export interface ExtractInput {
  url: string;
  listingText: string;
  imageCandidates: string[];
}

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ChatChoice {
  index?: number;
  message?: { role?: string; content?: string };
  text?: string;
}

interface ChatResponse {
  choices?: ChatChoice[];
  content?: string;
  output?: string | Array<{ content?: string }>;
  error?: { message?: string; code?: string } | string;
  message?: string;
}

const MULTI_LANG: Array<'en' | 'de' | 'ar'> = ['en', 'de', 'ar'];

function envOrThrow(name: string): string {
  const v = process.env[name];
  if (!v || !v.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return v;
}

function normalizeMultilingual(input: unknown): MultiLingualString {
  const out: MultiLingualString = { en: '', de: '', ar: '' };
  if (!input || typeof input !== 'object') return out;
  const obj = input as Record<string, unknown>;
  for (const lang of MULTI_LANG) {
    const v = obj[lang];
    if (typeof v === 'string') out[lang] = v.trim();
  }
  // Fallback: if German (source language on kleinanzeigen) is filled but
  // English / Arabic are empty, mirror German so the form is never blank.
  for (const lang of MULTI_LANG) {
    if (!out[lang] && out.de) out[lang] = out.de;
  }
  return out;
}

const ALLOWED_LABEL_KEYS = new Set<string>([
  'cars.tech.condition',
  'cars.tech.category',
  'cars.tech.mileage',
  'cars.tech.engine',
  'cars.tech.power',
  'cars.tech.drive',
  'cars.fuel',
  'cars.tech.seats',
  'cars.tech.doors',
  'cars.transmission',
  'cars.tech.emission',
  'cars.registration',
  'cars.owners',
  'cars.tech.inspection',
  'cars.tech.ac',
  'cars.tech.parking',
  'cars.tech.airbags',
  'cars.tech.color',
  'cars.tech.interior',
]);

function normalizeSpec(input: unknown, iconHint?: string): CarSpec | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Record<string, unknown>;
  const labelKey = typeof obj.labelKey === 'string' && ALLOWED_LABEL_KEYS.has(obj.labelKey)
    ? obj.labelKey
    : null;
  const valueRaw = obj.value;
  const value = normalizeMultilingual(valueRaw);
  const allEmpty = !value.en && !value.de && !value.ar;
  if (!labelKey || allEmpty) return null;
  const icon = typeof obj.icon === 'string' && obj.icon ? obj.icon : (iconHint ?? 'fa-circle-info');
  return { icon, labelKey, value };
}

function normalizeTechData(input: unknown): CarTechnicalData | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Record<string, unknown>;
  const labelKey = typeof obj.labelKey === 'string' && ALLOWED_LABEL_KEYS.has(obj.labelKey)
    ? obj.labelKey
    : null;
  const value = normalizeMultilingual(obj.value);
  const allEmpty = !value.en && !value.de && !value.ar;
  if (!labelKey || allEmpty) return null;
  const result: CarTechnicalData = { labelKey, value };
  if (obj.label && typeof obj.label === 'object') {
    result.label = normalizeMultilingual(obj.label);
  }
  return result;
}

function normalizeFeature(input: unknown): MultiLingualString | null {
  const value = normalizeMultilingual(input);
  if (!value.en && !value.de && !value.ar) return null;
  return value;
}

function normalizeImageList(raw: unknown, candidates: string[]): string[] {
  const fromAi = Array.isArray(raw)
    ? raw.filter((u): u is string => typeof u === 'string' && /^https?:\/\//.test(u))
    : [];
  const ordered: string[] = [];
  for (const u of fromAi) {
    if (!ordered.includes(u)) ordered.push(u);
  }
  // If the AI did not return images, fall back to the first 8 candidates
  // scraped from the page (they will already have been filtered by the
  // caller to look like kleinanzeigen CDN URLs).
  if (ordered.length === 0 && candidates.length > 0) {
    for (const u of candidates.slice(0, 8)) {
      if (!ordered.includes(u)) ordered.push(u);
    }
  }
  return ordered;
}

function asString(input: unknown, fallback = ''): string {
  return typeof input === 'string' ? input.trim() : fallback;
}

function asNumberString(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[^\d]/g, '');
}

function buildPrompt(input: ExtractInput): ChatMessage[] {
  const labelKeyList = Array.from(ALLOWED_LABEL_KEYS).join(', ');

  const system = [
    'You are a senior automotive data extractor.',
    'You receive the plain-text content of a single kleinanzeigen.de car listing along with the page URL and a list of image URLs that were scraped from the page.',
    'Your job: read the listing, extract every fact, and return a single JSON object that exactly matches the schema described below. Do NOT invent data — if a field is not present, use an empty string (for primitives) or an empty `{en:"",de:"",ar:""}` object (for multilingual fields).',
    '',
    'Translation rules:',
    '- Source language is German (kleinanzeigen.de is German). For every multilingual field, produce full translations into English (en), German (de), and Arabic (ar).',
    '- Proper nouns (brand, model) keep their original German spelling in `de` but use the local name in `en` (e.g. "Cupra Formentor" / "Cupra Formentor" / "كيوبرا فورمينتور").',
    '- Numeric values stay numeric — do not translate digits.',
    '',
    'Schema (return ONLY this JSON, no prose, no markdown):',
    '{',
    '  "title": { "en": "...", "de": "...", "ar": "..." },',
    '  "badge": { "en": "...", "de": "...", "ar": "..." } | null,         // optional, e.g. "Top Angebot"',
    '  "description": { "en": "...", "de": "...", "ar": "..." },',
    '  "price": "23990",                                                  // digits only, no symbols, no thousand separators',
    '  "year": "02/2022",                                                 // MM/YYYY if a month is given, else YYYY',
    '  "mileage": "98210 km",                                             // number + " km" / " km" — keep original German formatting with dot thousand separators when applicable',
    '  "imageCandidatesToUse": ["https://img.kleinanzeigen.de/..."],      // pick the first 1-8 that look like car photos (skip seller avatar / logo / placeholder)',
    '  "specs": [                                                         // 1-6 icon-style header chips (fuel, transmission, power, mileage, first reg., owners)',
    '    { "labelKey": "cars.fuel", "icon": "fa-gas-pump", "value": { "en": "Diesel", "de": "Diesel", "ar": "ديزل" } },',
    '    ...',
    '  ],',
    '  "technicalData": [                                                // one row per visible technical attribute; labelKey MUST be from this set: ' + labelKeyList,
    '    { "labelKey": "cars.tech.mileage", "value": { "en": "98.210 km", "de": "98.210 km", "ar": "98,210 كم" } },',
    '    ...',
    '  ],',
    '  "features": [                                                      // free-form equipment lines from the listing',
    '    { "en": "Panoramic roof", "de": "Panoramadach", "ar": "سقف بانورامي" },',
    '    ...',
    '  ]',
    '}',
    '',
    'Field guidance:',
    '- `specs` mirrors the visible icon strip on the listing (typically Marke/Modell, Kilometerstand, Erstzulassung, Kraftstoff, Getriebe, Leistung, Fahrzeugtyp). Use `labelKey` from: cars.fuel, cars.transmission, cars.tech.power, cars.tech.mileage, cars.registration, cars.owners. Choose the matching FA icon (fa-gas-pump, fa-cogs, fa-horse, fa-road, fa-calendar-check, fa-users).',
    '- `technicalData` mirrors the right-hand technical block. Use only labelKeys from the allowed set. If a category has no value on the listing, omit it.',
    '- `features` mirrors the bulleted "Ausstattung" list. Include up to ~20 most-relevant items. Skip duplicates.',
    '- `price` is digits-only (e.g. "23990"). The UI adds the € suffix.',
    '- `mileage` keeps its thousands separator in the source form ("98.210 km") — just translate the "km" suffix to Arabic "كم" if you know it, otherwise leave German " km".',
    '- `description` is the long "Beschreibung" block — keep it as-is in `de`, summarize/translate to `en` and `ar`.',
    '',
    'Return ONLY the JSON object. No preamble. No code fences.',
  ].join('\n');

  const user = [
    `URL: ${input.url}`,
    '',
    'Candidate image URLs scraped from the page (pick the relevant car photos):',
    input.imageCandidates.length > 0
      ? input.imageCandidates.slice(0, 40).join('\n')
      : '(none found)',
    '',
    'Listing plain-text content:',
    input.listingText.slice(0, 30000),
  ].join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

export async function extractCarFromListing(input: ExtractInput): Promise<ExtractedCarFields> {
  const baseUrl = envOrThrow('OPENCODE_ZEN_BASE_URL').replace(/\/$/, '');
  const apiKey = envOrThrow('OPENCODE_ZEN_API_KEY');
  const model = process.env.OPENCODE_ZEN_MODEL?.trim() || 'deepseek-v4-flash';

  const messages = buildPrompt(input);

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        response_format: { type: 'json_object' },
        temperature: 0.1,
      }),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`OpenCode Zen request failed: ${msg}`);
  }

  const rawText = await response.text();
  if (!response.ok) {
    console.error('OpenCode Zen non-OK response', response.status, rawText.slice(0, 500));
    throw new Error(`OpenCode Zen returned ${response.status}: ${rawText.slice(0, 200)}`);
  }

  let body: ChatResponse;
  try {
    body = JSON.parse(rawText);
  } catch {
    console.error('OpenCode Zen: invalid JSON body', rawText.slice(0, 500));
    throw new Error('OpenCode Zen returned an invalid JSON body');
  }

  const errorMessage = extractErrorMessage(body);
  if (errorMessage) {
    throw new Error(`OpenCode Zen: ${errorMessage}`);
  }

  const jsonText = extractJsonContent(body);
  if (!jsonText) {
    console.error('OpenCode Zen: missing choices/content', JSON.stringify(body).slice(0, 500));
    throw new Error('OpenCode Zen response did not include any message content');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    console.error('OpenCode Zen: message content is not JSON', jsonText.slice(0, 500));
    throw new Error('OpenCode Zen message content is not valid JSON');
  }

  return normalizeExtracted(parsed as Record<string, unknown>, input.imageCandidates);
}

function extractErrorMessage(body: ChatResponse): string | null {
  if (!body || typeof body !== 'object') return null;
  const err = (body as Record<string, unknown>).error;
  if (typeof err === 'string' && err.trim()) return err.trim();
  if (err && typeof err === 'object') {
    const e = err as Record<string, unknown>;
    if (typeof e.message === 'string' && e.message.trim()) return e.message.trim();
    if (typeof e.code === 'string' && e.code.trim()) return e.code.trim();
  }
  if (typeof body.message === 'string' && body.message.trim()) return body.message.trim();
  return null;
}

function extractJsonContent(body: ChatResponse): string | null {
  if (typeof body.content === 'string' && body.content.trim()) return body.content;
  if (typeof body.output === 'string' && body.output.trim()) return body.output;
  if (Array.isArray(body.output)) {
    for (const item of body.output) {
      if (item && typeof item.content === 'string' && item.content.trim()) return item.content;
    }
  }
  if (Array.isArray(body.choices)) {
    for (const choice of body.choices) {
      const c = choice?.message?.content;
      if (typeof c === 'string' && c.trim()) return c;
      if (typeof choice?.text === 'string' && choice.text.trim()) return choice.text;
    }
  }
  return null;
}

const ICON_HINTS: Record<string, string> = {
  'cars.fuel': 'fa-gas-pump',
  'cars.transmission': 'fa-cogs',
  'cars.tech.power': 'fa-horse',
  'cars.tech.mileage': 'fa-road',
  'cars.registration': 'fa-calendar-check',
  'cars.owners': 'fa-users',
};

function normalizeExtracted(raw: Record<string, unknown>, candidates: string[]): ExtractedCarFields {
  const title = normalizeMultilingual(raw.title);
  if (!title.en && !title.de && !title.ar) {
    throw new Error('Extraction failed: model returned an empty title');
  }

  const badgeRaw = raw.badge;
  const badge = badgeRaw && typeof badgeRaw === 'object'
    ? normalizeMultilingual(badgeRaw)
    : undefined;

  const description = normalizeMultilingual(raw.description);

  const priceDigits = asNumberString(raw.price);
  const price = priceDigits || asString(raw.price);

  const year = asString(raw.year);
  const mileage = asString(raw.mileage);

  const images = normalizeImageList(raw.imageCandidatesToUse ?? raw.images, candidates);
  const image = images[0] ?? '';

  const specsIn = Array.isArray(raw.specs) ? raw.specs : [];
  const specs: CarSpec[] = [];
  for (const item of specsIn) {
    const labelKey = (item && typeof item === 'object' && typeof (item as Record<string, unknown>).labelKey === 'string')
      ? ((item as Record<string, unknown>).labelKey as string)
      : '';
    const hint = labelKey ? ICON_HINTS[labelKey] : undefined;
    const norm = normalizeSpec(item, hint);
    if (norm) specs.push(norm);
  }

  const techIn = Array.isArray(raw.technicalData) ? raw.technicalData : [];
  const technicalData: CarTechnicalData[] = [];
  for (const item of techIn) {
    const norm = normalizeTechData(item);
    if (norm) technicalData.push(norm);
  }

  const featIn = Array.isArray(raw.features) ? raw.features : [];
  const features: MultiLingualString[] = [];
  for (const item of featIn) {
    const norm = normalizeFeature(item);
    if (norm) features.push(norm);
  }

  const result: ExtractedCarFields = {
    title,
    description,
    price,
    year,
    mileage,
    image,
    specs,
    technicalData,
    features,
  };
  if (badge) result.badge = badge;
  if (images.length > 0) result.images = images;
  return result;
}