/**
 * tests/security/login-rate-limit.test.ts — QA-owned (plan
 * `fix-security-c1-c2` §3.3 Q3), Tier 3.
 *
 * REPRODUCTION SUITE FOR NV-1 (MEDIUM — login rate limit bypassable by
 * spoofing forwarded headers) AND B3 (MEDIUM — sessions survive a
 * recovery-word password reset). Written BEFORE the fix (Mode C stage 2): the
 * suite MUST FAIL against the current code.
 *
 * WHY `vi.resetModules()` + DYNAMIC IMPORT (§2, a6 implementability
 * precision): `loginAttempts` is module-level state in
 * `src/app/api/admin/login/route.ts:10` and `vitest.config.mts:31` uses
 * `pool: 'forks'`. Every case therefore re-imports the route so it observes a
 * pristine, isolated bucket map.
 *
 * EXPECTED BEHAVIOUR IS TAKEN FROM THE PLAN (§1 D4 / §3.2 B2), NOT FROM THE
 * IMPLEMENTATION:
 *   - `getClientIP()` must prefer `cf-connecting-ip` → `x-real-ip` → the LAST
 *     `x-forwarded-for` entry → `'unknown'`. The leftmost entry is fully
 *     client-controlled and must never key a bucket.
 *   - The resolved value must be validated with `net.isIP()` BEFORE it becomes
 *     a map key, so an arbitrary header value can never create a bucket.
 *   - `loginAttempts` must carry a named-constant hard cap that evicts by
 *     `resetAt`, so the map cannot grow without bound.
 *   - `MAX_ATTEMPTS`, `RATE_LIMIT_WINDOW_MS` and the 429 response stay
 *     identical (§3.2 B2).
 *   - §3.2 B3 — the recovery-word reset path must call `invalidateAllSessions()`
 *     after `updateAdminPassword(recoveryPassword)` and before returning,
 *     matching `password/route.ts:31`.
 *
 * ASSUMPTION MADE EXPLICIT FOR THE WORKER: test (b2) and test (c) encode B2's
 * mandated design — a non-IP value collapses to the single `'unknown'` fallback
 * bucket, and the hard cap is any value below `DISTINCT_KEYS`. A per-process
 * rate-limit bucket cap for a single-dealer admin panel is realistically
 * <= 1000; `DISTINCT_KEYS` is 2000 to leave margin.
 */
import net from 'node:net';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const REPO_ROOT = process.cwd();
const LOGIN_ROUTE_SOURCE = path.join(REPO_ROOT, 'src', 'app', 'api', 'admin', 'login', 'route.ts');

// `src/app/api/admin/login/route.ts:8` — locked by §3.2 B2 ("MAX_ATTEMPTS …
// stay identical"), so the suite may rely on it without re-deriving it.
const MAX_ATTEMPTS = 5;

// Any hard cap below this bound must evict, otherwise the map is unbounded.
const DISTINCT_KEYS = 2000;

const SPOOFED_PREFIX = '1.1.1.1';
const REAL_PEER = '2.2.2.2';
const SPOOFED_NON_IP = 'not-an-ip-$(id)';

// The DB edge is faked: `getAdminSettings()` reads/writes `data/admin.json`
// and `createSession()` writes `data/sessions.json`; neither may be touched.
vi.mock('@/lib/admin/admin_auth', () => ({
  getAdminSettings: vi.fn(async () => ({
    passwordHash: 'qa-salt:qa-hash',
    updatedAt: '2026-12-06T00:00:00.000Z',
  })),
  verifyPassword: vi.fn(async () => false),
  updateAdminPassword: vi.fn(async () => true),
  validatePasswordStrength: vi.fn(() => ({ valid: true })),
  hashPassword: vi.fn(async () => 'qa-salt:qa-hash'),
}));

vi.mock('@/lib/admin/sessions', () => ({
  createSession: vi.fn(async () => 'qa-raw-token.qa-signature'),
  validateSession: vi.fn(async () => false),
  invalidateSession: vi.fn(async () => undefined),
  invalidateAllSessions: vi.fn(async () => undefined),
}));

type LoginRoute = { POST: (request: Request) => Promise<Response> };

async function loadLoginRoute(): Promise<LoginRoute> {
  vi.resetModules();
  return (await import('@/app/api/admin/login/route')) as LoginRoute;
}

const loginAttempt = (route: LoginRoute, headers: Record<string, string>): Promise<Response> =>
  route.POST(
    new Request('http://localhost/api/admin/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify({ password: 'qa-wrong-password' }),
    }),
  );

const distinctIp = (index: number): string =>
  `10.${Math.floor(index / 65536) % 256}.${Math.floor(index / 256) % 256}.${index % 256}`;

interface MapObserver {
  readonly maps: Set<Map<unknown, unknown>>;
  restore(): void;
}

/**
 * Records every `Map` instance that receives a `set()` while the block runs.
 * `loginAttempts` is module-private, so this is the only way to observe its
 * keys and size from the outside without touching production code.
 */
