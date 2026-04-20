# AutoNova — Admin Control Panel PRD

**Project:** AutoNova Fahrzeughandel & Fahrzeugservice  
**Feature:** Admin Control Panel  
**Version:** 3.1  
**Date:** 2026-04-20  
**Author:** AI-assisted design

---

## 1. Overview

AutoNova is a Next.js 16 website for a German car dealership. The site is currently driven entirely by **hardcoded TypeScript data files** (`src/lib/cars.ts`, `src/lib/constants.ts`) with static translations in `src/lib/translations/{en,de,ar}.ts`. All displayed content — car listings, services, gallery images, and contact details — is embedded in source code and requires a developer to change.

This PRD defines the requirements for an **Admin Control Panel** that lets the business owner update every piece of editable site content through a secure, password-protected browser interface — without touching source code or requiring a developer.

---

## 2. Goals & Non-Goals

### Goals
- Provide a full-featured CRUD admin panel accessible at `/admin`
- Persist all mutable data in a **SQLite database** on the server (`data/database.sqlite` via `better-sqlite3`)
- The homepage reads from the SQLite database at runtime (via API fetch), falling back to hardcoded defaults
- Fully support **English, German, and Arabic** UI throughout the admin panel
- Support RTL layout when Arabic is selected in the admin panel
- Keep the homepage design **100% visually identical** — zero CSS changes to existing styles
- Enforce security: session token auth, password hashing (scrypt), rate limiting
- Provide a password-reset recovery mechanism via `ADMIN_RESET_WORD` → resets password to `ADMIN_RESET_PASSWORD` as specified in `.env`
- Organize files so **no single file exceeds ~600 lines** of code
- Ensure no conflicts between homepage features and admin panel features

### Non-Goals
- No external database server (Postgres, etc.) — uses embedded SQLite via `better-sqlite3`
- No public user accounts or registration
- No image upload to external CDN (images stored locally in `public/uploads/`)
- No significant changes to homepage visual design or existing CSS
- No separate admin authentication database
- No drag-and-drop reordering (use up/down arrow buttons instead)

---

## 3. Architecture Overview

**Key Architecture Decision:** The project currently uses `output: 'export'` (static site generation). To support API routes for the admin panel, the project must switch to **server mode** (`next start`). The app runs as a Node.js server managed by PM2, with a reverse proxy (Caddy or Nginx) for SSL termination.

