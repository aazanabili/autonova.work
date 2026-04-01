# Implementation Plan

## AutoNova Platform — Phased Development

**Reference:** `prd.md` v2.0
**Branch Strategy:** One feature branch per phase/task, merged into `master` after build + lint pass.

---

## Overview

The plan is divided into **7 phases**. Each phase is self-contained and produces a working, deployable state. Later phases depend on earlier ones but never conflict with them.

```
Phase 0: Infrastructure & Migration     (foundation — must be first)
Phase 1: Database, ORM & Auth           (backend core)
Phase 2: Car Listings CRUD & Photos     (primary feature)
Phase 3: Admin Panel                    (management layer)
Phase 4: Special Offers                 (homepage feature)
Phase 5: AI Translation                 (content tooling)
Phase 6: Analytics, SEO & Legal         (compliance & discoverability)
```

---

## Phase 0 — Infrastructure & Migration

**Goal:** Migrate from static export to SSR, set up Docker multi-service stack, host fonts locally, fix pre-existing lint errors.

**Branch:** `feature/phase0-infrastructure`

### Tasks

#### 0.1 Remove Static Export

- [ ] Remove `output: 'export'` from `next.config.ts`
- [ ] Remove `trailingSlash: true` (SSR handles routing)
- [ ] Enable `next/image` optimization (remove `unoptimized: true`)
- [ ] Delete the `/out` directory from `.gitignore` references and disk

#### 0.2 Docker Compose — Multi-Service

- [ ] Rewrite `Dockerfile` from nginx-static to Node.js SSR:
  - Stage 1: `node:20-alpine` — install deps + build
  - Stage 2: `node:20-alpine` — run `next start` (not nginx for app)
  - Expose port 3000 internally
- [ ] Rewrite `docker-compose.yml` with three services:
  - `app` — Next.js SSR (port 3000, depends on `db`)
  - `db` — PostgreSQL 16 (port 5432, `postgres_data` volume)
  - `nginx` — reverse proxy (port 80:80, depends on `app`)
