# Product Requirements Document (PRD)

## AutoNova — Multilingual Car Dealership & Repair Booking Platform

**Version:** 2.0
**Date:** 2026-04-01
**Domain:** autonova.work
**Jurisdiction:** Germany (EU 2026 regulations apply)
**Server:** 82.165.120.77 — Docker on port 80

---

## 1. Executive Summary

AutoNova is a multilingual web platform for a car repair shop and used-car dealership located in Aurich, Germany. It serves three audiences — **Guests** (unauthenticated), **Users** (registered), and **Admins** — with a feature set covering:

- Used-car browsing with multi-photo galleries and mobile.de links
- WhatsApp-based repair appointment booking and car inquiry
- User-submitted car listings with admin approval workflow
- AI-powered multilingual content management (EN/DE/AR) via OpenRouter
- Time-gated special offers on the homepage
- Day/night theme modes
- Full responsive design (mobile, tablet, desktop)

The platform extends the existing AutoNova Next.js codebase, preserving its dark-navy design system, CSS variable architecture, GSAP animations, and trilingual structure. It requires migrating from a fully-static export to a server-rendered Next.js application with a PostgreSQL database, local file storage, and server-side API routes — all containerised in Docker Compose on port 80.

---

## 2. Goals & Non-Goals

### Goals

- Display used cars for sale with up to 10 photos and optional mobile.de links
- Enable WhatsApp-based workshop appointment booking for all visitors
- Allow registered users to submit car listings (pending admin approval)
- Provide a time-gated special offers section on the homepage (hidden when empty)
- Support EN, DE, AR with AI-assisted auto-translation via OpenRouter API
- Deliver day/night mode and full responsiveness across all devices
- Give admins full content and platform control via a protected `/admin` panel
- Collect site analytics with PostHog Cloud (free tier)
- Deploy the entire stack on port 80 via Docker Compose for easy server transfer
- Comply with German/EU 2026 legal requirements (DDG, TDDDG, DSA, BFSG, GDPR)

### Non-Goals

- In-platform payments or payment processing (no PCI scope)
- Native mobile apps (iOS/Android)
- Real-time in-app chat (WhatsApp deep-link is the communication channel)
- Multi-tenancy (single shop only)
- Self-hosted PostHog (using cloud free tier)
- Car comparison or wishlist features (v1)
- Advanced AI content moderation (manual admin review in v1)

---

## 3. User Roles & Permissions (RBAC)

Access control follows deny-by-default. Permissions are enforced at both the UI layer (conditional rendering) and the API layer (server-side session + role validation on every request).

### 3.1 Ghost (Unauthenticated Visitor)

| Capability                                | Allowed |
| ----------------------------------------- | ------- |
| Browse all published (approved) car listings | Yes |
| View car photo galleries                  | Yes |
| Click mobile.de external links            | Yes |
| Open WhatsApp for booking / inquiry       | Yes |
| View special offers (when active)         | Yes |
| View services, about, contact sections    | Yes |
| Register an account                       | Yes (unless admin has disabled registration) |
| Submit car listings                       | No |
| Access admin panel                        | No |

### 3.2 User (Authenticated)

All Ghost capabilities, plus:

| Capability                                | Allowed |
| ----------------------------------------- | ------- |
| Submit a car listing for admin review     | Yes |
| View own listing status (pending / approved / rejected) | Yes |
| Edit own pending listings                 | Yes |
| Delete own listings (any status)          | Yes |

### 3.3 Admin

All User capabilities, plus:

| Capability                                | Allowed |
| ----------------------------------------- | ------- |
| Approve / reject user-submitted listings  | Yes |
| Edit any listing (content, images, fields) | Yes |
| Add listings directly (auto-approved)     | Yes |
| Manage all published listings (edit, archive, delete) | Yes |
| Enable / disable new user registrations   | Yes |
| Manage special offers (create, edit, set start/end dates, delete) | Yes |
| Configure global WhatsApp number          | Yes |
| Configure OpenRouter API key and preferred LLM model | Yes |
| Trigger AI translation for any content    | Yes |
| View PostHog analytics (dashboard link)   | Yes |
| Manage homepage content (hero text, stats) | Yes |

---

## 4. Feature Requirements

### 4.1 Car Listings

#### 4.1.1 Display (All Roles)

