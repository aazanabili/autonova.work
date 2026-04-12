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
| Framework | Next.js 16 (App Router, static export) |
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
│   │   │   └── legal.css       # Impressum / Datenschutz pages
│   │   ├── impressum/
│   │   └── datenschutz/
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
│   │   └── BackButton.tsx          # Back-to-top scroll button
│   │
│   ├── contexts/
│   │   ├── index.ts            # Barrel
│   │   └── LanguageContext.tsx # i18n state (EN / DE / AR)
│   │
│   ├── hooks/
│   │   ├── index.ts            # Barrel
│   │   ├── useLanguage.ts
│   │   ├── useTheme.ts
│   │   └── useAnimations.ts
│   │
│   ├── lib/
│   │   ├── cars.ts             # Car inventory data
│   │   ├── constants.ts        # Contact info, services, gallery images
│   │   ├── translations.ts     # Legacy shim (re-exports from translations/)
│   │   └── translations/
│   │       ├── index.ts        # Barrel — combines all languages
│   │       ├── en.ts           # English strings
│   │       ├── de.ts           # German strings
│   │       └── ar.ts           # Arabic strings
│   │
│   └── types/                  # Shared TypeScript types
│
├── .npmrc                      # pnpm config (shamefully-hoist)
├── Dockerfile                  # Multi-stage: pnpm build → nginx serve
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

The site is deployed as a **static export** served by nginx inside Docker.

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
