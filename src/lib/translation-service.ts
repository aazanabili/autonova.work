/**
 * src/lib/translation-service.ts
 *
 * Thin, provider-neutral wrapper around an OpenAI-compatible chat-completions
 * endpoint used by the kleinanzeigen.de import flow and the admin save path
 * for DE → EN/AR translation. The route uses a deterministic parser for
 * extraction and this wrapper for translation; extractCarFromListing remains
 * available for AI-assisted extraction.
 *
 * Configuration (see .env.example). Primary names win over the legacy
 * OPENCODE_GO_* aliases, one pair at a time:
 *   TRANSLATION_BASE_URL         / OPENCODE_GO_BASE_URL         endpoint
 *   TRANSLATION_API_KEY          / OPENCODE_GO_API_KEY          bearer key
 *   TRANSLATION_MODEL            / OPENCODE_GO_MODEL            model id
 *   TRANSLATION_FALLBACK_MODELS  / OPENCODE_GO_FALLBACK_MODELS  comma list
 *
 * The endpoint is OpenAI-compatible:
 *   POST {TRANSLATION_BASE_URL}/chat/completions
 *   Authorization: Bearer ${TRANSLATION_API_KEY}
 *
 * Two identity headers:
 *   User-Agent: <our own agent name>  — a generic HTTP-library name is
 *               rejected by some gateways;
 *   x-opencode-session: <stable id>  — sent ONLY to opencode.ai gateways,
 *               which reject requests without it (400 MissingSessionID).
 *
 * TRANSLATION_BASE_URL may be set either to a base (".../v1") or to the full
 * endpoint (".../v1/chat/completions"); both are normalised to the endpoint.
 *
 * Xiaomi MiMo coherence rule (enforced before any call, Xiaomi policy):
 * pay-as-you-go keys (`sk-`) work ONLY with https://api.xiaomimimo.com/v1;
 * Token Plan keys (`tp-`/`ttp-`) work ONLY with the
 * token-plan-{cn,sgp,ams}.xiaomimimo.com clusters; the two cannot be mixed.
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
    /** Optional gateway-specific usage detail (opencode.ai allowance). */
    opencode?: { allowance?: number; list_cost?: number };
  };
}

const MULTI_LANG: Array<'en' | 'de' | 'ar'> = ['en', 'de', 'ar'];

// ---------------------------------------------------------------------------
// Configuration — pure resolution over an injected env object (QA seam).
// ---------------------------------------------------------------------------

/** Shape of `process.env`; injectable so tests need no real environment. */
export type TranslationEnv = Record<string, string | undefined>;

/** The provider-neutral variable names and their legacy aliases. */
const ENV_NAMES = {
  baseUrl: { primary: 'TRANSLATION_BASE_URL', legacy: 'OPENCODE_GO_BASE_URL' },
  apiKey: { primary: 'TRANSLATION_API_KEY', legacy: 'OPENCODE_GO_API_KEY' },
  model: { primary: 'TRANSLATION_MODEL', legacy: 'OPENCODE_GO_MODEL' },
  fallbackModels: {
    primary: 'TRANSLATION_FALLBACK_MODELS',
    legacy: 'OPENCODE_GO_FALLBACK_MODELS',
  },
} as const;

/** "check TRANSLATION_X (or the legacy OPENCODE_GO_X) in .env" */
function envHint(pair: { primary: string; legacy: string }): string {
  return `check ${pair.primary} (or the legacy ${pair.legacy}) in .env`;
}

/** mimo-v2.5* names were retired by the provider on 2026-10-21. */
const TRANSLATION_DEFAULT_MODEL = 'mimo-v2.6-flash';

/** Per-request cap for the long translate generation (bounded import time). */
const TRANSLATE_TIMEOUT_MS = 150_000;

/**
 * Every client must identify itself: a generic HTTP-library name (Node sends
 * `undici` by default) is rejected by some gateway policies.
 */
const TRANSLATION_USER_AGENT = 'autonova-import/1.0';

/** Xiaomi key/cluster rule, quoted verbatim in every relevant error. */
const XIAOMIMIMO_KEY_CLUSTER_GUIDANCE =
  'Pay-as-you-go keys (sk-) work only with https://api.xiaomimimo.com/v1; ' +
  'Token Plan keys (tp-/ttp-) work only with token-plan-{cn,sgp,ams}.xiaomimimo.com ' +
  'clusters; the two cannot be mixed (Xiaomi policy).';

