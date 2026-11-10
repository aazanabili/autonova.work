/**
 * src/lib/opencode.ts
 *
 * Thin wrapper around the OpenCode Go chat-completions endpoint used by the
 * kleinanzeigen.de import flow. The route uses a deterministic parser for
 * extraction and this wrapper for en/de/ar translation; extractCarFromListing
 * remains available for AI-assisted extraction.
 *
 * The endpoint is OpenAI-compatible:
 *   POST {OPENCODE_GO_BASE_URL}/chat/completions
 *   Authorization: Bearer ${OPENCODE_GO_API_KEY}
 *
 * OpenCode Go additionally requires two identity headers (verified live
 * against the gateway):
 *   User-Agent: <our own agent name>   — a generic HTTP-library name is not accepted
 *   x-opencode-session: <stable id>    — a session id per conversation; requests
 *                                        without it are rejected with
 *                                        400 MissingSessionID
 *
 * OPENCODE_GO_BASE_URL may be set either to a base (".../v1") or to the full
 * endpoint (".../v1/chat/completions"); both are normalised to the endpoint.
 */

import { randomUUID } from 'crypto';
import type { CarSpec, CarTechnicalData, MultiLingualString } from '@/types';
import { pairRows, type PairableRow } from '@/lib/ml-contract';
import { imageIdentity } from '@/lib/image-ownership';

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
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
    cost?: number;
    opencode?: { allowance?: number; list_cost?: number };
  };
}

const MULTI_LANG: Array<'en' | 'de' | 'ar'> = ['en', 'de', 'ar'];

