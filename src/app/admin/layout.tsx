import type { Metadata } from 'next';

/**
 * Admin subtree metadata override (R4 / plan rev 12).
 *
 * `/admin` (server page, no metadata export) and `/admin/login` (client
 * page — cannot export metadata at all) both inherited the root layout's
 * `robots: { index: true, follow: true }`: a dealer dashboard and a login
 * screen were crawlable. This server layout replaces the inherited `robots`
 * key wholesale for the whole subtree → `<meta name="robots" content="noindex,
 * nofollow">` on both routes (the root googleBot block is intentionally
 * superseded — the generic directive is the correct one for a no-zone).
 *
 * Cache-Control: the Next `metadata` API cannot set response headers, so the
 * no-store half rides Next's own dynamic-rendering idiom instead —
 * `force-dynamic` here makes both routes request-time rendered, and Next
 * emits `Cache-Control: private, no-cache, no-store, max-age=0, must-revalidate`
 * for dynamic HTML. `/admin` was already `force-dynamic`; `/admin/login`
 * stops being build-time prerendered (that prerender was the defect's
 * cache half). Public routes are untouched by this file.
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <>{children}</>;
}
