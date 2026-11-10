# Plan: Kleinanzeigen.de Import via OpenCode Go

## Goal
Add a feature that lets an admin paste a `kleinanzeigen.de` URL and auto-fill the `CarForm` with structured car data (translated to en/de/ar) using the OpenCode Go gateway (`https://opencode.ai/zen/go/v1`) with model `mimo-v2.5`. Support both new-car creation and re-syncing existing cars.

## Confirmed Decisions
1. **Image handling**: Download kleinanzeigen images server-side and re-host through the existing `processImage` pipeline (same flow as manual uploads).
2. **UI placement**: Both — a dashboard-level "Import from URL" button for new cars, and an inline "Fetch from URL" input inside `CarForm` for re-syncing existing cars.
3. **Translation scope**: AI always produces all three languages (`en`, `de`, `ar`) for every multi-lingual field.
4. **Re-sync**: Allowed for existing cars while editing.
5. **Model id**: Use `mimo-v2.5` literally.

## 1. Environment & Config
- Create `.env` (gitignored by existing `*.env*` rule, except `.env.example`) with:
  - `TRANSLATION_BASE_URL=https://opencode.ai/zen/go/v1` (legacy alias: `OPENCODE_GO_BASE_URL`)
  - `TRANSLATION_API_KEY=your_translation_api_key_here` (legacy alias: `OPENCODE_GO_API_KEY`)
- Mirror them in `.env.example` with empty placeholders.
- New server-side wrapper `src/lib/translation-service.ts` exporting `extractCarFromListing({ url, html, languageHint })` that returns a typed `Partial<Car>`:
  - Calls `{base}/chat/completions` (OpenAI-compatible — assumption, see Risks) with:
    - `Authorization: Bearer ${key}`
    - `Content-Type: application/json`
    - `response_format: { type: 'json_object' }`
    - `model: 'mimo-v2.5'`
  - System prompt instructs the model to:
    - Read the cleaned listing HTML/text.
    - Emit strict JSON matching the `Car` shape (specs use `labelKey` enum values like `cars.tech.power`, technical data uses `labelKey`, features use `feature.*` keys, all multi-lingual fields fully populated in `en`/`de`/`ar`).
    - Never invent data — leave empty strings for unknown fields.

## 2. New API Route
`src/app/api/admin/cars/import/route.ts` — `POST`:
- `await isAuthenticated()` (mirrors existing `route.ts` guards).
- Validate URL host ∈ `www.kleinanzeigen.de` / `kleinanzeigen.de` only.
- Server-side `fetch(url, { headers: { 'User-Agent': <desktop browser UA>, 'Accept-Language': 'de-DE,de;q=0.9', 'Accept': 'text/html' } })`.
- Strip `<script>`/`<style>`, collapse whitespace, pass first ~30 KB of text + any JSON-LD (`application/ld+json`) block into the prompt.
- Download each kleinanzeigen image (`https://img.kleinanzeigen.de/api/v1/...`) server-side with `Referer: https://www.kleinanzeigen.de`, pipe through the existing `processImage` from `src/lib/image-processing.ts`, save into `public/uploads/cars/{newUuid}/` (same draft pattern the `Add Car` flow uses, see `CarForm.tsx:167`).
- Response body: `{ ok: true, draft: <DraftCar> }` where `draft.id === newUuid` and `draft.images[]` references the locally-saved files.

## 3. Frontend Wiring
### `src/components/AdminDashboard.tsx`
- New "Import from URL" button next to `admin.addCar` (around line 105-115).
- Modal-style overlay (mirrors the existing `password-change` block at `src/components/PasswordChangeForm.tsx:54-58`) with URL input + Import button + error/success state.
- On success: lift the returned draft into `AdminDashboard` state and pass `initialCar={draft}` into the `CarForm` (the form already supports an existing car via the `car` prop — line 167).

### `src/components/CarForm.tsx`
- Inline "Fetch from kleinanzeigen URL" row at the top of the General section when editing (`editingCar?.id` is truthy) — calls the same endpoint, then `setFormData(prev => ({ ...prev, ...fresh }))`.
- Reuses the validation/error state pattern from `PasswordChangeForm.tsx:14-17`.