- [ ] Add `uploads_data` volume mapped to `/app/uploads`
- [ ] Create `.env.example` with all required variables (no real secrets)
- [ ] Add `.env` to `.gitignore` (verify it's already there)

#### 0.3 nginx as Reverse Proxy

- [ ] Rewrite `nginx.conf`:
  - Reverse proxy all requests to `http://app:3000`
  - Static file serving for `/uploads/` from volume
  - Gzip compression
  - Cache headers for `/_next/static/` (1 year) and `/uploads/` (1 year)
  - Security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`)
  - Rate limiting zones for `/api/auth` and `/api/translate`
- [ ] Remove old static-site nginx config references

#### 0.4 Host Fonts Locally

- [ ] Download Bebas Neue (400), Manrope (variable), Noto Sans Arabic (variable) from Google Fonts
- [ ] Place font files in `public/fonts/`
- [ ] Update `src/app/layout.tsx` to use `next/font/local` instead of `next/font/google`
- [ ] Verify no external requests to `fonts.googleapis.com` or `fonts.gstatic.com`

#### 0.5 Fix Pre-Existing Lint Errors

- [ ] Fix `useTheme.ts` — `setState` in effect error (use `useSyncExternalStore` or restructure)
- [ ] Remove unused imports in `ParticleCanvas.tsx`, `ContactSection.tsx`, `Navbar.tsx`
- [ ] Fix or suppress `ParticleCanvas` inline class warning

#### 0.6 Verify

- [ ] `npm run build` passes with zero errors
- [ ] `npm run lint` passes with zero errors (warnings acceptable)
- [ ] `docker compose build` succeeds
- [ ] `docker compose up` serves the site on `http://localhost:80`

---

## Phase 1 — Database, ORM & Authentication

**Goal:** Add PostgreSQL via Prisma, implement NextAuth.js v5 with credentials + Google OAuth, create user registration and session management.

**Branch:** `feature/phase1-auth`

### Tasks

#### 1.1 Prisma Setup

- [ ] Install: `prisma`, `@prisma/client`
- [ ] Create `prisma/schema.prisma` with models:
  - `User` (id, name, email, passwordHash, role, googleId, createdAt, updatedAt)
  - `Session` (id, userId, token, expiresAt)
  - `Setting` (key, value, updatedAt)
- [ ] Configure `DATABASE_URL` in `.env`
- [ ] Add `prisma generate` and `prisma db push` to build pipeline
- [ ] Create `src/lib/prisma.ts` singleton (PrismaClient with connection pooling)

#### 1.2 NextAuth.js v5

- [ ] Install: `next-auth@5`, `@auth/prisma-adapter`
- [ ] Create `src/lib/auth.ts` with:
  - **Credentials provider:** email + password login, bcrypt verify
  - **Google provider:** OAuth with `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`
  - Prisma adapter for session storage
  - Session strategy: `database` (opaque tokens, HttpOnly cookies)
  - Callbacks: include `role` in session object
- [ ] Create `src/app/api/auth/[...nextauth]/route.ts`

#### 1.3 Registration Endpoint

- [ ] Create `POST /api/auth/register`:
  - Validate with Zod: name, email, password (min 8, 1 uppercase, 1 number)
  - Check if registration is enabled (read `registration_enabled` from `settings` table)
  - Hash password with bcrypt (cost 12)
  - Create user with `role = 'user'`
  - Return success (no auto-login; user must log in)
- [ ] Rate limit: 5 attempts / 15 min per IP

#### 1.4 Password Reset

- [ ] Install: `nodemailer`
- [ ] Create `POST /api/auth/forgot-password`:
  - Generate secure reset token, store hashed in DB with 1-hour expiry
  - Send email via SMTP with reset link
- [ ] Create `POST /api/auth/reset-password`:
  - Validate token, update password hash, delete token
- [ ] Create password reset page UI

#### 1.5 Auth UI Pages

- [ ] Create `src/app/login/page.tsx` — email/password form + Google OAuth button
- [ ] Create `src/app/register/page.tsx` — registration form + Google OAuth
  - Show "Registration is closed" message when disabled
- [ ] Create `src/app/forgot-password/page.tsx`
- [ ] Create `src/app/reset-password/page.tsx`
- [ ] Style all pages using existing CSS variable system + design language
- [ ] Add login/register links to Navbar (conditional on auth state)

#### 1.6 Session Middleware

- [ ] Create `src/lib/auth-utils.ts`:
  - `getSession()` — server-side session retrieval
  - `requireAuth()` — throws 401 if not authenticated
  - `requireAdmin()` — throws 403 if not admin role
- [ ] Apply deny-by-default: all `/api/admin/*` routes require admin role

#### 1.7 Seed Admin User

- [ ] Create `prisma/seed.ts`:
  - Create initial admin user (email/password from env or hardcoded for dev)
  - Seed default settings (WhatsApp number, registration_enabled = true)
- [ ] Add seed script to `package.json`

#### 1.8 Verify

- [ ] Registration creates user in DB
- [ ] Login with credentials works, session cookie set
- [ ] Google OAuth login works (requires Google Console project)
- [ ] Password reset email sends and token works
- [ ] Unauthenticated users cannot access protected routes
- [ ] `npm run build` + `npm run lint` pass
- [ ] Docker compose works with DB migration on startup

---

## Phase 2 — Car Listings CRUD & Photo Upload

**Goal:** Build the car listing system: database models, API routes, file upload pipeline, public listing pages, and user submission form.

**Branch:** `feature/phase2-listings`

### Tasks

#### 2.1 Prisma Schema Extension

- [ ] Add to `prisma/schema.prisma`:
  - `CarListing` model (all fields from PRD section 5.2)
  - `CarPhoto` model (id, listingId, filePath, sortOrder, isPrimary)
- [ ] Run migration

#### 2.2 Image Upload Pipeline

- [ ] Install: `sharp`
- [ ] Create `POST /api/upload` route:
  - Accept multipart/form-data
  - Validate: max 10 MB, magic-byte MIME check (JPEG/PNG/WebP only)
  - Process with sharp: strip EXIF, resize max 2000px width, convert to WebP
  - Generate thumbnail at 400px width
  - Rename to `[UUID].webp` / `[UUID]-thumb.webp`
  - Store in `/app/uploads/`
  - Return file paths
- [ ] Create `DELETE /api/upload/[filename]` route (owner or admin)
- [ ] Create `GET /api/files/[filename]` route (serve files with path validation, reject `..` sequences)

#### 2.3 Listing API Routes

- [ ] `GET /api/listings` — public, paginated:
  - Filter by: status (approved only for public), fuel_type, transmission, price range, year range
  - Sort by: price, year, mileage
  - Text search across title and description (all languages)
  - Return listings with primary photo path
- [ ] `GET /api/listings/[id]` — public, single listing with all photos
- [ ] `POST /api/listings` — authenticated:
  - Validate all fields with Zod
  - Set `status = pending` (or `approved` if admin)
  - Associate uploaded photos with listing
- [ ] `PUT /api/listings/[id]` — owner (if pending) or admin
- [ ] `PATCH /api/listings/[id]/status` — admin only: approve / reject / archive
- [ ] `DELETE /api/listings/[id]` — owner or admin (cascade delete photos from disk + DB)
- [ ] `GET /api/listings/my` — authenticated: current user's listings with status

#### 2.4 Public Listing Pages

- [ ] Create `src/app/cars/page.tsx` — inventory page:
  - Server component: fetch approved listings from DB
  - Client-side filter sidebar/drawer component
  - Responsive grid of listing cards (reuse existing card design)
  - Pagination component
  - Text search bar
- [ ] Create `src/app/cars/[id]/page.tsx` — detail page:
  - Server component: fetch listing + photos
  - Photo carousel with swipeable gallery + thumbnails
  - Full specs table
  - "Inquire via WhatsApp" button (dynamic number from settings)
  - "View on mobile.de" button (if URL present)
  - Badge display
  - DSA Article 16 report button (for user-submitted listings)
- [ ] Update existing `CarsSection.tsx` on homepage to fetch from DB instead of constants

#### 2.5 Listing Submission Pages

- [ ] Create `src/app/sell/page.tsx` — listing submission form:
  - Multi-field form matching all listing fields
  - Photo upload dropzone (drag-and-drop, up to 10 images)
  - Photo reordering (drag to sort)
  - Set primary photo
  - Form validation (client + server)
  - Submit -> pending status -> confirmation message
- [ ] Create `src/app/my-listings/page.tsx` — user's listings dashboard:
  - Table/grid of user's listings with status badges (pending/approved/rejected)
  - Edit button (for pending only)
  - Delete button (any status, with confirmation modal)

#### 2.6 Migrate Hardcoded Data

- [ ] Create a migration script or seed to move the 4 existing cars from `constants.ts` into the DB
- [ ] Keep `constants.ts` for services and contact data (these remain static in v1)
- [ ] Update homepage `CarsSection` to fetch from API or server component

#### 2.7 Verify

- [ ] Image upload works: EXIF stripped, resized, WebP, UUID-named
- [ ] All CRUD operations work via API
- [ ] Public inventory page renders with filters, search, pagination
- [ ] Detail page renders with photo carousel
- [ ] User can submit listing; it appears as pending
- [ ] WhatsApp inquiry links work with dynamic number
- [ ] `npm run build` + `npm run lint` pass
- [ ] Docker compose works with uploads volume

---

## Phase 3 — Admin Panel

**Goal:** Build the protected admin interface for managing listings, users, offers, and platform settings.

**Branch:** `feature/phase3-admin`

### Tasks

#### 3.1 Admin Layout & Route Protection

- [ ] Create `src/app/admin/layout.tsx`:
  - Server-side auth check: redirect non-admins to homepage
  - Admin sidebar navigation (Dashboard, Listings, Users, Offers, Settings)
  - Pending listings count badge in sidebar
  - Same theme system as public site
- [ ] Install: `lucide-react` for admin UI icons

#### 3.2 Admin Dashboard

- [ ] Create `src/app/admin/page.tsx`:
  - `GET /api/admin/stats` route: return counts (total listings, pending, users, active offers)
  - Summary stat cards with icons
  - Quick-action links to each section

#### 3.3 Listings Management

- [ ] Create `src/app/admin/listings/page.tsx`:
  - Fetch all listings (all statuses) with pagination
  - Sortable table: title, status, user, date, actions
  - Status filter tabs (All / Pending / Approved / Rejected / Archived)
  - Row actions: approve, reject, archive, edit, delete
  - Bulk select + bulk approve/reject/archive
- [ ] Create `src/app/admin/listings/[id]/edit/page.tsx`:
  - Full listing edit form (all fields + photo management)
  - Add/remove/reorder photos
  - Status change dropdown

#### 3.4 Users Management

- [ ] Create `src/app/admin/users/page.tsx`:
  - Table of all users: name, email, role, registration date, listing count
  - Registration toggle (global setting stored in `settings` table)
  - Toggle UI with confirmation dialog

#### 3.5 Settings Page

- [ ] Create `src/app/admin/settings/page.tsx`:
  - **WhatsApp number:** input with phone validation, save to `settings` table
  - **OpenRouter API key:** masked input, stored AES-256 encrypted in DB
  - **Preferred LLM model:** text input (e.g., `google/gemini-2.5-flash`)
  - **Homepage content:** trilingual fields for hero title, subtitle, stats (with translate button — wired in Phase 5)
- [ ] Create `GET /api/settings` (admin) and `PUT /api/settings` (admin) routes
- [ ] Create `GET /api/settings/public` (public) — returns only WhatsApp number + registration status

#### 3.6 Verify

- [ ] Non-admin users redirected from `/admin`
- [ ] Dashboard stats are accurate
- [ ] Listings table: sort, filter, bulk actions all work
- [ ] Listing edit: all fields update, photos manageable
- [ ] Registration toggle works (disabled = register page shows closed message)
- [ ] Settings save and persist correctly
- [ ] `npm run build` + `npm run lint` pass

---

## Phase 4 — Special Offers

**Goal:** Implement admin-managed, time-gated special offers that appear on the homepage only when active.

**Branch:** `feature/phase4-offers`

### Tasks

#### 4.1 Prisma Schema

- [ ] Add `SpecialOffer` model (already designed in Phase 0 schema, but add if not yet):
  - id, title_en/de/ar, desc_en/de/ar, image_path, start_date, end_date, createdAt, updatedAt
- [ ] Run migration

#### 4.2 Offer API Routes

- [ ] `GET /api/offers` — public: return offers where `start_date <= now <= end_date`, sorted by end_date ASC
- [ ] `GET /api/offers/all` — admin: return all offers (including past/future)
- [ ] `POST /api/offers` — admin: create offer (with Zod validation)
- [ ] `PUT /api/offers/[id]` — admin: update offer
- [ ] `DELETE /api/offers/[id]` — admin: delete offer + image from disk

#### 4.3 Admin Offers Management

- [ ] Create `src/app/admin/offers/page.tsx`:
  - Table of all offers: title, status (active/upcoming/expired), dates, actions
  - Create new offer form: title (trilingual), description (trilingual), image upload, date pickers
  - Edit existing offer
  - Delete with confirmation
  - AI translate button placeholder (wired in Phase 5)

#### 4.4 Homepage Special Offers Section

- [ ] Create `src/components/SpecialOffersSection.tsx`:
  - Server component fetches active offers from DB
  - If zero active offers: render **nothing** (section completely hidden)
  - If active offers exist: render section with title + stacked grid of offer cards
  - Each card: title, description, optional image
  - Match existing design language (card-bg, border-radius, hover effects)
  - Responsive: 1 col mobile, 2 col tablet, 3 col desktop
- [ ] Add `<SpecialOffersSection />` to `src/app/page.tsx` (between Hero and Cars sections)

#### 4.5 Verify

- [ ] Creating offer with future start_date: does NOT show on homepage
- [ ] Creating offer with current date range: DOES show on homepage
- [ ] Expired offers: do NOT show on homepage
- [ ] Zero active offers: section completely hidden (no empty heading/container)
- [ ] Admin can create, edit, delete offers
- [ ] `npm run build` + `npm run lint` pass

---

## Phase 5 — AI Translation (OpenRouter)

**Goal:** Implement server-side AI translation proxy using the admin-configured OpenRouter API key and LLM model.

**Branch:** `feature/phase5-translation`

### Tasks

#### 5.1 Translation API Route

- [ ] Create `POST /api/translate`:
  - Auth required (user or admin)
  - Request body (Zod validated):
    ```json
    {
      "text": "string",
      "sourceLanguage": "en" | "de" | "ar",
      "targetLanguage": "en" | "de" | "ar",
      "context": "car_listing" | "offer" | "homepage"
    }
    ```
  - Server-side logic:
    1. Read OpenRouter API key from `settings` table, decrypt (AES-256)
    2. Read preferred LLM model from `settings` table
    3. Build translation prompt with automotive context
    4. Call OpenRouter API (`https://openrouter.ai/api/v1/chat/completions`)
    5. Return translated text
  - Rate limit: 10 requests / minute per user
  - Error handling: return clear error if API key not configured or API call fails

#### 5.2 Encryption Utility

- [ ] Create `src/lib/encryption.ts`:
  - `encrypt(plaintext: string): string` — AES-256-GCM using `ENCRYPTION_KEY` env var
  - `decrypt(ciphertext: string): string`
  - Used for storing/retrieving OpenRouter API key in `settings` table

#### 5.3 Translation UI Component

- [ ] Create `src/components/TranslateButton.tsx`:
  - Reusable button component placed next to each language text field
  - On click: calls `/api/translate` with source text and target language
  - Shows loading spinner during API call
  - If target field has existing text: show confirmation dialog "This field already has content. Overwrite?"
  - On success: fills the target field
  - On error: show toast notification with error message

#### 5.4 Wire Translation Into Forms

- [ ] Add `TranslateButton` to:
  - Listing submission form (`/sell`) — title and description fields
  - Admin listing edit form — title and description fields
  - Admin offer create/edit form — title and description fields
  - Admin homepage content settings — hero title and subtitle fields

#### 5.5 Translation Logic Rules

- [ ] Implement the user's specified behavior:
  - User writes in one language, other language fields are blank -> clicking translate fills blank fields only
  - If a target field already has content -> only modify the currently-edited field (don't auto-overwrite others)
  - Confirmation dialog before overwriting existing translations

#### 5.6 Verify

- [ ] Translation works when OpenRouter key and model are configured
- [ ] Clear error message when key is not configured
- [ ] Confirmation dialog appears when overwriting existing translation
- [ ] Rate limiting works (returns 429 after limit)
- [ ] API key is never exposed in client-side code or network requests
- [ ] `npm run build` + `npm run lint` pass

---

## Phase 6 — Analytics, SEO & Legal Compliance

**Goal:** Add PostHog analytics, structured data, meta tags, sitemap, and ensure German legal compliance.

**Branch:** `feature/phase6-seo-legal`

### Tasks

#### 6.1 PostHog Integration

- [ ] Install: `posthog-js`
- [ ] Create `src/lib/posthog.ts` — PostHog client initialization
- [ ] Create `src/components/PostHogProvider.tsx` — client component wrapper
- [ ] Add to root layout
- [ ] Configure cookieless mode (no consent banner needed)
- [ ] Track events: page views, listing views, WhatsApp clicks, language/theme switches, search, registration

#### 6.2 SEO — Meta Tags & Structured Data

- [ ] Create dynamic `metadata` exports in:
  - `src/app/layout.tsx` — global defaults (title template, description, OG image)
  - `src/app/page.tsx` — homepage metadata
  - `src/app/cars/page.tsx` — inventory page metadata
  - `src/app/cars/[id]/page.tsx` — dynamic listing metadata (title, description, OG image from primary photo)
- [ ] Add JSON-LD structured data:
  - Homepage: `AutoDealer` + `LocalBusiness` schema
  - Listing detail: `Car` schema with price, specs, images
  - Offers: `Offer` schema
- [ ] Add `hreflang` meta tags for EN/DE/AR on all pages
- [ ] Use semantic HTML throughout (`<header>`, `<nav>`, `<main>`, `<article>`, `<footer>`)

#### 6.3 Sitemap & robots.txt

- [ ] Create `src/app/sitemap.ts` — dynamic sitemap including all approved listing URLs
- [ ] Create `src/app/robots.ts` — allow crawlers, block `/admin`, `/api`

#### 6.4 Legal Pages

- [ ] Create `src/app/impressum/page.tsx`:
  - Legal notice compliant with DDG (not TMG)
  - Full name, address, email, phone, commercial register, VAT ID
  - Content provided by shop owner (placeholder for now)
- [ ] Create `src/app/datenschutz/page.tsx`:
  - Privacy policy covering: user accounts, Google OAuth, PostHog analytics, uploaded images, cookies
  - User rights: access, rectification, erasure
  - Content needs legal review (placeholder structure)
- [ ] Verify footer links to Impressum and Datenschutz work

#### 6.5 DSA Compliance

- [ ] Add report button next to user-submitted listings (Article 16)
- [ ] Report button opens a simple form/modal: reason dropdown + optional text
- [ ] Reports stored in DB or sent to admin email (simple v1 implementation)
- [ ] Admin rejection follows Article 17 (reason template in admin UI)

#### 6.6 Accessibility (BFSG)

- [ ] Audit all new components for:
  - ARIA labels on interactive elements
  - Keyboard navigation (tab order, enter/escape on modals)
  - Color contrast ratios (WCAG AA)
  - `prefers-reduced-motion` media query disables GSAP animations
  - Touch targets minimum 44x44px
- [ ] Add skip-to-content link

#### 6.7 Verify

- [ ] PostHog receives events (check PostHog dashboard)
- [ ] `<meta>` tags render correctly (inspect HTML source)
- [ ] JSON-LD validates at schema.org validator
- [ ] Sitemap generates with listing URLs
- [ ] robots.txt blocks admin/api paths
- [ ] Legal pages accessible from footer
- [ ] Lighthouse accessibility score > 90
- [ ] `npm run build` + `npm run lint` pass

---

## Phase Summary

| Phase | Branch | Key Deliverables | Depends On |
| ----- | ------ | ---------------- | ---------- |
| 0 | `feature/phase0-infrastructure` | SSR migration, Docker multi-service, local fonts, lint fixes | — |
| 1 | `feature/phase1-auth` | PostgreSQL, Prisma, NextAuth, registration, login, sessions | Phase 0 |
| 2 | `feature/phase2-listings` | Car CRUD, photo upload, inventory page, detail page, sell form | Phase 1 |
| 3 | `feature/phase3-admin` | Admin panel: dashboard, listings, users, settings | Phase 2 |
| 4 | `feature/phase4-offers` | Special offers: admin CRUD, homepage section, time-gating | Phase 3 |
| 5 | `feature/phase5-translation` | OpenRouter AI translation proxy, translate buttons | Phase 3 |
| 6 | `feature/phase6-seo-legal` | PostHog, SEO, legal pages, DSA, accessibility | Phase 4 + 5 |

---

## Workflow Per Phase

1. `git checkout master`
2. `git checkout -b feature/phaseN-name`
3. Implement all tasks for the phase
4. `npm run build` — must pass with zero errors
5. `npm run lint` — must pass (warnings acceptable, zero errors)
6. `docker compose build` — must succeed
7. Commit with conventional commit message
8. `git checkout master && git merge feature/phaseN-name --no-ff`
9. Verify merged master builds cleanly
10. Proceed to next phase

---

## File Structure After All Phases

```
autonova-nextjs/
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── public/
│   ├── fonts/                    # Locally hosted Google Fonts
│   │   ├── BebasNeue-Regular.woff2
│   │   ├── Manrope-Variable.woff2
│   │   └── NotoSansArabic-Variable.woff2
│   ├── gallery/                  # Existing gallery images
│   └── ...
├── src/
│   ├── app/
│   │   ├── layout.tsx            # Root layout + PostHog + auth providers
│   │   ├── page.tsx              # Homepage (Hero + Offers + Cars + Services + About + Contact)
│   │   ├── globals.css           # Extended with new component styles
│   │   ├── sitemap.ts            # Dynamic sitemap
│   │   ├── robots.ts             # robots.txt
│   │   ├── cars/
│   │   │   ├── page.tsx          # Inventory listing page
│   │   │   └── [id]/
│   │   │       └── page.tsx      # Listing detail page
│   │   ├── sell/
│   │   │   └── page.tsx          # Listing submission form
│   │   ├── my-listings/
│   │   │   └── page.tsx          # User's listings dashboard
│   │   ├── login/
│   │   │   └── page.tsx
│   │   ├── register/
│   │   │   └── page.tsx
│   │   ├── forgot-password/
│   │   │   └── page.tsx
│   │   ├── reset-password/
│   │   │   └── page.tsx
│   │   ├── impressum/
│   │   │   └── page.tsx
│   │   ├── datenschutz/
│   │   │   └── page.tsx
│   │   ├── admin/
│   │   │   ├── layout.tsx        # Admin layout + sidebar
│   │   │   ├── page.tsx          # Dashboard
│   │   │   ├── listings/
│   │   │   │   ├── page.tsx      # Listings table
│   │   │   │   └── [id]/
│   │   │   │       └── edit/
│   │   │   │           └── page.tsx
│   │   │   ├── users/
│   │   │   │   └── page.tsx
│   │   │   ├── offers/
│   │   │   │   └── page.tsx
│   │   │   └── settings/
│   │   │       └── page.tsx
│   │   └── api/
│   │       ├── auth/
│   │       │   ├── [...nextauth]/
│   │       │   │   └── route.ts
│   │       │   ├── register/
│   │       │   │   └── route.ts
│   │       │   ├── forgot-password/
│   │       │   │   └── route.ts
│   │       │   └── reset-password/
│   │       │       └── route.ts
│   │       ├── listings/
│   │       │   ├── route.ts      # GET (public list) + POST (create)
│   │       │   ├── my/
│   │       │   │   └── route.ts  # GET (user's listings)
│   │       │   └── [id]/
│   │       │       ├── route.ts  # GET + PUT + DELETE
│   │       │       └── status/
│   │       │           └── route.ts  # PATCH (approve/reject)
│   │       ├── offers/
│   │       │   ├── route.ts      # GET (active) + POST (create)
│   │       │   ├── all/
│   │       │   │   └── route.ts  # GET (admin: all)
│   │       │   └── [id]/
│   │       │       └── route.ts  # PUT + DELETE
│   │       ├── settings/
│   │       │   ├── route.ts      # GET + PUT (admin)
│   │       │   └── public/
│   │       │       └── route.ts  # GET (public settings)
│   │       ├── admin/
│   │       │   └── stats/
│   │       │       └── route.ts  # GET dashboard stats
│   │       ├── translate/
│   │       │   └── route.ts      # POST (AI translation proxy)
│   │       ├── upload/
│   │       │   ├── route.ts      # POST (upload photo)
│   │       │   └── [filename]/
│   │       │       └── route.ts  # DELETE
│   │       └── files/
│   │           └── [filename]/
│   │               └── route.ts  # GET (serve uploaded file)
│   ├── components/
│   │   ├── AboutSection.tsx      # Existing
│   │   ├── BackButton.tsx        # Existing
│   │   ├── CarsSection.tsx       # Updated: fetch from DB
│   │   ├── ContactSection.tsx    # Existing
│   │   ├── Footer.tsx            # Existing (updated legal links)
│   │   ├── Hero.tsx              # Existing
│   │   ├── Navbar.tsx            # Updated: auth state, login/register links
│   │   ├── ParticleCanvas.tsx    # Existing (lint fixed)
│   │   ├── ServicesSection.tsx   # Existing
│   │   ├── WhatsAppButton.tsx    # Updated: dynamic number from DB
│   │   ├── SpecialOffersSection.tsx  # NEW
│   │   ├── PhotoCarousel.tsx     # NEW
│   │   ├── ListingCard.tsx       # NEW
│   │   ├── FilterSidebar.tsx     # NEW
│   │   ├── Pagination.tsx        # NEW
│   │   ├── TranslateButton.tsx   # NEW
│   │   ├── Toast.tsx             # NEW
│   │   ├── Modal.tsx             # NEW
│   │   ├── PostHogProvider.tsx   # NEW
│   │   └── ReportButton.tsx      # NEW (DSA Article 16)
│   ├── contexts/
│   │   └── LanguageContext.tsx    # Existing
│   ├── hooks/
│   │   ├── useAnimations.ts      # Existing
│   │   ├── useLanguage.ts        # Existing
│   │   └── useTheme.ts           # Fixed
│   ├── lib/
│   │   ├── constants.ts          # Existing (services + contact only)
│   │   ├── translations.ts       # Extended with new keys
│   │   ├── prisma.ts             # NEW: Prisma client singleton
│   │   ├── auth.ts               # NEW: NextAuth config
│   │   ├── auth-utils.ts         # NEW: session helpers
│   │   ├── encryption.ts         # NEW: AES encrypt/decrypt
│   │   ├── posthog.ts            # NEW: PostHog client
│   │   └── upload.ts             # NEW: file upload utilities
│   └── types/
│       └── index.ts              # Extended with new types
├── .env.example                  # NEW: template (no secrets)
├── .env                          # LOCAL ONLY, gitignored
├── docker-compose.yml            # Rewritten: 3 services
├── Dockerfile                    # Rewritten: SSR
├── nginx.conf                    # Rewritten: reverse proxy
├── prd.md                        # Updated
├── plan.md                       # This file
├── package.json                  # Updated with new deps
└── tsconfig.json                 # Unchanged
```