```
Next.js 16 (App Router, Server Mode)
│
├── /src/app/                         ← Homepage (unchanged design)
│   ├── page.tsx                      ← Home page
│   ├── layout.tsx                    ← Root layout with LanguageProvider
│   ├── globals.css                   ← CSS entry point
│   ├── styles/                       ← Homepage CSS partials (unchanged)
│   ├── impressum/page.tsx
│   ├── datenschutz/page.tsx
│   │
│   ├── admin/                         ← Admin section (client components)
│   │   ├── layout.tsx                 ← Admin shell: sidebar + auth guard + language
│   │   ├── page.tsx                  ← Redirect → /admin/login
│   │   ├── login/
│   │   │   └── page.tsx              ← Login page (standalone, no sidebar)
│   │   └── dashboard/
│   │       ├── page.tsx              ← Dashboard overview (stats + quick links)
│   │       ├── cars/
│   │       │   ├── page.tsx          ← Cars list (table view)
│   │       │   └── new/page.tsx      ← Car add form
│   │       │   └── [id]/page.tsx      ← Car edit form
│   │       ├── services/
│   │       │   ├── page.tsx          ← Services list
│   │       │   └── new/page.tsx      ← Service add form
│   │       │   └── [id]/page.tsx      ← Service edit form
│   │       ├── gallery/
│   │       │   ├── page.tsx          ← Gallery grid
│   │       │   └── new/page.tsx      ← Gallery image add form
│   │       │   └── [id]/page.tsx      ← Gallery image edit form
│   │       ├── contact/
│   │       │   └── page.tsx          ← Contact info form (single-record edit)
│   │       └── password/
│   │           └── page.tsx          ← Password change form
│   │
│   ├── api/
│   │   ├── admin/                     ← Authenticated API routes
│   │   │   ├── auth/route.ts          ← POST login, DELETE logout
│   │   │   ├── cars/route.ts          ← GET (list) / POST (create)
│   │   │   ├── cars/[id]/route.ts     ← GET (single) / PUT (update) / DELETE
│   │   │   ├── services/route.ts      ← GET / POST
│   │   │   ├── services/[id]/route.ts ← GET / PUT / DELETE
│   │   │   ├── gallery/route.ts      ← GET / POST
│   │   │   ├── gallery/[id]/route.ts  ← GET / PUT / DELETE
│   │   │   ├── contact/route.ts       ← GET / PUT (single record)
│   │   │   └── password/route.ts      ← PUT (change password)
│   │   └── data/                       ← Public read-only data endpoints
│   │       ├── cars/route.ts           ← GET (for homepage)
│   │       ├── services/route.ts       ← GET (for homepage)
│   │       ├── gallery/route.ts        ← GET (for homepage)
│   │       └── contact/route.ts        ← GET (for homepage)
│
├── /src/components/                   ← Homepage components (unchanged design)
│   ├── index.ts
│   ├── Navbar.tsx, Hero.tsx, CarsSection.tsx, CarCard.tsx
│   ├── ServicesSection.tsx, AboutSection.tsx
│   ├── ContactSection.tsx, Footer.tsx, WhatsAppButton.tsx
│   ├── LegalPageLayout.tsx, ParticleCanvas.tsx, BackButton.tsx
│   └── admin/                          ← Admin UI components
│       ├── AdminLayout.tsx             ← Sidebar navigation + top bar
│       ├── AdminSidebar.tsx            ← Sidebar with section links
│       ├── AdminHeader.tsx             ← Header with language switcher + logout
│       ├── LangTabs.tsx                ← EN/DE/AR tab switcher for i18n fields
│       ├── FormField.tsx                ← Reusable form field wrapper
│       ├── ConfirmDialog.tsx            ← Delete confirmation modal
│       ├── Toast.tsx                    ← Success/error notifications
│       ├── CarList.tsx                  ← Car table display component
│       ├── CarForm.tsx                  ← Car add/edit form component
│       ├── CarFormSpecs.tsx             ← Specs sub-form component
│       ├── CarFormImages.tsx            ← Images sub-form component
│       ├── CarFormFeatures.tsx          ← Features sub-form component
│       ├── CarFormTechData.tsx          ← Technical data sub-form component
│       ├── ServiceList.tsx              ← Service list component
│       ├── ServiceForm.tsx              ← Service add/edit form component
│       ├── GalleryList.tsx              ← Gallery grid component
│       ├── GalleryForm.tsx              ← Gallery add/edit form component
│       ├── ContactForm.tsx              ← Contact info form component
│       └── PasswordForm.tsx             ← Password change form component
│
├── /src/contexts/
│   ├── index.ts
│   └── LanguageContext.tsx              ← Homepage language context (unchanged)
│
├── /src/hooks/
│   ├── index.ts
│   ├── useLanguage.ts
│   ├── useTheme.ts
│   ├── useAnimations.ts
│   └── useAdminData.ts                ← Client hook: fetch homepage data from API
│
├── /src/lib/
│   ├── cars.ts                         ← Car inventory data (defaults for seeding)
│   ├── constants.ts                    ← Contact info, services, gallery (defaults)
│   ├── translations.ts                 ← Legacy shim (re-exports)
│   ├── translations/
│   │   ├── index.ts                    ← Barrel — combines all languages
│   │   ├── en.ts                       ← English strings (homepage + admin)
│   │   de.ts                           ← German strings (homepage + admin)
│   │   └── ar.ts                       ← Arabic strings (homepage + admin)
│   ├── db.ts                           ← SQLite database module (better-sqlite3)
│   ├── cars-db.ts                      ← Car data access layer (sync, seeds from cars.ts)
│   ├── auth.ts                         ← Client-side auth helpers (isAuthenticated, getSessionToken)
│   └── admin/                          ← Admin server-side logic
│       ├── sessions.ts                 ← Session CRUD (SQLite-backed)
│       └── admin_auth.ts               ← Password hash/verify, admin settings (SQLite-backed)
│
├── /src/types/
│   └── index.ts                        ← Shared TypeScript types (extended with admin types)
│
├── /data/                              ← Persistent SQLite database (gitignored)
│   └── database.sqlite                     ← SQLite database file (auto-created at runtime)
│
├── /public/                             ← Static assets (unchanged)
│
├── /src/app/styles/admin/              ← Admin panel CSS modules
│   ├── admin-layout.css               ← Sidebar, header, page shell
│   ├── admin-forms.css                 ← Form fields, tabs, validation
│   ├── admin-tables.css                ← List tables, action buttons
│   └── admin-auth.css                  ← Login page styles
│
├── next.config.ts                      ← REMOVE output: 'export'
├── deploy.sh                           ← PM2-based deployment script
├── .env.example                        ← Updated with ADMIN_PASSWORD, ADMIN_SECRET
└── .gitignore                          ← Updated: /data/*.db, /data/*.db-wal, /data/*.db-shm
```

---

## 4. Authentication

### 4.1 Login Flow
1. Admin navigates to `/admin` (redirects to `/admin/login`)
2. Single-password form is displayed (no username — single admin account)
3. On submit, `POST /api/admin/login` is called with `{ password }`
4. API hashes the submitted password with scrypt using a random salt and compares against the password hash stored in the SQLite database
5. **Recovery keyword:** If the submitted password matches `ADMIN_RESET_WORD` defined in environment variables:
   - The system resets the admin password hash in SQLite to `ADMIN_RESET_PASSWORD`
   - Returns a success message (does NOT auto-login): "Password was reset to default. Please login with new password."
   - Logs to console: `[ADMIN] Password reset via recovery keyword at <timestamp>`