export type TranslationConfigErrorKind =
  | 'missing_env'
  | 'invalid_env'
  | 'key_cluster_mismatch';

/** Configuration problem — thrown before any network call. Never contains secrets. */
export class TranslationConfigError extends Error {
  readonly kind: TranslationConfigErrorKind;
  constructor(kind: TranslationConfigErrorKind, message: string) {
    super(message);
    this.name = 'TranslationConfigError';
    this.kind = kind;
  }
}

export interface TranslationServiceConfig {
  /** Full chat-completions endpoint. */
  endpoint: string;
  /** Host of the resolved endpoint — named in every operator-facing message. */
  host: string;
  apiKey: string;
  requestedModel: string;
  fallbackModels: string[];
  /** True only for opencode.ai gateways, which require `x-opencode-session`. */
  sendSessionHeader: boolean;
}

function firstNonEmpty(...values: Array<string | undefined>): string | undefined {
  for (const v of values) {
    if (v && v.trim()) return v.trim();
  }
  return undefined;
}

/** Hostname of a `host[:port]` string — host comparisons are port-insensitive. */
function hostnameOf(host: string): string {
  return host.replace(/:\d+$/, '').toLowerCase();
}

function isXiaomimimoHost(host: string): boolean {
  const hostname = hostnameOf(host);
  return hostname === 'xiaomimimo.com' || hostname.endsWith('.xiaomimimo.com');
}

/** B8: the single documented plaintext exception — local development. */
const LOOPBACK_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Resolves the translation-service configuration from an env object.
 *
 * Precedence (R1): TRANSLATION_* wins over the legacy OPENCODE_GO_* for each
 * pair; when neither of a pair is set, the error names BOTH variable names.
 *
 * Coherence (R3): on *.xiaomimimo.com hosts the key shape must match the
 * cluster class — an `sk-` key on a `token-plan-*` cluster and a `tp-`/`ttp-`
 * key on `api.xiaomimimo.com` both fail fast before any request is made.
 * Shape rules are NOT applied to other providers. Host comparisons are
 * port-insensitive (`api.xiaomimimo.com:8443` cannot slip the check).
 *
 * Endpoint scheme (B8): https only — plain http is accepted exclusively for
 * local development against localhost / 127.0.0.1 / [::1].
 *
 * Reads only the injected env object (defaults to process.env); its single
 * side effect is the Token Plan restriction warning (console.warn) below.
 * Errors never include the key value.
 */
