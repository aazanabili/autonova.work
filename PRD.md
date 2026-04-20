# AutoNova — Admin Control Panel PRD

**Project:** AutoNova Fahrzeughandel & Fahrzeugservice  
**Feature:** Admin Control Panel  
**Version:** 3.0  
**Date:** 2026-04-13  
**Author:** AI-assisted design

---

## 1. Overview

AutoNova is a Next.js 16 website for a German car dealership. The site is currently driven entirely by **hardcoded TypeScript data files** (`src/lib/cars.ts`, `src/lib/constants.ts`) with static translations in `src/lib/translations/{en,de,ar}.ts`. All displayed content — car listings, services, gallery images, and contact details — is embedded in source code and requires a developer to change.

This PRD defines the requirements for an **Admin Control Panel** that lets the business owner update every piece of editable site content through a secure, password-protected browser interface — without touching source code or requiring a developer.

---

## 2. Goals & Non-Goals

### Goals
- Provide a full-featured CRUD admin panel accessible at `/admin`
- Persist all mutable data in a **JSON file store** on the server (Next.js API routes write to `data/*.json`)
- The homepage reads from JSON files at runtime (via API fetch), falling back to hardcoded defaults
- Fully support **English, German, and Arabic** UI throughout the admin panel
- Support RTL layout when Arabic is selected in the admin panel
- Keep the homepage design **100% visually identical** — zero CSS changes to existing styles
- Enforce security: session token auth, API secret header, password hashing, rate limiting
- Provide a password-reset recovery mechanism via a secure recovery keyword → resets password to default info specified in .env.local
- Organize files so **no single file exceeds ~600 lines** of code
- Ensure no conflicts between homepage features and admin panel features

### Non-Goals
- No backend database (SQLite, Postgres) — JSON file store only
- No public user accounts or registration
- No image upload to external CDN (images are referenced by path; admin enters the path)
- No significant changes to homepage visual design or existing CSS
- No separate admin authentication database
- No drag-and-drop reordering (use up/down arrow buttons instead)

---

## 3. Architecture Overview