function observeMapSets(): MapObserver {
  const originalSet = Map.prototype.set;
  const maps = new Set<Map<unknown, unknown>>();

  const patched = function (this: Map<unknown, unknown>, key: unknown, value: unknown) {
    maps.add(this);
    return originalSet.call(this, key, value);
  };
  Map.prototype.set = patched as typeof Map.prototype.set;

  return {
    maps,
    restore: () => {
      Map.prototype.set = originalSet;
    },
  };
}

let warnSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  // Keep the recovery branch inert so every attempt is a plain failed login.
  delete process.env.ADMIN_RESET_WORD;
  delete process.env.ADMIN_RESET_PASSWORD;
  warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  warnSpy.mockRestore();
});

describe('Q3 / NV-1 — getClientIP must not trust the client-controlled leftmost entry', () => {
  it('(a) "X-Forwarded-For: 1.1.1.1, 2.2.2.2" must not key the bucket on 1.1.1.1', async () => {
    const route = await loadLoginRoute();

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      const response = await loginAttempt(route, {
        'x-forwarded-for': `${SPOOFED_PREFIX}, ${REAL_PEER}`,
      });
      expect(response.status).toBe(401);
    }

    // The attacker now drops the spoofed prefix. If the bucket was keyed on
    // the leftmost entry, this probe shares the exhausted bucket and is
    // rate-limited — which is exactly the bypass.
    const probe = await loginAttempt(route, { 'x-forwarded-for': SPOOFED_PREFIX });

    expect(
      probe.status,
      'the bucket must be keyed on the last forwarded entry (2.2.2.2), not on 1.1.1.1',
    ).toBe(401);
  });
});

describe('Q3 / NV-1 — a non-IP header value must never become a bucket key', () => {
  it('(b1) the recorded bucket key is a valid IP or the documented fallback, never the raw header', async () => {
    const route = await loadLoginRoute();

    const response = await loginAttempt(route, { 'x-forwarded-for': SPOOFED_NON_IP });
    expect(response.status).toBe(401);

    const logged = String(warnSpy.mock.calls.at(-1)?.[0] ?? '');
    const match = /from IP=(\S+) at/.exec(logged);

    expect(match, `expected a "[ADMIN] Failed login attempt from IP=…" line, got: ${logged}`).not.toBeNull();
    const bucketKey = match![1];

    expect(bucketKey).not.toBe(SPOOFED_NON_IP);
    expect(
      net.isIP(bucketKey) !== 0 || bucketKey === 'unknown',
      `bucket key "${bucketKey}" is neither a valid IP nor the 'unknown' fallback`,
    ).toBe(true);
  });

  it('(b2) two distinct non-IP header values collapse into one fallback bucket', async () => {
    const route = await loadLoginRoute();

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      const response = await loginAttempt(route, { 'x-forwarded-for': 'bogus-value-a' });
      expect(response.status).toBe(401);
    }

    // If each arbitrary header value created its own bucket, this probe would
    // be a fresh 401. A shared fallback bucket means it is already exhausted.
    const probe = await loginAttempt(route, { 'x-forwarded-for': 'bogus-value-b' });

    expect(
      probe.status,
      "a non-IP header must not mint a bucket — both values must collapse to 'unknown'",
    ).toBe(429);
  });
});

describe('Q3 / NV-1 — the loginAttempts map must stay bounded', () => {
  it('(c) the bucket map is capped under many distinct keys', async () => {
    const route = await loadLoginRoute();
    const observer = observeMapSets();

    try {
      for (let index = 0; index < DISTINCT_KEYS; index += 1) {
        await loginAttempt(route, { 'x-forwarded-for': distinctIp(index) });
      }
    } finally {
      observer.restore();
    }

    // Anti-vacuity: the instrumentation really captured at least one Map.
    expect(observer.maps.size).toBeGreaterThan(0);

    const largest = [...observer.maps].reduce((a, b) => (b.size > a.size ? b : a));

    expect(
      largest.size,
      `no eviction happened: ${DISTINCT_KEYS} distinct keys produced a map of size ${largest.size}`,
    ).toBeLessThan(DISTINCT_KEYS);
  });
});

describe('Q3 / B3 — sessions must not survive a recovery-word password reset', () => {
  it('(d) the recovery branch calls invalidateAllSessions() before returning', () => {
    const source = readFileSync(LOGIN_ROUTE_SOURCE, 'utf-8');

    const startAnchor = 'timingSafeCompare(password, recoveryWord)';
    const endAnchor = 'const settings = await getAdminSettings()';

    const start = source.indexOf(startAnchor);
    const end = source.indexOf(endAnchor, start);

    // Anti-vacuity: both anchors must exist, otherwise the slice below would be
    // empty and the containment assertion would pass for free.
    expect(start, 'recovery-branch anchor must exist in login/route.ts').toBeGreaterThan(-1);
    expect(end, 'post-recovery anchor must exist in login/route.ts').toBeGreaterThan(start);

    const recoveryBranch = source.slice(start, end);

    // The reset itself must stay — the fix adds invalidation, it does not
    // replace the reset.
    expect(recoveryBranch).toContain('updateAdminPassword(recoveryPassword)');
    expect(recoveryBranch).toContain('invalidateAllSessions(');
  });
});