export function resolveTranslationConfig(env: TranslationEnv = process.env): TranslationServiceConfig {
  const rawBaseUrl = firstNonEmpty(env[ENV_NAMES.baseUrl.primary], env[ENV_NAMES.baseUrl.legacy]);
  if (!rawBaseUrl) {
    throw new TranslationConfigError(
      'missing_env',
      `translation service endpoint is not configured — set ${ENV_NAMES.baseUrl.primary} ` +
        `(or the legacy ${ENV_NAMES.baseUrl.legacy}) in .env`,
    );
  }
  const apiKey = firstNonEmpty(env[ENV_NAMES.apiKey.primary], env[ENV_NAMES.apiKey.legacy]);
  if (!apiKey) {
    throw new TranslationConfigError(
      'missing_env',
      `translation service API key is not configured — set ${ENV_NAMES.apiKey.primary} ` +
        `(or the legacy ${ENV_NAMES.apiKey.legacy}) in .env`,
    );
  }
  const requestedModel =
    firstNonEmpty(env[ENV_NAMES.model.primary], env[ENV_NAMES.model.legacy]) ??
    TRANSLATION_DEFAULT_MODEL;
  const fallbackModels = (
    firstNonEmpty(env[ENV_NAMES.fallbackModels.primary], env[ENV_NAMES.fallbackModels.legacy]) ?? ''
  )
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);

  // The base URL may be configured either as a base (".../v1") or as the full
  // endpoint (".../v1/chat/completions"). Both must resolve to the same
  // endpoint — appending blindly produced a 404 on
  // ".../chat/completions/chat/completions".
  const raw = rawBaseUrl.replace(/\/+$/, '');
  const endpoint = /\/chat\/completions$/.test(raw) ? raw : `${raw}/chat/completions`;

  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw new TranslationConfigError(
      'invalid_env',
      `translation service endpoint is not a valid URL — ${envHint(ENV_NAMES.baseUrl)}`,
    );
  }
  const host = url.host.toLowerCase();
  const hostname = url.hostname.toLowerCase();
  // B8: the API key must never travel over plaintext http. Loopback is the
  // single documented exception (local development against a stub gateway).
  if (url.protocol !== 'https:' && !LOOPBACK_HOSTNAMES.has(hostname)) {
    throw new TranslationConfigError(
      'invalid_env',
      `translation service endpoint must use https (got "${url.protocol}//${url.host}") — ` +
        `${envHint(ENV_NAMES.baseUrl)}; plain http is allowed only for local development on ` +
        `localhost / 127.0.0.1 / [::1]`,
    );
  }

  if (isXiaomimimoHost(host)) {
    const keyIsPayAsYouGo = apiKey.startsWith('sk-');
    const keyIsTokenPlan = apiKey.startsWith('tp-') || apiKey.startsWith('ttp-');
    // Port-insensitive cluster checks (SHOULD-1): "api.xiaomimimo.com:8443"
    // is still the pay-as-you-go endpoint, "token-plan-*:8443" still a
    // Token Plan cluster.
    const hostIsTokenPlanCluster = hostname.startsWith('token-plan-');
    const hostIsPayAsYouGoEndpoint = hostname === 'api.xiaomimimo.com';
    if (keyIsPayAsYouGo && hostIsTokenPlanCluster) {
      throw new TranslationConfigError(
        'key_cluster_mismatch',
        `translation service configuration mismatch: a pay-as-you-go API key (sk-…) is paired ` +
          `with the Xiaomi MiMo Token Plan cluster "${host}". ${XIAOMIMIMO_KEY_CLUSTER_GUIDANCE} ` +
          `Fix the key/endpoint pair — ${envHint(ENV_NAMES.apiKey)} and ${envHint(ENV_NAMES.baseUrl)}.`,
      );
    }
    if (keyIsTokenPlan && hostIsPayAsYouGoEndpoint) {
      throw new TranslationConfigError(
        'key_cluster_mismatch',
        `translation service configuration mismatch: a Token Plan API key (tp-/ttp-…) is paired ` +
          `with the Xiaomi MiMo pay-as-you-go endpoint "${host}". ${XIAOMIMIMO_KEY_CLUSTER_GUIDANCE} ` +
          `Fix the key/endpoint pair — ${envHint(ENV_NAMES.apiKey)} and ${envHint(ENV_NAMES.baseUrl)}.`,
      );
    }
    // SHOULD-2 (ToS consistency): even a coherent Token Plan pair is wrong
    // for this backend. Recorded coordinator decision: warn unmistakably,
    // never hard-fail. No key value is ever logged.
    if (keyIsTokenPlan) {
      console.warn(
        `translation service WARNING: a Xiaomi MiMo Token Plan key (tp-/ttp-) is in use at ${host}. ` +
          `Xiaomi restricts Token Plan keys to CODING TOOLS — this app backend must NOT use them; ` +
          `use a pay-as-you-go key (sk-) with https://api.xiaomimimo.com/v1 instead.`,
      );
    }
  }

  return {
    endpoint,
    host,
    apiKey,
    requestedModel,
    fallbackModels,
    sendSessionHeader: hostname === 'opencode.ai' || hostname.endsWith('.opencode.ai'),
  };
}

// ---------------------------------------------------------------------------
// Gateway error classification — pure (QA seam).
// ---------------------------------------------------------------------------

export type GatewayErrorKind = 'auth' | 'balance' | 'retryable' | 'fatal';

export interface GatewayFailureInput {
  /** HTTP status of the gateway response, when one was received. */
  status?: number;
  /** Raw response body text — only the gateway's own error text is extracted. */
  body?: string;
  /** Host of the resolved endpoint (never a secret) — named in the message. */
  host: string;
  /**
   * Retry semantics differ per call site: the extraction call historically
   * retries only region/404/timeout failures, the translation call also
   * retries rate limits, 5xx and unknown-model failures.
   */
  retryProfile?: 'extract' | 'translate';
}

