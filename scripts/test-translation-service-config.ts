/**
 * scripts/test-translation-service-config.ts — QA gate tests for branch
 * `fix/translation-service-config` (commits aeec05f + f3747b5). No framework,
 * no dependencies (same convention as scripts/test-translation-fill.ts):
 *
 *   node scripts/test-translation-service-config.ts
 *
 * What the work package demands and what each block proves (expectations are
 * derived from the acceptance criteria R1–R8, NOT from the implementation):
 *
 *  [1] R1  config precedence: TRANSLATION_* overrides OPENCODE_GO_* per pair;
 *          legacy fallback; a missing pair errors naming BOTH variable names.
 *  [2] R5  default model is mimo-v2.6-flash (mimo-v2.5 retired upstream);
 *          fallback-model list parsing.
 *  [3] R3  Xiaomi key/cluster coherence matrix — fail fast BEFORE any call:
 *          sk-+token-plan → error; sk-+api.xiaomimimo.com → ok; tp-/ttp-+
 *          token-plan → ok; tp-/ttp-+api host → error; non-Xiaomi host +
 *          arbitrary key → no shape rules.
 *  [4] R4  error classification seam (classifyGatewayFailure): 401/403 fail
 *          fast + Xiaomi guidance; 402 "top up pay-as-you-go balance", never
 *          retried; timeout/404/5xx retryable per retryProfile (extract vs
 *          translate) — the historical per-call-site sets.
 *  [5] R4  translate path end-to-end with a fake gateway (fake env objects +
 *          stubbed fetch): 401/402 fail fast with NO fallback loop and no
 *          secret in any message/log; 500 and timeout → fallback model
 *          attempted; total failure surfaces the classified error.
 *  [6] R4  extract path end-to-end per its historical profile: 500 is NOT
 *          retried, timeouts and 404 are.
 *  [7] R6  request shaping: x-opencode-session ONLY for opencode.ai hosts,
 *          non-generic User-Agent always.
 *  [8] R3  coherence fail-fast happens before ANY network call (0 fetches).
 *  [9] —   translation-fill coverage (user symptom): with the `translate`
 *          test seam of translateCarFields, description / specs value+label /
 *          technicalData value+label / features / brand / model EN+AR empty
 *          slots are filled, and translationFailed/untranslated behave as the
 *          translation contract specifies on partial and failed rounds.
 *  [10] R2 dynamic: no "OpenCode Go" wording and no key value in any
 *          operator-facing message or captured log line.
 *
 * Cycle 2 (candidate 303b3a5, repair of the cycle-1 FS1 failure + SecOps MUST):
 *  [11] FS1  transport failures on the translate path are classified and
 *          timeout-shaped ones retry against fallback models (base 0915994
 *          fidelity: only timeout/abort-shaped transport errors were retried);
 *          external abort still surfaces "cancelled"; the surfaced error is
 *          classified and neutral (host + env var names, no raw transport text).
 *  [12] FS2  gateway-derived text is redacted at source: key-shaped echoes
 *          (sk-/tp-/ttp-…) and long opaque tokens surface as *** in classified
 *          messages, detail, and EVERY captured log line on both call paths;
 *          env-var NAMES in the guidance stay intact.
 *  [13] S1   https endpoints enforced (http allowed only for
 *          localhost/127.0.0.1/[::1]); ports cannot slip the Xiaomi coherence
 *          check (api.xiaomimimo.com:8443).
 *  [14] S2   tp-/ttp- key on a xiaomimimo host emits the Token Plan ToS
 *          warning (console.warn, never a hard fail).
 *
 * Secrets: NEVER reads .env. All configuration is process-scoped fake values
 * (the ambient env of TRANSLATION_* / OPENCODE_GO_* is scrubbed first).
 */