6. On success: a signed session token is set as an **HttpOnly, Secure, SameSite=Strict cookie** named `autonova_session`
7. On failure: error message shown; no cookie set

### 4.2 Session Token Structure
- Token format: random UUID (generated via `crypto.randomUUID()`)
- Stored in SQLite `sessions` table with `created_at` and `expires_at` timestamps
- Validated server-side: token must exist in DB and `expires_at` must be in the future
- Sessions expire after **24 hours** (rolling — validated on each request)
- On each successful API call, the session cookie is refreshed (rolling 24-hour expiry)

### 4.3 Session Validation
- Every `/api/admin/*` route validates the `admin_session` cookie via helper `validateSession(request)` in `src/lib/admin/auth.ts`
- Returns 401 if invalid or expired
- Sessions expire after **24 hours** (rolling)

### 4.4 Rate Limiting
- In-memory attempt counter keyed by IP address
- **5 wrong attempts** → **15-minute lockout** for that IP
- Counter resets on successful login
- Implemented in `src/lib/admin/auth.ts`

### 4.5 Password Change
- Form at `/admin/dashboard/password` with fields:
  - Current password
  - New password (min 8 chars)
  - Confirm new password
- On success: the password hash is updated in the SQLite database
- Old session is invalidated, new session created
- Cannot reuse current password

### 4.6 Password Reset (Recovery Keyword)
- If the admin enters `ADMIN_RESET_WORD` (from `.env`) in the password field at login:
  1. The system resets the admin password hash in SQLite to the hash of `ADMIN_RESET_PASSWORD`
  2. Returns a success message: "Password was reset to default. Please login with new password." (status 401)
  3. The admin must then login again with the new password (`ADMIN_RESET_PASSWORD`)
  4. The event is logged to console: `[ADMIN] Password reset via recovery keyword at <timestamp>`
- This is a documented recovery mechanism for the owner — no developer access needed

---

## 5. Data Store

All mutable data is stored in a **SQLite database** (`data/database.sqlite`) via `better-sqlite3`. The database is created automatically on first run with three tables: `cars`, `sessions`, and `admin_settings`.

The homepage components fetch from `/api/data/*` endpoints (public, no auth required). These endpoints read from the SQLite database, falling back to hardcoded TypeScript defaults if the database is empty.

### 5.1 Database Schema

```sql
CREATE TABLE cars (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL          -- JSON string of full Car object
);

CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,  -- Unix timestamp (ms)
  expires_at INTEGER NOT NULL   -- Unix timestamp (ms)
);

CREATE TABLE admin_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
```

### 5.2 Database Module (`src/lib/db.ts`)

The `db` object provides three namespaces:

**`db.cars`** — Car CRUD:
- `getAll(): Car[]` — returns all cars as parsed objects
- `getById(id: string): Car | undefined`
- `save(car: Car): boolean` — insert or update
- `saveAll(cars: Car[]): boolean` — batch insert/update (transaction)
- `delete(id: string): boolean`

**`db.sessions`** — Session management:
- `create(token: string, createdAt: number, expiresAt: number): void`
- `validate(token: string): boolean` — checks existence and expiry
- `invalidate(token: string): void` — deletes single session
- `invalidateAll(): void` — deletes all sessions

**`db.admin`** — Key-value store for admin settings:
- `get(key: string): string | undefined`
- `set(key: string, value: string): void`

### 5.3 Car Seeding

On first boot, `cars-db.ts` checks if the `cars` table is empty. If so, it seeds from `src/lib/cars.ts` (the hardcoded defaults). This happens synchronously on the first call to `getCars()`.

### 5.4 Admin Settings

The `admin_settings` table stores:
- `passwordHash` — scrypt hash of the admin password
- `passwordUpdatedAt` — ISO timestamp of last password change

On first run (no `passwordHash` in DB), the system reads `ADMIN_PASSWORD` from environment, hashes it, and stores it in the DB.

---

## 6. Admin Panel Sections

### 6.1 Cars Management (`/admin/dashboard/cars`)

**List View (`/admin/dashboard/cars`):**
- Responsive table/card list of all car listings
- Columns: thumbnail, title, year, mileage, price, actions
- Action buttons: Edit (pencil icon), Delete (trash icon)
- "Add New Car" button at top
- Delete triggers confirmation dialog: "Are you sure you want to delete [title]?"

**Add Form (`/admin/dashboard/cars/new`):**
**Edit Form (`/admin/dashboard/cars/[id]`):**
Fields:
- Title (text input, required)
- Year (text input, required)
- Mileage (text input)
- Price (text input, required, e.g. "€7,900")
- Negotiable (checkbox)
- Badge (dropdown: none, featured, new, hot)
- Main Image path (auto-populated after drag-and-drop upload via `/uploads/cars/{carId}/{filename}`)
- Additional Images (repeatable list: add/remove paths)
- Specs (repeatable rows: icon dropdown or text, value text, label key text)
- Technical Data (repeatable rows: label key, value text OR value key)
- Features (multi-select tag input from predefined `feature.*` keys)
- Description (LangTabs component: EN textarea / DE textarea / AR textarea)