function envOrThrow(name: string): string {
  const v = process.env[name];
  if (!v || !v.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return v;
}

const OPENCODE_GO_DEFAULT_MODEL = 'mimo-v2.5';

/**
 * OpenCode Go requires every client to identify itself:
 *  - `User-Agent`: the client's own agent name. A generic HTTP-library name
 *    (Node sends `undici` by default) is not accepted by their policy.
 *  - `x-opencode-session`: a stable session id per conversation, used for
 *    routing and prompt caching. Requests without it are rejected with
 *    `400 MissingSessionID`.
 */
const OPENCODE_GO_USER_AGENT = 'autonova-import/1.0';

function openCodeGoConfig(): { endpoint: string; apiKey: string; requestedModel: string } {
  const raw = envOrThrow('OPENCODE_GO_BASE_URL').trim().replace(/\/+$/, '');
  // The base URL may be configured either as a base (".../v1") or as the full
  // endpoint (".../v1/chat/completions"). Both must resolve to the same
  // endpoint — appending blindly produced a 404 on
  // ".../chat/completions/chat/completions".
  const endpoint = /\/chat\/completions$/.test(raw) ? raw : `${raw}/chat/completions`;
  const apiKey = envOrThrow('OPENCODE_GO_API_KEY');
  const requestedModel = process.env.OPENCODE_GO_MODEL?.trim() || OPENCODE_GO_DEFAULT_MODEL;
  return { endpoint, apiKey, requestedModel };
}

function openCodeGoHeaders(apiKey: string, sessionId: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${apiKey}`,
    'User-Agent': OPENCODE_GO_USER_AGENT,
    'x-opencode-session': sessionId,
  };
}

function normalizeMultilingual(input: unknown): MultiLingualString {
  const out: MultiLingualString = { en: '', de: '', ar: '' };
  if (!input || typeof input !== 'object') return out;
  const obj = input as Record<string, unknown>;
  for (const lang of MULTI_LANG) {
    const v = obj[lang];
    if (typeof v === 'string') out[lang] = v.trim();
  }
  // Translation contract: NO silent mirror. A slot the model did not fill
  // stays EMPTY and the UI shows the German behind the "original from the
  // seller" badge — mirroring German into en/ar hides the gap forever.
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

/**
 * The AI may only SUBTRACT from the candidate list, never add to it.
 *
 * `candidates` is the OWNED gallery of this ad (see image-ownership.ts) — the
 * output must be a subset of it, matched by image identity (`?rule=` variants
 * count as the same photo). An AI answer that names a URL outside the owned
 * set is data corruption, not a suggestion: it is dropped here. If the AI
 * returns nothing usable, the owned candidate list itself is the answer.
 */
function normalizeImageList(raw: unknown, candidates: string[]): string[] {
  const byId = new Map<string, string>();
  for (const u of candidates) {
    const id = imageIdentity(u);
    if (!byId.has(id)) byId.set(id, u);
  }
  const fromAi = Array.isArray(raw)
    ? raw.filter((u): u is string => typeof u === 'string' && /^https?:\/\//.test(u))
    : [];
  const ordered: string[] = [];
  const seen = new Set<string>();
  for (const u of fromAi) {
    const id = imageIdentity(u);
    const canonical = byId.get(id);
    if (!canonical || seen.has(id)) continue; // subset-only: never ADD a URL
    seen.add(id);
    ordered.push(canonical);
  }
  // If the AI did not return images, fall back to the OWNED candidate list —
  // the same policy as the sync path's MAX_IMAGES_PER_CAR.
  if (ordered.length === 0 && candidates.length > 0) {
    for (const u of candidates.slice(0, 40)) {
      const id = imageIdentity(u);
      if (seen.has(id)) continue;
      seen.add(id);
      ordered.push(u);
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
    '- NEVER translate or convert measurement units or product codes: "km" stays "km" (never "mi", never "كم"), and "PS", "kW", "ccm", "l/100km", dates like "04/2026", codes like "TSI" are IDENTICAL in `de`, `en` and `ar`. Rewriting a unit without converting the number is data corruption.',
    '',
    'Schema (return ONLY this JSON, no prose, no markdown):',
    '{',
    '  "title": { "en": "...", "de": "...", "ar": "..." },',
    '  "badge": { "en": "...", "de": "...", "ar": "..." } | null,         // optional, e.g. "Top Angebot"',
    '  "description": { "en": "...", "de": "...", "ar": "..." },',
    '  "price": "23990",                                                  // digits only, no symbols, no thousand separators',
    '  "year": "02/2022",                                                 // MM/YYYY if a month is given, else YYYY',
    '  "mileage": "98210 km",                                             // number + " km" / " km" — keep original German formatting with dot thousand separators when applicable',
    '  "imageCandidatesToUse": ["https://img.kleinanzeigen.de/..."],      // A SUBSET of the candidate list only — those candidates are already the photos OF THIS AD; keep every real car photo of this car (up to 40), skip seller avatar / logo / placeholder. NEVER invent or add a URL that is not in the candidate list.',
    '  "specs": [                                                         // 1-6 icon-style header chips (fuel, transmission, power, mileage, first reg., owners)',
    '    { "labelKey": "cars.fuel", "icon": "fa-gas-pump", "value": { "en": "Diesel", "de": "Diesel", "ar": "ديزل" } },',
    '    ...',
    '  ],',
    '  "technicalData": [                                                // one row per visible technical attribute; labelKey MUST be from this set: ' + labelKeyList,
    '    { "labelKey": "cars.tech.mileage", "value": { "en": "98.210 km", "de": "98.210 km", "ar": "98.210 km" } },   // units stay identical in every language',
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
    '- `features` mirrors the bulleted "Ausstattung" list. Include up to ~25 most-relevant items. Skip duplicates and skip entries that are just the category heading (e.g. "Sonderausstattung", "Weitere Ausstattung"). Each item should be a short phrase (3-10 words).',
    '- `price` is digits-only (e.g. "23990"). The UI adds the € suffix.',
    '- `mileage` keeps its source form and unit VERBATIM in every language ("98.210 km" stays "98.210 km" in `de`, `en` and `ar`) — units are NEVER translated or converted.',
    '- `title` should be the listing title verbatim in `de`, fully translated (not transliterated) in `en` and `ar`. Preserve brand / model / numeric codes verbatim.',
    '- `description` MUST contain the COMPLETE original German text in `de`, the COMPLETE English translation in `en`, and the COMPLETE Arabic translation in `ar`. Do NOT summarise, truncate, or omit any sentence. If the source has 5 paragraphs, your output must have 5 paragraphs in each language. Translate proper nouns only when there is a widely-accepted localised form (e.g. "Panoramadach" → "panoramic sunroof" / "سقف بانورامي").',
    '- `badge` is optional — use it only if the listing shows a clear "Top Angebot", "Premium", "Neu", or similar short marketing tag.',
    '',
    'Return ONLY the JSON object. No preamble. No code fences.',
  ].join('\n');

  const user = [
    `URL: ${input.url}`,
    '',
    'Candidate image URLs scraped from the page (pick the relevant car photos):',
    input.imageCandidates.length > 0
      ? input.imageCandidates.slice(0, 30).join('\n')
      : '(none found)',
    '',
    'Listing plain-text content (the description block may be long — translate ALL of it into `en` and `ar`, do not summarise or truncate):',
    input.listingText.slice(0, 25000),
  ].join('\n');

  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

/** Auth failures (rejected API key) fail fast — every model needs the same key. */
function isAuthErrorMessage(msg: string): boolean {
  return /\b(401|403)\b|unauthor|invalid[_ ]?api[_ ]?key|invalid_key/i.test(msg);
}

/**
 * Fallback models tried when the primary model fails with a transient error
 * (availability, region, rate limit, 5xx, timeout) — comma-separated, e.g.
 * `OPENCODE_GO_FALLBACK_MODELS=deepseek-v4.1-flash,mimo-v2.5`. Empty by
 * default: gateway-specific model names are never hardcoded.
 */
function fallbackModels(): string[] {
  return (process.env.OPENCODE_GO_FALLBACK_MODELS ?? '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);
}

export async function extractCarFromListing(
  input: ExtractInput,
  options: { sessionId?: string } = {},
): Promise<ExtractedCarFields> {
  const { endpoint, apiKey, requestedModel } = openCodeGoConfig();
  const sessionId = options.sessionId ?? randomUUID();
  // OpenCode Go model IDs are lowercase; MiMo-V2.5 is `mimo-v2.5`.
  // Set OPENCODE_GO_MODEL in `.env` to override the default. Transient
  // failures fall through to OPENCODE_GO_FALLBACK_MODELS, if any.
  const modelsToTry: string[] = [requestedModel, ...fallbackModels().filter((m) => m !== requestedModel)];

  let lastError: Error | null = null;
  for (const candidate of modelsToTry) {
    console.log(`[opencode] trying model "${candidate}" via ${endpoint}`);
    try {
      const result = await callOpenCode(endpoint, apiKey, candidate, input, 45_000, sessionId);
      if (candidate !== requestedModel) {
        console.warn(
          `[opencode] primary model "${requestedModel}" failed; "${candidate}" succeeded as fallback`,
        );
      }
      return result;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      // A rejected API key fails EVERY model the same way — retrying another
      // model on the same key cannot help. Fail fast with the fix the
      // operator must apply.
      if (isAuthErrorMessage(msg)) {
        throw new Error(
          `OpenCode Go rejected the API key — check OPENCODE_GO_API_KEY in .env ` +
            `(and the gateway in OPENCODE_GO_BASE_URL). Original error: ${msg}`,
        );
      }
      lastError = err instanceof Error ? err : new Error(msg);
      const isRegionError = /RegionError|china|opt in/i.test(msg);
      const isMissing = /404|not found/i.test(msg);
      const isTimeout = /timed out|aborted|timeout/i.test(msg);
      console.warn(`[opencode] model "${candidate}" failed: ${msg}`);
      // Only retry when the failure looks like availability / region /
      // timeout. A malformed-payload or 5xx model error should bubble up
      // immediately so the user sees a real error.
      if (!isRegionError && !isMissing && !isTimeout) {
        throw err;
      }
    }
  }
  throw lastError ?? new Error('No OpenCode Go model succeeded');
}

async function callOpenCode(
  endpoint: string,
  apiKey: string,
  model: string,
  input: ExtractInput,
  timeoutMs: number,
  sessionId: string,
): Promise<ExtractedCarFields> {
  const messages = buildPrompt(input);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: openCodeGoHeaders(apiKey, sessionId),
      body: JSON.stringify({
        model,
        messages,
        max_tokens: 16384,
        response_format: { type: 'json_object' },
        temperature: 0.1,
      }),
    });
  } catch (err) {
    clearTimeout(timeout);
    const msg = err instanceof Error ? err.message : String(err);
    if (/aborted|abort/i.test(msg)) {
      throw new Error(`OpenCode Go request timed out after ${Math.round(timeoutMs / 1000)}s`);
    }
    throw new Error(`OpenCode Go request failed: ${msg}`);
  }
  clearTimeout(timeout);

  const rawText = await response.text();
  if (!response.ok) {
    console.error('OpenCode Go non-OK response', response.status, rawText.slice(0, 500));
    throw new Error(`OpenCode Go returned ${response.status}: ${rawText.slice(0, 200)}`);
  }

  let body: ChatResponse;
  try {
    body = JSON.parse(rawText);
  } catch {
    console.error('OpenCode Go: invalid JSON body', rawText.slice(0, 500));
    throw new Error('OpenCode Go returned an invalid JSON body');
  }

  const errorMessage = extractErrorMessage(body);
  if (errorMessage) {
    throw new Error(`OpenCode Go: ${errorMessage}`);
  }

  const jsonText = extractJsonContent(body);
  if (!jsonText) {
    console.error('OpenCode Go: missing choices/content', JSON.stringify(body).slice(0, 500));
    throw new Error('OpenCode Go response did not include any message content');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    console.error('OpenCode Go: message content is not JSON', jsonText.slice(0, 500));
    throw new Error('OpenCode Go message content is not valid JSON');
  }

  return normalizeExtracted(parsed as Record<string, unknown>, input.imageCandidates);
}

export interface GermanOnlyFields {
  brand: MultiLingualString;
  model: MultiLingualString;
  title: MultiLingualString;
  description: MultiLingualString;
  price: string;
  year: string;
  mileage: string;
  specs: CarSpec[];
  technicalData: CarTechnicalData[];
  features: MultiLingualString[];
  images: string[];
}

/**
 * Translate an already-parsed (German) listing into the full multi-lingual
 * shape. Used as a best-effort second step after the deterministic parser —
 * if the OpenCode Go request fails or times out, the caller falls back to
 * using the German values verbatim.
 */
export interface TranslateOptions {
  signal?: AbortSignal;
  onStatus?: (message: string) => void;
  /** Stable OpenCode Go session id — one per import run, reused across retries. */
  sessionId?: string;
}

export async function translateFields(fields: GermanOnlyFields, options: TranslateOptions = {}): Promise<GermanOnlyFields> {
  const { signal, onStatus } = options;
  const sessionId = options.sessionId ?? randomUUID();
  // Build a compact prompt with just the German strings, asking for the
  // matching JSON with `en` and `ar` populated.
  const system = [
    'You are a senior automotive translator. The user gives you a structured',
    'listing whose multilingual fields have only `de` filled in. Output the',
    'SAME JSON shape, keeping every `de` value EXACTLY as given, and fill in',
    '`en` and `ar` with complete translations. Translate the FULL description',
    '— do not summarise or truncate. Numeric values, brand names, and model',
    'codes stay verbatim (digits unchanged). Measurement units and product',
    'codes are NEVER translated or converted: "98.210 km" stays "98.210 km"',
    'in every language ("km" is never "mi" or "كم"). If a short value has no',
    'natural translation, return it VERBATIM in `en` and `ar` instead of',
    'inventing one.',
    'Return ONLY the JSON, no preamble, no markdown.',
  ].join(' ');

  const user = JSON.stringify({
    brand: fields.brand,
    model: fields.model,
    title: fields.title,
    description: fields.description,
    specs: fields.specs,
    technicalData: fields.technicalData,
    features: fields.features,
  });

  const { endpoint, apiKey, requestedModel } = openCodeGoConfig();
  const modelsToTry: string[] = [requestedModel, ...fallbackModels().filter((m) => m !== requestedModel)];

  let lastError: Error | null = null;
  for (const candidate of modelsToTry) {
    if (signal?.aborted) throw new Error('cancelled');
    console.log(`[opencode:translate] trying model "${candidate}"`);
    onStatus?.(`trying model "${candidate}"`);
    try {
      const response = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: openCodeGoHeaders(apiKey, sessionId),
          body: JSON.stringify({
            model: candidate,
            messages: [
              { role: 'system', content: system },
              { role: 'user', content: user },
            ],
            max_tokens: 16384,
            response_format: { type: 'json_object' },
            temperature: 0.1,
          }),
        },
        // Full-description translation into two languages is a long generation;
        // keep a 150s per-request cap so the import stays bounded.
        150_000,
        signal,
      );

      const rawText = await response.text();
      if (!response.ok) {
        throw new Error(`OpenCode Go returned ${response.status}: ${rawText.slice(0, 200)}`);
      }
      const body: ChatResponse = JSON.parse(rawText);
      const errorMessage = extractErrorMessage(body);
      if (errorMessage) throw new Error(`OpenCode Go: ${errorMessage}`);
      const jsonText = extractJsonContent(body);
      if (!jsonText) throw new Error('OpenCode Go response did not include any message content');
      const usage = body.usage;
      if (usage) {
        console.log(
          `[opencode:translate] tokens in=${usage.prompt_tokens ?? 0} out=${usage.completion_tokens ?? 0}` +
            (typeof usage.cost === 'number' ? ` cost=$${usage.cost.toFixed(6)}` : '') +
            (typeof usage.opencode?.allowance === 'number' ? ` allowance=$${usage.opencode.allowance.toFixed(6)}` : ''),
        );
      }
      const parsed = JSON.parse(jsonText);
      return mergeTranslation(fields, parsed);
    } catch (err) {
      if (signal?.aborted) throw new Error('cancelled');
      const msg = err instanceof Error ? err.message : String(err);
      // A rejected API key fails EVERY model the same way — fail fast with
      // the fix the operator must apply (a dead key used to leave every car
      // German-only with nothing but a console line to explain it).
      if (isAuthErrorMessage(msg)) {
        const authError = new Error(
          `OpenCode Go rejected the API key — check OPENCODE_GO_API_KEY in .env ` +
            `(and the gateway in OPENCODE_GO_BASE_URL). Original error: ${msg}`,
        );
        console.error(`[opencode:translate] ${authError.message}`);
        throw authError;
      }
      lastError = err instanceof Error ? err : new Error(msg);
      // Transient / model-specific failures (availability, region, rate
      // limit, 5xx, timeout) fall through to the next fallback model;
      // anything else bubbles up immediately.
      const retryable = /RegionError|china|opt in|404|not found|429|rate limit|returned 5\d\d|unavailable|invalid model|unknown model|model_not_found|timed out|aborted|timeout/i.test(msg);
      console.warn(`[opencode:translate] model "${candidate}" failed: ${msg}`);
      if (!retryable) throw err;
    }
  }
  const finalError = lastError ?? new Error('No OpenCode Go model succeeded for translation');
  // Error logging (issue #14): every failure of the third-party translation
  // API must be visible in the server log — silent failures left the car
  // cards without en/ar text.
  console.error(`[opencode:translate] translation failed entirely: ${finalError.message}`);
  throw finalError;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number, externalSignal?: AbortSignal): Promise<Response> {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (externalSignal) {
    if (externalSignal.aborted) controller.abort();
    else externalSignal.addEventListener('abort', onAbort, { once: true });
  }
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', onAbort);
  }
}

function mergeTranslation(fields: GermanOnlyFields, parsed: unknown): GermanOnlyFields {
  const obj = (parsed ?? {}) as Record<string, unknown>;

  const mergeMl = (existing: MultiLingualString, raw: unknown): MultiLingualString => {
    if (typeof raw === 'string' && raw.trim()) {
      // A bare string is an English translation for the slot.
      return { ...existing, en: existing.en || raw.trim() };
    }
    if (raw && typeof raw === 'object') {
      const r = raw as Record<string, unknown>;
      return {
        // The German source is authoritative — never the model's echo of it.
        de: existing.de,
        en: typeof r.en === 'string' ? r.en.trim() : existing.en,
        ar: typeof r.ar === 'string' ? r.ar.trim() : existing.ar,
      };
    }
    return existing;
  };

  const mergeMlValue = (existing: MultiLingualString, raw: unknown): MultiLingualString => {
    if (typeof raw === 'string' && raw.trim()) {
      return { ...existing, en: raw.trim() };
    }
    return mergeMl(existing, raw);
  };

  const title = mergeMlValue(fields.title, obj.title);
  const description = mergeMlValue(fields.description, obj.description);
  const brand = mergeMlValue(fields.brand, obj.brand);
  const model = mergeMlValue(fields.model, obj.model);

  // Rows are paired back by (labelKey, de-value) via pairRows — never by
  // labelKey alone, which cross-contaminates rows sharing a key (e.g. a
  // `cars.tech.mileage` chip and a `cars.tech.mileage` technical row).
  const mergeRows = <T extends CarSpec | CarTechnicalData>(source: T[], raw: unknown): T[] => {
    const candidates = (Array.isArray(raw) ? raw : []).filter(
      (c): c is Record<string, unknown> => Boolean(c) && typeof c === 'object',
    );
    const pairs = pairRows(source as unknown as PairableRow[], candidates as unknown as PairableRow[]);
    return source.map((row, i) => {
      const cand = pairs[i] as Record<string, unknown> | undefined;
      const out = { ...row };
      if (row.value && typeof row.value === 'object') {
        out.value = mergeMl(row.value as MultiLingualString, cand?.value);
      }
      if (row.label && typeof row.label === 'object') {
        out.label = mergeMl(row.label as MultiLingualString, cand?.label);
      }
      return out;
    });
  };

  const specs: CarSpec[] = mergeRows(fields.specs, obj.specs);
  const technicalData: CarTechnicalData[] = mergeRows(fields.technicalData, obj.technicalData);

  const features: MultiLingualString[] = fields.features.map((feature, idx) => {
    if (!Array.isArray(obj.features)) return feature;
    const match = (obj.features as unknown[])[idx];
    return mergeMl(feature, match);
  });

  // Translation contract: no silent mirror. Slots the model left empty stay
  // empty — the guard classifies them as explicit `untranslated` (or fills
  // language-neutral values as `verbatim`).
  return {
    brand,
    model,
    title,
    description,
    price: fields.price,
    year: fields.year,
    mileage: fields.mileage,
    specs,
    technicalData,
    features,
    images: fields.images,
  };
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