- **Inventory page** (`/cars`): grid of car listing cards
- Each card shows: primary photo, title (year + make + model), price, key specs (mileage, fuel type, transmission, power)
- Clicking a card opens the **listing detail page** (`/cars/[id]`)
- Detail page includes:
  - Photo gallery (up to 10 photos, swipeable carousel with thumbnail strip)
  - Full specs table
  - Full description (rendered in the user's current language)
  - Price prominently displayed
  - "Inquire via WhatsApp" button (deep-link with pre-filled message including car title)
  - "View on mobile.de" button (if mobile.de URL is provided; opens in new tab)
  - Badge overlay: "New", "Featured", "Hot Deal" (admin-assignable)

#### 4.1.2 Fields per Listing

| Field              | Required   | Notes |
| ------------------ | ---------- | ----- |
| Title (EN)         | Yes        | Primary title |
| Title (DE)         | Auto-fill  | AI-translated if blank on save |
| Title (AR)         | Auto-fill  | AI-translated if blank on save |
| Description (EN)   | Yes (1 lang min) | Other languages AI-translated if blank |
| Description (DE)   | Auto-fill  | AI-translated if blank |
| Description (AR)   | Auto-fill  | AI-translated if blank |
| Price (EUR)        | Yes        | Numeric, displayed with EUR symbol |
| Year               | Yes        | 4-digit year |
| Mileage (km)       | Yes        | Numeric |
| Fuel Type          | Yes        | Enum: Petrol / Diesel / Electric / Hybrid |
| Transmission       | Yes        | Enum: Manual / Automatic |
| Engine Power (PS)  | Yes        | Numeric |
| Number of Seats    | Yes        | Numeric (2-9) |
| Condition          | Yes        | Enum: Used / Like New |
| Photos             | Yes (min 1) | Up to 10, JPEG/PNG/WebP, max 10 MB each |
| mobile.de URL      | Optional   | Validated URL format |
| Badge              | Optional   | Enum: None / New / Featured / Hot Deal |
| Status             | System-managed | Enum: pending / approved / rejected / archived |

#### 4.1.3 User Submission Flow

1. Authenticated user clicks "Sell Your Car" -> multi-step form with all fields
2. On submit: listing saved with `status = pending`; user sees confirmation page
3. Admin sees pending-count badge in admin navigation
4. Admin reviews listing, can edit content and remove/replace photos, then approves or rejects
5. On approval: listing becomes publicly visible
6. On rejection: user sees "rejected" status on their listings page

#### 4.1.4 Filters & Search (Public Inventory Page)

- **Filter by:** fuel type, transmission, price range (slider), year range (slider)
- **Sort by:** price (asc/desc), year (newest first), mileage (lowest first)
- **Text search:** matches title and description across all languages
- **Pagination:** server-side, 12 listings per page

### 4.2 Special Offers

- Admin creates offers with: title (trilingual), description (trilingual), optional image, **start date**, **end date**
- Homepage displays a "Special Offers" section **only when** at least one offer has `start_date <= now <= end_date`
- If zero active offers: the section is **completely hidden** from the homepage (no empty state)
- Active offers displayed as a **stacked grid of cards** (title, description, optional image)
- AI translation button available for offer title and description fields
- Offers are sorted by end date (soonest-ending first)

### 4.3 WhatsApp Booking & Inquiry

- A single WhatsApp number is stored in the database, editable by admin via settings panel
- **Floating WhatsApp button** (existing component): opens WhatsApp with a generic greeting message
- **Car listing "Inquire" button:** opens WhatsApp with pre-filled message: `"Hello, I'm interested in [Car Title] listed on AutoNova."`
- **"Book a Repair Appointment" CTA** in services section: opens WhatsApp with pre-filled message: `"Hello, I'd like to book a repair appointment."`
- All WhatsApp links: `https://wa.me/[number]?text=[URL-encoded message]`
- Messages are translated to the user's current language (EN/DE/AR)

### 4.4 Authentication & Sessions

#### Registration

- Fields: display name, email, password (min 8 chars, 1 uppercase, 1 number)
- **Google OAuth** as alternative sign-in method
- Registration can be **disabled by admin** (global toggle); existing users can still log in
- When disabled: register page shows "Registration is currently closed" message
- No email verification required in v1

#### Login

- Email + password form
- Google OAuth button
- "Forgot password" link: sends reset token to email via SMTP (env-configured)

#### Session Management

- **HttpOnly, Secure, SameSite=Strict** cookies with opaque session tokens
- Sessions stored server-side in PostgreSQL
- Session lifetime: 7 days, extended on activity
- Instant server-side revocation capability

#### Security

- Passwords hashed with **bcrypt** (cost factor 12)
- Rate limiting on auth endpoints: 5 attempts per 15 minutes per IP
- CSRF protection on all state-changing requests
- All auth API routes validate session + role server-side (deny-by-default)

### 4.5 Admin Panel (`/admin`)

Protected route — only accessible to users with `role = admin`. Redirects others to homepage.

#### Dashboard

- Summary cards: total listings, pending listings, total users, active offers count
- Quick-action links to all admin sections

#### Listings Management

- Sortable/filterable table of all listings (columns: title, status, user, date, actions)
- Bulk actions: approve, reject, archive selected
- Inline edit: click a listing to edit all fields + manage photos
- Pending listings highlighted with accent color; count badge in admin nav

#### Users Management

- Table of all registered users (name, email, registration date, listing count)
- Global toggle: enable / disable new user registrations
- No individual user deletion in v1

#### Special Offers Management

- Create / edit / delete offers
- Date pickers for start and end dates
- Image upload for offer card
- AI translate button for title and description

#### Settings

- **WhatsApp number:** input with phone number validation
- **OpenRouter API key:** stored encrypted (AES-256) in DB, never sent to client, masked in UI
- **Preferred LLM model:** text input or dropdown (e.g., `google/gemini-2.5-flash`, `anthropic/claude-sonnet-4`)
- **Homepage content overrides:** hero title, subtitle, stats — all trilingual with translate button

### 4.6 AI Translation (OpenRouter)

- Admin or user fills content in **one language**
- Clicks "Translate" button next to empty language fields
- **Backend proxy** calls OpenRouter API (server-side only — API key never exposed to client)
- LLM receives a professional automotive translation prompt with source text
- Response fills the target language fields in the form
- If target field already has text: user sees a warning dialog "This field already has content. Overwrite?" before replacing
- **Rule:** if the user edits only one language and the others are blank, only the blank fields are auto-translated. If a field already has a translation, the system modifies only the currently-edited language.
- Supported content: car listing titles/descriptions, special offer titles/descriptions, homepage editable fields

### 4.7 Multilingual Support

- **Languages:** English (EN), German (DE), Arabic (AR with full RTL)
- Language selection persists in `localStorage` (key: `autonova-lang`)
- `<html lang>` and `dir` attributes updated dynamically on switch
- All static UI strings use translation keys via existing `t('key')` pattern from `useLanguage` hook
- DB-stored content (listings, offers) stores all three language variants as separate columns (`title_en`, `title_de`, `title_ar`)
- **Fonts:** Bebas Neue, Manrope (LTR), Noto Sans Arabic (RTL) — **all downloaded and hosted locally** (legal requirement: no Google Fonts CDN calls that leak visitor IPs)

### 4.8 Day/Night Mode

- Existing CSS variable theme system preserved and extended
- Toggle persists in `localStorage` (key: `autonova-theme`)
- Default: dark mode (existing behavior)
- All new components (admin panel, forms, modals) must respect the theme
- Smooth CSS transitions between themes

### 4.9 Responsive Design

| Breakpoint         | Target Device       | Layout |
| ------------------ | ------------------- | ------ |
| < 480px            | Mobile (portrait)   | Single column, hamburger nav, stacked cards |
| 480 - 768px        | Large mobile / small tablet | Single column, some 2-col grids |
| 768 - 1024px       | Tablet              | 2-column grids, sidebar filters |
| > 1024px           | Desktop             | Full layout, up to 4-col grids, max-width 1400px |

- Touch-friendly tap targets (min 44x44px)
- Swipeable photo carousel on mobile
- Responsive admin tables (horizontal scroll on small screens)

### 4.10 Analytics (PostHog Cloud)

- PostHog JS SDK loaded on all public pages
- Project API key stored in `NEXT_PUBLIC_POSTHOG_KEY` environment variable (public key, safe for client)
- **Tracked events:** page views, car listing views, WhatsApp button clicks, language switches, theme switches, search/filter usage, registration, listing submissions
- PostHog configured in **cookieless/anonymous mode** to avoid requiring a cookie consent banner for analytics
- If cookies are needed in the future: implement TDDDG-compliant consent banner with equally prominent Accept/Reject buttons

---

## 5. Technical Architecture

### 5.1 Technology Stack

| Layer          | Technology |
| -------------- | ---------- |
| Framework      | Next.js 16 (App Router, **SSR mode** — removing `output: 'export'`) |
| Language       | TypeScript (strict mode) |
| Runtime        | Node.js 20 LTS |
| Styling        | Custom CSS variables (existing) + CSS Modules (new components) |
| Animations     | GSAP 3 with ScrollTrigger (existing) |
| Icons          | Font Awesome (existing public icons) + Lucide React (admin/form UI) |
| Database       | PostgreSQL 16 (Docker container) |
| ORM            | Prisma (parameterized queries, type-safe) |
| Auth           | NextAuth.js v5 (Credentials + Google OAuth providers) |
| File Storage   | Local filesystem (`/app/uploads` Docker volume, served via nginx) |
| Image Processing | sharp (EXIF stripping, resize, WebP conversion) |
| AI Translation | OpenRouter API (server-side proxy only) |
| Analytics      | PostHog Cloud JS SDK |
| Email          | Nodemailer (SMTP, env-configured) — password reset only |
| Validation     | Zod (all API input schemas) |
| HTTP           | Native `fetch` in server components and route handlers |

### 5.2 Database Schema

```
users
  id            UUID PRIMARY KEY
  name          VARCHAR(255) NOT NULL
  email         VARCHAR(255) UNIQUE NOT NULL
  password_hash VARCHAR(255) NULL          -- null for OAuth-only users
  role          ENUM('user', 'admin') DEFAULT 'user'
  google_id     VARCHAR(255) NULL UNIQUE
  created_at    TIMESTAMP DEFAULT NOW()
  updated_at    TIMESTAMP DEFAULT NOW()

sessions
  id            UUID PRIMARY KEY
  user_id       UUID REFERENCES users(id) ON DELETE CASCADE
  token         VARCHAR(255) UNIQUE NOT NULL
  expires_at    TIMESTAMP NOT NULL

settings
  key           VARCHAR(255) PRIMARY KEY   -- e.g. 'whatsapp_number', 'openrouter_key'
  value         TEXT NOT NULL               -- encrypted for sensitive values
  updated_at    TIMESTAMP DEFAULT NOW()

car_listings
  id            UUID PRIMARY KEY
  user_id       UUID REFERENCES users(id) ON DELETE SET NULL
  status        ENUM('pending','approved','rejected','archived') DEFAULT 'pending'
  badge         ENUM('none','new','featured','hot') DEFAULT 'none'
  price         DECIMAL(10,2) NOT NULL
  year          INTEGER NOT NULL
  mileage       INTEGER NOT NULL
  fuel_type     ENUM('petrol','diesel','electric','hybrid') NOT NULL
  transmission  ENUM('manual','automatic') NOT NULL
  power         INTEGER NOT NULL            -- PS
  seats         INTEGER NOT NULL
  condition     ENUM('used','like_new') NOT NULL
  mobile_de_url VARCHAR(500) NULL
  title_en      VARCHAR(255) NOT NULL
  title_de      VARCHAR(255) NULL
  title_ar      VARCHAR(255) NULL
  desc_en       TEXT NOT NULL
  desc_de       TEXT NULL
  desc_ar       TEXT NULL
  created_at    TIMESTAMP DEFAULT NOW()
  updated_at    TIMESTAMP DEFAULT NOW()

car_photos
  id            UUID PRIMARY KEY
  listing_id    UUID REFERENCES car_listings(id) ON DELETE CASCADE
  file_path     VARCHAR(500) NOT NULL       -- e.g. /uploads/abc123.webp
  sort_order    INTEGER DEFAULT 0
  is_primary    BOOLEAN DEFAULT FALSE

special_offers
  id            UUID PRIMARY KEY
  title_en      VARCHAR(255) NOT NULL
  title_de      VARCHAR(255) NULL
  title_ar      VARCHAR(255) NULL
  desc_en       TEXT NOT NULL
  desc_de       TEXT NULL
  desc_ar       TEXT NULL
  image_path    VARCHAR(500) NULL
  start_date    TIMESTAMP NOT NULL
  end_date      TIMESTAMP NOT NULL
  created_at    TIMESTAMP DEFAULT NOW()
  updated_at    TIMESTAMP DEFAULT NOW()
```

### 5.3 API Routes (Next.js Route Handlers)

All under `/api/`. Every route validates session and role server-side.

**Auth:**
```
POST   /api/auth/[...nextauth]        NextAuth handler (login, register, OAuth)
POST   /api/auth/register             Custom registration endpoint
POST   /api/auth/forgot-password      Send reset email
POST   /api/auth/reset-password       Reset with token
```

**Listings:**
```
GET    /api/listings                   Public: paginated approved listings (with filters/search)
GET    /api/listings/[id]             Public: single listing detail with photos
POST   /api/listings                   Authenticated: submit new listing (status=pending)
PUT    /api/listings/[id]             Owner (if pending) or Admin: update listing
PATCH  /api/listings/[id]/status      Admin: approve / reject / archive
DELETE /api/listings/[id]             Owner or Admin: delete listing + photos
GET    /api/listings/my               Authenticated: current user's listings
```

**Offers:**
```
GET    /api/offers                     Public: currently active offers (start <= now <= end)
POST   /api/offers                     Admin: create offer
PUT    /api/offers/[id]               Admin: update offer
DELETE /api/offers/[id]               Admin: delete offer
GET    /api/offers/all                Admin: all offers (including inactive)
```

**Settings & Admin:**
```
GET    /api/settings/public            Public: WhatsApp number, registration status
GET    /api/settings                   Admin: all settings
PUT    /api/settings                   Admin: update settings
GET    /api/admin/stats                Admin: dashboard statistics
```

**Translation & Upload:**
```
POST   /api/translate                  Authenticated: AI translation proxy
POST   /api/upload                     Authenticated: upload photo(s)
DELETE /api/upload/[filename]          Owner or Admin: delete a photo
GET    /api/files/[filename]           Public: serve uploaded file (path-validated)
```

### 5.4 Security Requirements

| Threat              | Mitigation |
| ------------------- | ---------- |
| SQL Injection       | Prisma ORM with parameterized queries; no raw SQL |
| XSS                 | React JSX auto-escaping; DOMPurify for any rich text rendering |
| CSRF                | SameSite=Strict cookies + Next.js built-in CSRF |
| Broken Auth         | Server-side session validation on every API route; deny-by-default RBAC |
| File Upload Attacks | Magic-byte MIME validation; EXIF strip via sharp; UUID rename; no script execution in upload dir |
| API Key Exposure    | OpenRouter key stored AES-256 encrypted in DB; decrypted server-side only; backend proxy pattern |
| Brute Force         | Rate limiting: 5 attempts / 15 min on auth; 10 / min on translate |
| Path Traversal      | File serving route validates filename against UUID pattern; rejects `..` sequences |
| Data in Transit     | HTTPS enforced in production via nginx + Certbot |
| Password Storage    | bcrypt with cost factor 12 |

### 5.5 File Storage & Image Pipeline

1. User uploads image via `POST /api/upload` (multipart/form-data)
2. Server validates: file size (max 10 MB), MIME type via magic bytes (JPEG/PNG/WebP only)
3. EXIF metadata stripped using `sharp`
4. Image resized to max 2000px width (preserving aspect ratio)
5. Converted to WebP for storage efficiency
6. Renamed to `[UUID].webp`
7. Stored in `/app/uploads/` directory (Docker volume mount)
8. Served via nginx static file location (`/uploads/`) with 1-year cache headers
9. Thumbnails generated at 400px width for listing cards

---

## 6. Docker & Infrastructure

### 6.1 Docker Compose Services

```yaml
services:
  app:
    # Next.js SSR application
    # Node 20 Alpine, port 3000 internal
    # Depends on: db
    # Volumes: uploads_data:/app/uploads
    # Environment: all env vars injected

  db:
    # PostgreSQL 16 Alpine
    # Port 5432 internal (not exposed to host)
    # Volumes: postgres_data:/var/lib/postgresql/data
    # Environment: POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB

  nginx:
    # nginx:alpine
    # Port 80:80 (exposed to host)
    # Reverse proxy to app:3000
    # Serves /uploads/ static files directly
    # Depends on: app
```

### 6.2 Volumes

```
postgres_data   — PostgreSQL persistent data
uploads_data    — User-uploaded images (/app/uploads)
```

### 6.3 Environment Variables

**Never committed to git.** Injected via `.env` file (local dev) or Docker env/secrets (production).

```
# Database
DATABASE_URL=postgresql://autonova:password@db:5432/autonova

# Auth
NEXTAUTH_SECRET=<random-32-char-string>
NEXTAUTH_URL=https://autonova.work
GOOGLE_CLIENT_ID=<from-google-console>
GOOGLE_CLIENT_SECRET=<from-google-console>

# Email (password reset)
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=noreply@autonova.work
SMTP_PASS=<smtp-password>

# Analytics
NEXT_PUBLIC_POSTHOG_KEY=<posthog-project-key>
NEXT_PUBLIC_POSTHOG_HOST=https://eu.i.posthog.com

# Encryption
ENCRYPTION_KEY=<aes-256-key-for-db-stored-secrets>
```

### 6.4 nginx Configuration

- Reverse proxy: `proxy_pass http://app:3000` for all routes
- Static uploads: `location /uploads/ { alias /app/uploads/; }` with 1-year cache
- Next.js static assets: `location /_next/static/ { proxy_pass ...; }` with 1-year cache
- Gzip compression for text/css/js/json/xml
- `index.html` and API responses: `no-cache`
- Rate limiting zones on `/api/auth` and `/api/translate`
- Security headers: `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`
- Port 80; HTTPS via Certbot (optional production upgrade with Let's Encrypt volumes)

---

## 7. Design System

The platform **inherits and extends** the existing AutoNova visual identity.

### 7.1 Inherited (Do Not Change)

- **Color tokens:** `--primary-dark` (#0d1e33), `--accent-blue` (#42a5f5), `--accent-red` (#e53935), `--card-bg` (#152a45), all light-mode overrides
- **Dark/light theme** via `[data-theme="light"]` CSS selector
- **Typography:** Bebas Neue (headings), Manrope (body), Noto Sans Arabic (AR) — **locally hosted**
- **Card design:** `border-radius: 20px`, `1px solid var(--card-border)`, hover lift `translateY(-10px)`
- **Button variants:** primary (gradient), secondary (outline), WhatsApp (green #25D366)
- **GSAP scroll animations** with ScrollTrigger
- **Particle canvas** background
- **Breakpoints:** 768px, 900px
- **Max container:** 1400px, centered

### 7.2 New Components (Same Visual Language)

| Component                  | Purpose |
| -------------------------- | ------- |
| Photo Carousel / Gallery   | Swipeable car photos with thumbnail strip |
| Listing Submission Form    | Multi-field form with image upload dropzone |
| Admin Data Tables          | Sortable/filterable tables for listings, users, offers |
| Dashboard Stat Cards       | Summary counts with icons (admin) |
| Date Range Picker          | Start/end date for special offers |
| Toast Notifications        | Success/error/info feedback messages |
| Modal Dialogs              | Image preview, delete confirmation, translate warning |
| Filter Sidebar / Drawer    | Collapsible filters on inventory page |
| Pagination                 | Page navigation for listing grids |
| Auth Forms                 | Login, register, forgot password pages |
| Consent Banner             | Cookie consent (if needed for PostHog) |
| DSA Report Button          | Article 16 report on user-submitted content |

### 7.3 Icon Libraries

- **Font Awesome** (existing): WhatsApp, social, car/tool category icons
- **Lucide React** (new): admin panel UI — edit, trash, check, x, settings, upload, filter, search, calendar, shield, etc.

---

## 8. German Legal Compliance (2026)

### 8.1 Mandatory Legal Pages

| Page                        | Requirement |
| --------------------------- | ----------- |
| **Impressum** (Legal Notice) | Reference DDG (not obsolete TMG). Full name, physical address (no P.O. Box), email, phone, commercial register number, VAT ID. Accessible within 2 clicks from any page (global footer link). |
| **Datenschutzerklarung** (Privacy Policy) | Detail all data collected, legal basis, retention periods, third-party processors (PostHog, Google OAuth), user rights (access, rectification, erasure). |
| **V.i.S.d.P.** | Not required for v1 (no editorial/blog content). |

### 8.2 Privacy & Tracking (TDDDG)

- **Zero-load default:** no non-essential cookies before consent
- If PostHog needs cookies: consent banner with **equally prominent** Accept All / Reject All buttons
- Pre-ticked checkboxes are legally void
- PostHog cookieless mode preferred (no banner needed)

### 8.3 Fonts & External Resources

- **All Google Fonts downloaded and served locally.** No CDN calls to `fonts.googleapis.com` or `fonts.gstatic.com` — this prevents IP leakage and Abmahnungen (warning letters).

### 8.4 Digital Services Act (DSA)

- **Article 16:** Report button next to all user-submitted car listings (visible to all visitors)
- **Article 17:** Admin panel shows "Statement of Reasons" template when rejecting user content
- **Article 20:** User can see rejection status (appeal mechanism deferred to v2)

### 8.5 Accessibility (BFSG)

- WCAG 2.1 AA compliance target
- High color contrast (existing dark/light themes)
- Keyboard-only navigation support
- Screen reader compatibility (ARIA labels)
- Reduced motion support (`prefers-reduced-motion` media query)
- Minimum touch targets 44x44px

### 8.6 Data Security

- HTTPS mandatory in production (Certbot/Let's Encrypt)
- Password hashing with bcrypt
- AES-256 encryption for stored secrets (API keys in DB)
- TLS 1.3 for all data in transit
- `.env` files are `.gitignored` — secrets never committed

---

## 9. SEO & Discoverability

| Aspect               | Implementation |
| --------------------- | -------------- |
| Rendering             | SSR via Next.js (fully rendered HTML for crawlers) |
| Structured Data       | JSON-LD Schema.org markup: `Car`, `AutoDealer`, `Offer`, `LocalBusiness` |
| Semantic HTML         | `<header>`, `<nav>`, `<main>`, `<article>`, `<footer>`, logical heading hierarchy |
| Meta Tags             | Dynamic `<title>`, `<meta description>` per page; Open Graph + Twitter Cards |
| URLs                  | Clean, descriptive URLs: `/cars/[id]`, `/admin/listings` |
| Sitemap               | Auto-generated `sitemap.xml` with all published listing URLs |
| robots.txt            | Allow major crawlers; block `/admin`, `/api` paths |
| Internationalization  | `<html lang>` attribute; `hreflang` meta tags for EN/DE/AR |

---

## 10. Performance Targets

| Metric             | Target    |
| ------------------ | --------- |
| LCP                | < 2.5s    |
| INP                | < 200ms   |
| CLS                | < 0.1     |
| First listing load | < 1s (SSR) |
| Image delivery     | WebP, lazy-loaded via `next/image` |
| Bundle             | Code-split per route, dynamic imports for heavy components |
| Database           | Indexed queries on `status`, `fuel_type`, `transmission`, `year`, `price` |
| Compression        | Gzip via nginx for all text assets |

---

## 11. Browser Support

| Browser          | Version |
| ---------------- | ------- |
| Chrome           | Latest 2 |
| Firefox          | Latest 2 |
| Safari           | Latest 2 |
| Edge             | Latest 2 |
| iOS Safari       | Latest 2 |
| Chrome Android   | Latest 2 |

---

## 12. Contact Information (Current)

| Field   | Value |
| ------- | ----- |
| Phone   | 01634054094 |
| WhatsApp | +491634054094 (configurable via admin) |
| Email   | Nova.i@gmx.de |
| Address | Leerer Landstrasse 105, 26605 Aurich, Germany |
| Hours   | Mon-Fri: 8:00-17:00, Sat: By appointment |

---

## 13. Out of Scope (v1)

- Real-time notifications (websockets)
- In-app messaging between users
- Payment integration
- Car comparison feature
- Saved cars / wishlist (beyond local state)
- Automatic AI content filtering (manual admin review only)
- Multi-admin roles (all admins have equal access)
- Audit logging
- Multi-shop / multi-tenant support
- User profile editing (beyond name display)
- Email verification on registration

---

## 14. License

Copyright 2024-2026 AutoNova. All rights reserved.
