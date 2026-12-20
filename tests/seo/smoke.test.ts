/**
 * tests/seo/smoke.test.ts — QA-owned (Gate B step 1, `seoRegressionCheck:
 * true`), Tier 3.
 *
 * PLAIN NO-JS SEO REGRESSION SMOKE. The public search surface is verified by
 * executing the metadata ROUTES directly (they are plain functions) and by
 * statically asserting the public page metadata — no server, no browser and
 * no JS execution required. Checks (policy §2.2 SEO gate, adapted to a
 * no-server run):
 *   1. `robots()` smoke — allows crawling, points at the sitemap, blocks
 *      NO CSS/JS/fonts (no disallow at all);
 *   2. `sitemap()` smoke — static pages + `/cars` + `/cars/{id}` entries,
 *      valid absolute URLs, ZERO `/admin` URLs;
 *   3. `/cars` + `/cars/[id]` metadata static assertions (canonical +
 *      `robots.index: true`) — unchanged and still indexable.
 *   4. Meta/Instagram-removal guard — `Footer.tsx` carries no `instagram`,
 *      no file under `src/` carries `instagram.com` / `graph.facebook.com`,
 *      and `StructuredData.tsx` still carries `sameAs` with no Meta token.
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

const REPO_ROOT = process.cwd();
const BASE = process.env.NEXT_PUBLIC_SITE_URL || 'https://autonova.work';

// sitemap.ts is the ONLY importer under test — the real DB edge is faked.
vi.mock('@/lib/cars-db', () => ({
  getCars: () => [
    {
      id: 'bmw-320d-touring',
      updatedAt: '2026-12-01T00:00:00.000Z',
      image: '/uploads/cars/base/1.jpg',
      images: ['/uploads/cars/base/1.jpg'],
    },
    { id: 'vw-golf-variant', updatedAt: '2026-11-01T00:00:00.000Z', image: '', images: [] },
  ],
  findCarByExternalId: () => undefined,
}));

import robots from '@/app/robots';
import sitemap from '@/app/sitemap';

const read = (relative: string): string => readFileSync(path.join(REPO_ROOT, relative), 'utf-8');

// ─── 1. robots.txt route smoke ────────────────────────────────────────────────

describe('SEO smoke: robots()', () => {
  it('allows full crawling, advertises the sitemap, and blocks no asset type', () => {
    const result = robots();
    expect(result.rules).toContainEqual({ userAgent: '*', allow: '/' });
    expect(result.sitemap).toMatch(/^https?:\/\/.+\/sitemap\.xml$/);

    const serialized = JSON.stringify(result).toLowerCase();
    expect(serialized).not.toContain('disallow'); // CSS/JS/fonts are never blocked
    expect(serialized).not.toContain('/admin'); // the admin surface is not a robots concern (auth guards it)
  });
});

// ─── 2. sitemap.xml route smoke ───────────────────────────────────────────────

describe('SEO smoke: sitemap()', () => {
  it('lists the public pages + /cars/ + /cars/{id}/ with valid absolute canonical URLs and NEVER /admin', async () => {
    const entries = await sitemap();
    const urls = entries.map(entry => entry.url);
    // `next.config.ts` sets `trailingSlash: true`, so every slash-less page URL
    // 308-redirects: the sitemap must publish the slash form the pages emit.
    const base = BASE.replace(/\/+$/, '');

    // Homepage stays the bare BASE origin (canonicalized to `…/`), never a path.
    const roots = urls.filter(url => new URL(url).pathname === '/');
    expect(roots).toHaveLength(1);
    expect([base, `${base}/`]).toContain(roots[0]);

    expect(urls).toContain(`${base}/cars/`);
    expect(urls).toContain(`${base}/impressum/`);
    expect(urls).toContain(`${base}/datenschutz/`);
    expect(urls).toContain(`${base}/cars/bmw-320d-touring/`);
    expect(urls).toContain(`${base}/cars/vw-golf-variant/`);

    for (const url of urls) {
      const parsed = new URL(url); // throws on anything malformed
      expect(['http:', 'https:']).toContain(parsed.protocol);
      expect(parsed.search).toBe(''); // canonical entries carry no query string
      // public surface only: home, /cars/(+detail), legal pages — nothing else
      expect(
        parsed.pathname === '/' ||
        parsed.pathname === '/cars/' ||
        parsed.pathname.startsWith('/cars/') ||
        parsed.pathname === '/impressum/' ||
        parsed.pathname === '/datenschutz/',
      ).toBe(true);
      expect(url.toLowerCase()).not.toContain('/admin'); // new surface never enters the sitemap
    }

    const carEntry = entries.find(entry => entry.url === `${base}/cars/bmw-320d-touring/`);
    expect(carEntry?.images?.[0]).toBe(`${base}/uploads/cars/base/1.jpg`);
  });
});

// ─── 3. /cars + /cars/[id] metadata static smoke (unchanged, still indexable) ─

describe('SEO smoke: /cars and /cars/[id] stay indexable with self-canonicals', () => {
  it('/cars: canonical + robots.index true + German title metadata', () => {
    const page = read('src/app/cars/page.tsx');
    expect(page).toContain('canonical: `${baseUrl}/cars`');
    expect(page).toMatch(/robots:\s*\{\s*index:\s*true,\s*follow:\s*true/);
    expect(page).toContain('generateMetadata');
    expect(page).toContain('title:');
  });

  it('/cars/[id]: canonical per-car + robots.index true', () => {
    const page = read('src/app/cars/[id]/page.tsx');
    expect(page).toContain('canonical: carUrl');
    expect(page).toMatch(/robots:\s*\{\s*index:\s*true,\s*follow:\s*true/);
    expect(page).toContain('generateMetadata');
  });
});

// ─── 4. Meta remnant guard (static text only — no server, no browser) ─────────
//
// Plan `remove-meta-instagram-remnants` §2.2 Q2. Guards the decision D1 scope:
// Meta (Facebook/Instagram) must be fully gone from `src/`, while the WhatsApp
// contact channel explicitly STAYS. Static source assertions only.

describe('Meta remnant guard: no Instagram/Facebook surface survives in src/', () => {
  const SRC_DIR = path.join(REPO_ROOT, 'src');

  const collectFiles = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) return collectFiles(full);
      return entry.isFile() ? [full] : [];
    });

  it('(a) Footer.tsx contains no instagram reference (case-insensitive)', () => {
    const footer = read('src/components/Footer.tsx');
    expect(footer.toLowerCase()).not.toContain('instagram');
    // positive control — the surviving contact channels were NOT collaterally removed
    expect(footer).toContain('aria-label="WhatsApp"');
    expect(footer).toContain('aria-label="Email"');
    expect(footer).toContain('aria-label="Location"');
  });

  it('(b) no file under src/ contains instagram.com or graph.facebook.com', () => {
    const files = collectFiles(SRC_DIR);
    // anti-vacuity: prove the recursive walk actually reached deeply nested files
    expect(files).toContain(path.join(SRC_DIR, 'components', 'Footer.tsx'));
    expect(files).toContain(path.join(SRC_DIR, 'components', 'StructuredData.tsx'));

    const offenders = files
      .filter(file => {
        const text = readFileSync(file, 'utf-8').toLowerCase();
        return text.includes('instagram.com') || text.includes('graph.facebook.com');
      })
      .map(file => path.relative(REPO_ROOT, file));

    expect(offenders).toEqual([]);
  });

  it('(c) StructuredData.tsx keeps sameAs and carries no instagram/facebook token', () => {
    const structuredData = read('src/components/StructuredData.tsx');
    expect(structuredData).toContain('sameAs');
    expect(structuredData).toMatch(/"sameAs":\s*\[\s*siteUrl\s*\]/);
    const lowered = structuredData.toLowerCase();
    expect(lowered).not.toContain('instagram');
    expect(lowered).not.toContain('facebook');
  });
});