export interface GatewayFailureClassification {
  kind: GatewayErrorKind;
  /** True when every model would fail the same way — never retry fallback models. */
  failFast: boolean;
  /** Operator-facing message: names the service, host and env vars — never the key. */
  message: string;
  /** The gateway's own error text (our secrets are never sent in bodies). */
  detail: string;
}

/** Runtime failure of the translation service — carries its classification. */
export class TranslationServiceError extends Error {
  readonly kind: GatewayErrorKind;
  readonly failFast: boolean;
  constructor(kind: GatewayErrorKind, failFast: boolean, message: string) {
    super(message);
    this.name = 'TranslationServiceError';
    this.kind = kind;
    this.failFast = failFast;
  }
}

/** Auth failures (rejected API key) fail fast — every model needs the same key. */
function isAuthErrorText(text: string): boolean {
  return /\b(401|403)\b|unauthor|invalid[_ ]?api[_ ]?key|invalid_key/i.test(text);
}

function isRetryableFailure(detail: string, status: number | undefined, profile: 'extract' | 'translate'): boolean {
  const region = /RegionError|china|opt in/i.test(detail);
  const notFound = status === 404 || /404|not found/i.test(detail);
  const timedOut = /timed out|aborted|timeout/i.test(detail);
  if (profile === 'extract') {
    // Historical extraction retry set: region / 404 / timeout only.
    return region || notFound || timedOut;
  }
  // Historical translation retry set: the above plus rate limits, 5xx and
  // model-availability failures.
  const rateLimited = status === 429 || /429|rate limit/i.test(detail);
  const serverError = (status !== undefined && status >= 500 && status <= 599) || /returned 5\d\d/i.test(detail);
  const modelMissing = /unavailable|invalid model|unknown model|model_not_found/i.test(detail);
  return region || notFound || timedOut || rateLimited || serverError || modelMissing;
}

/**
 * Sanitises untrusted gateway/transport text BEFORE it may enter an operator
 * message or a log (A11): gateway error bodies are gateway-controlled and may
 * echo presented credentials ("Incorrect API key provided: sk-…"). Redacts
 * key-shaped tokens (`sk-`/`tp-`/`ttp-` + ≥6 token chars) and long opaque
 * token-like strings to `***`, strips control characters (log injection), and
 * caps at 200 chars AFTER redaction so no partial token survives truncation.
 *
 * ONLY ever applied to gateway-derived fragments — never to our own operator
 * guidance, so env-var names like OPENCODE_GO_FALLBACK_MODELS are not redacted.
 */
function sanitizeGatewayText(text: string): string {
  let stripped = '';
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    stripped += code < 0x20 || code === 0x7f ? ' ' : ch;
  }
  return stripped
    .replace(/\b(?:sk|tp|ttp)-[A-Za-z0-9_-]{6,}/g, '***')
    .replace(/\b[A-Za-z0-9_-]{24,}\b/g, '***')
    .slice(0, 200);
}

function extractErrorDetail(body: string | undefined, status: number | undefined): string {
  if (body) {
    try {
      const parsed = JSON.parse(body) as ChatResponse;
      const message = extractErrorMessage(parsed);
      if (message) return message;
    } catch {
      // not JSON — fall through to the plain-text snippet
    }
    const snippet = body.trim().slice(0, 200);
    if (snippet) return snippet;
  }
  return status !== undefined ? `HTTP ${status}` : 'no response detail';
}

/**
 * Classifies a gateway failure into an actionable operator error.
 *
 *  - 401/403 (invalid key …) → `auth`, fail fast; on Xiaomi MiMo hosts the
 *    key-type/cluster guidance is appended;
 *  - 402 (insufficient balance) → `balance`, fail fast, never retried
 *    against fallback models;
 *  - transient failures (timeout / 404 / region / 429 / 5xx / unknown model,
 *    per `retryProfile`) → `retryable`;
 *  - everything else → `fatal`.
 *
 * Pure over its input: QA can classify fake responses with no network.
 * Messages name the translation service, the endpoint host and the env vars
 * to check — they NEVER contain the API key.
 */