**Validation:**
- Title, Year, Price are required
- At least one image required

**API:**
- `GET /api/admin/cars` — list all
- `POST /api/admin/cars` — create new
- `GET /api/admin/cars/[id]` — get single
- `PUT /api/admin/cars/[id]` — update
- `DELETE /api/admin/cars/[id]` — delete

### 6.2 Services Management (`/admin/dashboard/services`)

**List View:**
- Card/table layout: icon, title (in current admin language), description preview, order arrows
- Action buttons: Edit, Delete (with confirmation)
- "Add Service" button
- Up/down arrows to reorder (modifies `order` field)

**Add / Edit Form:**
- Icon selector (dropdown of supported FA icon names)
- Title: LangTabs — EN / DE / AR (text inputs)
- Description: LangTabs — EN / DE / AR (textareas)

**API:**
- `GET /api/admin/services` — list all (sorted by `order`)
- `POST /api/admin/services` — create
- `PUT /api/admin/services/[id]` — update
- `DELETE /api/admin/services/[id]` — delete

### 6.3 Gallery Management (`/admin/dashboard/gallery`)

**List View:**
- Thumbnail grid with captions and order numbers
- Up/down arrows for reordering
- Edit / Delete buttons per image
- "Add Image" button

**Add / Edit Form:**
- Image path (text field: e.g. `/gallery/new-photo.jpg`)
- Alt text: LangTabs — EN / DE / AR
- Caption: LangTabs — EN / DE / AR

**API:**
- `GET /api/admin/gallery` — list all (sorted by `order`)
- `POST /api/admin/gallery` — create
- `PUT /api/admin/gallery/[id]` — update
- `DELETE /api/admin/gallery/[id]` — delete

### 6.4 Contact & Business Info (`/admin/dashboard/contact`)

**Single form (no list view — one record only):**

| Field | Input Type | Notes |
|---|---|---|
| Phone number | text | e.g. "01634054094" |
| WhatsApp number | text | digits only, e.g. "491634054094" |
| Email address | email | |
| Street address | textarea | Multi-line |
| Google Maps embed URL | text | Full iframe src URL |
| Opening hours — EN | textarea | |
| Opening hours — DE | textarea | |
| Opening hours — AR | textarea | |
| Instagram profile URL | url | e.g. "https://instagram.com/auto_nova26603" |

- **Save** button calls `PUT /api/admin/contact`
- Changes take effect on homepage immediately (next page load)

### 6.5 Password Management (`/admin/dashboard/password`)

Form fields:
- Current password (password input)
- New password (password input, min 8 chars)
- Confirm new password (password input)

Validation:
- Current password must match
- New password min 8 characters
- New and confirm must match
- Cannot reuse current password

On success: session information updated, old session invalidated, new session created.

### 6.6 Dashboard Overview (`/admin/dashboard`)

Simple stats page:
- Total cars count
- Total services count
- Total gallery images count
- Quick-link cards to each section
- "Last updated" timestamps from JSON files

---

## 7. Public Data API (Homepage Integration)

The homepage components must be updated to fetch data from the server at runtime instead of importing hardcoded constants. This is the **only** change to homepage code — no CSS or HTML structural changes.

### 7.1 Public Endpoints (No Auth Required)
- `GET /api/data/cars` → returns cars from SQLite, or seeds from `cars.ts` if DB is empty
- `GET /api/data/services` → returns services from SQLite (or TS defaults)
- `GET /api/data/gallery` → returns gallery from SQLite (or TS defaults)
- `GET /api/data/contact` → returns contact info from SQLite (or TS defaults)

These endpoints:
- Have **no authentication requirement** (public read-only)
- Return JSON with proper cache headers (`Cache-Control: public, max-age=60`)
- Fall back to hardcoded defaults if SQLite database is empty or not yet seeded

### 7.2 Homepage Component Changes

The following homepage components will be updated to fetch from the API:

| Component | Current Source | New Source |
|---|---|---|
| `CarsSection.tsx` | `import { cars } from '@/lib/constants'` | `useAdminData('/api/data/cars', cars)` hook |
| `CarCard.tsx` | `import { WHATSAPP_NUMBER } from '@/lib/constants'` | Receives `whatsapp` as prop from parent context |
| `ServicesSection.tsx` | `import { services } from '@/lib/constants'` | `useAdminData('/api/data/services', services)` |
| `AboutSection.tsx` | `import { galleryImages } from '@/lib/constants'` | `useAdminData('/api/data/gallery', galleryImages)` |
| `ContactSection.tsx` | `import { WHATSAPP_NUMBER, EMAIL, ADDRESS, PHONE }` | `useAdminData('/api/data/contact', defaultContact)` |
| `Footer.tsx` | `import { WHATSAPP_NUMBER, EMAIL, PHONE }` | `useAdminData('/api/data/contact', defaultContact)` |
| `WhatsAppButton.tsx` | `import { WHATSAPP_NUMBER }` | `useAdminData('/api/data/contact', defaultContact)` |

