/**
 * vitest.config.mts — QA-OWNED test-runner config.
 *
 * Ownership: `qa-test-assurance` only. `vitest` is declared as `^4.1.12` in
 * package.json (worker-owned manifest; version chosen by QA) and currently
 * resolves to 4.1.12.
 *
 * Current suite inventory: `tests/` holds four suites — `tests/seo/smoke.test.ts`,
 * a plain no-JS SEO regression smoke that executes the metadata routes directly
 * and statically asserts the public page metadata, plus the three Tier-3
 * security regression suites under `tests/security/` (`json-ld-xss`,
 * `upload-delete-guard`, `login-rate-limit`). None of them needs a server, a
 * browser or `process.chdir()`.
 *
 * `pool: 'forks'` is kept deliberately: it is the established runner setting
 * for this project, and rewriting it is a behavioural test-runner change that
 * is out of scope for a remnant-removal / dead-code task. `testTimeout` and
 * `hookTimeout` stay at 30 s to leave headroom for cold starts and slower CI
 * runners.
 */
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    pool: 'forks',
    // The four suites finish in well under a second. The generous 30 s budgets
    // are kept deliberately as margin for cold starts and slower CI runners —
    // they are not a measured requirement.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
