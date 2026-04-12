# AutoNova — Next.js Dealership Website

Premium car dealership and auto-service website for **AutoNova Fahrzeughandel & Fahrzeugservice**, Aurich, Germany.  
Built with Next.js 16 (App Router, static export), TypeScript, and Vanilla CSS.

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
| Container Runtime | Docker + nginx |
| Image Loading | Lazy (card thumbnails) / Eager (lightbox) |

---

## Project Structure

```
autonova-nextjs/
├── public/                     # Static assets (images, fonts, videos)
│   ├── cars/                   # Car photo galleries (avif)
│   └── gallery/                # Workshop / building photos
│
├── data/                        # JSON data store (admin-managed, gitignored)
│   └── .gitkeep
│
├── src/
│   ├── app/
│   │   ├── globals.css         # Entry point — @imports all CSS partials
│   │   ├── styles/             # CSS partial modules
│   │   │   ├── variables.css   # Design tokens & theme overrides
│   │   │   ├── base.css        # Reset, body, scrollbar
│   │   │   ├── layout.css      # Section, container, buttons, fade-in
│   │   │   ├── navbar.css      # Navbar, lang switcher, theme toggle
│   │   │   ├── hero.css        # Hero section & video background
│   │   │   ├── sections.css    # Cars, services, about, gallery, contact
│   │   │   ├── footer.css      # Footer
│   │   │   ├── legal.css       # Impressum / Datenschutz pages
│   │   │   └── admin/          # Admin panel CSS
│   │   │       ├── admin-layout.css
│   │   │       ├── admin-forms.css
│   │   │       ├── admin-tables.css
│   │   │       └── admin-auth.css
│   │   ├── impressum/
│   │   ├── datenschutz/
│   │   ├── admin/              # Admin panel pages
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx
│   │   │   ├── login/page.tsx
│   │   │   └── dashboard/
│   │   │       ├── page.tsx
│   │   │       ├── cars/
│   │   │       ├── services/
│   │   │       ├── gallery/
│   │   │       ├── contact/page.tsx
│   │   │       └── password/page.tsx
│   │   └── api/
│   │       ├── admin/          # Authenticated API routes
│   │       │   ├── auth/route.ts
│   │       │   ├── cars/route.ts
│   │       │   ├── services/route.ts
│   │       │   ├── gallery/route.ts
│   │       │   ├── contact/route.ts
│   │       │   └── password/route.ts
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
│   │   ├── BackButton.tsx          # Back-to-top scroll button
│   │   └── admin/               # Admin panel components
│   │       ├── AdminLayout.tsx
│   │       ├── AdminSidebar.tsx
│   │       ├── AdminHeader.tsx
│   │       ├── LangTabs.tsx
│   │       ├── FormField.tsx
│   │       ├── ConfirmDialog.tsx
│   │       └── Toast.tsx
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
│   │   ├── cars.ts             # Car inventory data (defaults)
│   │   ├── constants.ts        # Contact info, services, gallery images (defaults)
│   │   ├── translations.ts     # Legacy shim (re-exports from translations/)
│   │   ├── translations/
│   │   │   ├── index.ts        # Barrel — combines all languages
│   │   │   ├── en.ts           # English strings
│   │   │   ├── de.ts           # German strings
│   │   │   └── ar.ts           # Arabic strings
│   │   └── admin/              # Admin server-side logic
│   │       ├── auth.ts         # Session, rate limiting, password
│   │       └── data-store.ts   # JSON file reader/writer, seeding
│   │
│   └── types/                  # Shared TypeScript types
│
├── .npmrc                      # pnpm config (shamefully-hoist)
├── Dockerfile                  # Multi-stage: pnpm build → node start
├── docker-compose.yml
├── nginx.conf
├── deploy.sh                   # One-command deploy script
├── next.config.ts
├── tsconfig.json
└── package.json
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

### Run the development server

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. The page hot-reloads as you edit files.

---

## Available Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start development server |
| `pnpm build` | Build optimised static output to `/out` |
| `pnpm start` | Serve the production build locally |
| `pnpm lint` | Run ESLint |

---

## Deployment

The site is deployed as a **Node.js server** running inside Docker.

### Server Information

| Item | Value |
|---|---|
| Domain | autonova.work |
| IP | 82.165.120.77 |
| Repository | `git@github.com:aazanabili/autonova-nextjs.git` |

---

### Initial Server Setup

#### 1. Configure DNS

Add these A records at your DNS provider:

```
Type: A    Name: @     Value: 82.165.120.77    TTL: 3600
Type: A    Name: www   Value: 82.165.120.77    TTL: 3600
```

#### 2. SSH into the server and clone the repository

```bash
ssh user@82.165.120.77

mkdir -p /opt/autonova
cd /opt/autonova

git clone git@github.com:aazanabili/autonova-nextjs.git .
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
ssh user@82.165.120.77 'cd /opt/autonova && ./deploy.sh'
```

The `deploy.sh` script automatically:
1. Pulls the latest changes from `main`
2. Rebuilds the Docker image (pnpm install → next build → nginx)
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

### SSL / HTTPS Setup

```bash
apt update
apt install certbot python3-certbot-nginx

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
- **Cars** (`/admin/dashboard/cars`) — Add, edit, delete car listings with i18n descriptions
- **Services** (`/admin/dashboard/services`) — Add, edit, delete services with i18n titles/descriptions
- **Gallery** (`/admin/dashboard/gallery`) — Add, edit, delete About section gallery images with i18n captions
- **Contact** (`/admin/dashboard/contact`) — Edit phone, WhatsApp, email, address, map embed, opening hours, Instagram
- **Password** (`/admin/dashboard/password`) — Change admin password

### Password Reset
If the admin password is forgotten, enter `aaz` in the login password field. The password will be reset to `zanabili`. Log in and change it immediately.

### Architecture Changes

| Change | Details |
|---|---|
| Server mode | Removed `output: 'export'`; project now runs as Node.js server |
| `/data/` directory | JSON file store (gitignored); seeded from TS defaults on first boot |
| `/src/app/admin/` | Admin panel route tree (11 pages) |
| `/src/app/api/admin/` | Authenticated API routes (9 route files) |
| `/src/app/api/data/` | Public read-only data endpoints (4 route files) |
| `src/lib/admin/` | Server-side logic: auth, data store, seeding |
| `src/components/admin/` | Shared admin UI components (7 components) |
| `src/app/styles/admin/` | Admin panel CSS (4 partial files) |
| `src/hooks/useAdminData.ts` | Client hook for homepage data fetching |
| Admin i18n | ~60+ new `admin.*` translation keys in EN/DE/AR |
| Homepage integration | 6 components updated to fetch from API with fallback |
| Docker | Container now runs `next start` instead of nginx |
| Environment | `ADMIN_PASSWORD`, `ADMIN_SECRET` required in `.env.local` |

---

## Quick Reference

| Task | Command |
|---|---|
| Dev server | `pnpm dev` |
| Production build | `pnpm build` |
| Start | `docker compose up -d` |
| Stop | `docker compose down` |
| Restart | `docker compose restart` |
| Logs | `docker compose logs -f` |
| Status | `docker compose ps` |
| Deploy | `./deploy.sh` |