**Critical Rule:** The homepage design must remain 100% visually identical. Only the data source changes. No CSS changes, no structural HTML changes. While data loads, the components show the hardcoded defaults as initial state (no loading spinners on homepage).

### 7.3 Data Hook (`src/hooks/useAdminData.ts`)
```ts
function useAdminData<T>(url: string, fallback: T): { data: T; loading: boolean; refetch: () => void }
```
- Returns `fallback` immediately (synchronous, no layout shift)
- Fetches from API in the background
- Updates state when response arrives
- No loading spinners or skeleton screens — just seamless data refresh

---

## 8. Multilingual Admin UI

### 8.1 Admin Language System
- The admin panel has its **own language state**, independent of the homepage language
- A language switcher in the admin header (top-right) lets the admin choose EN/DE/AR
- Admin language preference is saved in `localStorage` under key `autonova-admin-lang`
- Admin language state does NOT affect the homepage language

### 8.2 Admin Translation Keys
All admin UI text is stored in `src/lib/translations/{en,de,ar}.ts` as new keys prefixed `admin.*`:

**Login Page:**
- `admin.login.title`, `admin.login.password`, `admin.login.submit`, `admin.login.error`, `admin.login.rateLimit`, `admin.login.resetWarning`

**Dashboard:**
- `admin.dashboard.title`, `admin.dashboard.cars`, `admin.dashboard.services`, `admin.dashboard.gallery`, `admin.dashboard.contact`, `admin.dashboard.password`, `admin.dashboard.totalCars`, `admin.dashboard.totalServices`, `admin.dashboard.totalGallery`

**Cars Section:**
- `admin.cars.title`, `admin.cars.add`, `admin.cars.edit`, `admin.cars.delete`, `admin.cars.confirmDelete`, `admin.cars.fieldTitle`, `admin.cars.fieldYear`, `admin.cars.fieldMileage`, `admin.cars.fieldPrice`, `admin.cars.fieldNegotiable`, `admin.cars.fieldBadge`, `admin.cars.fieldImage`, `admin.cars.fieldImages`, `admin.cars.fieldSpecs`, `admin.cars.fieldTechData`, `admin.cars.fieldFeatures`, `admin.cars.fieldDescription`, `admin.cars.save`, `admin.cars.cancel`, `admin.cars.saved`, `admin.cars.deleted`, `admin.cars.requiredFields`

**Services Section:**
- `admin.services.title`, `admin.services.add`, `admin.services.edit`, `admin.services.delete`, `admin.services.confirmDelete`, `admin.services.fieldIcon`, `admin.services.fieldTitle`, `admin.services.fieldDesc`, `admin.services.save`, `admin.services.cancel`, `admin.services.saved`, `admin.services.deleted`, `admin.services.moveUp`, `admin.services.moveDown`

**Gallery Section:**
- `admin.gallery.title`, `admin.gallery.add`, `admin.gallery.edit`, `admin.gallery.delete`, `admin.gallery.confirmDelete`, `admin.gallery.fieldSrc`, `admin.gallery.fieldAlt`, `admin.gallery.fieldCaption`, `admin.gallery.save`, `admin.gallery.cancel`, `admin.gallery.saved`, `admin.gallery.deleted`, `admin.gallery.moveUp`, `admin.gallery.moveDown`

**Contact Section:**
- `admin.contact.title`, `admin.contact.fieldPhone`, `admin.contact.fieldWhatsapp`, `admin.contact.fieldEmail`, `admin.contact.fieldAddress`, `admin.contact.fieldMap`, `admin.contact.fieldHours`, `admin.contact.fieldInstagram`, `admin.contact.save`, `admin.contact.saved`

**Password Section:**
- `admin.password.title`, `admin.password.current`, `admin.password.new`, `admin.password.confirm`, `admin.password.save`, `admin.password.saved`, `admin.password.mismatch`, `admin.password.tooShort`, `admin.password.wrongCurrent`, `admin.password.sameAsOld`

**Common:**
- `admin.common.save`, `admin.common.cancel`, `admin.common.delete`, `admin.common.edit`, `admin.common.add`, `admin.common.confirm`, `admin.common.lang`, `admin.common.logout`, `admin.common.loading`, `admin.common.error`, `admin.common.success`, `admin.common.noData`, `admin.common.search`

### 8.3 RTL Support in Admin
- When Arabic is selected, the admin layout switches to RTL:
  - Sidebar moves from left to right
  - Text alignment flips
  - Form labels and inputs reflow
