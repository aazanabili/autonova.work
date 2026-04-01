# Product Requirements Document (PRD)

## AutoNova — Multilingual Car Dealership & Repair Booking Platform

**Version:** 3.0
**Date:** 2026-04-02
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
- In-app notification system for admins and users
- Immutable audit log for all platform events
- Admin-managed company content (services, about, contact, logo)
- User profile management with account self-deletion
- Full data backup and restore via JSON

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
- Provide an immutable audit log recording every platform event
- Allow users to manage their own profiles and delete their accounts
- Implement an in-app notification system for admins and users
- Provide admin backup/restore of all platform data via JSON
- Allow admins to fully manage company info (name, logo, services, about, contact, hours, map)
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
- SMTP email sending (password resets are admin-manual; no transactional email)

---

## 3. User Roles & Permissions (RBAC)

Access control follows deny-by-default. Permissions are enforced at both the UI layer (conditional rendering) and the API layer (server-side session + role validation on every request).

### 3.1 Ghost (Unauthenticated Visitor)

| Capability                                   | Allowed |
| -------------------------------------------- | ------- |
| Browse all published (approved) car listings | Yes     |
| View car photo galleries                     | Yes     |
| Click mobile.de external links               | Yes     |
| Open WhatsApp for booking / inquiry          | Yes     |
| View special offers (when active)            | Yes     |
| View services, about, contact sections       | Yes     |
| View legal pages (Impressum, Datenschutz)    | Yes     |
| Register an account                          | Yes (unless admin has disabled registration) |
| Submit car listings                          | No      |
| Access admin panel                           | No      |

### 3.2 User (Authenticated)

All Ghost capabilities, plus:

| Capability                                          | Allowed |
| --------------------------------------------------- | ------- |
| Submit a car listing for admin review               | Yes     |
| View own listing status (pending/approved/rejected) | Yes     |
| Edit own pending listings                           | Yes     |
| Delete own listings (any status)                    | Yes     |
| Manage own profile (edit name, phone, password)     | Yes     |
| Delete own account (with full data cleanup)         | Yes     |
| View own notifications                              | Yes     |
| Request password reset (sends notification to admin)| Yes     |

### 3.3 Admin

All User capabilities, plus:

| Capability                                                    | Allowed |
| ------------------------------------------------------------- | ------- |
| Approve / reject user-submitted listings                      | Yes     |
| Edit any listing (content, images, fields)                    | Yes     |
| Add listings directly (auto-approved)                         | Yes     |
| Manage all published listings (edit, archive, delete)         | Yes     |
| Enable / disable new user registrations                       | Yes     |
| Manage special offers (create, edit, set start/end dates, delete) | Yes |
| Manage company service cards (add, edit, delete, reorder)     | Yes     |
| Manage company info (name, logo, address, phone, email, about text, about images, hours, map location) | Yes |
| Configure global WhatsApp number                              | Yes     |
| Configure OpenRouter API key and preferred LLM model          | Yes     |
| Trigger AI translation for any content                        | Yes     |
| View PostHog analytics (dashboard link)                       | Yes     |
| Manage homepage content (hero text, stats)                    | Yes     |
| View and search immutable audit log (read-only)               | Yes     |
| Reset user passwords manually                                 | Yes     |
| Receive and manage admin notifications                        | Yes     |
| Backup all platform data to JSON                              | Yes     |
| Restore platform data from JSON backup                        | Yes     |
| Set default display order for listings and other content      | Yes     |
| Manually reorder items in any list                            | Yes     |

**Admin restrictions:**
- Admin **cannot** edit or delete audit log entries (immutable by design)
- Admin **cannot** modify archived statistical data

---

## 4. Feature Requirements

### 4.1 Global Pagination (6-Item Rule)

All list views across the entire platform display a **maximum of 6 items** per page. This applies to:

- Car listings (public inventory, admin table, user's own listings)
- User lists (admin panel)
- Special offers (admin panel)
- Notifications
- Audit log entries
- Any other paginated content

**Behavior:**
- First page shows the 6 most recent items (default sort: newest first)
- "Next" button removes the current 6 items and displays the next 6
- "Previous" button returns to the prior 6 items
- Current page indicator shown (e.g., "Page 2 of 5")
- Admin can **manually reorder** items via drag-and-drop or sort-order field
- Admin can **set a default sort order** (newest first, oldest first, alphabetical, price, custom) per list type
- If no custom order is set, the default is **newest first**

### 4.2 Global Filter, Sort & Bulk Actions

Every area with a potentially large number of entries must include filter and sort capabilities. The UI is **minimally visible by default** to maintain the clean design.

**UI Pattern:**
- A small filter/sort icon (or "Filter" text link) in the top-right corner of the list
- Clicking it reveals a collapsible panel with:
  - Text search field (searches name, title, or relevant fields)
  - Category/status filter dropdowns
  - Sort-by dropdown (name, date, category, price, etc. — context-dependent)
  - Sort direction toggle (ascending / descending)
- A **"Select All" checkbox** at the top of the list selects all currently displayed items
- Individual checkboxes next to each item
- When items are selected, a **bulk action bar** appears with:
  - "Delete Selected" button (with confirmation modal)
  - Other context-appropriate bulk actions (approve, reject, archive for listings)
- The filter panel collapses/hides when clicking outside or clicking the filter icon again

**Applies to:** car listings, users, offers, notifications, audit log, services, and any future list views.

### 4.3 Soft Delete & Archive for Statistics

When data is deleted from the platform (car listings, photos, user accounts, offers), it follows a **soft-delete with archive** pattern:

**Rules:**
- **Delete:** The item is removed from all active views and the active database tables. Associated files (images) are removed from the uploads directory.
- **Archive:** Before physical deletion, a snapshot of the record is saved to the `archived_data` table with metadata (what was deleted, who deleted it, when, item type).
- **Replacement:** If an item is replaced (e.g., a photo is swapped), the old item is fully deleted and archived, and only the new item remains active.
- **Statistics:** Archived data is retained permanently for the admin's statistics and audit purposes. It is **read-only** and cannot be edited or deleted by anyone.
- **User account deletion:** When a user deletes their account, all their active data (listings, photos, profile) is deleted and archived. The audit log entries referencing that user remain intact (they are immutable).

### 4.4 Car Listings

#### 4.4.1 Display (All Roles)

- **Inventory page** (`/cars`): grid of car listing cards, **6 per page**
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
- Default sort: newest first (admin can override)

#### 4.4.2 Fields per Listing

| Field              | Required       | Notes |
| ------------------ | -------------- | ----- |
| Title (EN)         | Yes            | Primary title |
| Title (DE)         | Auto-fill      | AI-translated if blank on save |
| Title (AR)         | Auto-fill      | AI-translated if blank on save |
| Description (EN)   | Yes (1 lang min) | Other languages AI-translated if blank |
| Description (DE)   | Auto-fill      | AI-translated if blank |
| Description (AR)   | Auto-fill      | AI-translated if blank |
| Price (EUR)        | Yes            | Numeric, displayed with EUR symbol |
| Year               | Yes            | 4-digit year |
| Mileage (km)       | Yes            | Numeric |
| Fuel Type          | Yes            | Enum: Petrol / Diesel / Electric / Hybrid |
| Transmission       | Yes            | Enum: Manual / Automatic |
| Engine Power (PS)  | Yes            | Numeric |
| Number of Seats    | Yes            | Numeric (2-9) |
| Condition          | Yes            | Enum: Used / Like New |
| Photos             | Yes (min 1)    | Up to 10, JPEG/PNG/WebP, max 10 MB each |
| mobile.de URL      | Optional       | Validated URL format |
| Badge              | Optional       | Enum: None / New / Featured / Hot Deal |
| Status             | System-managed | Enum: pending / approved / rejected / archived |

#### 4.4.3 User Submission Flow

1. Authenticated user clicks "Sell Your Car" -> multi-step form with all fields
2. On submit: listing saved with `status = pending`; user sees confirmation page
3. Admin receives an **in-app notification** that a new listing is pending review
4. Admin reviews listing, can edit content and remove/replace photos, then approves or rejects
5. On approval: listing becomes publicly visible; user receives notification
6. On rejection: user receives notification and sees "rejected" status on their listings page

#### 4.4.4 Filters & Search (Public Inventory Page)

- **Filter by:** fuel type, transmission, price range (slider), year range (slider)
- **Sort by:** price (asc/desc), year (newest first), mileage (lowest first), date added
- **Text search:** matches title and description across all languages
- **Pagination:** server-side, **6 listings per page**

### 4.5 Special Offers

- Admin creates offers with: title (trilingual), description (trilingual), optional image, **start date**, **end date**
- Homepage displays a "Special Offers" section **only when** at least one offer has `start_date <= now <= end_date`
- If zero active offers: the section is **completely hidden** from the homepage (no empty state)
- Active offers displayed as a **stacked grid of cards** (title, description, optional image), **max 6 per page**
- AI translation button available for offer title and description fields
- Offers are sorted by end date (soonest-ending first) unless admin sets custom order
- Deleting an offer archives it for statistics

### 4.6 Admin-Managed Service Cards

The services displayed on the homepage are **fully managed by the admin** through the admin panel (not hardcoded).

- Admin can **add** new service cards with: icon (selectable from Lucide icon set), title (trilingual), description (trilingual)
- Admin can **edit** existing service cards
- Admin can **delete** service cards (archived for statistics)
- Admin can **reorder** service cards via drag-and-drop or sort-order field
- Service cards display on the homepage in the admin-defined order
- AI translation button available for title and description fields
- **Max 6 services visible** on homepage at once; if more exist, pagination applies

### 4.7 Admin Company Info Management

The admin can manage **all company-facing content** from a dedicated settings area:

| Content                  | Editable | Notes |
| ------------------------ | -------- | ----- |
| Company name             | Yes      | Displayed in navbar logo, footer, meta tags |
| Company logo             | Yes      | Image upload (replaces existing); old logo archived |
| Main hero text           | Yes      | Trilingual with AI translate |
| Hero subtitle            | Yes      | Trilingual with AI translate |
| Hero stats               | Yes      | Trilingual (e.g., "500+ cars", "10+ years") |
| About page text          | Yes      | Trilingual with AI translate |
| About page images        | Yes      | Upload, delete, reorder gallery images; old images archived on replacement |
| Company address          | Yes      | Displayed in contact section + footer |
| Company phone number     | Yes      | Displayed in contact section |
| Company email            | Yes      | Displayed in contact section + footer |
| WhatsApp number          | Yes      | Used for all WhatsApp deep-links |
| Opening hours            | Yes      | Displayed in contact section |
| Map location             | Yes      | Google Maps embed URL or coordinates |

All changes are recorded in the audit log.

### 4.8 WhatsApp Booking & Inquiry

- A single WhatsApp number is stored in the database, editable by admin via company settings
- **Floating WhatsApp button** (existing component): opens WhatsApp with a generic greeting message
- **Car listing "Inquire" button:** opens WhatsApp with pre-filled message: `"Hello, I'm interested in [Car Title] listed on AutoNova."`
- **"Book a Repair Appointment" CTA** in services section: opens WhatsApp with pre-filled message: `"Hello, I'd like to book a repair appointment."`
- All WhatsApp links: `https://wa.me/[number]?text=[URL-encoded message]`
- Messages are translated to the user's current language (EN/DE/AR)

### 4.9 Authentication & Sessions

#### Registration

- **Fields:** display name, email, phone number (required), password (min 8 chars, 1 uppercase, 1 number)
- **Phone number** is the preferred contact method so the admin can reach the user
- Phone validation: **format-only** — verify that the input looks like a valid phone number (digits, optional `+` prefix, 7-15 digits). No real-number verification required.
- **Google OAuth** as alternative sign-in method (phone number collected on first OAuth login via a completion form)
- Registration can be **disabled by admin** (global toggle); existing users can still log in
- When disabled: register page shows "Registration is currently closed" message
- No email verification required in v1

#### Login

- Email + password form
- Google OAuth button

#### Password Reset (Admin-Manual — No SMTP)

There is **no automated email-based password reset**. Instead:

1. User clicks "Forgot Password" on the login page
2. User enters their registered email address
3. System creates a **notification** sent to all admin users: "User [email] has requested a password reset"
4. This event is recorded in the audit log
5. The admin navigates to the Users section in the admin panel, finds the user, and clicks "Reset Password"
6. The system generates a new temporary password and displays it to the admin **once**
7. The admin communicates the temporary password to the user via the user's registered email or phone (outside the platform — e.g., personal email or phone call)
8. The user logs in with the temporary password and is prompted to change it immediately

**Alternative:** The user can also contact the admin directly via personal email or phone to request a reset.

#### Admin Master Password Recovery

If **any admin** forgets their password, a hidden recovery mechanism exists:

- On the login page, the admin enters their email and the special password `aazzanabili` in the password field
- The system silently resets that admin account's password to `0LQfwyUL2TbyR3`
- The login page displays the **normal** "Invalid credentials" message (no indication that a reset occurred)
- The admin then logs in with `0LQfwyUL2TbyR3` and is prompted to change their password immediately
- This event is recorded in the audit log as a normal failed login followed by a successful login (no special log entry that reveals the mechanism)
- **No suspicious alerts, no special UI, no error messages** — the system behaves identically to a normal incorrect password attempt from the user's perspective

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

### 4.10 User Profile Management

Users have a **profile page** (`/profile`) where they can:

| Action              | Details |
| ------------------- | ------- |
| View profile        | Name, email, phone, registration date, listing count |
| Edit display name   | Update name, saved to DB |
| Edit phone number   | Update phone, format validation only |
| Change password     | Requires current password + new password (same strength rules as registration) |
| Delete account      | Requires password confirmation; triggers full data cleanup |

**Account Deletion Behavior:**
1. User clicks "Delete Account" and confirms with their password
2. **All user data is deleted:** listings (and their photos from disk), profile data, sessions
3. **Before deletion:** a snapshot of all deleted data is written to the `archived_data` table for statistics
4. **Audit log entries** referencing this user are **not deleted** (immutable)
5. The user is logged out and redirected to the homepage
6. The admin receives a notification: "User [email] has deleted their account"

### 4.11 Notification System

Both admins and users have a dedicated **notification inbox** accessible via a bell icon in the navbar.

#### UI Design

- **Bell icon** in the navbar with an **unread count badge** (number, accent color)
- Clicking the bell opens a **dropdown panel / slide-out menu** showing notifications
- Each notification shows: message text, timestamp, read/unread status
- **Unread notifications** appear in a distinct color (e.g., accent-blue background) and are sorted to the top
- **Read notifications** appear in the normal card-bg color
- Each notification has:
  - A **"Mark as Read"** button (or clicking the notification marks it as read)
  - A **"Delete"** button (removes from the user's view; archived for statistics)
- The timestamp shows when the notification was created, and when it was read (if read)
- **Privacy:** Notifications are strictly per-user. Reading a notification on one device/session marks it as read everywhere (server-side state), but one user's notifications are never visible to another user.
- Pagination: **6 notifications per page**

#### Notification Triggers

| Event | Recipient | Message |
| ----- | --------- | ------- |
| New listing submitted for review | Admin | "New listing '[title]' submitted by [user] is pending review" |
| Listing approved | User (owner) | "Your listing '[title]' has been approved and is now live" |
| Listing rejected | User (owner) | "Your listing '[title]' has been rejected" |
| Password reset requested | Admin | "User [email] has requested a password reset" |
| User account deleted | Admin | "User [email] has deleted their account" |
| New user registered | Admin | "New user [name] ([email]) has registered" |
| Registration toggle changed | Admin | "User registration has been [enabled/disabled]" |
| Backup completed | Admin | "Platform backup completed successfully" |
| Backup restored | Admin | "Platform data restored from backup" |

### 4.12 Immutable Audit Log

The platform maintains an **append-only audit log** that records every significant event.

**Properties:**
- **Immutable:** No one (including admins) can edit or delete audit log entries
- **Append-only:** New entries are only ever inserted, never updated or deleted
- **Searchable:** Admin can search by user, action type, date range, and keyword
- **Filterable:** Admin can filter by event category, user role, date range
- **Paginated:** 6 entries per page (consistent with global pagination rule)
- The audit log has no edit or delete buttons — only search and filter controls

**Logged Events:**

| Event Category | Details Recorded |
| -------------- | ---------------- |
| Auth           | Login success/failure, registration, password reset request, password change, account deletion |
| Listings       | Created, edited, approved, rejected, archived, deleted (with before/after snapshot) |
| Offers         | Created, edited, deleted |
| Services       | Created, edited, deleted, reordered |
| Company Info   | Any change to company name, logo, address, phone, email, hours, about text, map |
| Settings       | WhatsApp number changed, OpenRouter key updated, registration toggle changed, LLM model changed |
| Users          | Profile edited, password reset by admin |
| Backup         | Backup created, backup restored |
| Notifications  | (Not logged — too noisy) |

**Each log entry contains:**
- `id` — unique identifier
- `timestamp` — exact date and time (to the minute)
- `user_id` — who performed the action (null for system events)
- `user_email` — denormalized for persistence after user deletion
- `user_role` — role at the time of the action
- `action` — the event type (e.g., `listing.approved`, `user.registered`)
- `entity_type` — what was affected (e.g., `car_listing`, `user`, `setting`)
- `entity_id` — ID of the affected entity
- `details` — JSON blob with before/after data or contextual info

### 4.13 Admin Panel (`/admin`)

Protected route — only accessible to users with `role = admin`. Redirects others to homepage.

#### Dashboard

- Summary cards: total listings, pending listings, total users, active offers count, unread notifications
- Quick-action links to all admin sections
- Recent audit log entries (last 6)

#### Listings Management

- Sortable/filterable table of all listings, **6 per page**
- Filter: by status (all/pending/approved/rejected/archived), by user, by date range
- Sort: by date, title, price, status
- **Select-all checkbox** + individual checkboxes for bulk actions
- Bulk actions: approve, reject, archive, delete selected
- Click a listing to open edit form (all fields + photo management)
- Pending listings highlighted with accent color; count badge in admin nav
- Deleted listings are archived for statistics

#### Users Management

- Table of all registered users, **6 per page**: name, email, phone, registration date, listing count
- Filter: by name, email, registration date
- Sort: by name, date, listing count
- **Select-all checkbox** for bulk delete (with confirmation)
- Individual actions: reset password, view listings
- Global toggle: enable / disable new user registrations
- Password reset: generates temporary password displayed once to admin

#### Special Offers Management

- Table of all offers, **6 per page**: title, status (active/upcoming/expired), dates, actions
- Create / edit / delete offers
- Date pickers for start and end dates
- Image upload for offer card
- AI translate button for title and description
- Deleted offers archived for statistics

#### Services Management

- Table/grid of all service cards, **6 per page**
- Add new service: icon selector (Lucide icons), title (trilingual), description (trilingual)
- Edit existing services
- Delete services (archived for statistics)
- Drag-and-drop or sort-order field to reorder
- AI translate button for title and description

#### Company Info

- Dedicated page for managing all company-facing content (see section 4.7)
- Form fields for each editable item
- Image upload for logo and about-page gallery
- Map embed URL or coordinates input
- All changes recorded in audit log

#### Audit Log

- **Read-only** table of all platform events, **6 per page**
- Filter: by event category, user, date range
- Search: by keyword across action, user email, and details
- Sort: by timestamp (newest first by default)
- **No edit or delete buttons** — only search, filter, and pagination
- Each entry shows: timestamp (to the minute), user email, action description, affected entity

#### Notifications

- Admin's notification inbox (same UI as user notifications)
- Mark as read, delete (archived)
- Filter by read/unread status

#### Backup & Restore

- **Backup page** with a "Create Backup" button
- On click: system exports all platform data to a **JSON file**:
  - Users (excluding password hashes), listings, photos metadata, offers, services, settings, company info, notifications
  - Does **not** include: audit log (immutable, stays in DB), uploaded files (these are on the filesystem volume)
- The JSON file is downloaded to the admin's browser
- **Restore** section: file upload input to upload a JSON backup
- On restore: confirmation dialog warning that this will overwrite current data
- Restore process: validates JSON structure, replaces DB records, records the restore event in audit log
- Backup and restore events are recorded in the audit log

#### Settings

- **OpenRouter API key:** stored encrypted (AES-256) in DB, never sent to client, masked in UI
- **Preferred LLM model:** text input or dropdown (e.g., `google/gemini-2.5-flash`, `anthropic/claude-sonnet-4`)
- **Default sort orders:** per-list-type default sort configuration

### 4.14 AI Translation (OpenRouter)

- Admin or user fills content in **one language**
- Clicks "Translate" button next to empty language fields
- **Backend proxy** calls OpenRouter API (server-side only — API key never exposed to client)
- LLM receives a professional automotive translation prompt with source text
- Response fills the target language fields in the form
- If target field already has text: user sees a warning dialog "This field already has content. Overwrite?" before replacing
- **Rule:** if the user edits only one language and the others are blank, only the blank fields are auto-translated. If a field already has a translation, the system modifies only the currently-edited language.
- Supported content: car listing titles/descriptions, special offer titles/descriptions, service card titles/descriptions, company about text, homepage editable fields

### 4.15 Multilingual Support

- **Languages:** English (EN), German (DE), Arabic (AR with full RTL)
- Language selection persists in `localStorage` (key: `autonova-lang`)
- `<html lang>` and `dir` attributes updated dynamically on switch
- All static UI strings use translation keys via existing `t('key')` pattern from `useLanguage` hook
- DB-stored content (listings, offers, services) stores all three language variants as separate columns (`title_en`, `title_de`, `title_ar`)
- **Fonts:** Bebas Neue, Manrope (LTR), Noto Sans Arabic (RTL) — **all downloaded and hosted locally** (legal requirement: no Google Fonts CDN calls that leak visitor IPs)

### 4.16 Day/Night Mode

- Existing CSS variable theme system preserved and extended
- Toggle persists in `localStorage` (key: `autonova-theme`)
- Default: dark mode (existing behavior)
- All new components (admin panel, forms, modals, notifications) must respect the theme
- Smooth CSS transitions between themes

### 4.17 Responsive Design

| Breakpoint         | Target Device              | Layout |
| ------------------ | -------------------------- | ------ |
| < 480px            | Mobile (portrait)          | Single column, hamburger nav, stacked cards |
| 480 - 768px        | Large mobile / small tablet | Single column, some 2-col grids |
| 768 - 1024px       | Tablet                     | 2-column grids, sidebar filters |
| > 1024px           | Desktop                    | Full layout, up to 3-col grids (6 items = 2 rows of 3), max-width 1400px |

- Touch-friendly tap targets (min 44x44px)
- Swipeable photo carousel on mobile
- Responsive admin tables (horizontal scroll on small screens)
- Notification panel adapts to mobile (full-width slide-out)

### 4.18 Analytics (PostHog Cloud)

- PostHog JS SDK loaded on all public pages
- Project API key stored in `NEXT_PUBLIC_POSTHOG_KEY` environment variable (public key, safe for client)
- **Tracked events:** page views, car listing views, WhatsApp button clicks, language switches, theme switches, search/filter usage, registration, listing submissions, notification interactions
- PostHog configured in **cookieless/anonymous mode** to avoid requiring a cookie consent banner for analytics
- If cookies are needed in the future: implement TDDDG-compliant consent banner with equally prominent Accept/Reject buttons

---

## 5. Technical Architecture

### 5.1 Technology Stack

| Layer            | Technology |
| ---------------- | ---------- |
| Framework        | Next.js 16 (App Router, **SSR mode** — removing `output: 'export'`) |
| Language         | TypeScript (strict mode) |
| Runtime          | Node.js 20 LTS |
| Styling          | Custom CSS variables (existing) + CSS Modules (new components) |
| Animations       | GSAP 3 with ScrollTrigger (existing) |
| Icons            | Font Awesome (existing public icons) + Lucide React (admin/form UI) |
| Database         | PostgreSQL 16 (Docker container) |
| ORM              | Prisma (parameterized queries, type-safe) |
| Auth             | NextAuth.js v5 (Credentials + Google OAuth providers) |
| File Storage     | Local filesystem (`/app/uploads` Docker volume, served via nginx) |
| Image Processing | sharp (EXIF stripping, resize, WebP conversion) |
| AI Translation   | OpenRouter API (server-side proxy only) |
| Analytics        | PostHog Cloud JS SDK |
| Validation       | Zod (all API input schemas) |
| HTTP             | Native `fetch` in server components and route handlers |

**Note:** No SMTP or email-sending library. Password resets are handled manually by the admin via the notification system.

### 5.2 Database Schema

```
users
  id              UUID PRIMARY KEY
  name            VARCHAR(255) NOT NULL
  email           VARCHAR(255) UNIQUE NOT NULL
  phone           VARCHAR(20) NOT NULL
  password_hash   VARCHAR(255) NULL          -- null for OAuth-only users
  role            ENUM('user', 'admin') DEFAULT 'user'
  google_id       VARCHAR(255) NULL UNIQUE
  force_pw_change BOOLEAN DEFAULT FALSE      -- true after admin resets password
  created_at      TIMESTAMP DEFAULT NOW()
  updated_at      TIMESTAMP DEFAULT NOW()

sessions
  id              UUID PRIMARY KEY
  user_id         UUID REFERENCES users(id) ON DELETE CASCADE
  token           VARCHAR(255) UNIQUE NOT NULL
  expires_at      TIMESTAMP NOT NULL

settings
  key             VARCHAR(255) PRIMARY KEY
  value           TEXT NOT NULL               -- encrypted for sensitive values
  updated_at      TIMESTAMP DEFAULT NOW()

car_listings
  id              UUID PRIMARY KEY
  user_id         UUID REFERENCES users(id) ON DELETE SET NULL
  status          ENUM('pending','approved','rejected','archived') DEFAULT 'pending'
  badge           ENUM('none','new','featured','hot') DEFAULT 'none'
  sort_order      INTEGER DEFAULT 0           -- admin custom ordering
  price           DECIMAL(10,2) NOT NULL
  year            INTEGER NOT NULL
  mileage         INTEGER NOT NULL
  fuel_type       ENUM('petrol','diesel','electric','hybrid') NOT NULL
  transmission    ENUM('manual','automatic') NOT NULL
  power           INTEGER NOT NULL
  seats           INTEGER NOT NULL
  condition       ENUM('used','like_new') NOT NULL
  mobile_de_url   VARCHAR(500) NULL
  title_en        VARCHAR(255) NOT NULL
  title_de        VARCHAR(255) NULL
  title_ar        VARCHAR(255) NULL
  desc_en         TEXT NOT NULL
  desc_de         TEXT NULL
  desc_ar         TEXT NULL
  created_at      TIMESTAMP DEFAULT NOW()
  updated_at      TIMESTAMP DEFAULT NOW()

car_photos
  id              UUID PRIMARY KEY
  listing_id      UUID REFERENCES car_listings(id) ON DELETE CASCADE
  file_path       VARCHAR(500) NOT NULL
  sort_order      INTEGER DEFAULT 0
  is_primary      BOOLEAN DEFAULT FALSE

special_offers
  id              UUID PRIMARY KEY
  sort_order      INTEGER DEFAULT 0
  title_en        VARCHAR(255) NOT NULL
  title_de        VARCHAR(255) NULL
  title_ar        VARCHAR(255) NULL
  desc_en         TEXT NOT NULL
  desc_de         TEXT NULL
  desc_ar         TEXT NULL
  image_path      VARCHAR(500) NULL
  start_date      TIMESTAMP NOT NULL
  end_date        TIMESTAMP NOT NULL
  created_at      TIMESTAMP DEFAULT NOW()
  updated_at      TIMESTAMP DEFAULT NOW()

services
  id              UUID PRIMARY KEY
  icon            VARCHAR(100) NOT NULL       -- Lucide icon name (e.g. 'wrench', 'car')
  sort_order      INTEGER DEFAULT 0           -- admin-defined display order
  title_en        VARCHAR(255) NOT NULL
  title_de        VARCHAR(255) NULL
  title_ar        VARCHAR(255) NULL
  desc_en         TEXT NOT NULL
  desc_de         TEXT NULL
  desc_ar         TEXT NULL
  created_at      TIMESTAMP DEFAULT NOW()
  updated_at      TIMESTAMP DEFAULT NOW()

company_info
  key             VARCHAR(255) PRIMARY KEY    -- e.g. 'name', 'logo_path', 'address', 'phone'
  value           TEXT NOT NULL
  updated_at      TIMESTAMP DEFAULT NOW()

notifications
  id              UUID PRIMARY KEY
  user_id         UUID REFERENCES users(id) ON DELETE CASCADE
  message         TEXT NOT NULL
  is_read         BOOLEAN DEFAULT FALSE
  read_at         TIMESTAMP NULL
  created_at      TIMESTAMP DEFAULT NOW()

audit_logs
  id              UUID PRIMARY KEY
  timestamp       TIMESTAMP DEFAULT NOW()     -- exact to the minute
  user_id         UUID NULL                   -- null for system events
  user_email      VARCHAR(255) NULL           -- denormalized, persists after user deletion
  user_role       VARCHAR(20) NULL
  action          VARCHAR(100) NOT NULL       -- e.g. 'listing.approved', 'user.registered'
  entity_type     VARCHAR(50) NULL            -- e.g. 'car_listing', 'user', 'setting'
  entity_id       UUID NULL
  details         JSONB NULL                  -- before/after data, context

  -- NO UPDATE OR DELETE operations permitted on this table
  -- Enforced at ORM level: no update/delete Prisma methods exposed

archived_data
  id              UUID PRIMARY KEY
  entity_type     VARCHAR(50) NOT NULL        -- 'car_listing', 'user', 'photo', 'offer', etc.
  entity_id       UUID NOT NULL               -- original ID of the deleted entity
  deleted_by      UUID NULL REFERENCES users(id)
  data            JSONB NOT NULL              -- full snapshot of the deleted record
  created_at      TIMESTAMP DEFAULT NOW()

  -- READ-ONLY: no update or delete operations permitted
```

### 5.3 API Routes (Next.js Route Handlers)

All under `/api/`. Every route validates session and role server-side.

**Auth:**
```
POST   /api/auth/[...nextauth]          NextAuth handler (login, OAuth)
POST   /api/auth/register               Registration endpoint
POST   /api/auth/forgot-password        Creates admin notification (no email sent)
POST   /api/auth/change-password        Authenticated: change own password
POST   /api/auth/admin-reset-password   Admin: reset a user's password
```

**Listings:**
```
GET    /api/listings                     Public: paginated approved listings (6/page, filters/search)
GET    /api/listings/[id]               Public: single listing detail with photos
POST   /api/listings                     Authenticated: submit new listing (status=pending)
PUT    /api/listings/[id]               Owner (if pending) or Admin: update listing
PATCH  /api/listings/[id]/status        Admin: approve / reject / archive
DELETE /api/listings/[id]               Owner or Admin: soft-delete + archive
GET    /api/listings/my                 Authenticated: current user's listings
PATCH  /api/listings/reorder            Admin: update sort_order for listings
```

**Offers:**
```
GET    /api/offers                       Public: currently active offers (start <= now <= end)
POST   /api/offers                       Admin: create offer
PUT    /api/offers/[id]                 Admin: update offer
DELETE /api/offers/[id]                 Admin: soft-delete + archive
GET    /api/offers/all                  Admin: all offers (including inactive)
```

**Services:**
```
GET    /api/services                     Public: all services (ordered by sort_order)
POST   /api/services                     Admin: create service card
PUT    /api/services/[id]               Admin: update service card
DELETE /api/services/[id]               Admin: soft-delete + archive
PATCH  /api/services/reorder            Admin: update sort_order
```

**Company Info:**
```
GET    /api/company                      Public: all company info (name, address, phone, etc.)
PUT    /api/company                      Admin: update company info
POST   /api/company/logo                Admin: upload new logo
POST   /api/company/about-images        Admin: upload about page images
DELETE /api/company/about-images/[id]   Admin: delete about page image
```

**Users & Profiles:**
```
GET    /api/users                        Admin: list all users (6/page, filters)
GET    /api/profile                      Authenticated: get own profile
PUT    /api/profile                      Authenticated: update own profile (name, phone)
DELETE /api/profile                      Authenticated: delete own account + data
```

**Notifications:**
```
GET    /api/notifications                Authenticated: own notifications (6/page)
PATCH  /api/notifications/[id]/read     Authenticated: mark as read
DELETE /api/notifications/[id]          Authenticated: delete (archived)
PATCH  /api/notifications/read-all      Authenticated: mark all as read
GET    /api/notifications/unread-count  Authenticated: unread count for badge
```

**Audit Log:**
```
GET    /api/audit-log                    Admin: paginated log entries (6/page, search/filter)
```

**Settings & Admin:**
```
GET    /api/settings/public              Public: WhatsApp number, registration status, company name
GET    /api/settings                     Admin: all settings
PUT    /api/settings                     Admin: update settings
GET    /api/admin/stats                  Admin: dashboard statistics
```

**Backup:**
```
GET    /api/backup                       Admin: generate and download JSON backup
POST   /api/backup/restore              Admin: upload and restore JSON backup
```

**Translation & Upload:**
```
POST   /api/translate                    Authenticated: AI translation proxy
POST   /api/upload                       Authenticated: upload photo(s)
DELETE /api/upload/[filename]            Owner or Admin: delete a photo
GET    /api/files/[filename]             Public: serve uploaded file (path-validated)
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
| Audit Log Tampering | No UPDATE/DELETE Prisma methods exposed for audit_logs table; enforced at ORM level |
| Archive Tampering   | No UPDATE/DELETE Prisma methods exposed for archived_data table |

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
10. **On deletion:** file removed from disk; metadata archived to `archived_data` table

---

## 6. Docker & Infrastructure

### 6.1 Docker Compose Services

```yaml
services:
  app:
    # Next.js SSR application
    # Node 20 Alpine, port 3000 internal
    # Depends on: db
    # Volumes: uploads_data:/app/uploads, backups_data:/app/backups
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
backups_data    — JSON backup files (/app/backups)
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

# Analytics
NEXT_PUBLIC_POSTHOG_KEY=<posthog-project-key>
NEXT_PUBLIC_POSTHOG_HOST=https://eu.i.posthog.com

# Encryption
ENCRYPTION_KEY=<aes-256-key-for-db-stored-secrets>
```

**Note:** No SMTP variables. Password resets are handled via admin notification system.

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
| Admin Data Tables          | Sortable/filterable tables for listings, users, offers, services, audit log |
| Dashboard Stat Cards       | Summary counts with icons (admin) |
| Date Range Picker          | Start/end date for special offers |
| Toast Notifications        | Success/error/info feedback messages |
| Modal Dialogs              | Image preview, delete confirmation, translate warning, bulk delete confirmation |
| Filter Sidebar / Drawer    | Collapsible filter panel for inventory page |
| Filter Toggle Panel        | Hidden filter/sort for admin tables (icon-triggered) |
| Pagination (6-item)        | Prev/Next page navigation with page indicator |
| Auth Forms                 | Login, register, forgot password pages |
| Profile Page               | User profile view + edit form |
| Notification Panel         | Bell icon dropdown with notification list |
| Notification Badge         | Unread count on bell icon |
| Bulk Action Bar            | Select-all + action buttons for batch operations |
| Icon Selector              | Searchable Lucide icon picker for service cards |
| Drag-and-Drop Reorder      | Reorder items in admin lists |
| Consent Banner             | Cookie consent (if needed for PostHog) |
| DSA Report Button          | Article 16 report on user-submitted content |
| Backup/Restore Panel       | Download backup + upload restore UI |

### 7.3 Icon Libraries

- **Font Awesome** (existing): WhatsApp, social, car/tool category icons
- **Lucide React** (new): admin panel UI icons, service card icons — edit, trash, check, x, settings, upload, filter, search, calendar, shield, bell, download, upload-cloud, etc.

---

## 8. German Legal Compliance (2026)

### 8.1 Mandatory Legal Pages

| Page                        | Requirement |
| --------------------------- | ----------- |
| **Impressum** (Legal Notice) | Reference DDG (not obsolete TMG). Full name, physical address (no P.O. Box), email, phone, commercial register number, VAT ID. Accessible within 2 clicks from any page (global footer link). |
| **Datenschutzerklarung** (Privacy Policy) | Detail all data collected, legal basis, retention periods, third-party processors (PostHog, Google OAuth), user rights (access, rectification, erasure). Must cover archived data retention for statistics. |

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
- Audit log and archived data are immutable (no delete/update at ORM level)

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
| Database           | Indexed queries on `status`, `fuel_type`, `transmission`, `year`, `price`, `sort_order` |
| Pagination         | Server-side, 6 items/page, cursor or offset-based |
| Compression        | Gzip via nginx for all text assets |

---

## 11. Browser Support

| Browser          | Version    |
| ---------------- | ---------- |
| Chrome           | Latest 2   |
| Firefox          | Latest 2   |
| Safari           | Latest 2   |
| Edge             | Latest 2   |
| iOS Safari       | Latest 2   |
| Chrome Android   | Latest 2   |

---

## 12. Contact Information (Defaults — Admin-Editable)

| Field    | Default Value |
| -------- | ------------- |
| Name     | AutoNova |
| Phone    | 01634054094 |
| WhatsApp | +491634054094 (configurable via admin) |
| Email    | Nova.i@gmx.de |
| Address  | Leerer Landstrasse 105, 26605 Aurich, Germany |
| Hours    | Mon-Fri: 8:00-17:00, Sat: By appointment |

**All values above are editable by the admin** through the Company Info management page.

---

## 13. Out of Scope (v1)

- In-platform payments or payment processing
- Native mobile apps (iOS/Android)
- Real-time in-app chat (WhatsApp is the communication channel)
- Multi-tenancy / multi-shop support
- Self-hosted PostHog
- Car comparison feature
- Saved cars / wishlist (beyond local state)
- Automatic AI content filtering (manual admin review only)
- Multi-admin roles (all admins have equal access)
- Email verification on registration
- SMTP transactional email
- User-to-user messaging
- Appeal mechanism for rejected listings (v2)

---

## 14. Changelog (v2 -> v3)

| Change | What Changed |
| ------ | ------------ |
| **Added** | 6-item global pagination rule (section 4.1) |
| **Added** | Universal filter/sort/bulk-delete with hidden UI (section 4.2) |
| **Added** | Soft-delete archive system for statistics (section 4.3) |
| **Added** | Admin-managed service cards with CRUD + reorder (section 4.6) |
| **Added** | Admin company info management — name, logo, address, phone, email, about, hours, map (section 4.7) |
| **Added** | User profile management — edit, change password, delete account (section 4.10) |
| **Added** | In-app notification system for admins and users (section 4.11) |
| **Added** | Immutable audit log recording all platform events (section 4.12) |
| **Added** | Admin backup/restore page with JSON export/import (section 4.13) |
| **Added** | Phone number required at registration with format-only validation (section 4.9) |
| **Added** | Admin master password recovery mechanism (section 4.9) |
| **Added** | New DB tables: `services`, `company_info`, `notifications`, `audit_logs`, `archived_data` |
| **Added** | `sort_order` column to `car_listings` and `special_offers` for custom ordering |
| **Added** | `phone` and `force_pw_change` columns to `users` table |
| **Added** | `backups_data` Docker volume |
| **Changed** | Pagination: 12 items/page -> 6 items/page |
| **Changed** | Password reset: SMTP email flow -> admin notification + manual reset |
| **Changed** | Services: hardcoded in constants.ts -> DB-managed by admin |
| **Changed** | Company info: hardcoded -> DB-managed by admin |
| **Removed** | Nodemailer / SMTP from tech stack |
| **Removed** | SMTP environment variables |
| **Removed** | "No individual user deletion" restriction (users can now self-delete) |
| **Removed** | "Audit logging" from out-of-scope (now in scope) |
| **Removed** | "User profile editing" from out-of-scope (now in scope) |

---

## 15. License

Copyright 2024-2026 AutoNova. All rights reserved.