export function classifyGatewayFailure(input: GatewayFailureInput): GatewayFailureClassification {
  const { status, body, host } = input;
  const profile = input.retryProfile ?? 'translate';
  const detail = extractErrorDetail(body, status);
  // Classification runs on the raw text; everything that LEAVES this function
  // is sanitised first (FS2/A11) — gateway text may echo presented credentials.
  const safe = sanitizeGatewayText(detail);
  const xiaomimimo = isXiaomimimoHost(host)
    ? ` ${XIAOMIMIMO_KEY_CLUSTER_GUIDANCE}`
    : '';

  const isAuth = status === 401 || status === 403 || isAuthErrorText(detail);
  if (isAuth) {
    return {
      kind: 'auth',
      failFast: true,
      detail: safe,
      message:
        `translation service rejected the API key at ${host} — ${envHint(ENV_NAMES.apiKey)} ` +
        `and ${envHint(ENV_NAMES.baseUrl)}.${xiaomimimo} Original error: ${safe}`,
    };
  }

  const isBalance = status === 402 || /insufficient[_ ]?balance/i.test(detail);
  if (isBalance) {
    return {
      kind: 'balance',
      failFast: true,
      detail: safe,
      message:
        `translation service account balance exhausted at ${host} — top up the pay-as-you-go ` +
        `balance before retrying; this error is never retried against fallback models. ` +
        `${envHint(ENV_NAMES.apiKey)}. Original error: ${safe}`,
    };
  }

  if (isRetryableFailure(detail, status, profile)) {
    return {
      kind: 'retryable',
      failFast: false,
      detail: safe,
      message:
        `translation service at ${host} returned a transient error (fallback models are ` +
        `tried next): ${safe} — endpoint configured via ${ENV_NAMES.baseUrl.primary} ` +
        `(legacy ${ENV_NAMES.baseUrl.legacy})`,
    };
  }

  return {
    kind: 'fatal',
    failFast: false,
    detail: safe,
    message:
      `translation service at ${host} returned an error: ${safe} — ${envHint(ENV_NAMES.baseUrl)} ` +
      `and ${envHint(ENV_NAMES.apiKey)}`,
  };
}

// ---------------------------------------------------------------------------
// Request plumbing
// ---------------------------------------------------------------------------

/**
 * Wraps a transport-level fetch rejection (timeout, DNS, reset …) into a
 * classified TranslationServiceError. Aborts/timeouts are retryable — the
 * fallback model may respond in time — and every other transport text follows
 * the call site's historical retry profile (the same regex sets that classify
 * gateway responses). Raw aborts used to escape unclassified on the translate
 * path and skip the fallback models entirely (FS1). The message is neutral and
 * sanitised (A11) and never contains the key.
 */
function transportFailure(
  err: unknown,
  config: TranslationServiceConfig,
  profile: 'extract' | 'translate',
  timeoutMs: number,
): TranslationServiceError {
  const msg = err instanceof Error ? err.message : String(err);
  const timedOut = /aborted|abort|timed out|timeout/i.test(msg);
  const retryable = timedOut || isRetryableFailure(msg, undefined, profile);
  const kind: GatewayErrorKind = retryable ? 'retryable' : 'fatal';
  if (timedOut) {
    return new TranslationServiceError(
      kind,
      false,
      `translation service request at ${config.host} timed out after ${Math.round(timeoutMs / 1000)}s — ` +
        `${envHint(ENV_NAMES.baseUrl)}`,
    );
  }
  return new TranslationServiceError(
    kind,
    false,
    `translation service request failed at ${config.host} — ${envHint(ENV_NAMES.baseUrl)}: ` +
      sanitizeGatewayText(msg),
  );
}