- Achieved via `dir="rtl"` on the admin layout wrapper `<div>`
- CSS uses logical properties (`margin-inline-start`, `padding-inline-end`) or `[dir="rtl"]` selectors

---

## 9. Security Requirements

| Requirement | Implementation |
|---|---|
| Password never stored in plaintext | HMAC-SHA256 hash comparison via Node.js `crypto` |
| API admin routes protected | `admin_session` HttpOnly cookie + HMAC signature validation |
| CSRF protection | `SameSite=Strict` cookie attribute |
| Rate limiting | In-memory attempt counter (5 fails → 15 min lockout per IP) |
| No secrets in client bundle | All auth logic in server-side API routes only |
| `.env` never committed | Already in `.gitignore` |
| Magic reset is logged | Console log with timestamp when recovery keyword is used |
| Session expiry | 24-hour rolling expiry on each successful API call |
| Public data endpoints | Read-only, no write access, no auth required |
| Input sanitization | All user input sanitized before writing to JSON files |
| Directory traversal | API routes validate file paths, prevent `../` sequences |

---

## 10. Image Upload & Optimization Pipeline

All images uploaded through the admin panel are automatically processed server-side using **Sharp**, a high-performance Node.js image processing library.

### 10.1 Client-Side Pre-Compression

Before any file is sent to the server, the browser performs lightweight compression via the Canvas API:

- Images **< 300 KB** are skipped (not worth the CPU cost)
- Images are scaled down to a maximum of **1 800 × 1 800 px** (preserving aspect ratio)
- Encoded as **JPEG at 82 % quality** before upload — significantly reducing transfer size
- Falls back gracefully if the browser cannot decode the image

### 10.2 Server-Side Processing (`src/lib/image-processing.ts`)

Every uploaded file is converted and saved at **three sizes simultaneously** (parallel processing):

| Variant | Resolution | Quality | Use Case |
|---|---|---|---|
| **Full** (`{uuid}.webp`) | 1 600 × 1 200 max | 80 % WebP | Lightbox / zoom view |
| **Medium** (`{uuid}_md.webp`) | 900 × 600 max | 78 % WebP | Car detail page / gallery |
| **Thumbnail** (`{uuid}_thumb.webp`) | 480 × 320 (cover crop) | 70 % WebP | Car listings, admin grid |

All variants use `smartSubsample: true` and `effort: 4` for Sharp's WebP encoder — the optimal balance of speed vs. compression ratio.

### 10.3 Parallel Upload (Client)

The `CarForm` component uploads multiple files in **parallel batches of 3**, rather than one at a time:

```
Files selected → compress in browser → upload batch of 3 concurrently → show progress bar
```

- A live progress bar displays `Uploading 2 / 5 images…` during batch uploads
- All successfully uploaded URLs are added to the car's image list atomically after the batch completes
- Failed files are silently skipped (URL = `null`) without blocking other uploads

### 10.4 API Response

`POST /api/admin/upload` returns:

```json
{
  "success": true,
  "url": "/uploads/cars/{carId}/{uuid}.webp",
  "mediumUrl": "/uploads/cars/{carId}/{uuid}_md.webp",
  "thumbnailUrl": "/uploads/cars/{carId}/{uuid}_thumb.webp",
  "filename": "{uuid}.webp",
  "mediumFilename": "{uuid}_md.webp",
  "thumbnailFilename": "{uuid}_thumb.webp",
  "stats": {
    "originalKB": 2140,
    "processedKB": 145,
    "thumbnailKB": 22,
    "compressionRatio": 93
  }
}
```

### 10.5 Compression Stats (Logged Server-Side)

Every upload logs a one-line summary to stdout:

```
Image processed: 2140KB → full:145KB, thumb:22KB (93% reduction)
```

### 10.6 File Size Limits

| Limit | Value | Notes |
|---|---|---|
| Max upload size | 20 MB | Client pre-compression makes this rarely an issue |
| Accepted types | JPEG, PNG, GIF, WebP, AVIF | Validated server-side before processing |

### 10.7 Storage Path

All processed files are stored at:
```
public/uploads/cars/{carId}/{uuid}.webp
public/uploads/cars/{carId}/{uuid}_md.webp
public/uploads/cars/{carId}/{uuid}_thumb.webp
```

Deleting a car from the admin panel also removes its entire `public/uploads/cars/{carId}/` directory.

---

## 11. Deployment & Build Changes

### 10.1 Next.js Config Change
- **Remove** `output: 'export'` from `next.config.ts`
- Keep `trailingSlash: true` and `images: { unoptimized: true }`
- The project now runs as a Node.js server (`next start`) instead of static export

### 10.2 PM2 Process Manager
- App runs as a Node.js server via `next start` on port 80
- PM2 manages the process with auto-restart and log management
- `pnpm start` binds to `0.0.0.0:80` (accessible on all interfaces)
- A reverse proxy (Caddy or Nginx) handles SSL termination and proxies to port 80

