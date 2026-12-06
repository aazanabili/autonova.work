/**
 * safe-json-ld.ts
 *
 * The single control that keeps every JSON-LD sink safe against script-tag
 * breakout (SecOps finding C-1).
 *
 * Why this exists: `JSON.stringify` escapes quotes, backslashes and control
 * characters, but it does NOT escape `<`, `>` or `&`. A stored seller value
 * such as `</script><script>alert(1)</script>` therefore terminates the
 * `<script type="application/ld+json">` element during HTML parsing and the
 * remainder of the value is executed as same-origin JavaScript. The same hole
 * applies to U+2028 / U+2029, which are line terminators in JavaScript source.
 *
 * What it guarantees: the returned string contains no literal `<`, `>`, `&`,
 * U+2028 or U+2029. Each is emitted as its `\uXXXX` JSON escape instead.
 *
 * Parse-equivalence: every JSON parser — including the crawlers that consume
 * JSON-LD — decodes `\uXXXX` back to the original character, so the emitted
 * document is semantically identical to `JSON.stringify(value)`. It is
 * deliberately NOT byte-identical, and byte-equality must never be asserted
 * against the two strings.
 *
 * `?? 'null'`: `JSON.stringify(undefined)` returns `undefined` rather than a
 * string, which React would render as the literal text `undefined` inside the
 * script element. Falling back to `'null'` keeps a public car page rendering
 * instead of throwing a 500.
 */
export function toSafeJsonLd(value: unknown): string {
  const json = JSON.stringify(value) ?? 'null';
  return json
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
