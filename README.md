# AutoNova — Next.js Dealership Website

Premium car dealership and auto-service website for **AutoNova Fahrzeughandel & Fahrzeugservice**, Aurich, Germany.  
Built with Next.js 16 (App Router, server mode), TypeScript, and Vanilla CSS.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Available Scripts](#available-scripts)
- [Data & Storage](#data--storage)
- [Image Optimization](#image-optimization)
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
| Process Manager | PM2 |
| Data Store | SQLite database (`data/database.sqlite`) via `better-sqlite3` |
| Auth | HMAC-SHA256 session tokens, HttpOnly cookies |
| Image Processing | **Sharp** — WebP conversion, multi-size generation, parallel processing |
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
├── server.sh                   # Server control script (start/stop/restart/deploy/setup)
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
| `pnpm start` | Serve the production build on `0.0.0.0:3000` |
| `pnpm lint` | Run ESLint |

---

## Data & Storage

### Database

| Item | Value |
|---|---|
| File | `data/database.sqlite` |
| Type | SQLite (via `better-sqlite3`) |
| Port | 80 (Next.js server) |
| Gitignored | Yes (`/data/*.db*`) |

The database is created automatically on first run. It contains three tables:
- **`cars`** — car listings (seeded from `src/lib/cars.ts` on first boot)
- **`sessions`** — admin session tokens (24h expiry)
- **`admin_settings`** — password hash and metadata

### Image Storage

Uploaded images are processed automatically and saved as **WebP** in three sizes:

| Variant | Filename | Max Resolution | Quality | Use Case |
|---|---|---|---|---|
| Full | `{uuid}.webp` | 1 600 × 1 200 | 80 % | Lightbox / zoom |
| Medium | `{uuid}_md.webp` | 900 × 600 | 78 % | Detail pages |
| Thumbnail | `{uuid}_thumb.webp` | 480 × 320 | 70 % | Listings / admin grid |

| Location | Purpose |
|---|---|
| `public/cars/` | Car photo galleries (legacy AVIF format) |
| `public/gallery/` | Workshop / building photos |
| `public/uploads/cars/{carId}/` | Images uploaded via admin panel (WebP, 3 sizes each) |

Uploaded images are NOT stored in the database — only file paths are saved in the `cars` table.  
Deleting a car also deletes all its image files from `public/uploads/cars/{carId}/`.

---

## Image Optimization

All images uploaded through the admin panel are automatically optimized by a multi-stage pipeline.

### Client-Side Pre-Compression

Before sending to the server, the browser compresses each image using the Canvas API:

- Files **< 300 KB** are sent as-is (not worth the extra CPU)
- Larger images are scaled to a max of **1 800 × 1 800 px** (aspect ratio preserved)
- Re-encoded as **JPEG at 82 %** before upload — cuts transfer size by 50–90 %
- Graceful fallback: if the canvas fails the original file is used unchanged

### Server-Side Processing

The upload endpoint (`POST /api/admin/upload`) uses **Sharp** to generate all three variants in parallel:

```
Original upload → Sharp processes in parallel ──────────────────────────────┐
                                               ├── full (1600×1200, 80% WebP)
                                               ├── medium (900×600, 78% WebP)
                                               └── thumbnail (480×320, 70% WebP)
```

All files use `smartSubsample: true` and `effort: 4` — optimal balance of quality and encoding speed.

### Parallel Batch Upload

The admin `CarForm` sends up to **3 files concurrently** instead of one at a time:

1. User selects (or drags) multiple files
2. Each file is compressed client-side
3. Batches of 3 are uploaded in parallel
4. A live progress bar updates: `Uploading 2 / 5 images…`
5. All successful URLs are saved to the car record at once

### Compression Stats

Every upload prints a one-line summary to the server log:

```
Image processed: 2140KB → full:145KB, thumb:22KB (93% reduction)
```

### Limits

| Limit | Value |
|---|---|
| Max file size | 20 MB |
| Accepted types | JPEG, PNG, GIF, WebP, AVIF |

---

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

The site runs as a **Node.js server** on port 80 managed by PM2.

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

#### 2. Install Node.js, pnpm, and PM2 on the server

```bash
# Install Node.js 20.x
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install pnpm
npm install -g pnpm

# Install PM2
npm install -g pm2

# Install build dependencies for native modules (better-sqlite3)
sudo apt install -y python3 make g++
```

#### 3. Clone the repository

```bash
mkdir -p /opt/autonova
cd /opt/autonova

git clone <YOUR_REPO_URL> .

# Create .env from example
cp .env.example .env
# Then edit .env with your real secrets
nano .env
```

#### 4. Initial build and start

```bash
chmod +x server.sh
./server.sh setup
```

> **Note:** The `setup` command automatically configures Node.js to bind to port 80 via `setcap` — no need to run as root.

Follow the instructions PM2 prints after `pm2 startup` to make it start on boot.

Test: http://autonova.work

---

### Deploy to Server

For every new update, run from your local machine or on the server:

```bash
./server.sh deploy
```

This automatically:
1. Pulls the latest changes from `main`
2. Installs dependencies (`pnpm install`)
3. Builds the production bundle (`pnpm build`)
4. Restarts the PM2 process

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
./server.sh start

# Stop
./server.sh stop

# Restart
./server.sh restart

# View logs
./server.sh logs

# Check status
./server.sh status
```

---

### Database Troubleshooting

If admin login fails (password rejected), the password hash in SQLite may be stale or corrupted. To reset:

```bash
cd /opt/autonova
sqlite3 ./data/database.sqlite "DELETE FROM admin_settings WHERE key IN ('passwordHash', 'passwordUpdatedAt');"
```

Then log in with `ADMIN_PASSWORD` from `.env`.

---

### SSL / HTTPS Setup

Uses Caddy or Nginx as a reverse proxy for SSL termination in front of the Next.js app on port 80.

#### Option A: Caddy (recommended, automatic HTTPS)

```bash
# Install Caddy
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update
sudo apt install caddy
```

Create `/etc/caddy/Caddyfile`:

```
autonova.work, www.autonova.work {
    reverse_proxy localhost:80
}
```

```bash
sudo systemctl restart caddy
```

#### Option B: Nginx + Certbot

```bash
sudo apt update
sudo apt install -y nginx certbot python3-certbot-nginx

# Create nginx config
sudo nano /etc/nginx/sites-available/autonova
```

Example Nginx config:

```nginx
server {
    listen 80;
    server_name autonova.work www.autonova.work;

    location / {
        proxy_pass http://127.0.0.1:80;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/autonova /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx

# Get SSL certificate
sudo certbot --nginx -d autonova.work -d www.autonova.work

# Test auto-renewal
sudo certbot renew --dry-run
```

---

### Monitoring

```bash
pm2 monit           # Live CPU/Memory dashboard
pm2 status           # Process status
pm2 logs autonova    # Application logs
df -h                # Disk usage
free -m              # Memory usage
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
| Server mode | Project runs as Node.js server (`next start`) |
| Data store | SQLite via `better-sqlite3` (file: `data/database.sqlite`); cars seeded from `cars.ts` on first boot |
| `/src/app/admin/` | Admin panel route tree (11+ pages) |
| `/src/app/api/admin/` | Authenticated API routes (login, logout, cars, password, upload) |
| `/src/app/api/data/` | Public read-only data endpoints (4 route files) |
| `src/lib/db.ts` | SQLite database module — schema init, `cars`, `sessions`, `admin` namespaces |
| `src/lib/cars-db.ts` | Synchronous car data access layer (getCars, saveCar, deleteCar) |
| `src/lib/admin/` | `sessions.ts` (session CRUD), `admin_auth.ts` (password hash/verify, settings) |
| `src/lib/image-processing.ts` | **Sharp-based image pipeline** — 3-size WebP generation, parallel processing |
| `src/components/admin/` | Shared admin UI components (17+ components) |
| `src/app/styles/admin/` | Admin panel CSS (4 partial files) |
| `src/hooks/useAdminData.ts` | Client hook for homepage data fetching |
| `src/types/index.ts` | Extended with CarData, ServiceData, GalleryImageData, ContactData |
| Admin i18n | ~60+ new `admin.*` translation keys in EN/DE/AR |
| Homepage integration | 6 components updated to fetch from API with fallback |
| Security | HMAC-SHA256 session tokens, rate limiting, HttpOnly cookies, CSP + HSTS headers |
| Process management | PM2 with auto-restart and logs |
| Native modules | `better-sqlite3` requires build tools (`node-gyp`); postinstall script handles this |
| Environment | `ADMIN_PASSWORD`, `ADMIN_SECRET` required in `.env` |
| Image Uploads | Drag & drop → client compress → parallel upload → 3×WebP saved per image |

---

## Quick Reference

| Task | Command |
|---|---|
| Dev server (port 3000) | `pnpm dev` |
| Production build | `pnpm build` |
| Start production (port 80) | `pnpm start` |
| Start app | `./server.sh start` |
| Stop app | `./server.sh stop` |
| Restart app | `./server.sh restart` |
| App logs | `./server.sh logs` |
| App status | `./server.sh status` |
| Deploy | `./server.sh deploy` |
| Initial setup | `./server.sh setup` |
| Admin panel | `/admin` |