### 10.3 Environment Variables
- `ADMIN_PASSWORD` — initial admin password (set in environment)
- `ADMIN_SECRET` — HMAC signing key for session tokens (long random hex string)

### 10.4 .gitignore Update
Add SQLite database patterns to gitignore:
```
/data/*.db
/data/*.db-wal
/data/*.db-shm
```

---

## 11. File Size & Code Organization Rules

- **No file may exceed ~600 lines** of code
- Admin components split into focused sub-components:
  - `CarList.tsx` (table display, ~150 lines)
  - `CarForm.tsx` (add/edit form, ~350 lines)
  - `CarFormSpecs.tsx` (specs sub-form, ~100 lines)
  - `CarFormImages.tsx` (image list sub-form, ~100 lines)
  - `CarFormFeatures.tsx` (features tags sub-form, ~100 lines)
  - `CarFormTechData.tsx` (technical data sub-form, ~100 lines)
  - Similar splits for services, gallery, contact
- Admin CSS split into partials (`admin-layout.css`, `admin-forms.css`, `admin-tables.css`, `admin-auth.css`)
- API routes each max ~150 lines; shared logic in `src/lib/admin/`
- Translation files may exceed 600 lines given the number of keys; keep them organized by section with clear comments

---

## 12. Homepage Component Integration Details

### 12.1 CarsSection.tsx Changes
- Initialize with `import { cars } from '@/lib/constants'` as fallback
- Use `useAdminData('/api/data/cars', cars)` to fetch live data
- When API data arrives, replace the static `cars` array
- The `Car` type already matches — no type changes needed
- `CarCard.tsx` receives `whatsapp` number from context or parent (passed from contact data)

### 12.2 ServicesSection.tsx Changes
- Initialize with `import { services } from '@/lib/constants'` as fallback
- Use `useAdminData('/api/data/services', services)` to fetch live data
- If service has `title`/`desc` override objects, use them; otherwise fall back to `t(titleKey)`/`t(descKey)`
- Icon map must be extensible for custom FA icons added via admin

### 12.3 AboutSection.tsx Changes
- Initialize with `import { galleryImages } from '@/lib/constants'` as fallback
- Use `useAdminData('/api/data/gallery', galleryImages)` to fetch live data
- Gallery data now includes i18n `alt` and `caption` objects

### 12.4 ContactSection.tsx Changes
- Initialize with hardcoded `WHATSAPP_NUMBER, EMAIL, ADDRESS, PHONE` as fallback
- Use `useAdminData('/api/data/contact', defaultContact)` to fetch live data
- Map embed URL now comes from data (was hardcoded iframe src)
- Opening hours now come from i18n object (was hardcoded English text)

### 12.5 Footer.tsx Changes
- Initialize with hardcoded constants as fallback
- Use `useAdminData('/api/data/contact', defaultContact)` to fetch live data
- Instagram URL now comes from data (was hardcoded)

### 12.6 WhatsAppButton.tsx Changes
- Initialize with `WHATSAPP_NUMBER` from constants
- Use `useAdminData('/api/data/contact', defaultContact)` to fetch live data
- Use `contact.whatsapp` from fetched data

---

## 13. Types Reference (Extended)

The existing `src/types/index.ts` will be extended with:

```ts
// Existing types remain unchanged:
// Language, Translation, CarSpec, CarTechnicalData, Car, Service, GalleryImage

// New admin data types:
export interface CarData extends Car {
  description?: { en: string; de: string; ar: string };
}

export interface ServiceData extends Service {
  id: string;
  title?: { en: string; de: string; ar: string };
  desc?: { en: string; de: string; ar: string };
  order: number;
}

export interface GalleryImageData {
  id: string;
  src: string;
  alt: { en: string; de: string; ar: string };
  caption: { en: string; de: string; ar: string };
  order: number;
}

export interface ContactData {
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  mapEmbedUrl: string;
  openingHours: { en: string; de: string; ar: string };
  instagram: string;
}
```

---

## 15. Acceptance Criteria

### Cars
- [ ] Admin can add a car with all fields including i18n description
- [ ] Admin can edit any field of an existing car
- [ ] Admin can delete a car (with confirmation dialog)
- [ ] Changes appear on the homepage on next page load
- [ ] All three languages work for description text
- [ ] Deleted car is completely removed from homepage

### Image Upload & Optimization
- [x] Uploaded images are automatically converted to WebP format
- [x] Three sizes are generated per upload: full (1600px), medium (900px), thumbnail (480px)
- [x] Client-side pre-compression reduces file size before upload (max 1800px, JPEG 82%)
- [x] Multiple files upload in parallel batches of 3 (not sequentially)
- [x] Live progress bar shows `Uploading N / total images…` during batch uploads
- [x] Compression stats are logged to server console on every upload
- [x] Deleting a car removes all its uploaded image files from disk
- [x] Max upload size is 20 MB; accepted types: JPEG, PNG, GIF, WebP, AVIF

