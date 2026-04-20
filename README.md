# AutoNova — Next.js Dealership Website

Premium car dealership and auto-service website for **AutoNova Fahrzeughandel & Fahrzeugservice**, Aurich, Germany.  
Built with Next.js 16 (App Router, server mode), TypeScript, and Vanilla CSS.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Available Scripts](#available-scripts)
- [Deployment](#deployment)
  - [Server Information](#server-information)
  - [Initial Server Setup](#initial-server-setup)
  - [Deploy to Server](#deploy-to-server)
  - [Managing the Application](#managing-the-application)
  - [SSL / HTTPS Setup](#ssl--https-setup)
  - [Monitoring](#monitoring)
- [Admin Control Panel](#admin-control-panel)
  - [Admin Sections](#admin-sections)
  - [Password Reset](#password-reset)
  - [Architecture Changes](#architecture-changes)
- [Quick Reference](#quick-reference)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, server mode) |
| Language | TypeScript 5 |
| Styling | Vanilla CSS (modular partials) |
| Icons | Font Awesome 7 (SVG core) |
| Animation | GSAP 3 |
| Package Manager | **pnpm 10** |
| Container Runtime | Docker + Node.js |
| Data Store | SQLite database (`data/database.sqlite`) via `better-sqlite3` |
| Auth | HMAC-SHA256 session tokens, HttpOnly cookies |
| Image Loading | Lazy (card thumbnails) / Eager (lightbox) |

---

## Project Structure

```
autonova-nextjs/
├── public/                     # Static assets (images, fonts, videos)
│   ├── cars/                   # Car photo galleries (avif)
│   └── gallery/                # Workshop / building photos
│
├── data/                        # SQLite database (admin-managed, gitignored)
│   └── database.sqlite
│
├── src/
│   ├── app/
│   │   ├── globals.css         # Entry point — @imports all CSS partials
│   │   ├── styles/             # CSS partial modules
│   │   │   ├── variables.css   # Design tokens & theme overrides
│   │   │   ├── base.css        # Reset, body, scrollbar
│   │   │   ├── layout.css      # Section, container, buttons, fade-in
│   │   │   ├── navbar.css      # Navbar, lang switcher, theme toggle
│   │   │   ├── hero.css       # Hero section & video background
│   │   │   ├── sections.css   # Cars, services, about, gallery, contact
│   │   │   ├── footer.css      # Footer
│   │   │   ├── legal.css      # Impressum / Datenschutz pages
│   │   │   └── admin/         # Admin panel CSS
│   │   │       ├── admin-layout.css
│   │   │       ├── admin-forms.css
│   │   │       ├── admin-tables.css
│   │   │       └── admin-auth.css
│   │   ├── impressum/
│   │   ├── datenschutz/
│   │   ├── admin/              # Admin panel pages
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx                  # Redirects to /admin/login
│   │   │   ├── login/page.tsx            # Login page
│   │   │   └── dashboard/
│   │   │       ├── page.tsx              # Dashboard overview
│   │   │       ├── cars/
│   │   │       │   ├── page.tsx          # Cars list
│   │   │       │   ├── new/page.tsx      # Add car
│   │   │       │   └── [id]/page.tsx     # Edit car
│   │   │       ├── services/
│   │   │       │   ├── page.tsx          # Services list
│   │   │       │   ├── new/page.tsx      # Add service
│   │   │       │   └── [id]/page.tsx     # Edit service
│   │   │       ├── gallery/
│   │   │       │   ├── page.tsx          # Gallery grid
│   │   │       │   ├── new/page.tsx      # Add image
│   │   │       │   └── [id]/page.tsx     # Edit image
│   │   │       ├── contact/page.tsx      # Contact info form
│   │   │       └── password/page.tsx     # Change password form
│   │   └── api/
│   │       ├── admin/          # Authenticated API routes
│   │       │   ├── login/route.ts        # POST login (rate-limited)
│   │       │   ├── logout/route.ts       # DELETE logout
│   │       │   ├── cars/route.ts         # GET list, POST create
│   │       │   ├── cars/[id]/route.ts    # GET, PUT, DELETE
│   │       │   ├── services/route.ts     # GET list, POST create
│   │       │   ├── services/[id]/route.ts # GET, PUT, DELETE
│   │       │   ├── gallery/route.ts      # GET list, POST create
│   │       │   ├── gallery/[id]/route.ts  # GET, PUT, DELETE
│   │       │   ├── contact/route.ts      # GET, PUT
│   │       │   └── password/route.ts     # PUT (change password)
│   │       └── data/           # Public read-only data endpoints
│   │           ├── cars/route.ts
│   │           ├── services/route.ts
│   │           ├── gallery/route.ts
│   │           └── contact/route.ts
│   │
│   ├── components/             # React components
│   │   ├── index.ts            # Barrel — re-exports all components
│   │   ├── Navbar.tsx
│   │   ├── Hero.tsx
│   │   ├── CarsSection.tsx
│   │   ├── CarCard.tsx
│   │   ├── ServicesSection.tsx
│   │   ├── AboutSection.tsx
│   │   ├── ContactSection.tsx
│   │   ├── Footer.tsx
│   │   ├── LegalPageLayout.tsx
│   │   ├── ParticleCanvas.tsx
│   │   ├── WhatsAppButton.tsx
│   │   ├── BackButton.tsx
│   │   └── admin/               # Admin panel components
│   │       ├── AdminLayout.tsx
│   │       ├── AdminSidebar.tsx
│   │       ├── AdminHeader.tsx
│   │       ├── LangTabs.tsx
│   │       ├── FormField.tsx
│   │       ├── ConfirmDialog.tsx
│   │       ├── Toast.tsx
│   │       ├── CarList.tsx
│   │       ├── CarForm.tsx
│   │       ├── CarFormSpecs.tsx
│   │       ├── CarFormImages.tsx
│   │       ├── CarFormFeatures.tsx
│   │       ├── CarFormTechData.tsx
│   │       ├── ServiceList.tsx
│   │       ├── ServiceForm.tsx
│   │       ├── GalleryList.tsx
│   │       ├── GalleryForm.tsx
│   │       ├── ContactForm.tsx
│   │       └── PasswordForm.tsx
│   │
│   ├── contexts/
│   │   ├── index.ts            # Barrel
│   │   └── LanguageContext.tsx # i18n state (EN / DE / AR)
│   │
│   ├── hooks/
│   │   ├── index.ts            # Barrel
│   │   ├── useLanguage.ts
│   │   ├── useTheme.ts
│   │   ├── useAnimations.ts
│   │   └── useAdminData.ts    # Fetch data from API with fallback
│   │
│   ├── lib/
│   │   ├── cars.ts             # Car inventory data (defaults for seeding)
│   │   ├── constants.ts        # Contact info, services, gallery images (defaults)
│   │   ├── translations.ts     # Legacy shim (re-exports from translations/)
│   │   ├── translations/
│   │   │   ├── index.ts       # Barrel — combines all languages
│   │   │   ├── en.ts          # English strings (homepage + admin)
│   │   │   ├── de.ts          # German strings (homepage + admin)
│   │   │   └── ar.ts          # Arabic strings (homepage + admin)
│   │   ├── db.ts               # SQLite database module (better-sqlite3)
│   │   ├── cars-db.ts          # Car data access layer (sync, seeds from cars.ts)
│   │   ├── auth.ts             # Client-side auth helpers (isAuthenticated)
│   │   └── admin/              # Admin server-side logic
│   │       ├── sessions.ts     # Session CRUD (SQLite-backed)
│   │       └── admin_auth.ts   # Password hash/verify, admin settings (SQLite-backed)
│   │
│   └── types/                  # Shared TypeScript types
│       └── index.ts            # Car, Service, GalleryImage, ContactData, etc.
│
├── .npmrc                      # pnpm config (shamefully-hoist)
├── Dockerfile                  # Multi-stage: pnpm build → node start
├── docker-compose.yml          # Container config with /data/ volume
├── nginx.conf                  # (kept for reference; not used in server mode)
├── deploy.sh                   # One-command deploy script
├── next.config.ts              # Server mode (no static export)
├── tsconfig.json
├── package.json
└── PRD.md                      # Product Requirements Document
```

---

## Getting Started

### Prerequisites

- **Node.js** ≥ 20
- **pnpm** ≥ 10 — install via `npm install -g pnpm` or [pnpm.io](https://pnpm.io/installation)

### Install dependencies

```bash
pnpm install
```

### Environment setup

The project uses a `.env` file (not `.env.local`) for all configuration including secrets.

```bash
cp .env.example .env
```

**Required variables:**

| Variable | Description |
|---|---|
| `ADMIN_SECRET` | Session token signing key — use a random 64-char hex string |
| `ADMIN_PASSWORD` | Initial admin password (stored hashed in SQLite on first run) |
| `ADMIN_RESET_WORD` | Recovery keyword — enter this in the login form to reset password |
| `ADMIN_RESET_PASSWORD` | Password to set when recovery keyword is used |
| `NEXT_PUBLIC_SITE_URL` | Public site URL for SEO (e.g. `https://autonova.work`) |

### Run the development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. The page hot-reloads as you edit files.

The admin panel is available at [http://localhost:3000/admin](http://localhost:3000/admin).

---

## Available Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start development server |
| `pnpm build` | Build for production (server mode) |
| `pnpm start` | Serve the production build |
| `pnpm lint` | Run ESLint |

---

## Data & Storage

### Database

| Item | Value |
|---|---|
| File | `data/database.sqlite` |
| Type | SQLite (via `better-sqlite3`) |
| Port | 3000 (Next.js server) |
| Gitignored | Yes (`/data/*.db*`) |

The database is created automatically on first run. It contains three tables:
- **`cars`** — car listings (seeded from `src/lib/cars.ts` on first boot)
- **`sessions`** — admin session tokens (24h expiry)
- **`admin_settings`** — password hash and metadata

### Image Storage

| Location | Purpose |
|---|---|
| `public/cars/` | Car photo galleries (AVIF format) |
| `public/gallery/` | Workshop / building photos |
| `public/uploads/cars/` | Images uploaded via admin panel |

Uploaded images are NOT stored in the database — only file paths are saved in the `cars` table.

### Key Environment Variables

| Variable | Purpose |
|---|---|
| `ADMIN_PASSWORD` | Initial admin password (hashed and stored in SQLite on first run) |
| `ADMIN_RESET_WORD` | Recovery keyword — enter in login form to reset password |
| `ADMIN_RESET_PASSWORD` | New password set when recovery keyword is used |
| `ADMIN_SECRET` | Session token signing key (for HMAC-SHA256) |
| `NEXT_PUBLIC_SITE_URL` | Public URL for SEO (e.g. `https://autonova.work`) |

---

## Deployment

The site is deployed as a **Node.js server** running inside Docker.

### Server Information

| Item | Value |
|---|---|
| Domain | autonova.work |
| IP | _(see your infrastructure docs)_ |
| Repository | _(see your infrastructure docs)_ |

---

### Initial Server Setup

#### 1. Configure DNS

Add these A records at your DNS provider:

```
Type: A    Name: @     Value: <YOUR_SERVER_IP>    TTL: 3600
Type: A    Name: www   Value: <YOUR_SERVER_IP>    TTL: 3600
```

#### 2. SSH into the server and clone the repository

```bash
ssh <user>@<YOUR_SERVER_IP>

mkdir -p /opt/autonova
cd /opt/autonova

git clone <YOUR_REPO_URL> .
git config credential.helper store

chmod +x deploy.sh
```

#### 3. Initial deployment

```bash
docker compose up -d
```

Test: http://autonova.work

---

### Deploy to Server

For every new update, run the one-liner from your local machine:

```bash
ssh <user>@<YOUR_SERVER_IP> 'cd /opt/autonova && ./deploy.sh'
```

The `deploy.sh` script automatically:
1. Pulls the latest changes from `main`
2. Rebuilds the Docker image (pnpm install → next build)
3. Replaces the running container
4. Prunes stale images

**Local workflow before deploying:**

```bash
pnpm build          # verify the build is clean
git add .
git commit -m "Your changes"
git push origin main
```

---

### Managing the Application

```bash
# Start
docker compose up -d

# Stop
docker compose down

# Restart
docker compose restart

# View logs
docker compose logs -f

# Check status
docker compose ps
```

---

### Database Troubleshooting

If admin login fails (password rejected), the password hash in SQLite may be stale or corrupted. To reset:

```bash
# 1. Fix database file permissions (host side)
chmod 666 ./data/database.sqlite ./data/database.sqlite-wal ./data/database.sqlite-shm

# 2. Delete stored password hash (container will re-hash from ADMIN_PASSWORD env var)
docker compose exec autonova sqlite3 ./data/database.sqlite "DELETE FROM admin_settings WHERE key IN ('passwordHash', 'passwordUpdatedAt');"

# 3. Restore secure permissions
chmod 640 ./data/database.sqlite ./data/database.sqlite-wal ./data/database.sqlite-shm
```

Then log in with `ADMIN_PASSWORD` from `.env`.

---

### SSL / HTTPS Setup

```bash
apt update
apt install certbot python3-certbot-nginx

# If using nginx reverse proxy:
docker compose down
certbot certonly --standalone -d autonova.work -d www.autonova.work
docker compose up -d

# Test auto-renewal
certbot renew --dry-run
```

---

### Monitoring

```bash
docker stats autonova-autonova-1
df -h
free -m
```

---

## Admin Control Panel

The project includes a password-protected admin panel at `/admin` for managing all site content without touching source code. Supports English, German, and Arabic.

### Admin Sections

- **Dashboard** (`/admin/dashboard`) — Overview with stats and quick links
- **Cars** (`/admin/dashboard/cars`) — Add, edit, delete car listings with i18n descriptions
- **Services** (`/admin/dashboard/services`) — Add, edit, delete services with i18n titles/descriptions
- **Gallery** (`/admin/dashboard/gallery`) — Add, edit, delete About section gallery images with i18n captions
- **Contact** (`/admin/dashboard/contact`) — Edit phone, WhatsApp, email, address, map embed, opening hours, Instagram
- **Password** (`/admin/dashboard/password`) — Change admin password

### Password Reset

If the admin password is forgotten, enter the **recovery keyword** (configured in `.env`) in the login password field. The password will be reset to the default value specified in `.env`. Log in and change it immediately.

### Architecture Changes

| Change | Details |
|---|---|
| Server mode | Removed `output: 'export'`; project now runs as Node.js server |
| Data store | SQLite via `better-sqlite3` (file: `data/database.sqlite`); cars seeded from `cars.ts` on first boot |
| `/src/app/admin/` | Admin panel route tree (11+ pages) |
| `/src/app/api/admin/` | Authenticated API routes (login, logout, cars, password, upload) |
| `/src/app/api/data/` | Public read-only data endpoints (4 route files) |
| `src/lib/db.ts` | SQLite database module — schema init, `cars`, `sessions`, `admin` namespaces |
| `src/lib/cars-db.ts` | Synchronous car data access layer (getCars, saveCar, deleteCar) |
| `src/lib/admin/` | `sessions.ts` (session CRUD), `admin_auth.ts` (password hash/verify, settings) |
| `src/components/admin/` | Shared admin UI components (17+ components) |
| `src/app/styles/admin/` | Admin panel CSS (4 partial files) |
| `src/hooks/useAdminData.ts` | Client hook for homepage data fetching |
| `src/types/index.ts` | Extended with CarData, ServiceData, GalleryImageData, ContactData |
| Admin i18n | ~60+ new `admin.*` translation keys in EN/DE/AR |
| Homepage integration | 6 components updated to fetch from API with fallback |
| Docker | Container now runs `next start` instead of nginx serving static files |
| Native modules | `better-sqlite3` requires build tools (`node-gyp`); postinstall script handles this |
| Security | HMAC-SHA256 session tokens, rate limiting, HttpOnly cookies |
| Environment | `ADMIN_PASSWORD`, `ADMIN_SECRET` required in `.env` |
| Image Uploads | Drag & drop uploads saved physically to `public/uploads`. |

### Managing Image Uploads

Images uploaded via the Admin Panel are saved physically to the server at `/public/uploads/cars`. 
To ensure that uploaded images are not lost when the Docker container is rebuilt or updated, you **MUST** persist the `/public/uploads` directory as a volume.

Verify that your `docker-compose.yml` includes the correct volumes:
```yaml
volumes:
  - ./data:/app/data
  - ./public/uploads:/app/public/uploads
```

---

## Quick Reference

| Task | Command |
|---|---|
| Dev server | `pnpm dev` |
| Production build | `pnpm build` |
| Start production | `pnpm start` |
| Docker start | `docker compose up -d` |
| Docker stop | `docker compose down` |
| Docker restart | `docker compose restart` |
| Docker logs | `docker compose logs -f` |
| Docker status | `docker compose ps` |
| Deploy | `./deploy.sh` |
| Admin panel | `/admin` |