function translationHeaders(config: TranslationServiceConfig, sessionId: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${config.apiKey}`,
    'User-Agent': TRANSLATION_USER_AGENT,
  };
  // Only the opencode.ai gateway requires (and accepts) the session id —
  // requests without it are rejected with 400 MissingSessionID. Every other
  // gateway must not receive this gateway-specific header.
  if (config.sendSessionHeader) {
    headers['x-opencode-session'] = sessionId;
  }
  return headers;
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

/**
 * Fallback models tried when the primary model fails with a transient error
 * (availability, region, rate limit, 5xx, timeout) — comma-separated via
 * TRANSLATION_FALLBACK_MODELS (legacy OPENCODE_GO_FALLBACK_MODELS), e.g.
 * `mimo-v2.6-pro`. Empty by default: provider-specific model names are
 * never hardcoded.
 */

export async function extractCarFromListing(
  input: ExtractInput,
  options: { sessionId?: string } = {},
): Promise<ExtractedCarFields> {
  const config = resolveTranslationConfig();
  const sessionId = options.sessionId ?? randomUUID();
  const modelsToTry: string[] = [
    config.requestedModel,
    ...config.fallbackModels.filter((m) => m !== config.requestedModel),
  ];

  let lastError: Error | null = null;
  for (const candidate of modelsToTry) {
    console.log(`[translation-service] trying model "${candidate}" via ${config.endpoint}`);
    try {
      const result = await callExtract(config, candidate, input, 45_000, sessionId);
      if (candidate !== config.requestedModel) {
        console.warn(
          `[translation-service] primary model "${config.requestedModel}" failed; "${candidate}" succeeded as fallback`,
        );
      }
      return result;
    } catch (err) {
      if (!(err instanceof TranslationServiceError)) throw err;
      // A rejected API key / exhausted balance fails EVERY model the same way
      // — retrying another model cannot help. Fail fast with the fix the
      // operator must apply.
      if (err.failFast) {
        console.error(`[translation-service] ${err.message}`);
        throw err;
      }
      if (err.kind !== 'retryable') throw err;
      lastError = err;
      console.warn(`[translation-service] model "${candidate}" failed: ${err.message}`);
    }
  }
  throw (
    lastError ??
    new TranslationServiceError(
      'fatal',
      false,
      `translation service: no model succeeded via ${config.host} — ${envHint(ENV_NAMES.model)} ` +
        `and ${envHint(ENV_NAMES.fallbackModels)}`,
    )
  );
}

async function callExtract(
  config: TranslationServiceConfig,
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
    response = await fetch(config.endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: translationHeaders(config, sessionId),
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
    throw transportFailure(err, config, 'extract', timeoutMs);
  }
  clearTimeout(timeout);

  const rawText = await response.text();
  if (!response.ok) {
    console.error(`[translation-service] non-OK response from ${config.host}`, response.status, sanitizeGatewayText(rawText));
    const classification = classifyGatewayFailure({
      status: response.status,
      body: rawText,
      host: config.host,
      retryProfile: 'extract',
    });
    throw new TranslationServiceError(classification.kind, classification.failFast, classification.message);
  }

  let body: ChatResponse;
  try {
    body = JSON.parse(rawText);
  } catch {
    console.error(`[translation-service] invalid JSON body from ${config.host}`, sanitizeGatewayText(rawText));
    throw new TranslationServiceError(
      'fatal',
      false,
      `translation service at ${config.host} returned an invalid JSON body — ${envHint(ENV_NAMES.baseUrl)}`,
    );
  }

  const errorMessage = extractErrorMessage(body);
  if (errorMessage) {
    // The gateway reported its error inside a 200 body — classify it like a
    // failed response so auth/balance failures still fail fast.
    const classification = classifyGatewayFailure({
      status: response.status,
      body: rawText,
      host: config.host,
      retryProfile: 'extract',
    });
    throw new TranslationServiceError(classification.kind, classification.failFast, classification.message);
  }

  const jsonText = extractJsonContent(body);
  if (!jsonText) {
    console.error(`[translation-service] missing choices/content from ${config.host}`, sanitizeGatewayText(JSON.stringify(body)));
    throw new TranslationServiceError(
      'fatal',
      false,
      `translation service response from ${config.host} did not include any message content — ${envHint(ENV_NAMES.baseUrl)}`,
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    console.error(`[translation-service] message content is not JSON (${config.host})`, sanitizeGatewayText(jsonText));
    throw new TranslationServiceError(
      'fatal',
      false,
      `translation service message content from ${config.host} is not valid JSON — ${envHint(ENV_NAMES.baseUrl)}`,
    );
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
 * if the translation-service request fails or times out, the caller falls
 * back to using the German values verbatim.
 */
export interface TranslateOptions {
  signal?: AbortSignal;
  onStatus?: (message: string) => void;
  /** Stable translation-service session id — one per import run, reused across retries. */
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

  const config = resolveTranslationConfig();
  const modelsToTry: string[] = [
    config.requestedModel,
    ...config.fallbackModels.filter((m) => m !== config.requestedModel),
  ];

  let lastError: Error | null = null;
  for (const candidate of modelsToTry) {
    if (signal?.aborted) throw new Error('cancelled');
    console.log(`[translation-service:translate] trying model "${candidate}" via ${config.host}`);
    onStatus?.(`trying model "${candidate}"`);
    try {
      let response: Response;
      try {
        response = await fetchWithTimeout(
          config.endpoint,
          {
            method: 'POST',
            headers: translationHeaders(config, sessionId),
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
          TRANSLATE_TIMEOUT_MS,
          signal,
        );
      } catch (err) {
        // Transport-level rejection (timeout, DNS, reset …). It must become a
        // classified TranslationServiceError like the extract path's — a raw
        // abort used to escape unclassified here and skip the fallback models
        // (FS1). External cancellation stays 'cancelled'.
        if (signal?.aborted) throw new Error('cancelled');
        throw transportFailure(err, config, 'translate', TRANSLATE_TIMEOUT_MS);
      }

      const rawText = await response.text();
      if (!response.ok) {
        const classification = classifyGatewayFailure({
          status: response.status,
          body: rawText,
          host: config.host,
          retryProfile: 'translate',
        });
        throw new TranslationServiceError(classification.kind, classification.failFast, classification.message);
      }
      let body: ChatResponse;
      try {
        body = JSON.parse(rawText);
      } catch {
        console.error(`[translation-service:translate] invalid JSON body from ${config.host}`, sanitizeGatewayText(rawText));
        throw new TranslationServiceError(
          'fatal',
          false,
          `translation service at ${config.host} returned an invalid JSON body — ${envHint(ENV_NAMES.baseUrl)}`,
        );
      }
      const errorMessage = extractErrorMessage(body);
      if (errorMessage) {
        // Error reported inside a 200 body — classify like a failed response.
        const classification = classifyGatewayFailure({
          status: response.status,
          body: rawText,
          host: config.host,
          retryProfile: 'translate',
        });
        throw new TranslationServiceError(classification.kind, classification.failFast, classification.message);
      }
      const jsonText = extractJsonContent(body);
      if (!jsonText) {
        throw new TranslationServiceError(
          'fatal',
          false,
          `translation service response from ${config.host} did not include any message content — ${envHint(ENV_NAMES.baseUrl)}`,
        );
      }
      const usage = body.usage;
      if (usage) {
        console.log(
          `[translation-service:translate] tokens in=${usage.prompt_tokens ?? 0} out=${usage.completion_tokens ?? 0}` +
            (typeof usage.cost === 'number' ? ` cost=$${usage.cost.toFixed(6)}` : '') +
            (typeof usage.opencode?.allowance === 'number' ? ` allowance=$${usage.opencode.allowance.toFixed(6)}` : ''),
        );
      }
      const parsed = JSON.parse(jsonText);
      return mergeTranslation(fields, parsed);
    } catch (err) {
      if (signal?.aborted) throw new Error('cancelled');
      if (!(err instanceof TranslationServiceError)) throw err;
      // A rejected API key / exhausted balance fails EVERY model the same way
      // — fail fast with the fix the operator must apply (a dead key used to
      // leave every car German-only with nothing but a console line to
      // explain it).
      if (err.failFast) {
        console.error(`[translation-service:translate] ${err.message}`);
        throw err;
      }
      if (err.kind !== 'retryable') throw err;
      lastError = err;
      console.warn(`[translation-service:translate] model "${candidate}" failed: ${err.message}`);
    }
  }
  const finalError =
    lastError ??
    new TranslationServiceError(
      'fatal',
      false,
      `translation service: no model succeeded for translation via ${config.host} — ` +
        `${envHint(ENV_NAMES.model)} and ${envHint(ENV_NAMES.fallbackModels)}`,
    );
  // Error logging (issue #14): every failure of the third-party translation
  // API must be visible in the server log — silent failures left the car
  // cards without en/ar text.
  console.error(`[translation-service:translate] translation failed entirely: ${finalError.message}`);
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
