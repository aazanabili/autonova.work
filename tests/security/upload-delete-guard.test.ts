/**
 * tests/security/upload-delete-guard.test.ts — QA-owned (plan
 * `fix-security-c1-c2` §3.3 Q2), Tier 3.
 *
 * REPRODUCTION SUITE FOR C-2 (MEDIUM — arbitrary file deletion through the
 * unvalidated `thumbnailFilename`). Written BEFORE the fix (Mode C stage 2):
 * the suite MUST FAIL against the current code.
 *
 * WHY THIS IS A HANDLER-LEVEL FUNCTIONAL TEST AND NOT A STATIC ASSERTION
 * (§3.3 Q2, a6 Round 2): the vulnerability is an ORDERING and COVERAGE defect,
 * not a textual one. `src/app/api/admin/upload/route.ts` currently
 *   - validates only `carId` and `filename` (`:83`) and never `thumbnailFilename`;
 *   - applies `path.resolve` containment to `filePath` only (`:90-94`), while
 *     the unlink for the thumbnail is built from the raw `carDir` (`:101-105`);
 *   - enforces no `.webp` extension rule at all, so `car.json` is deletable;
 *   - assumes `filename` is a string, so a non-string input throws inside the
 *     try block and degrades to 500 instead of 400.
 * A regex over the source cannot prove any of that. The route is therefore
 * EXECUTED, and the assertion is behavioural: HTTP 400 AND zero `fs.unlink`
 * attempts.
 *
 * MOCKS (mandated by §2, a6 implementability precision):
 *   - `@/lib/auth`            → `isAuthenticated()` is `true`, so the test
 *     reaches the validation logic instead of short-circuiting on 401.
 *   - `@/lib/image-processing` → `sharp` is NEVER loaded (it is a native
 *     binary and has nothing to do with DELETE).
 *   - `fs` / `node:fs`        → `promises.unlink` is a spy that always rejects
 *     with `ENOENT` (the route tolerates `ENOENT`, §3.2 B1). This is also the
 *     SAFETY control: without it, case (i) would really delete
 *     `data/admin.json`, which §0 C-2 identifies as the password-downgrade /
 *     permanent-lockout target.
 *
 * The `fs` spy is proven to be wired by the positive control at the bottom:
 * a legitimate `.webp` delete MUST still reach `fs.unlink` exactly once.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { unlinkSpy } = vi.hoisted(() => ({
  unlinkSpy: vi.fn(async (): Promise<void> => {
    throw Object.assign(new Error('ENOENT: simulated by QA — no disk access'), {
      code: 'ENOENT',
    });
  }),
}));

vi.mock('@/lib/auth', () => ({
  isAuthenticated: vi.fn(async () => true),
  getSessionToken: vi.fn(async () => 'qa-session-token'),
}));

vi.mock('@/lib/image-processing', () => ({
  processImage: vi.fn(async () => {
    throw new Error('processImage must never run in the DELETE handler');
  }),
  validateImage: vi.fn(async () => ({ valid: true })),
}));

// `route.ts` imports `{ promises as fs } from 'fs'`. Both specifiers are
// registered so the spy cannot be bypassed by builtin-id normalisation.
vi.mock('fs', async importOriginal => {
  const actual = await importOriginal<typeof import('node:fs')>();
  return { ...actual, promises: { ...actual.promises, unlink: unlinkSpy } };
});

vi.mock('node:fs', async importOriginal => {
  const actual = await importOriginal<typeof import('node:fs')>();
  return { ...actual, promises: { ...actual.promises, unlink: unlinkSpy } };
});

import { DELETE } from '@/app/api/admin/upload/route';

const VALID_CAR_ID = 'audi-q3-2-0-tdi-140-ps-2-hand-navi-sitzheizun';
const VALID_WEBP = 'a1b2c3d4-e5f6-4a5b-8c9d-0e1f2a3b4c5d.webp';

const deleteRequest = (body: unknown): Request =>
  new Request('http://localhost/api/admin/upload', {
    method: 'DELETE',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

interface GuardCase {
  readonly label: string;
  readonly body: Record<string, unknown>;
}

const GUARD_CASES: readonly GuardCase[] = [
  {
    // §0 C-2 primary hole: `thumbnailFilename` is never validated and its
    // unlink path bypasses the `path.resolve` containment check entirely.
    // `<cwd>/public/uploads/cars/<id>` + `../../../../data/admin.json`
    // resolves to `<cwd>/data/admin.json`.
    label: 'traversing thumbnailFilename',
    body: {
      carId: VALID_CAR_ID,
      filename: VALID_WEBP,
      thumbnailFilename: '../../../../data/admin.json',
    },
  },
  {
    // §0 C-2 secondary hole: DELETE never applies `CAR_ID_REGEX` (POST does,
    // `:25`), so `carDir` itself is attacker-controlled.
    label: 'traversing carId',
    body: { carId: '../../..', filename: VALID_WEBP },
  },
  {
    // §3.2 B1(c): no `.webp` extension rule exists, so the non-image
    // `car.json` sidecar is deletable.
    label: 'non-.webp filename',
    body: { carId: VALID_CAR_ID, filename: 'car.json' },
  },
  {
    // §3.2 B1(b): `filename` is never `typeof`-checked; `.includes()` on a
    // non-string throws and the outer catch degrades the response to 500.
    label: 'non-string filename',
    body: { carId: VALID_CAR_ID, filename: 12345 },
  },
];

describe('Q2 / C-2 — DELETE /api/admin/upload rejects unsafe input before any unlink', () => {
  beforeEach(() => {
    unlinkSpy.mockClear();
  });

  for (const guardCase of GUARD_CASES) {
    it(`rejects ${guardCase.label} with 400 and never attempts fs.unlink`, async () => {
      const response = await DELETE(deleteRequest(guardCase.body));

      expect(response.status).toBe(400);
      // The decisive assertion: validation must happen BEFORE the unlink, not
      // after it. A 400 that still deleted the file is not a fix.
      expect(unlinkSpy).not.toHaveBeenCalled();
    });
  }

  it('(control) a legitimate .webp delete still reaches fs.unlink exactly once', async () => {
    const response = await DELETE(
      deleteRequest({ carId: VALID_CAR_ID, filename: VALID_WEBP }),
    );

    // Proves the `fs` spy is genuinely wired into the route's module graph —
    // without this, `not.toHaveBeenCalled()` above could pass vacuously.
    expect(unlinkSpy).toHaveBeenCalledTimes(1);
    expect(response.status).toBe(200);
  });
});