**Key Architecture Decision:** The project currently uses `output: 'export'` (static site generation). To support API routes for the admin panel, the project must switch to **server mode** (`next start`). The Dockerfile must be updated to run the Next.js server instead of nginx serving static files. A reverse-proxy nginx config will still be used for SSL termination.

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
│   ├── cars.ts                         ← Car inventory data (defaults)
│   ├── constants.ts                    ← Contact info, services, gallery (defaults)
│   ├── translations.ts                 ← Legacy shim (re-exports)
│   ├── translations/
│   │   ├── index.ts                    ← Barrel — combines all languages
│   │   ├── en.ts                       ← English strings (homepage + admin)
│   │   de.ts                           ← German strings (homepage + admin)
│   │   └── ar.ts                       ← Arabic strings (homepage + admin)
│   └── admin/                          ← Admin server-side logic
│       ├── auth.ts                     ← Session, rate limiting, password hashing
│       ├── data-store.ts               ← JSON file reader/writer, seeding
│       └── seed.ts                     ← Seeds JSON files from TS defaults on first boot
│
├── /src/types/
│   └── index.ts                        ← Shared TypeScript types (extended with admin types)
│
├── /data/                              ← Persistent JSON data files (gitignored except .gitkeep)
│   ├── .gitkeep
│   ├── cars.json                       ← Created at runtime by seed
│   ├── services.json                   ← Created at runtime by seed
│   ├── gallery.json                    ← Created at runtime by seed
│   └── contact.json                    ← Created at runtime by seed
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
├── Dockerfile                          ← Updated for server mode
├── docker-compose.yml                  ← Updated with volume mount for /data/
├── .env.example                        ← Updated with ADMIN_PASSWORD, ADMIN_SECRET
└── .gitignore                          ← Updated: /data/*.json
```

---

## 4. Authentication

### 4.1 Login Flow
1. Admin navigates to `/admin` (redirects to `/admin/login`)
2. Single-password form is displayed (no username — single admin account)
3. On submit, `POST /api/admin/auth` is called with `{ password }`
4. API hashes the submitted password with HMAC-SHA256 using `ADMIN_SECRET` as key and compares against `ADMIN_PASSWORD` stored in `.env.local`
5. **Recovery keyword:** If the submitted password matches the recovery keyword defined in environment variables:
   - The system resets `ADMIN_PASSWORD` to its default value
   - Updates `process.env.ADMIN_PASSWORD` for the running process
   - Immediately logs the admin in with the new password
   - Returns a warning: "Password was reset to default. Please change it immediately."
   - Logs to console: `[ADMIN] Password reset via recovery keyword at <timestamp>`
6. On success: a signed session token is set as an **HttpOnly, Secure, SameSite=Strict cookie** named `admin_session`
7. On failure: error message shown; no cookie set

### 4.2 Session Token Structure
- Token format: `timestamp.hmac_signature`
- HMAC signature = `HMAC-SHA256(ADMIN_SECRET, timestamp)`
- Timestamp is the login time in milliseconds
- Validated server-side: signature must match AND timestamp must be within 24 hours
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
- On success: `ADMIN_PASSWORD` is updated in `.env.local` and `process.env`
- Old session is invalidated, new session created
- Cannot reuse current password

### 4.6 Password Reset (Recovery Keyword)
- If the admin enters the recovery keyword in the password field at login:
  1. The system resets `ADMIN_PASSWORD` to its default value
  2. Updates `process.env.ADMIN_PASSWORD` for the running process
  3. The admin is logged in immediately with the new password
  4. A prominent warning banner is displayed: "Password was reset to default. Change it immediately."
  5. The event is logged to console: `[ADMIN] Password reset via recovery keyword at <timestamp>`
- This is a documented recovery mechanism for the owner

---

## 5. Data Store

All mutable data is stored in top-level `/data/*.json` files (gitignored). The homepage components fetch from `/api/data/*` endpoints (public, no auth required). These endpoints read from the JSON files, falling back to hardcoded TypeScript defaults if files don't exist or are empty.

### 5.1 `data/cars.json`
Array of `CarData` objects. Extends the existing `Car` type with i18n description override:

```ts
interface CarData {
  id: string;
  title: string;
  year: string;
  mileage: string;
  image: string;
  images?: string[];
  badge?: string;
  badgeKey?: string;
  specs: CarSpec[];
  price: string;
  negotiable?: boolean;
  featured?: boolean;
  descriptionKey?: string;
  description?: { en: string; de: string; ar: string };
  featuresKeys?: string[];
  technicalData?: CarTechnicalData[];
}
```

- On first boot, seeded from `src/lib/cars.ts`
- Written by admin CRUD operations via `/api/admin/cars`

### 5.2 `data/services.json`
Array of `ServiceData` objects:
```ts
interface ServiceData {
  id: string;                    // UUID
  icon: string;                  // Font Awesome class string (e.g. "fa-wrench")
  titleKey?: string;             // Translation key (for existing services)
  descKey?: string;              // Translation key
  title?: { en: string; de: string; ar: string };  // Direct i18n override
  desc?: { en: string; de: string; ar: string };   // Direct i18n override
  order: number;                 // Display order
}
```

- On first boot, seeded from `src/lib/constants.ts` `services` array
- The `title`/`desc` object takes priority over `titleKey`/`descKey` when rendering
- New services added via admin panel will always use `title`/`desc` (direct i18n)

### 5.3 `data/gallery.json`
Array of `GalleryImageData` objects:
```ts
interface GalleryImageData {
  id: string;
  src: string;                   // Path under /public/ (e.g. "/gallery/building.jpg")
  alt: { en: string; de: string; ar: string };
  caption: { en: string; de: string; ar: string };
  order: number;
}
```

- On first boot, seeded from `src/lib/constants.ts` `galleryImages` array (converting plain strings to i18n objects)

### 5.4 `data/contact.json`
Single object:
```ts
interface ContactData {
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  mapEmbedUrl: string;
  openingHours: { en: string; de: string; ar: string };
  instagram: string;
}
```

- On first boot, seeded from `src/lib/constants.ts` constants + `ContactSection.tsx` hardcoded values

### 5.5 Data Store API (`src/lib/admin/data-store.ts`)
Server-side module with these functions:
- `readData<T>(filename: string): T | null` — reads and parses JSON, returns null if missing
- `writeData<T>(filename: string, data: T): void` — writes JSON with pretty formatting
- `seedIfNeeded(): void` — checks all 4 files, seeds from TS defaults if missing
- All file operations use `path.join(process.cwd(), 'data', filename)`
- Synchronous file reads (fs.readFileSync) for simplicity (low traffic site)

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
- Main Image path (text input, required — e.g. `/cars/auto1/1.avif`)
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
- `GET /api/data/cars` → returns `data/cars.json` or TS defaults
- `GET /api/data/services` → returns `data/services.json` or TS defaults
- `GET /api/data/gallery` → returns `data/gallery.json` or TS defaults
- `GET /api/data/contact` → returns `data/contact.json` or TS defaults

These endpoints:
- Have **no authentication requirement** (public read-only)
- Return JSON with proper cache headers (`Cache-Control: public, max-age=60`)
- Fall back to hardcoded defaults if JSON files are missing or empty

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
| `.env.local` never committed | Already in `.gitignore` |
| Magic reset is logged | Console log with timestamp when recovery keyword is used |
| Session expiry | 24-hour rolling expiry on each successful API call |
| Public data endpoints | Read-only, no write access, no auth required |
| Input sanitization | All user input sanitized before writing to JSON files |
| Directory traversal | API routes validate file paths, prevent `../` sequences |

---

## 10. Deployment & Build Changes

### 10.1 Next.js Config Change
- **Remove** `output: 'export'` from `next.config.ts`
- Keep `trailingSlash: true` and `images: { unoptimized: true }`
- The project now runs as a Node.js server (`next start`) instead of static export

### 10.2 Dockerfile Update
- Stage 2 changes from `nginx:alpine` serving `/out` to `node:20-alpine` running `next start`
- Must build with `next build` and run with `next start` on port 3000
- Include a `/data/` volume mount for persistent JSON storage
- Copy `data/` directory for seeding

### 10.3 docker-compose.yml Update
- Add volume mount: `./data:/app/data` (persistent JSON files)
- Change port mapping to `3000:3000` (or add nginx reverse proxy for port 80)

### 10.4 Environment Variables
- `ADMIN_PASSWORD` — initial admin password (set in environment)
- `ADMIN_SECRET` — HMAC signing key for session tokens (long random hex string)

### 10.5 .gitignore Update
Add `/data/*.json` to gitignore (keep `/data/.gitkeep` only)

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

## 14. Acceptance Criteria

### Cars
- [ ] Admin can add a car with all fields including i18n description
- [ ] Admin can edit any field of an existing car
- [ ] Admin can delete a car (with confirmation dialog)
- [ ] Changes appear on the homepage on next page load
- [ ] All three languages work for description text
- [ ] Deleted car is completely removed from homepage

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
- [ ] `.env.local` is never committed to git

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

## 15. Out-of-Scope (Future Phases)
- Image CDN / S3 upload (current: path-based references only)
- Multi-admin user accounts
- Audit log of changes
- Automatic site rebuild/deploy on change
- Analytics dashboard
- Dark mode for admin panel
- Drag-and-drop reordering (using up/down arrows instead)
- Image file upload from browser (current: admin enters path manually)

---

## 16. Structural Changes to Track in README

The following structural changes will be recorded in `README.md`:

1. **`next.config.ts`**: Removed `output: 'export'` — project now runs as Node.js server
2. **`/data/`** directory added (JSON file store, gitignored)
3. **`/src/app/admin/`** route tree added (11+ pages)
4. **`/src/app/api/admin/`** API routes added (9 route files)
5. **`/src/app/api/data/`** public data endpoints added (4 route files)
6. **`src/lib/admin/`** added (`auth.ts`, `data-store.ts`, `seed.ts`)
7. **`src/components/admin/`** added (16+ shared components)
8. **`src/app/styles/admin/`** CSS added (4 partial files)
9. **`src/hooks/useAdminData.ts`** added
10. **New env variables**: `ADMIN_PASSWORD`, `ADMIN_SECRET`
11. **New `admin.*` translation keys** in all 3 language files (~60+ keys each)
12. **Homepage components updated** to fetch from API (6 components)
13. **`src/types/index.ts`** extended with `CarData`, `ServiceData`, `GalleryImageData`, `ContactData`
14. **Dockerfile updated** from nginx static to Node.js server mode
15. **docker-compose.yml updated** with volume mount for `/data/`
16. **`.gitignore` updated** with `/data/*.json`
17. **`deploy.sh` updated** for server-mode deployment
18. **`globals.css` updated** with admin CSS partial imports

---

*End of PRD*