# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary: used-car buyers in and around Aurich (East Frisia, Lower Saxony) who compare the current stock and reach out to the dealer. They arrive in one of three languages — German (native market), English, or Arabic (RTL) — and may contact by WhatsApp, phone, or in person.

Secondary: the dealership owner/operator (single admin) who maintains the site from `/admin` without a developer.

## Product Purpose

The public storefront of AutoNova Aurich: show the current used-car inventory — photos, specs, descriptions — in three languages, and route interested buyers to the dealer over whatever channel they prefer. Success means a buyer makes contact about a car that is genuinely still for sale.

## Positioning

The inventory is a one-way mirror of the dealer's public kleinanzeigen.de seller page: what a visitor sees is exactly what is for sale — never hand-typed, never stale — supported by personal contact in the visitor's language (DE/EN/AR). Stock freshness is the headline promise; multilingual human contact supports it. A neighbouring dealer site cannot copy the freshness guarantee.

## Operating Context

- The dealer keeps his stock on kleinanzeigen.de. One button in `/admin` ("Sync with kleinanzeigen") reads the seller link and adds, updates, or permanently deletes cars so the site matches the link exactly. The link is the only written source of truth for inventory.
- Deletion is permanent (no archive, no undo) and guarded four ways: completeness proof of the walk, zero-fetch-error rule, a numeric guard (>40% inventory loss requires typing the count), and one explicit plan-level confirmation — plus "Apply without deleting" so adds/updates never depend on saying yes.
- Everything scraped (HTML, parsed JSON, staged photos) lives in a temp workspace (`data/sync-tmp/<jobId>/`) and is deleted when the run ends; `public/` is touched only at apply time.
- Translations DE→EN/AR are model output (translation service, `TRANSLATION_*` env / legacy `OPENCODE_GO_*`). Failed translation publishes German as-is and flags the car for retry. Units, numbers and proper terms are never translated or converted.
- Static content (services, gallery, contact details) lives in `src/lib/constants.ts`; only cars and the admin password are managed from the panel. Storage is files on disk (`car.json` per car) — no database.
- Deployment: VPS via `server.sh` (PM2, port 80); local dev via `pnpm dev` (port 3000). The project also supports a WSL workflow.

## Capabilities and Constraints

- Fully trilingual (DE/EN/AR) public site and admin UI, with RTL layout for Arabic.
- Sync limits: 40 photos per car, 40 pages walked; unconfirmed plans expire after 3 days; job history pruned to the last 5 runs.
- Hand-created cars (no `externalId`) are never auto-deleted by sync.
- Admin is single-operator: HMAC-signed sessions, rate-limited login, password change and recovery keyword. No public accounts.
- German legal pages (Impressum, Datenschutz) are required.
- Open: whether nationwide remote buyers (delivery/financing flows) get dedicated treatment — undecided; local buyers are the confirmed priority.

## Brand Commitments

- Name: AutoNova (AutoNova Aurich).
- Trilingual DE/EN/AR, including Arabic RTL, is a standing commitment.
- All three contact channels are first-class and peer-level: WhatsApp message, phone call, showroom visit/test drive (user-confirmed 2026-10-31: "all of the above").

## Evidence on Hand

- Real inventory with real photos, synced from the dealer's kleinanzeigen.de seller page (`public/uploads/cars/<slug>/car.json` + WebP sets), with provenance badges distinguishing seller-verbatim content from translated content.
- Real contact details, services and gallery assets in `src/lib/constants.ts` and `public/`.
- No testimonials, reviews, case studies, or press on hand — future work must not fabricate them.

## Product Principles

1. The kleinanzeigen seller link is the single source of truth: the site never shows a car that is not for sale there (hand-created cars excepted).
2. Truth beats polish: freshness, factual completeness and provenance outrank decorative content.
3. Every visitor is served in their own language (DE/EN/AR incl. RTL); translations are faithful — units and numbers stay verbatim.
4. Contact is frictionless and channel-agnostic: WhatsApp, phone and visit are all first-class, peer-level routes.
5. Temporary data never lingers: staging is temp-only and always cleaned; only applied results ship.

## Accessibility & Inclusion

- RTL layout support when Arabic is selected (public site and admin).
- Language switching is a core, always-available affordance on the public site.

## Search & AI Visibility Baseline (adopted 2026-12-04)

- **Rendering strategy (per route class):** Homepage `/` — ISR (`revalidate = 900`); `/cars` and `/cars/[id]` — dynamic (`revalidate = 0`) with `generateStaticParams` + `revalidatePath` on every car mutation; `/admin` — `force-dynamic`; `sitemap.xml` — dynamic with `revalidatePath` on mutations; `robots.txt` — static route.
- **Indexing surface:** `sitemap.ts`, `robots.ts`, canonical `NEXT_PUBLIC_SITE_URL`, JSON-LD via `StructuredData.tsx` (Organization/LocalBusiness + car data; social `sameAs` hook present but unpopulated).
- **Locales:** trilingual DE/EN/AR on shared URLs (context-based language switching); DE is the source-of-truth content language; `impressum`/`datenschutz` German legal pages required and present.
- **Off-page/social channels:** **none.** The Instagram publishing channel (albums 1080×1350, German captions) was cancelled and permanently removed on 2026-12-06, and the Instagram profile link was removed from `Footer.tsx` the same day — **no Meta (Facebook/Instagram) presence remains in code, markup or content** (owner decision). WhatsApp stays a first-class contact channel; its German privacy disclosure naming Meta Platforms Ireland remains legally required and must not be removed while the WhatsApp CTAs exist.
- **AI Crawler Matrix licensing decision:** UNDECIDED (default: no explicit AI-crawler licensing declared; revisit with the user before adding `llms.txt`/crawler directives).
- **KPIs:** buyer contact events (WhatsApp/phone/visit) about genuinely available cars; inventory freshness is the standing promise.
- **User-owned off-page tasks:** none recorded yet (business listings/social profile upkeep is the dealer's own).