### Services
- [ ] Admin can add a service with EN/DE/AR title and description
- [ ] Admin can edit icon, text, and display order
- [ ] Admin can delete a service (with confirmation)
- [ ] Services display correctly on homepage in all 3 languages

### Gallery
- [ ] Admin can add images to the About section gallery
- [ ] Admin can reorder images (up/down)
- [ ] Admin can edit alt text and captions in EN/DE/AR
- [ ] Admin can delete images (with confirmation)

### Contact Info
- [ ] Admin can update phone, WhatsApp, email, address, map URL, hours, Instagram
- [ ] Changes reflected on homepage contact section immediately
- [ ] WhatsApp button uses updated WhatsApp number
- [ ] Footer uses updated contact info
- [ ] Map embed URL can be changed to any Google Maps iframe

### Password
- [ ] Admin can change password from within the panel
- [ ] Password minimum 8 characters enforced
- [ ] Recovery keyword resets password to default and logs in
- [ ] Warning displayed after magic reset
- [ ] Old session invalidated on password change

### Security
- [ ] Unauthenticated requests to `/api/admin/*` return 401
- [ ] 5 wrong login attempts lock out for 15 minutes
- [ ] Session expires after 24 hours
- [ ] Public data endpoints (`/api/data/*`) work without auth
- [ ] `.env` is never committed to git

### i18n
- [ ] Admin panel UI works in EN, DE, AR
- [ ] RTL layout applied for AR in admin panel
- [ ] Admin language choice does NOT affect homepage language
- [ ] All admin labels, buttons, errors, and placeholders translated

### Homepage
- [ ] Homepage design is 100% visually identical to current version
- [ ] No CSS changes to existing homepage styles
- [ ] Homepage loads instantly (uses static fallback, then refreshes from API)
- [ ] All existing features still work (lightbox, scroll, animations, etc.)

---

## 16. Out-of-Scope (Future Phases)
- Image CDN / S3 upload (current: processed WebP files stored locally in `public/uploads/`)
- Multi-admin user accounts
- Audit log of changes
- Automatic site rebuild/deploy on change
- Analytics dashboard
- Dark mode for admin panel
- Drag-and-drop reordering (using up/down arrows instead)

---

## 15. Troubleshooting

### Admin Login Password Rejected

The SQLite database stores a persistent password hash. If login fails after confirming `ADMIN_PASSWORD` is correct in `.env`, the stored hash may be stale or corrupted. Reset it:

```bash
# Delete stored password hash (will be re-hashed from ADMIN_PASSWORD env var on next login)
sqlite3 ./data/database.sqlite "DELETE FROM admin_settings WHERE key IN ('passwordHash', 'passwordUpdatedAt');"
```

### Recovery Keyword Reset

If the admin forgets the password, enter `ADMIN_RESET_WORD` (from `.env`) in the login password field. This resets the password to `ADMIN_RESET_PASSWORD` without direct database access.

---

## 16. Structural Changes to Track in README

The following structural changes will be recorded in `README.md`:

1. **`next.config.ts`**: Removed `output: 'export'` — project now runs as Node.js server
2. **`/data/`** directory contains SQLite database `database.sqlite` (gitignored)
3. **`src/lib/db.ts`** added — SQLite database module with `better-sqlite3`
4. **`src/lib/cars-db.ts`** added — synchronous car data access layer (seeds from `cars.ts`)
5. **`/src/app/admin/`** route tree added (11+ pages)
6. **`/src/app/api/admin/`** API routes added (login, logout, cars, password, upload)
7. **`/src/app/api/data/`** public data endpoints added (4 route files)
8. **`src/lib/admin/`** split into `sessions.ts` and `admin_auth.ts` (SQLite-backed)
9. **`src/components/admin/`** added (16+ shared components)
10. **`src/app/styles/admin/`** CSS added (4 partial files)
11. **`src/hooks/useAdminData.ts`** added
12. **New env variables**: `ADMIN_PASSWORD`, `ADMIN_SECRET`, `ADMIN_RESET_WORD`, `ADMIN_RESET_PASSWORD`
13. **New `admin.*` translation keys** in all 3 language files (~60+ keys each)
14. **Homepage components updated** to fetch from API (6 components)
15. **`src/types/index.ts`** extended with `CarData`, `ServiceData`, `GalleryImageData`, `ContactData`
16. **PM2 process manager** for production deployment with auto-restart
17. **`deploy.sh` rewritten** for PM2-based deployment (no Docker)
18. **`.gitignore` updated** with `/data/*.db`, `/data/*.db-wal`, `/data/*.db-shm`
19. **`deploy.sh` updated** for PM2-based deployment
20. **`globals.css` updated** with admin CSS partial imports
21. **`package.json`** updated with `postinstall` script for `node-gyp rebuild`
22. **`.npmrc`** updated with `allow-build=better-sqlite3` for pnpm build scripts

---

*End of PRD*