import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// ─── alias hook: `@/x` → `<repo>/src/x[.ts]` ─────────────────────────────────
// `module.registerHooks` is Node >= 22.15 (the same runtime that executes the
// repo's other dependency-free test scripts); the pinned @types/node@20 does
// not know it, hence the narrow structural cast.
type ResolveHook = (
  specifier: string,
  context: { parentURL?: string },
  nextResolve: (s: string, c: unknown) => unknown,
) => unknown;
const nodeModule = (await import('node:module')) as unknown as {
  registerHooks: (hooks: { resolve: ResolveHook }) => void;
};
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
nodeModule.registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('@/')) {
      const base = path.join(SRC, specifier.slice(2));
      for (const cand of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')]) {
        if (existsSync(cand) && statSync(cand).isFile()) {
          return { url: pathToFileURL(cand).href, shortCircuit: true };
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const svc = await import('../src/lib/translation-service.ts');
const {
  resolveTranslationConfig,
  classifyGatewayFailure,
  translateFields,
  extractCarFromListing,
  TranslationConfigError,
  TranslationServiceError,
} = svc;
type TranslationEnv = import('../src/lib/translation-service.ts').TranslationEnv;
type GermanOnlyFields = import('../src/lib/translation-service.ts').GermanOnlyFields;
type TranslateOptions = import('../src/lib/translation-service.ts').TranslateOptions;
type MultiLingualString = import('../src/types/index.ts').MultiLingualString;
type Car = import('../src/types/index.ts').Car;
const { translateCarFields } = await import('../src/lib/translate-car.ts');

let passed = 0;
let failed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed += 1;
    console.log(`  ✔ ${name}`);
  } else {
    failed += 1;
    console.log(`  ✘ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

/** Error messages must never be scanned blindly — keep detail bounded. */
function brief(v: unknown, max = 160): string {
  const s = v instanceof Error ? v.message : String(v);
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

function asError(e: unknown): Error {
  return e instanceof Error ? e : new Error(String(e));
}

// ─── secret blackout: scrub ambient translation config, use fakes only ───────
const FAKE_KEY_MARKER = 'FAKE-QA-KEY-0001';
const FAKE_PAG_KEY = `sk-${FAKE_KEY_MARKER}`;
const FAKE_OTHER_KEY = `random-key-${FAKE_KEY_MARKER}`;
for (const k of Object.keys(process.env)) {
  if (/^(OPENCODE_GO|TRANSLATION)_/.test(k)) delete process.env[k];
}
/** Process-scoped fake config for the end-to-end blocks (never .env). */
function setEnv(vars: Record<string, string | undefined>): void {
  for (const k of Object.keys(process.env)) {
    if (/^(OPENCODE_GO|TRANSLATION)_/.test(k)) delete process.env[k];
  }
  for (const [k, v] of Object.entries(vars)) {
    if (v !== undefined) process.env[k] = v;
  }
}

// ─── fake gateway: stub global fetch, record every request ──────────────────
interface Recorded {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: Record<string, unknown> | undefined;
}
type FetchHandler = (rec: Recorded, index: number) => Promise<Response> | Response;

function stubFetch(handler: FetchHandler): Recorded[] {
  const recorded: Recorded[] = [];
  (globalThis as { fetch: unknown }).fetch = (url: unknown, init?: { method?: string; headers?: Record<string, string>; body?: string }) => {
    const rec: Recorded = {
      url: String(url),
      method: init?.method ?? 'GET',
      headers: { ...(init?.headers ?? {}) },
      body: init?.body ? (JSON.parse(init.body) as Record<string, unknown>) : undefined,
    };
    recorded.push(rec);
    return (async () => handler(rec, recorded.length - 1))();
  };
  return recorded;
}

function jsonRes(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** A transport-level timeout, as fetch rejects it when its signal aborts. */
class FakeAbort extends Error {
  constructor() {
    super('This operation was aborted');
    this.name = 'AbortError';
  }
}

/** Collects console lines while `fn` runs — for the R2/no-secret scan. */
async function captureConsole<T>(fn: () => Promise<T>): Promise<{ result: T; lines: string[]; errors: string[]; warns: string[] }> {
  const lines: string[] = [];
  const errors: string[] = [];
  const warns: string[] = [];
  const orig = { log: console.log, warn: console.warn, error: console.error };
  console.log = (...a: unknown[]) => { lines.push(a.map(String).join(' ')); };
  console.warn = (...a: unknown[]) => { const s = a.map(String).join(' '); warns.push(s); lines.push(s); };
  console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
  try {
    const result = await fn();
    return { result, lines, errors, warns };
  } finally {
    Object.assign(console, orig);
  }
}

const allCaptured: string[] = [];
function rememberCaptured(...groups: Array<{ lines: string[]; errors: string[] }>): void {
  for (const g of groups) allCaptured.push(...g.lines, ...g.errors);
}

// ═════════════════════════════════════════════════════════════════════════════
console.log('\n[1] R1 — resolveTranslationConfig: precedence, legacy fallback, missing-pair errors');
{
  // Primary wins over legacy for EVERY pair when both are set.
  const env: TranslationEnv = {
    TRANSLATION_BASE_URL: 'https://primary.example.com/v1',
    TRANSLATION_API_KEY: 'primary-key',
    TRANSLATION_MODEL: 'primary-model',
    TRANSLATION_FALLBACK_MODELS: 'pfb1, pfb2',
    OPENCODE_GO_BASE_URL: 'https://legacy.example.com/v1',
    OPENCODE_GO_API_KEY: 'legacy-key',
    OPENCODE_GO_MODEL: 'legacy-model',
    OPENCODE_GO_FALLBACK_MODELS: 'lfb1',
  };
  const cfg = resolveTranslationConfig(env);
  check('TRANSLATION_BASE_URL wins', cfg.endpoint === 'https://primary.example.com/v1/chat/completions' && cfg.host === 'primary.example.com', cfg.endpoint);
  check('TRANSLATION_API_KEY wins', cfg.apiKey === 'primary-key');
  check('TRANSLATION_MODEL wins', cfg.requestedModel === 'primary-model');
  check('TRANSLATION_FALLBACK_MODELS wins', cfg.fallbackModels.join(',') === 'pfb1,pfb2', cfg.fallbackModels.join(','));

  // Legacy values are honoured when the primary name is missing (pair by pair).
  const legacy: TranslationEnv = {
    OPENCODE_GO_BASE_URL: 'https://legacy.example.com/v1',
    OPENCODE_GO_API_KEY: 'legacy-key',
    OPENCODE_GO_MODEL: 'legacy-model',
    OPENCODE_GO_FALLBACK_MODELS: 'lfb1,lfb2',
  };
  const lcfg = resolveTranslationConfig(legacy);
  check('legacy OPENCODE_GO_* fallback works', lcfg.host === 'legacy.example.com' && lcfg.apiKey === 'legacy-key' && lcfg.requestedModel === 'legacy-model');
  check('legacy fallback list parsed', lcfg.fallbackModels.join(',') === 'lfb1,lfb2');

  // Precedence is per PAIR: one pair primary, another legacy → both resolve.
  const mixed: TranslationEnv = {
    TRANSLATION_MODEL: 'primary-model',
    OPENCODE_GO_BASE_URL: 'https://legacy.example.com/v1',
    OPENCODE_GO_API_KEY: 'legacy-key',
    OPENCODE_GO_FALLBACK_MODELS: 'lfb1',
  };
  const mcfg = resolveTranslationConfig(mixed);
  check('per-pair precedence (model primary, base/key legacy)', mcfg.requestedModel === 'primary-model' && mcfg.host === 'legacy.example.com' && mcfg.fallbackModels.join(',') === 'lfb1');

  // Whitespace-only counts as unset (boundary of "missing").
  const blank: TranslationEnv = {
    TRANSLATION_BASE_URL: '   ',
    TRANSLATION_API_KEY: 'primary-key',
    OPENCODE_GO_BASE_URL: 'https://legacy.example.com/v1',
  };
  check('whitespace-only primary falls back to legacy', resolveTranslationConfig(blank).host === 'legacy.example.com');

  // Missing pair → the error names BOTH variable names (R1).
  let err1: unknown;
  try { resolveTranslationConfig({ TRANSLATION_API_KEY: 'k' }); } catch (e) { err1 = e; }
  const msg1 = err1 instanceof Error ? err1.message : '';
  check('missing endpoint pair → error names BOTH var names',
    err1 instanceof TranslationConfigError && err1.kind === 'missing_env' &&
    msg1.includes('TRANSLATION_BASE_URL') && msg1.includes('OPENCODE_GO_BASE_URL'),
    brief(err1));

  let err2: unknown;
  try { resolveTranslationConfig({ TRANSLATION_BASE_URL: 'https://x.example.com/v1' }); } catch (e) { err2 = e; }
  const msg2 = err2 instanceof Error ? err2.message : '';
  check('missing key pair → error names BOTH var names',
    err2 instanceof TranslationConfigError && err2.kind === 'missing_env' &&
    msg2.includes('TRANSLATION_API_KEY') && msg2.includes('OPENCODE_GO_API_KEY'),
    brief(err2));

  // Endpoint normalisation (documented contract): base OR full endpoint, never
  // ".../chat/completions/chat/completions" (historical 404 bug).
  const base = resolveTranslationConfig({ TRANSLATION_BASE_URL: 'https://a.example.com/v1/', TRANSLATION_API_KEY: 'k' });
  const full = resolveTranslationConfig({ TRANSLATION_BASE_URL: 'https://a.example.com/v1/chat/completions', TRANSLATION_API_KEY: 'k' });
  check('base URL normalised to the endpoint', base.endpoint === 'https://a.example.com/v1/chat/completions', base.endpoint);
  check('full endpoint is not appended twice', full.endpoint === 'https://a.example.com/v1/chat/completions', full.endpoint);

  let err3: unknown;
  try { resolveTranslationConfig({ TRANSLATION_BASE_URL: '::not a url::', TRANSLATION_API_KEY: 'k' }); } catch (e) { err3 = e; }
  check('invalid URL → invalid_env naming the var pair',
    err3 instanceof TranslationConfigError && err3.kind === 'invalid_env' &&
    String((err3 as Error).message).includes('TRANSLATION_BASE_URL') && String((err3 as Error).message).includes('OPENCODE_GO_BASE_URL'),
    brief(err3));
}

console.log('\n[2] R5 — default model is mimo-v2.6-flash (mimo-v2.5 retired 2026-10-21)');
{
  const cfg = resolveTranslationConfig({ TRANSLATION_BASE_URL: 'https://a.example.com/v1', TRANSLATION_API_KEY: 'k' });
  check('default requestedModel is mimo-v2.6-flash', cfg.requestedModel === 'mimo-v2.6-flash', cfg.requestedModel);
  check('retired mimo-v2.5 is not the default', !cfg.requestedModel.startsWith('mimo-v2.5'));
  check('no fallback models by default', cfg.fallbackModels.length === 0, JSON.stringify(cfg.fallbackModels));
  const over = resolveTranslationConfig({
    TRANSLATION_BASE_URL: 'https://a.example.com/v1',
    TRANSLATION_API_KEY: 'k',
    TRANSLATION_MODEL: 'explicit-model',
    TRANSLATION_FALLBACK_MODELS: ' fb-a , fb-b ,, fb-c ',
  });
  check('explicit model overrides the default', over.requestedModel === 'explicit-model');
  check('fallback list trimmed/deduped of blanks', over.fallbackModels.join(',') === 'fb-a,fb-b,fb-c', over.fallbackModels.join(','));
}

console.log('\n[3] R3 — Xiaomi key/cluster coherence matrix (fail fast, actionable text)');
{
  const at = (base: string, key: string) => ({ TRANSLATION_BASE_URL: base, TRANSLATION_API_KEY: key });
  const expectError = (env: TranslationEnv, label: string) => {
    try {
      resolveTranslationConfig(env);
      check(label, false, 'expected TranslationConfigError, none thrown');
      return undefined;
    } catch (e) {
      const ok = e instanceof TranslationConfigError && e.kind === 'key_cluster_mismatch';
      check(label, ok, brief(e));
      return e instanceof Error ? e : undefined;
    }
  };

  const e1 = expectError(at('https://token-plan-ams.xiaomimimo.com/v1', 'sk-something'), 'sk- key + token-plan cluster → error');
  check('sk+/token-plan error is actionable (names the correct pairing)',
    Boolean(e1) && e1!.message.includes('api.xiaomimimo.com') && e1!.message.includes('token-plan-'), brief(e1));
  check('sk+/token-plan error names the env vars to fix',
    Boolean(e1) && e1!.message.includes('TRANSLATION_API_KEY') && e1!.message.includes('OPENCODE_GO_API_KEY') &&
    e1!.message.includes('TRANSLATION_BASE_URL') && e1!.message.includes('OPENCODE_GO_BASE_URL'), brief(e1));

  const e2 = expectError(at('https://token-plan-cn.xiaomimimo.com/v1', 'sk-something'), 'sk- key + token-plan-cn cluster → error');

  const e3 = expectError(at('https://api.xiaomimimo.com/v1', 'tp-something'), 'tp- key + api.xiaomimimo.com → error');
  check('tp+/api host error is the mirror case (names both cluster classes)',
    Boolean(e3) && e3!.message.includes('token-plan-') && e3!.message.includes('api.xiaomimimo.com'), brief(e3));
  expectError(at('https://api.xiaomimimo.com/v1', 'ttp-something'), 'ttp- key + api.xiaomimimo.com → error');

  // The coherent pairs resolve without error.
  try {
    resolveTranslationConfig(at('https://api.xiaomimimo.com/v1', 'sk-something'));
    check('sk- key + api.xiaomimimo.com → ok', true);
  } catch (e) { check('sk- key + api.xiaomimimo.com → ok', false, brief(e)); }
  try {
    resolveTranslationConfig(at('https://token-plan-sgp.xiaomimimo.com/v1', 'tp-something'));
    check('tp- key + token-plan-sgp cluster → ok', true);
  } catch (e) { check('tp- key + token-plan-sgp cluster → ok', false, brief(e)); }
  try {
    resolveTranslationConfig(at('https://token-plan-sgp.xiaomimimo.com/v1', 'ttp-something'));
    check('ttp- key + token-plan-sgp cluster → ok', true);
  } catch (e) { check('ttp- key + token-plan-sgp cluster → ok', false, brief(e)); }

  // NO shape rules for other providers (R3).
  try {
    resolveTranslationConfig(at('https://gateway.example.com/v1', 'sk-something'));
    check('non-Xiaomi host + sk- key → no shape error', true);
  } catch (e) { check('non-Xiaomi host + sk- key → no shape error', false, brief(e)); }
  try {
    resolveTranslationConfig(at('https://gateway.example.com/v1', 'tp-something'));
    check('non-Xiaomi host + tp- key → no shape error', true);
  } catch (e) { check('non-Xiaomi host + tp- key → no shape error', false, brief(e)); }
  try {
    resolveTranslationConfig(at('https://api.openai.com/v1', 'arbitrary-key'));
    check('other provider + arbitrary key → no shape error', true);
  } catch (e) { check('other provider + arbitrary key → no shape error', false, brief(e)); }
}

console.log('\n[4] R4 — classifyGatewayFailure matrix (pure seam, per retryProfile)');
{
  const HOST = 'api.xiaomimimo.com';
  const c = (input: Parameters<typeof classifyGatewayFailure>[0]) => classifyGatewayFailure(input);

  const a401 = c({ status: 401, body: '{"error":{"message":"Invalid API Key"}}', host: HOST });
  check('401 → auth, fail fast', a401.kind === 'auth' && a401.failFast === true);
  check('401 on Xiaomi host carries the key/cluster guidance',
    a401.message.includes('sk-') && a401.message.includes('token-plan-') && a401.message.includes('api.xiaomimimo.com'), a401.message.slice(0, 120));
  check('401 message names the service, host and env vars',
    a401.message.includes('translation service') && a401.message.includes(HOST) &&
    a401.message.includes('TRANSLATION_API_KEY') && a401.message.includes('OPENCODE_GO_API_KEY'), a401.message.slice(0, 120));

  const a403 = c({ status: 403, body: '{"error":{"message":"Forbidden"}}', host: 'gateway.example.com' });
  check('403 → auth, fail fast (non-Xiaomi)', a403.kind === 'auth' && a403.failFast === true);
  check('non-Xiaomi auth error has NO Xiaomi guidance', !a403.message.includes('token-plan-'), a403.message.slice(0, 120));
  check('non-Xiaomi auth error names its host', a403.message.includes('gateway.example.com'));

  const authText = c({ body: '{"error":{"message":"invalid api key provided"}}', host: 'gateway.example.com' });
  check('auth text without status → auth, fail fast', authText.kind === 'auth' && authText.failFast === true);

  const b402 = c({ status: 402, body: '{"error":{"code":"insufficient_balance"}}', host: 'gateway.example.com' });
  check('402 → balance, fail fast', b402.kind === 'balance' && b402.failFast === true);
  check('402 message says top up the pay-as-you-go balance',
    /top up/i.test(b402.message) && b402.message.includes('pay-as-you-go') && /balance/i.test(b402.message), b402.message.slice(0, 160));
  check('402 message says it is never retried', /never retried/i.test(b402.message), b402.message.slice(0, 200));

  const bText = c({ body: '{"error":{"message":"insufficient_balance: top up"}}', host: 'gateway.example.com' });
  check('insufficient_balance text without status → balance', bText.kind === 'balance' && bText.failFast === true);

  for (const profile of ['extract', 'translate'] as const) {
    const t = c({ body: '{"error":{"message":"upstream timed out"}}', host: 'gateway.example.com', retryProfile: profile });
    check(`timeout text → retryable, NOT fail fast (${profile})`, t.kind === 'retryable' && t.failFast === false);
    const nf = c({ status: 404, body: '{"error":{"message":"model not found"}}', host: 'gateway.example.com', retryProfile: profile });
    check(`404 → retryable, NOT fail fast (${profile})`, nf.kind === 'retryable' && nf.failFast === false);
  }

  // The per-call-site difference (historical profiles, R4).
  const t500 = c({ status: 500, body: '{"error":{"message":"internal"}}', host: 'gateway.example.com', retryProfile: 'translate' });
  const e500 = c({ status: 500, body: '{"error":{"message":"internal"}}', host: 'gateway.example.com', retryProfile: 'extract' });
  check('5xx → retryable on translate profile', t500.kind === 'retryable' && t500.failFast === false);
  check('5xx → NOT retryable on extract profile (historical set)', e500.kind !== 'retryable' && e500.failFast === false, e500.kind);

  const t429 = c({ status: 429, body: '{"error":{"message":"rate limit"}}', host: 'gateway.example.com', retryProfile: 'translate' });
  const e429 = c({ status: 429, body: '{"error":{"message":"rate limit"}}', host: 'gateway.example.com', retryProfile: 'extract' });
  check('429 → retryable on translate profile', t429.kind === 'retryable');
  check('429 → NOT retryable on extract profile', e429.kind !== 'retryable', e429.kind);

  const region = c({ body: '{"error":{"message":"RegionError: china not opted in"}}', host: 'gateway.example.com', retryProfile: 'extract' });
  check('region error → retryable on extract profile', region.kind === 'retryable');

  const fatal = c({ status: 400, body: '{"error":{"message":"bad request shape"}}', host: 'gateway.example.com' });
  check('unknown 400 → fatal, NOT fail fast', fatal.kind === 'fatal' && fatal.failFast === false);
}

// ─── end-to-end with a fake gateway (fake env + stubbed fetch) ───────────────

const OK_TRANSLATION_BODY = { choices: [{ message: { content: '{}' } }] };
const OK_EXTRACT_BODY = {
  choices: [{
    message: {
      content: JSON.stringify({
        title: { en: 'T', de: 'T', ar: 'T' },
        description: { en: '', de: '', ar: '' },
        price: '', year: '', mileage: '',
        specs: [], technicalData: [], features: [],
      }),
    },
  }],
};
const MIN_FIELDS: GermanOnlyFields = {
  brand: { de: 'Volkswagen', en: '', ar: '' },
  model: { de: 'Golf', en: '', ar: '' },
  title: { de: 'VW Golf 1.5 TSI', en: '', ar: '' },
  description: { de: 'Ein gepflegtes Fahrzeug mit Sitzheizung.', en: '', ar: '' },
  price: '11100', year: '2019', mileage: '64.000 km',
  specs: [], technicalData: [], features: [], images: [],
};
const MIN_EXTRACT_INPUT = {
  url: 'https://www.kleinanzeigen.de/a/test',
  listingText: 'Testinserat',
  imageCandidates: [],
};

console.log('\n[5] R4 — translate path end-to-end: fail fast, no fallback loop on 401/402; fallback on 5xx/timeout');
{
  // t1: fake 401 from a xiaomimimo host (coherent sk- pair so config passes).
  setEnv({
    TRANSLATION_BASE_URL: 'https://api.xiaomimimo.com/v1',
    TRANSLATION_API_KEY: FAKE_PAG_KEY,
    TRANSLATION_FALLBACK_MODELS: 'alt-model',
  });
  const reqs = stubFetch(() => jsonRes(401, { error: { message: 'Invalid API Key' } }));
  let t1err: unknown;
  const t1cap = await captureConsole(async () => {
    try { await translateFields(MIN_FIELDS, { sessionId: 'qa-session' }); } catch (e) { t1err = e; }
  });
  rememberCaptured(t1cap);
  check('401 → exactly ONE request (no fallback loop)', reqs.length === 1, `calls=${reqs.length}`);
  check('401 → TranslationServiceError auth/failFast', t1err instanceof TranslationServiceError && t1err.kind === 'auth' && t1err.failFast === true, brief(t1err));
  const t1msg = t1err instanceof Error ? t1err.message : '';
  check('401 message carries Xiaomi guidance + env var names',
    t1msg.includes('api.xiaomimimo.com') && t1msg.includes('token-plan-') &&
    t1msg.includes('TRANSLATION_API_KEY') && t1msg.includes('TRANSLATION_BASE_URL'), t1msg.slice(0, 160));
  check('401 message/logs contain NO key value',
    !t1msg.includes(FAKE_KEY_MARKER) && !t1cap.lines.join(' ').includes(FAKE_KEY_MARKER) && !t1cap.errors.join(' ').includes(FAKE_KEY_MARKER));

  // t2: fake 402 (insufficient_balance) — never retried against fallbacks.
  setEnv({
    TRANSLATION_BASE_URL: 'https://gateway.example.com/v1',
    TRANSLATION_API_KEY: FAKE_OTHER_KEY,
    TRANSLATION_FALLBACK_MODELS: 'alt-model',
  });
  const reqs2 = stubFetch(() => jsonRes(402, { error: { code: 'insufficient_balance' } }));
  let t2err: unknown;
  const t2cap = await captureConsole(async () => {
    try { await translateFields(MIN_FIELDS, { sessionId: 'qa-session' }); } catch (e) { t2err = e; }
  });
  rememberCaptured(t2cap);
  check('402 → exactly ONE request (never retried)', reqs2.length === 1, `calls=${reqs2.length}`);
  check('402 → TranslationServiceError balance/failFast', t2err instanceof TranslationServiceError && t2err.kind === 'balance' && t2err.failFast === true, brief(t2err));
  const t2msg = t2err instanceof Error ? t2err.message : '';
  check('402 message: top up the pay-as-you-go balance', /top up/i.test(t2msg) && t2msg.includes('pay-as-you-go'), t2msg.slice(0, 160));
  check('402 message/logs contain NO key value', !t2msg.includes(FAKE_KEY_MARKER) && !t2cap.lines.join(' ').includes(FAKE_KEY_MARKER) && !t2cap.errors.join(' ').includes(FAKE_KEY_MARKER));

  // t3: 500 on the primary model → the fallback model is attempted and wins.
  setEnv({
    TRANSLATION_BASE_URL: 'https://gateway.example.com/v1',
    TRANSLATION_API_KEY: FAKE_OTHER_KEY,
    TRANSLATION_MODEL: 'primary-model',
    TRANSLATION_FALLBACK_MODELS: 'alt-model',
  });
  const reqs3 = stubFetch((rec, i) => (i === 0
    ? jsonRes(500, { error: { message: 'internal' } })
    : jsonRes(200, OK_TRANSLATION_BODY)));
  let t3res: GermanOnlyFields | undefined;
  const t3cap = await captureConsole(async () => { t3res = await translateFields(MIN_FIELDS, { sessionId: 'qa' }); });
  rememberCaptured(t3cap);
  check('500 on primary → fallback model attempted (2 requests)', reqs3.length === 2, `calls=${reqs3.length}`);
  check('fallback request used the fallback model name', reqs3.map((r) => r.body?.model).join(',') === 'primary-model,alt-model', reqs3.map((r) => r.body?.model).join(','));
  check('500+fallback → translation result returned', t3res !== undefined);

  // t4: timeout-SHAPED gateway response (504 "upstream timed out") → fallback.
  const reqs4 = stubFetch((rec, i) => (i === 0
    ? jsonRes(504, { error: { message: 'upstream timed out' } })
    : jsonRes(200, OK_TRANSLATION_BODY)));
  let t4res: GermanOnlyFields | undefined;
  const t4cap = await captureConsole(async () => { t4res = await translateFields(MIN_FIELDS, { sessionId: 'qa' }); });
  rememberCaptured(t4cap);
  check('timeout-shaped 504 → fallback model attempted (2 requests)', reqs4.length === 2, `calls=${reqs4.length}`);
  check('timeout-shaped 504 → translation result returned', t4res !== undefined);

  // t5: transport-level timeout (fetch rejects with an abort) → per R4 the
  // timeout retry behaviour must be preserved on the translate call site:
  // the fallback model is attempted.
  const reqs5 = stubFetch((rec, i) => {
    if (i === 0) throw new FakeAbort(); // the transport rejects: fetch's abort error
    return jsonRes(200, OK_TRANSLATION_BODY);
  });
  let t5res: GermanOnlyFields | undefined;
  let t5err: unknown;
  const t5cap = await captureConsole(async () => {
    try { t5res = await translateFields(MIN_FIELDS, { sessionId: 'qa' }); } catch (e) { t5err = e; }
  });
  rememberCaptured(t5cap);
  check('transport timeout → fallback model attempted (2 requests) [R4: preserved per call site]',
    reqs5.length === 2 && t5res !== undefined, `calls=${reqs5.length}, res=${t5res ? 'ok' : 'none'}, err=${brief(t5err)}`);

  // t6: every model fails transiently → classified error, bounded attempts.
  const reqs6 = stubFetch(() => jsonRes(500, { error: { message: 'internal' } }));
  let t6err: unknown;
  const t6cap = await captureConsole(async () => {
    try { await translateFields(MIN_FIELDS, { sessionId: 'qa' }); } catch (e) { t6err = e; }
  });
  rememberCaptured(t6cap);
  check('all models 500 → one attempt per model, then throw', reqs6.length === 2, `calls=${reqs6.length}`);
  check('exhausted retries → classified retryable error surfaced', t6err instanceof TranslationServiceError && t6err.kind === 'retryable', brief(t6err));
}

console.log('\n[6] R4 — extract path end-to-end per its historical retry profile');
{
  setEnv({
    TRANSLATION_BASE_URL: 'https://api.xiaomimimo.com/v1',
    TRANSLATION_API_KEY: FAKE_PAG_KEY,
    TRANSLATION_MODEL: 'primary-model',
    TRANSLATION_FALLBACK_MODELS: 'alt-model',
  });

  // e1: 5xx is NOT in the historical extraction retry set → single attempt.
  const reqs1 = stubFetch(() => jsonRes(500, { error: { message: 'internal' } }));
  let e1err: unknown;
  const e1cap = await captureConsole(async () => {
    try { await extractCarFromListing(MIN_EXTRACT_INPUT, { sessionId: 'qa' }); } catch (e) { e1err = e; }
  });
  rememberCaptured(e1cap);
  check('extract 500 → NO fallback (historical profile: region/404/timeout only)', reqs1.length === 1, `calls=${reqs1.length}`);
  check('extract 500 → classified fatal error', e1err instanceof TranslationServiceError && e1err.kind === 'fatal', brief(e1err));

  // e2: transport timeout IS in the extraction retry set → fallback attempted.
  const reqs2 = stubFetch((rec, i) => {
    if (i === 0) throw new FakeAbort(); // the transport rejects: fetch's abort error
    return jsonRes(200, OK_EXTRACT_BODY);
  });
  let e2res: unknown;
  const e2cap = await captureConsole(async () => { e2res = await extractCarFromListing(MIN_EXTRACT_INPUT, { sessionId: 'qa' }); });
  rememberCaptured(e2cap);
  check('extract transport timeout → fallback model attempted (2 requests)', reqs2.length === 2 && e2res !== undefined, `calls=${reqs2.length}`);

  // e3: 401 fails fast with guidance, single attempt.
  const reqs3 = stubFetch(() => jsonRes(401, { error: { message: 'Invalid API Key' } }));
  let e3err: unknown;
  const e3cap = await captureConsole(async () => {
    try { await extractCarFromListing(MIN_EXTRACT_INPUT, { sessionId: 'qa' }); } catch (e) { e3err = e; }
  });
  rememberCaptured(e3cap);
  check('extract 401 → ONE request, fail fast', reqs3.length === 1 && e3err instanceof TranslationServiceError && e3err.kind === 'auth' && e3err.failFast === true, `calls=${reqs3.length} ${brief(e3err)}`);
  const e3msg = e3err instanceof Error ? e3err.message : '';
  check('extract 401 message carries Xiaomi guidance', e3msg.includes('token-plan-') && e3msg.includes('api.xiaomimimo.com'), e3msg.slice(0, 140));
}

console.log('\n[7] R6 — request shaping: x-opencode-session only for opencode.ai; non-generic User-Agent always');
{
  // Pure seam first.
  const forHost = (base: string) => resolveTranslationConfig({ TRANSLATION_BASE_URL: base, TRANSLATION_API_KEY: 'k' }).sendSessionHeader;
  check('opencode.ai → sendSessionHeader true', forHost('https://opencode.ai/v1') === true);
  check('x.opencode.ai subdomain → sendSessionHeader true', forHost('https://api.opencode.ai/v1') === true);
  check('api.xiaomimimo.com → sendSessionHeader false', forHost('https://api.xiaomimimo.com/v1') === false);
  check('token-plan cluster → sendSessionHeader false', forHost('https://token-plan-ams.xiaomimimo.com/v1') === false);
  check('other provider → sendSessionHeader false', forHost('https://gateway.example.com/v1') === false);

  const SESSION = 'qa-session-42';
  const cases: Array<{ base: string; expectSession: boolean }> = [
    { base: 'https://opencode.ai/v1', expectSession: true },
    { base: 'https://api.xiaomimimo.com/v1', expectSession: false },
    { base: 'https://token-plan-ams.xiaomimimo.com/v1', expectSession: false },
    { base: 'https://gateway.example.com/v1', expectSession: false },
  ];
  const userAgents: string[] = [];
  for (const c of cases) {
    setEnv({ TRANSLATION_BASE_URL: c.base, TRANSLATION_API_KEY: 'k' });
    const reqs = stubFetch(() => jsonRes(200, OK_TRANSLATION_BODY));
    const cap = await captureConsole(async () => { await translateFields(MIN_FIELDS, { sessionId: SESSION }); });
    rememberCaptured(cap);
    const h = reqs[0]?.headers ?? {};
    const host = new URL(c.base).host;
    if (c.expectSession) {
      check(`x-opencode-session sent to ${host}`, h['x-opencode-session'] === SESSION, `got=${h['x-opencode-session'] ?? 'none'}`);
    } else {
      check(`x-opencode-session NOT sent to ${host}`, !('x-opencode-session' in h), `got=${h['x-opencode-session'] ?? 'none'}`);
    }
    const ua = h['User-Agent'] ?? '';
    userAgents.push(ua);
    check(`non-generic User-Agent at ${host}`, ua.trim().length > 0 && !/^undici$/i.test(ua) && !/^node/i.test(ua), `ua="${ua}"`);
  }
  check('User-Agent is stable across hosts', userAgents.length === 4 && userAgents.every((u) => u === userAgents[0]), userAgents.join(' | '));
}

console.log('\n[8] R3 — coherence fail-fast happens BEFORE any network call');
{
  setEnv({
    TRANSLATION_BASE_URL: 'https://token-plan-ams.xiaomimimo.com/v1',
    TRANSLATION_API_KEY: FAKE_PAG_KEY, // sk- key on a token-plan cluster → incoherent
    TRANSLATION_FALLBACK_MODELS: 'alt-model',
  });
  const reqs = stubFetch(() => jsonRes(200, OK_TRANSLATION_BODY));
  let err8: unknown;
  const cap8 = await captureConsole(async () => {
    try { await translateFields(MIN_FIELDS, { sessionId: 'qa' }); } catch (e) { err8 = e; }
  });
  rememberCaptured(cap8);
  check('incoherent pair → TranslationConfigError before any request', err8 instanceof TranslationConfigError && err8.kind === 'key_cluster_mismatch' && reqs.length === 0, `calls=${reqs.length} ${brief(err8)}`);
  const m8 = err8 instanceof Error ? err8.message : '';
  check('config error names env vars, never the key', m8.includes('TRANSLATION_API_KEY') && m8.includes('TRANSLATION_BASE_URL') && !m8.includes(FAKE_KEY_MARKER));
}

// ═════════════════════════════════════════════════════════════════════════════
// [9] translation-fill coverage through the real guard with the `translate`
//     test seam (user symptom: EN/AR slots must fill; partial/failed rounds
//     must be visible in translationFailed / untranslated).
// ═════════════════════════════════════════════════════════════════════════════

const DE_DESC_FILL = 'Zum Verkauf steht dieses gepflegte Fahrzeug mit Sitzheizung und Anhängerkupplung.';

function fillCar(): Car {
  return {
    id: 'qa-fill-car',
    title: 'VW Golf 1.5 TSI | NAVI | SHZ',
    brand: { de: 'Volkswagen', en: '', ar: '' },
    model: { de: 'Golf', en: '', ar: '' },
    description: { de: DE_DESC_FILL, en: '', ar: '' },
    price: '11.100 €',
    year: '2019',
    mileage: '64.000 km',
    image: '',
    specs: [
      { icon: 'fa-cogs', labelKey: 'cars.transmission', label: { de: 'Getriebe', en: '', ar: '' }, value: { de: 'Schaltgetriebe', en: '', ar: '' } },
      { icon: 'fa-horse', labelKey: 'cars.tech.power', value: { de: '136 PS', en: '', ar: '' } },
    ],
    technicalData: [{ label: { de: 'Innenausstattung', en: '', ar: '' }, value: { de: 'Alcantara', en: '', ar: '' } }],
    features: [{ de: 'Einparkhilfe', en: '', ar: '' }],
  };
}

const ml = (src: string | MultiLingualString | undefined, en: string, ar: string): MultiLingualString => ({
  de: typeof src === 'string' ? src : String(src?.de ?? ''),
  en,
  ar,
});

const fullTranslate = async (fields: GermanOnlyFields): Promise<GermanOnlyFields> => ({
  brand: ml(fields.brand, 'Volkswagen passenger cars', 'سيارات فولكس فاغن'),
  model: ml(fields.model, 'VW Golf', 'فولكس غولف'),
  title: ml(fields.title, 'HOSTILE TITLE', 'عنوان معاد'),
  description: ml(fields.description, 'This well-kept vehicle is in excellent condition and comes with many extras.', 'هذه السيارة بحالة ممتازة وتأتي مع الكثير من الإضافات والتجهيزات.'),
  price: fields.price,
  year: fields.year,
  mileage: fields.mileage,
  specs: fields.specs.map((s) => ({
    ...s,
    value: ml(s.value, 'Manual gearbox', 'علبة سرعة يدوية'),
    label: s.label ? ml(s.label, 'Gearbox', 'ناقل الحركة') : s.label,
  })),
  technicalData: fields.technicalData.map((t) => ({
    ...t,
    value: ml(t.value, 'Alcantara trim', 'تنجيد ألكانتارا'),
    label: t.label ? ml(t.label, 'Interior', 'الداخلية') : t.label,
  })),
  features: fields.features.map((f) => ml(f, 'Parking aid', 'مساعدة على الركن')),
  images: fields.images,
});

console.log('\n[9a] translateCarFields — every EN/AR empty slot is filled (full stub)');
{
  const result = await translateCarFields(fillCar(), { translate: fullTranslate });
  const car = result.car;
  check('service was called once', result.translationRan === true);
  check('description.en filled', (car.description as MultiLingualString).en === 'This well-kept vehicle is in excellent condition and comes with many extras.', JSON.stringify(car.description).slice(0, 80));
  check('description.ar filled', (car.description as MultiLingualString).ar.startsWith('هذه'));
  check('brand.en filled', (car.brand as MultiLingualString).en === 'Volkswagen passenger cars');
  check('brand.ar filled', (car.brand as MultiLingualString).ar === 'سيارات فولكس فاغن');
  check('model.en filled', (car.model as MultiLingualString).en === 'VW Golf');
  check('model.ar filled', (car.model as MultiLingualString).ar === 'فولكس غولف');
  check('specs[0].value en+ar filled', (car.specs[0].value as MultiLingualString).en === 'Manual gearbox' && (car.specs[0].value as MultiLingualString).ar === 'علبة سرعة يدوية');
  check('specs[0].label en+ar filled', (car.specs[0].label as MultiLingualString).en === 'Gearbox' && (car.specs[0].label as MultiLingualString).ar === 'ناقل الحركة');
  check('technicalData[0].value en+ar filled', (car.technicalData![0].value as MultiLingualString).en === 'Alcantara trim' && (car.technicalData![0].value as MultiLingualString).ar === 'تنجيد ألكانتارا');
  check('technicalData[0].label en+ar filled', (car.technicalData![0].label as MultiLingualString).en === 'Interior' && (car.technicalData![0].label as MultiLingualString).ar === 'الداخلية');
  check('features[0] en+ar filled', (car.features![0] as MultiLingualString).en === 'Parking aid' && (car.features![0] as MultiLingualString).ar === 'مساعدة على الركن');
  check('title untouched despite hostile stub output', car.title === 'VW Golf 1.5 TSI | NAVI | SHZ');
  check('universal spec stays verbatim (136 PS)', (car.specs[1].value as MultiLingualString).en === '136 PS' && (car.specs[1].value as MultiLingualString).ar === '136 PS');
  check('complete round → no gaps', Array.isArray(car.untranslated) && car.untranslated.length === 0, JSON.stringify(car.untranslated));
  check('complete round → translationFailed false', car.translationFailed === false && result.translationFailed === false);
}

console.log('\n[9b] translateCarFields — a PARTIAL round leaves visible gaps and marks the car');
{
  // The stub drops model/technicalData/features and echoes a German label.
  const partialTranslate = async (fields: GermanOnlyFields): Promise<GermanOnlyFields> => ({
    ...fields,
    brand: ml(fields.brand, 'Volkswagen passenger cars', 'سيارات فولكس فاغن'),
    model: ml(fields.model, '', ''), // dropped
    description: ml(fields.description, 'This well-kept vehicle is in excellent condition and comes with many extras.', 'هذه السيارة بحالة ممتازة وتأتي مع الكثير من الإضافات والتجهيزات.'),
    specs: fields.specs.map((s) => ({
      ...s,
      value: ml(s.value, '', ''), // dropped
      label: s.label ? ml(s.label, s.label.de, 'ناقل الحركة') : s.label, // en is a German echo
    })),
    technicalData: [], // dropped
    features: [], // dropped (count mismatch)
  });
  const result = await translateCarFields(fillCar(), { translate: partialTranslate });
  const car = result.car;
  const gaps = car.untranslated ?? [];
  check('partial round marks the car for repair', car.translationFailed === true && result.translationFailed === true);
  check('filled slots survive (description.en)', (car.description as MultiLingualString).en.startsWith('This well-kept'), JSON.stringify(car.description).slice(0, 60));
  check('filled slots survive (brand.ar)', (car.brand as MultiLingualString).ar === 'سيارات فولكس فاغن');
  check('dropped model → gaps model.en/model.ar', gaps.includes('model.en') && gaps.includes('model.ar'), JSON.stringify(gaps));
  check('dropped spec value → gaps specs.0.value.en/ar', gaps.includes('specs.0.value.en') && gaps.includes('specs.0.value.ar'), JSON.stringify(gaps));
  check('German-echoed label.en is REJECTED as a gap', gaps.includes('specs.0.label.en'), JSON.stringify(gaps));
  check('translated label.ar is kept (no gap)', !gaps.includes('specs.0.label.ar') && (car.specs[0].label as MultiLingualString).ar === 'ناقل الحركة');
  check('dropped technicalData → value+label gaps', gaps.includes('technicalData.0.value.en') && gaps.includes('technicalData.0.value.ar') && gaps.includes('technicalData.0.label.en') && gaps.includes('technicalData.0.label.ar'), JSON.stringify(gaps));
  check('dropped features → features.0.en/ar gaps', gaps.includes('features.0.en') && gaps.includes('features.0.ar'), JSON.stringify(gaps));
  check('universal spec never becomes a gap', !gaps.some((g) => g.startsWith('specs.1')) && (car.specs[1].value as MultiLingualString).en === '136 PS');
  check('German sources survive untouched', (car.specs[0].value as MultiLingualString).de === 'Schaltgetriebe' && (car.features![0] as MultiLingualString).de === 'Einparkhilfe');
}

console.log('\n[9c] translateCarFields — a FAILED round: logged, explicit gaps, no silent mirror');
{
  const failTranslate = async (): Promise<GermanOnlyFields> => { throw new Error('stub gateway down'); };
  const cap = await captureConsole(async () =>
    translateCarFields(fillCar(), { translate: failTranslate as unknown as typeof translateFields }),
  );
  rememberCaptured(cap);
  const result = cap.result;
  const car = result.car;
  const gaps: string[] = car.untranslated ?? [];
  check('failure is logged', cap.errors.some((e) => e.includes('translation failed')), cap.errors.join(' | ').slice(0, 120));
  check('failed round marks the car', car.translationFailed === true && result.translationFailed === true);
  const desc = car.description as MultiLingualString;
  check('description en/ar stay EMPTY — never a German mirror', desc.en === '' && desc.ar === '', JSON.stringify(desc));
  check('gaps recorded for every lexical slot',
    gaps.includes('description.en') && gaps.includes('description.ar') &&
    gaps.includes('brand.en') && gaps.includes('brand.ar') &&
    gaps.includes('model.en') && gaps.includes('model.ar') &&
    gaps.includes('specs.0.value.en') && gaps.includes('specs.0.label.en') &&
    gaps.includes('technicalData.0.value.en') && gaps.includes('technicalData.0.label.en') &&
    gaps.includes('features.0.en') && gaps.includes('features.0.ar'),
    JSON.stringify(gaps));
  check('universal value filled verbatim despite failure', (car.specs[1].value as MultiLingualString).en === '136 PS' && !gaps.some((g) => g.startsWith('specs.1')));
  check('save is never blocked — a car object is returned', car.id === 'qa-fill-car');
}

console.log('\n[11] FS1 — transport failures on the translate path: classified, retryable, base fidelity');
{
  // FS1a: timeout-shaped transport rejection → fallback model attempted
  // (base 0915994 retried raw errors matching /timed out|aborted|timeout/ on
  // this call site — expectation derived from the base revision, not the fix).
  setEnv({
    TRANSLATION_BASE_URL: 'https://gateway.example.com/v1',
    TRANSLATION_API_KEY: FAKE_OTHER_KEY,
    TRANSLATION_MODEL: 'primary-model',
    TRANSLATION_FALLBACK_MODELS: 'alt-model',
  });
  const reqs = stubFetch((rec, i) => {
    if (i === 0) throw new FakeAbort();
    return jsonRes(200, OK_TRANSLATION_BODY);
  });
  let res: GermanOnlyFields | undefined;
  const cap = await captureConsole(async () => { res = await translateFields(MIN_FIELDS, { sessionId: 'qa' }); });
  rememberCaptured(cap);
  check('transport timeout on translate → fallback model attempted (2 requests)', reqs.length === 2 && res !== undefined, `calls=${reqs.length}`);
  check('fallback request used the fallback model name', reqs.map((r) => r.body?.model).join(',') === 'primary-model,alt-model', reqs.map((r) => r.body?.model).join(','));

  // FS1b: every model times out → a classified NEUTRAL error surfaces after
  // one attempt per model.
  const reqs2 = stubFetch(() => { throw new FakeAbort(); });
  let err2: unknown;
  const cap2 = await captureConsole(async () => {
    try { await translateFields(MIN_FIELDS, { sessionId: 'qa' }); } catch (e) { err2 = e; }
  });
  rememberCaptured(cap2);
  check('all models time out → one attempt per model (2 requests)', reqs2.length === 2, `calls=${reqs2.length}`);
  const m2 = err2 instanceof Error ? err2.message : '';
  check('timeout surfaces a classified error (TranslationServiceError, retryable, not fail fast)',
    err2 instanceof TranslationServiceError && err2.kind === 'retryable' && err2.failFast === false, brief(err2));
  check('timeout message is neutral: host + env var names, no raw transport text',
    /timed out/.test(m2) && m2.includes('gateway.example.com') && m2.includes('TRANSLATION_BASE_URL') &&
    !m2.includes('This operation was aborted'), m2.slice(0, 160));

  // FS1c: external cancellation surfaces "cancelled" — never a classified
  // transport error, never a fallback attempt.
  const controller = new AbortController();
  const reqs3 = stubFetch(() => {
    controller.abort(); // the CALLER cancels while the request is in flight
    throw new FakeAbort();
  });
  let err3: unknown;
  const cap3 = await captureConsole(async () => {
    try { await translateFields(MIN_FIELDS, { sessionId: 'qa', signal: controller.signal }); } catch (e) { err3 = e; }
  });
  rememberCaptured(cap3);
  check('external abort surfaces "cancelled" (not a classified transport error)',
    err3 instanceof Error && err3.message === 'cancelled' && !(err3 instanceof TranslationServiceError), brief(err3));
  check('external abort → no fallback attempt (1 request)', reqs3.length === 1, `calls=${reqs3.length}`);

  // FS1d: base fidelity — non-timeout transport errors were NOT retried in
  // base (0915994's retryable regex matched neither "read ECONNRESET" nor
  // similar); the exported GatewayErrorKind contract classifies non-retryable
  // failures as `fatal`.
  const reqs4 = stubFetch(() => { throw new Error('read ECONNRESET'); });
  let err4: unknown;
  const cap4 = await captureConsole(async () => {
    try { await translateFields(MIN_FIELDS, { sessionId: 'qa' }); } catch (e) { err4 = e; }
  });
  rememberCaptured(cap4);
  check('non-timeout transport error → NO fallback retry (base fidelity)', reqs4.length === 1, `calls=${reqs4.length}`);
  check('non-timeout transport error surfaces classified fatal, not fail fast',
    err4 instanceof TranslationServiceError && err4.kind === 'fatal' && err4.failFast === false, brief(err4));
  const m4 = err4 instanceof Error ? err4.message : '';
  check('non-timeout transport message names host + env var and is sanitised',
    m4.includes('gateway.example.com') && m4.includes('TRANSLATION_BASE_URL') && m4.includes('read ECONNRESET'), m4.slice(0, 160));
}

console.log('\n[12] FS2 — gateway-derived text redacted at source (SecOps MUST)');
{
  const ECHO_SK = 'sk-abcdef123456';
  const ECHO_TP = 'tp-abcdef123456';
  const ECHO_TTP = 'ttp-abcdef123456';
  const ECHO_OPAQUE = 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5'; // 30-char opaque token

  const a = classifyGatewayFailure({ status: 401, body: `{"error":{"message":"Incorrect API key provided: ${ECHO_SK}"}}`, host: 'gateway.example.com' });
  check('sk- echo redacted to *** in detail and message', a.detail.includes('***') && a.message.includes('***'), a.detail.slice(0, 80));
  check('sk- echo value absent from detail and message', !a.detail.includes(ECHO_SK) && !a.message.includes(ECHO_SK));
  check('env-var NAMES in guidance stay intact',
    ['TRANSLATION_API_KEY', 'OPENCODE_GO_API_KEY', 'TRANSLATION_BASE_URL', 'OPENCODE_GO_BASE_URL'].every((n) => a.message.includes(n)),
    a.message.slice(0, 200));

  for (const echo of [ECHO_TP, ECHO_TTP]) {
    const r = classifyGatewayFailure({ status: 401, body: `{"error":{"message":"bad key ${echo}"}}`, host: 'gateway.example.com' });
    check(`${echo.split('-')[0]}- echo redacted to ***`, r.detail.includes('***') && !r.detail.includes(echo) && !r.message.includes(echo), r.detail.slice(0, 80));
  }

  const o = classifyGatewayFailure({ status: 500, body: `{"error":{"message":"trace ${ECHO_OPAQUE} end"}}`, host: 'gateway.example.com' });
  check('long opaque token redacted to ***', !o.detail.includes(ECHO_OPAQUE) && !o.message.includes(ECHO_OPAQUE) && o.detail.includes('***'), o.detail.slice(0, 80));

  // Both call paths end-to-end: every captured line and the thrown error clean.
  for (const path of ['translate', 'extract'] as const) {
    setEnv({ TRANSLATION_BASE_URL: 'https://api.xiaomimimo.com/v1', TRANSLATION_API_KEY: FAKE_PAG_KEY, TRANSLATION_FALLBACK_MODELS: 'alt-model' });
    const reqs = stubFetch(() => jsonRes(401, { error: { message: `Incorrect API key provided: ${ECHO_SK}` } }));
    let err: unknown;
    const cap = await captureConsole(async () => {
      try {
        if (path === 'translate') await translateFields(MIN_FIELDS, { sessionId: 'qa' });
        else await extractCarFromListing(MIN_EXTRACT_INPUT, { sessionId: 'qa' });
      } catch (e) { err = e; }
    });
    rememberCaptured(cap);
    const all = [...cap.lines, ...cap.errors, err instanceof Error ? err.message : ''].join('\n');
    check(`[${path}] echoed key never reaches messages/logs`, !all.includes(ECHO_SK));
    check(`[${path}] redaction marker *** present in operator output`, all.includes('***'));
    check(`[${path}] guidance env var names intact on the error`,
      err instanceof Error && err.message.includes('TRANSLATION_API_KEY') && err.message.includes('OPENCODE_GO_API_KEY'), brief(err));
    check(`[${path}] 401 fails fast with a single request`, reqs.length === 1 && err instanceof TranslationServiceError && err.kind === 'auth', `calls=${reqs.length}`);
  }
}

console.log('\n[13] SHOULD-1 — https enforcement (loopback exception) + port-insensitive coherence');
{
  let e1: unknown;
  try { resolveTranslationConfig({ TRANSLATION_BASE_URL: 'http://gateway.example.com/v1', TRANSLATION_API_KEY: 'k' }); } catch (e) { e1 = e; }
  check('plain http non-loopback → invalid_env', e1 instanceof TranslationConfigError && e1.kind === 'invalid_env', brief(e1));
  check('http rejection is actionable (https + env var pair named)',
    e1 instanceof Error && /https/i.test(e1.message) && e1.message.includes('TRANSLATION_BASE_URL') && e1.message.includes('OPENCODE_GO_BASE_URL'), brief(e1));

  for (const base of ['http://localhost:3001/v1', 'http://127.0.0.1/v1', 'http://[::1]:8080/v1']) {
    try {
      const cfg = resolveTranslationConfig({ TRANSLATION_BASE_URL: base, TRANSLATION_API_KEY: 'k' });
      check(`loopback http allowed: ${new URL(base).host}`, cfg.host === new URL(base).host.toLowerCase(), cfg.host);
    } catch (e) { check(`loopback http allowed: ${new URL(base).host}`, false, brief(e)); }
  }

  // A port must not slip the Xiaomi coherence check.
  let e2: unknown;
  try { resolveTranslationConfig({ TRANSLATION_BASE_URL: 'https://api.xiaomimimo.com:8443/v1', TRANSLATION_API_KEY: 'tp-something' }); } catch (e) { e2 = e; }
  check('api.xiaomimimo.com:8443 + tp- key cannot slip (key_cluster_mismatch)',
    e2 instanceof TranslationConfigError && e2.kind === 'key_cluster_mismatch', brief(e2));
  let e3: unknown;
  try { resolveTranslationConfig({ TRANSLATION_BASE_URL: 'https://token-plan-ams.xiaomimimo.com:9443/v1', TRANSLATION_API_KEY: 'sk-something' }); } catch (e) { e3 = e; }
  check('token-plan-*:9443 + sk- key cannot slip (key_cluster_mismatch)',
    e3 instanceof TranslationConfigError && e3.kind === 'key_cluster_mismatch', brief(e3));
  try {
    resolveTranslationConfig({ TRANSLATION_BASE_URL: 'https://api.xiaomimimo.com:8443/v1', TRANSLATION_API_KEY: 'sk-something' });
    check('api.xiaomimimo.com:8443 + sk- key → coherent pair, ok', true);
  } catch (e) { check('api.xiaomimimo.com:8443 + sk- key → coherent pair, ok', false, brief(e)); }

  // Host matching is port-insensitive for the session header rule too.
  check('opencode.ai:8443 → sendSessionHeader true',
    resolveTranslationConfig({ TRANSLATION_BASE_URL: 'https://opencode.ai:8443/v1', TRANSLATION_API_KEY: 'k' }).sendSessionHeader === true);
}

console.log('\n[14] SHOULD-2 — Token Plan ToS warning on xiaomimimo hosts (warn, never hard fail)');
{
  const warnsFor = (base: string, key: string): string[] => {
    const warns: string[] = [];
    const orig = console.warn;
    console.warn = (...a: unknown[]) => { warns.push(a.map(String).join(' ')); };
    try { resolveTranslationConfig({ TRANSLATION_BASE_URL: base, TRANSLATION_API_KEY: key }); } finally { console.warn = orig; }
    return warns;
  };
  const w1 = warnsFor('https://token-plan-ams.xiaomimimo.com/v1', 'tp-something');
  check('tp- key on xiaomimimo cluster → ToS warning emitted', w1.length >= 1);
  check('ToS warning never leaks the key value', w1.length >= 1 && !w1.join(' ').includes('tp-something'));
  const w2 = warnsFor('https://token-plan-cn.xiaomimimo.com/v1', 'ttp-something');
  check('ttp- key on xiaomimimo cluster → ToS warning emitted', w2.length >= 1);
  const w3 = warnsFor('https://api.xiaomimimo.com/v1', 'sk-something');
  check('sk- key on xiaomimimo → NO ToS warning', w3.length === 0);
  const w4 = warnsFor('https://gateway.example.com/v1', 'tp-something');
  check('tp- key on non-Xiaomi host → NO ToS warning', w4.length === 0);
}

console.log('\n[15] R2 dynamic — operator-facing output: neutral wording, no secrets');
{
  const joined = allCaptured.join('\n');
  check('zero "OpenCode Go" strings in captured messages/logs', !/opencode\s*go/i.test(joined));
  check('no API key value in any captured message/log', !joined.includes(FAKE_KEY_MARKER));
  check('no gateway-echoed token in any captured message/log',
    ['sk-abcdef123456', 'tp-abcdef123456', 'ttp-abcdef123456', 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5'].every((t) => !joined.includes(t)));
  check('captured output exists (the scan is meaningful)', allCaptured.length > 5, `lines=${allCaptured.length}`);
}

console.log(`\n${failed === 0 ? 'ALL TESTS PASSED' : 'TESTS FAILED'}: ${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
