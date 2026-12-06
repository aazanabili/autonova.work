/**
 * tests/security/json-ld-xss.test.ts — QA-owned (plan `fix-security-c1-c2`
 * §3.3 Q1), Tier 3.
 *
 * REPRODUCTION SUITE FOR C-1 (HIGH — Stored XSS through the JSON-LD
 * `dangerouslySetInnerHTML` sink). Written BEFORE the fix (Mode C stage 2):
 * every assertion below MUST FAIL against the current code. A green run here
 * means the suite is tautological and Phase 2 must be redone.
 *
 * Expected behaviour is derived from the PLAN, never from the implementation:
 *
 *   - §1 D1 / §3.1 A1 — a shared `toSafeJsonLd(value)` escapes `<`, `>`, `&`
 *     (plus U+2028 / U+2029) as `\uXXXX` AFTER `JSON.stringify`. The emitted
 *     string is therefore PARSE-EQUIVALENT, never byte-identical, and
 *     `</script>` inside a stored value can no longer terminate the script
 *     element during HTML parsing.
 *   - §3.1 A1 — `JSON.stringify(undefined)` returns `undefined`, so
 *     `toSafeJsonLd(undefined)` MUST return the string `'null'` and MUST NOT
 *     throw (otherwise the public car page 500s).
 *   - §3.3 Q1(c) — because D1 is the ONLY C-1 control (ingestion hardening was
 *     deliberately dropped, §1 D2), the static guard is a POSITIVE ALLOWLIST:
 *     every `__html:` sink under `src/` must be fed by `toSafeJsonLd(` or
 *     `obfuscateEmail(`. It is pattern-based rather than a `JSON.stringify`
 *     ban, so the `src/lib/constants.ts:24` JSDoc usage example cannot
 *     false-positive, and a future `__html: car.description` cannot slip in.
 *
 * FORBIDDEN BY THE PLAN (§2, mcp-seo-geo-agent Round 1, accepted by O0): any
 * byte-equality assertion against `JSON.stringify(...)`. The two strings are
 * intentionally different. This suite asserts `JSON.parse(out)` deep-equality
 * only.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = process.cwd();
const SRC_DIR = path.join(REPO_ROOT, 'src');

const collectFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return collectFiles(full);
    return entry.isFile() ? [full] : [];
  });

// The control does not exist yet. The module is loaded through a COMPUTED
// specifier so Vite's import analysis cannot fail the whole file at transform
// time — (a)/(b) must surface as named assertion failures, and (c) must still
// run. `existsSync` short-circuits the resolution attempt while the file is
// absent, which keeps the failure deterministic instead of an unhandled
// module-resolution rejection.
const SAFE_JSON_LD_SPECIFIER = '@/lib/safe-json-ld';
const SAFE_JSON_LD_FILE = path.join(SRC_DIR, 'lib', 'safe-json-ld.ts');

async function loadToSafeJsonLd(): Promise<((value: unknown) => string) | null> {
  if (!existsSync(SAFE_JSON_LD_FILE)) return null;
  const imported: unknown = await import(/* @vite-ignore */ SAFE_JSON_LD_SPECIFIER);
  const candidate = (imported as { toSafeJsonLd?: unknown }).toSafeJsonLd;
  return typeof candidate === 'function' ? (candidate as (value: unknown) => string) : null;
}

describe('Q1 / C-1 — JSON-LD sink control (toSafeJsonLd)', () => {
  // Attacker-controlled seller text reaching `carJsonLd.name` /
  // `carJsonLd.brand.name` / `breadcrumbJsonLd` item 3 (§0 C-1 evidence).
  const PAYLOAD = {
    '@context': 'https://schema.org',
    '@type': 'Car',
    name: 'Audi A3 </script><script>alert(1)</script> 2020',
    brand: { '@type': 'Brand', name: 'BMW & Co <img src=x onerror=alert(1)>' },
    description: 'line\u2028separator\u2029paragraph',
  };

  it('(a) toSafeJsonLd emits no literal <, > or & and stays parse-equivalent', async () => {
    const toSafeJsonLd = await loadToSafeJsonLd();

    expect(
      toSafeJsonLd,
      'plan §3.1 A1: src/lib/safe-json-ld.ts must exist and export toSafeJsonLd(value)',
    ).toBeTypeOf('function');

    const out = toSafeJsonLd!(PAYLOAD);

    expect(typeof out).toBe('string');
    // Script-tag breakout is impossible only if none of these survive literally.
    expect(out).not.toContain('<');
    expect(out).not.toContain('>');
    expect(out).not.toContain('&');
    // Parse-equivalence (NOT byte-equality — forbidden by §2).
    expect(JSON.parse(out)).toEqual(PAYLOAD);
  });

  it('(b) toSafeJsonLd(undefined) returns "null" and does not throw', async () => {
    const toSafeJsonLd = await loadToSafeJsonLd();

    expect(
      toSafeJsonLd,
      'plan §3.1 A1: src/lib/safe-json-ld.ts must exist and export toSafeJsonLd(value)',
    ).toBeTypeOf('function');

    // `JSON.stringify(undefined)` is `undefined`, which React would happily
    // render as the literal text "undefined" inside <script type="ld+json">
    // and which throws if concatenated. `?? 'null'` is the mandated guard.
    let out: string | undefined;
    expect(() => {
      out = toSafeJsonLd!(undefined);
    }).not.toThrow();
    expect(out).toBe('null');
  });
});

describe('Q1 / C-1 — positive __html: allowlist (D1 is the sole control)', () => {
  // A sink is acceptable ONLY when the value handed to it is produced by the
  // JSON-LD escaper or by the constant-only email obfuscator. Matching is
  // anchored on the call that immediately follows `__html:`, so a JSDoc usage
  // example (constants.ts) passes and `__html: JSON.stringify(...)` fails.
  const ALLOWED_SINK = /__html:\s*(?:toSafeJsonLd|obfuscateEmail)\s*\(/;
  const MARKER = '__html:';

  // The plan (§2) states the allowlist covers all 7 sink sites.
  const MIN_EXPECTED_SINKS = 7;

  it('(c) every __html: occurrence under src/ is fed by toSafeJsonLd( or obfuscateEmail(', () => {
    const files = collectFiles(SRC_DIR);

    // Anti-vacuity: the recursive walk must reach the real sink files.
    expect(files).toContain(path.join(SRC_DIR, 'app', 'cars', '[id]', 'page.tsx'));
    expect(files).toContain(path.join(SRC_DIR, 'components', 'StructuredData.tsx'));
    expect(files).toContain(path.join(SRC_DIR, 'lib', 'constants.ts'));

    const offenders: string[] = [];
    let occurrences = 0;

    for (const file of files) {
      const text = readFileSync(file, 'utf-8');
      let index = text.indexOf(MARKER);
      while (index !== -1) {
        occurrences += 1;
        const tail = text.slice(index);
        if (!ALLOWED_SINK.test(tail)) {
          const line = text.slice(0, index).split('\n').length;
          const excerpt = tail.slice(0, 70).replace(/\s+/g, ' ');
          offenders.push(`${path.relative(REPO_ROOT, file)}:${line} -> ${excerpt}`);
        }
        index = text.indexOf(MARKER, index + MARKER.length);
      }
    }

    // Anti-vacuity: the scan really found the sinks (guards against a silent
    // path/extension regression that would make `offenders` empty for free).
    expect(occurrences).toBeGreaterThanOrEqual(MIN_EXPECTED_SINKS);

    expect(offenders).toEqual([]);
  });
});