## 4. Translations (en/de/ar) under `admin` namespace
Add to `src/lib/translations/{en,de,ar}.ts`:
- `admin.import.button` — "Import from URL" / "Aus URL importieren" / "استيراد من رابط"
- `admin.import.placeholder` — "Paste a kleinanzeigen.de link" / "...kleinanzeigen.de-Link" / "...kleinanzeigen.de"
- `admin.import.fetch` — "Fetch listing" / "Anzeige laden" / "تحميل الإعلان"
- `admin.import.fetching` — "Extracting… (10-30s)" / "Wird extrahiert…" / "جارٍ الاستخراج…"
- `admin.import.error.invalidUrl` — wrong-host error
- `admin.import.error.network` — generic fetch failure
- `admin.import.success` — toast/string confirmation
- `admin.import.help` — short explanation text (model + privacy note)

## 5. CSS
Append to `src/app/styles/admin.css` mirroring the existing `.password-change__*` selectors:
- `.admin-import` (overlay), `.admin-import__panel`, `.admin-import__row`, `.admin-import__status` (loading/error/success).
- RTL `[dir="rtl"]` adjustments already covered by inheriting the modal's existing rules.

## 6. Verification (must pass before declaring done)
1. Restart `pnpm dev`, log into admin.
2. Click "Import from URL" → paste `https://www.kleinanzeigen.de/s-anzeige/cupra-formentor-4drive-pano-beatsaudio-rueckfahrkamera/3454649539-216-3034` → Fetch.
3. Confirm `CarForm` opens with: title `Cupra Formentor 4Drive Pano BeatsAudio Rückfahrkamera`, price `23990`, mileage `98210 km`, year `2022`, fuel `Diesel`, power `150 PS`, transmission `Automatik`, category `SUV`, all `en`/`de`/`ar` fields populated, 5–8 re-hosted images under `public/uploads/cars/{uuid}/`.
4. Save the form → confirm car appears in the dashboard list at top, JSON file at `data/cars/{slug}/car.json` contains the new car.
5. Edit the car → paste same URL → "Fetch from kleinanzeigen URL" → confirm fields overwrite with fresh values without losing the existing `id`/slug.
6. Hit `pnpm tsc --noEmit` + `pnpm lint` (must be clean).
7. Part-1 regression: `data/cars/.seeded` still exists; deleting the new car and refreshing the page does NOT resurrect it; deleting the existing Ford + the new car and refreshing still does NOT re-seed either.

## 7. Risks / Assumptions
- **API shape assumption**: OpenAI-compatible `POST {base}/chat/completions` + `Authorization: Bearer` + `response_format: { type: 'json_object' }` since (a) `sk-` key prefix, (b) `/v1` suffix, (c) earlier `GET {base}` returned 404 which is consistent with `GET /chat/completions` being the only valid path. If the first live call fails, fallback to: alternate path (`/extract`, `/generate`), custom header (`x-api-key`), or non-JSON mode.
- **Bot blocking**: kleinanzeigen.de may serve a challenge page to headless clients. Mitigation: rotate between 2-3 desktop browser UAs in the server fetch; on failure (no `Anzeige` markers in the body) retry once, then surface a clean error in the UI.
- **Image hotlinking**: per your choice, the existing `processImage` pipeline downloads and re-hosts. The kleinanzeigen CDN may require `Referer: https://www.kleinanzeigen.de`; add that header.
- **Field normalization**: `power` (`150 PS`) → `110 kW` for the seed `CarForm` units; mileage `98.210 km` → `98210`; year `Februar 2022` → `02/2022`. These conversions are deterministic and put in the AI prompt + a small post-processor in `translation-service.ts` to guarantee the form shape matches `Car`.
- **No part-1 regression**: the new endpoint is additive — does not touch `cars-db.ts` or `seedCars()`.

## File Touch List
- new: `src/lib/translation-service.ts`
- new: `src/app/api/admin/cars/import/route.ts`
- modified: `.env` (create), `.env.example` (add placeholders)
- modified: `src/components/AdminDashboard.tsx` (import button + panel + draft state)
- modified: `src/components/CarForm.tsx` (inline re-sync input, draft-acceptance prop)
- modified: `src/lib/translations/en.ts`, `de.ts`, `ar.ts` (`admin.import.*` keys)
- modified: `src/app/styles/admin.css` (overlay/panel selectors + RTL)