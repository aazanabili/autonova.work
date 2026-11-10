# AutoNova

A trilingual (DE/EN/AR) car-dealership website for **AutoNova Aurich**, built with Next.js 16 and React 19.

The inventory is **not** typed in by hand: it is a one-way mirror of the dealer's public
kleinanzeigen.de seller page. One button in the admin panel reads that link, then adds, updates
or permanently deletes cars so the site matches the link exactly.

```
kleinanzeigen seller link  ──►  sync engine  ──►  public/uploads/cars/<id>/car.json
      (the source)              (scrape+plan)              (what the site shows)
```

---

## Table of contents

1. [Tech stack](#tech-stack)
2. [Quick start](#quick-start)
3. [Environment variables](#environment-variables)
4. [The kleinanzeigen mirror](#the-kleinanzeigen-mirror)
5. [Translation (DE → EN/AR)](#translation-de--enar)
6. [Storage layout](#storage-layout)
7. [Admin panel](#admin-panel)
8. [server.sh — running it for real](#serversh--running-it-for-real)
9. [Running on WSL](#running-on-wsl)
10. [Troubleshooting](#troubleshooting)
11. [Deployment (VPS)](#deployment-vps)
12. [Tests & CI](#tests--ci)
13. [Quick reference](#quick-reference)

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16.2 (App Router, Turbopack) |
| UI | React 19, GSAP, Font Awesome |
| Language | TypeScript 5 (strict) |
| Images | `sharp` — every upload becomes three WebP sizes (`full`, `_md`, `_thumb`) |
| Storage | Files on disk: `car.json` per car + JSON state files. **No database.** |
| Package manager | pnpm 10 (`packageManager: pnpm@10.33.0`) |
| Runtime | Node.js 20+ |

---

## Quick start

```bash
pnpm install
cp .env.example .env      # then fill in the values — see below
pnpm dev                  # http://localhost:3000
```

Open <http://localhost:3000/admin> and log in with `ADMIN_PASSWORD`.

> **Port note.** `pnpm start` runs `next start -H 0.0.0.0 -p 80` because that is what the
> production VPS uses. On a desktop that needs Administrator/root. For a normal local run use
> `pnpm dev` (3000) or `npx next start -p 3000`.

---

## Environment variables

Copy `.env.example` → `.env`. Nothing here is optional except where marked.

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Canonical URL used by metadata, `sitemap.xml` and `robots.txt` |
| `ADMIN_SECRET` | HMAC key that signs admin session tokens — changing it logs everyone out. Also the key for the external-cron signature of the [automatic sync](#automatic-sync-1000--1700). |
| `ADMIN_PASSWORD` | Initial admin password (only used until a password is stored) |
| `ADMIN_RESET_WORD` | Recovery keyword: typing it in the password field resets the password |
| `ADMIN_RESET_PASSWORD` | The password that recovery keyword restores |
| `TRANSLATION_BASE_URL` | Translation service endpoint (DE → EN/AR). Legacy alias: `OPENCODE_GO_BASE_URL` |
| `TRANSLATION_API_KEY` | Translation service key (server-side only, never logged). Legacy alias: `OPENCODE_GO_API_KEY` |
| `TRANSLATION_MODEL` | Model used for translation (default `mimo-v2.6-flash`). Legacy alias: `OPENCODE_GO_MODEL` |
| `TRANSLATION_FALLBACK_MODELS` | Optional comma-separated fallback models for transient failures. Legacy alias: `OPENCODE_GO_FALLBACK_MODELS` |
| `KLEINANZEIGEN_USER_ID` | Default seller id, so the admin can sync without pasting a link |

If translation fails, the sync does **not** fail: the German text is published as-is and the
car is flagged for a later retry.

---

## The kleinanzeigen mirror

### How to run it

1. `/admin` → **Sync with kleinanzeigen**.
2. Paste the seller link (`https://www.kleinanzeigen.de/s-bestandsliste.html?userId=…`) or leave
   it empty to use `KLEINANZEIGEN_USER_ID`.
3. Press start. The job runs server-side: fetch → plan → apply.

The link is parsed, not trusted: the engine re-builds the URL from the `userId` it extracts and
only walks `/s-bestandsliste.html`, so no arbitrary host is ever fetched.

### Automatic sync (10:00 & 17:00)

The mirror also runs itself: twice a day, at **10:00 and 17:00 Europe/Berlin** (explicit time
zone, so the DST shifts never skip or double a run). The schedule is driven by an in-process
clock that works whenever the Node server is resident (`next start`, PM2). For serverless
deployments an external cron can poke the same engine instead:

```
POST /api/admin/cars/sync/scheduled
x-sync-timestamp: <unix millis>
x-sync-signature: HMAC-SHA256("v1.<timestamp>") hex, keyed with ADMIN_SECRET
```

The signature is verified in constant time with a 5-minute replay window. `GET` on the same
path returns the schedule (no secrets) for cron setup checks.

A **kill switch** in the admin panel stops the automatic runs only — the manual button keeps
working. The setting survives restarts and is on by default.

### What the plan decides

| Situation | Action |
|---|---|
| Ad in the link, no car with that `externalId` | **Added** with full description, specs, features, photos |
| Car in both, German content changed | **Updated** to match the link |
| Car in both, nothing changed | Left untouched (no download, no translation) |
| Car on the site, absent from the link | **Deleted permanently** — record and photos |

Cars without an `externalId` (created by hand) are never auto-deleted.

### Change detection

"Changed" means the **German** content changed. The comparison hash covers every field the card
shows — `technicalData`, `specs`, features, brand/model, description, price, mileage, photos —
sorted by a stable key, so a reordered page is not a change. English/Arabic are excluded on
purpose: they are model output, and differently-worded translations used to mark the entire
fleet as "changed" on every run.

A car whose German text is identical keeps its existing translations — no re-translation, no
re-download.

### Safety gates

Deleting is the only irreversible step, so it is guarded four times:

1. **Completeness** — the walk must reach its terminator page, every page must carry the seller
   block, every advertised page must have been walked, and the 40-page cap must not have been
   hit. Anything else marks the run incomplete.
2. **Zero fetch errors** — one failed ad aborts the whole removal step.
3. **Numeric guard** — if the link lost more than 40 % of its inventory compared to the last
   verified run, removals are held. The dealer can still confirm, but must **type the number**
   of cars that will disappear.
4. **One explicit confirmation** for the whole plan (not one checkbox per car) — plus an
   **Apply without deleting** button so additions and updates never depend on saying yes.

There is **no archive and no undo**. A deletion touches `car.json` and every photo, and the
undo button that used to exist was removed: it re-fetched the ad from the very link the car had
disappeared from, so it could not work in the case it existed for.

### Limits and lifecycle

| Item | Value |
|---|---|
| Photos per car | 40 (de-duplicated across `?rule=` variants) |
| Pages walked | 40 |
| Temp workspace | `data/sync-tmp/<jobId>/` |
| Temp cleanup | deleted on apply / cancel / failure / expiry |
| Unconfirmed plan | expires after **3 days** (its temp files are gone) |
| Job history | last 5 runs kept in `data/jobs/` |
| Plan version | a plan built by an older engine is refused, never applied |

Scraped HTML, parsed JSON and staged photos all live in the temp workspace; `public/` is touched
only at apply time. Old photo folders swapped out during a publish are parked in
`data/sync-trash/` — **outside** the web root — and swept, so nothing recoverable is ever
served publicly.

---

## Translation (DE → EN/AR)

Every German field is translated to English and Arabic automatically — on sync, on single-ad
import, and on manual save in the admin form. Two layers, in order:

1. **Automotive dictionary** (`src/lib/automotive-dictionary.ts`) — standard terms for fuel,
   transmission, condition, category and drive, mapped to canonical DE/EN/AR wording. In the
   default `fill` mode only **empty** EN/AR slots are filled and admin-typed text is never
   overwritten. Everything the dictionary does not recognise goes to the translation service.
2. **Translation service** (`TRANSLATION_*`, legacy `OPENCODE_GO_*`) — the remaining fields (description, technical
   data, custom values) under a contract guard.

Rules that hold everywhere:

- The car **title is never translated** (kept verbatim).
- Text the admin already typed is never overwritten.
- If translation fails, the German text is published as-is and the gap is flagged for a later
  retry — never a silent mirror.

The admin form also has an **Auto-Translate All Fields (DE ➔ EN / AR)** button
(`POST /api/admin/cars/translate`): it runs the same pipeline on the **unpersisted** draft and
returns the filled fields for review — nothing is saved until the admin saves.

---

## Storage layout

```
public/uploads/cars/<slug>/
  car.json          # the car: i18n title/description, price, specs, technicalData, images[]
  <uuid>.webp       # full size
  <uuid>_md.webp    # medium
  <uuid>_thumb.webp # thumbnail
```

```
data/
  sync-state.json   # baseline inventory size + last verified run
  jobs/<id>.json    # sync plans/results (pruned to 5)
  sync-tmp/         # transient scraper workspace (always cleaned)
  sync-trash/       # transient photo backups (swept)
  import-tmp/       # transient single-import workspace
  sessions.json     # admin sessions
  admin.json        # password hash + settings
```

`data/*.db` and `data/database.sqlite*` are **leftovers** from an abandoned SQLite attempt. The
app does not open them and `better-sqlite3` is not a dependency — ignore or delete them.

Static site content (services, gallery, contact details) lives in code:
`src/lib/constants.ts`. Only cars and the admin password are managed from the panel.

The car catalogue (`/cars`, `/cars/[id]`) and `sitemap.xml` are rendered from live data on every
request (`revalidate = 0`) — no ISR snapshot — so a car added, edited or deleted in the panel is
visible immediately, without a rebuild.

---

## Admin panel

| Path | Purpose |
|---|---|
| `/admin/login` | Login; a password field also accepts `ADMIN_RESET_WORD` |
| `/admin` | Fleet list + add/edit/delete + import from a single ad + kleinanzeigen sync (manual & scheduled, with an auto-sync kill switch) + Auto-Translate + password change |

Sessions are HMAC-signed tokens (HttpOnly cookie, `ADMIN_SECRET`), and login is rate-limited to
5 failed attempts per IP per 15 minutes (`429`).

`GET /api/admin/cars` and the sync endpoints return `401 {"error":"Unauthorized"}` without a
session — public read access goes through the pages, not the API.

---

## server.sh — running it for real

```bash
chmod +x server.sh
./server.sh setup      # node/pnpm/pm2 if missing → install → build → start
```

| Command | What it does |
|---|---|
| `start` | Starts (or restarts, never duplicates) the PM2 process |
| `stop` | Stops it |
| `restart` | Restarts it with the current environment |
| `rebuild` | Deletes `.next`, frozen install, build, restart |
| `down` | Stops and removes the PM2 process (data is kept), clears the recorded port |
| `status` | PM2 status |
| `logs` | Live logs |
| `deploy` | `git pull --ff-only` → frozen install → build → restart |
| `setup` | First-time provisioning |

`rebuild` and `down` also have package scripts: `pnpm deploy:rebuild` and `pnpm deploy:down`.

`PORT` is configurable (default `80`):

```bash
PORT=3000 ./server.sh start     # no privileges needed
```

Changing `PORT` **recreates** the PM2 process instead of restarting it, because `pm2 restart`
keeps the original command line — otherwise the app would silently stay on the old port. The
active port is recorded in `data/.pm2-port`.

On Linux, binding port 80 unprivileged is handled by granting the capability **to node**
(`setcap cap_net_bind_service=+ep`) instead of running the app as root. `setup` does this once
and skips it if already granted; if it cannot, it warns and continues rather than aborting the
whole setup. `pm2 startup` is executed only where systemd exists; on Windows/WSL it is skipped
instead of crashing with `Init system not found`.

`deploy` fails fast instead of hanging: `GIT_TERMINAL_PROMPT=0` and `ssh -o BatchMode=yes` mean a
missing SSH key produces an error in a second, with nothing rebuilt or restarted.

---

## Running on WSL

WSL is a Linux machine, so it needs a Linux `node_modules`. The Windows folder holds Windows
binaries (`@next/swc-win32-x64-msvc`, `sharp-win32-x64`) and `require('sharp')` fails there under
Linux. Run the app from a copy on the Linux filesystem:

```bash
# one-time
rsync -a --exclude node_modules --exclude .next \
  /mnt/h/projects/autonova-nextjs/ ~/autonova/
cd ~/autonova && ./server.sh setup

# after changing code on the Windows side
rsync -a --exclude node_modules --exclude .next \
  /mnt/h/projects/autonova-nextjs/ ~/autonova/ \
  && cd ~/autonova && pnpm build && ./server.sh restart
```

The copy has its own `data/` and `public/uploads/`, so it is a separate instance: what you sync
there does not touch the Windows copy. `deploy` needs an SSH key **inside WSL** (the Windows key
in `C:\Users\<you>\.ssh` is not visible to it).

---

## Troubleshooting

**`pnpm install` fails with `EACCES … .pnpm/sharp@…/@img/sharp-libvips-linux-x64/package.json`**
pnpm links every sharp platform package, including the Linux ones that are never installed on
Windows, leaving dangling symlinks. Repair with:

```bash
pnpm install --force
```

Not a permissions problem — do not touch ACLs, and do not delete the links by hand.

**`EACCES` / `EADDRINUSE` when starting on port 80**
Use `PORT=3000 ./server.sh start`, or run the terminal as Administrator/root and grant the
capability: `sudo setcap cap_net_bind_service=+ep $(readlink -f $(which node))`.

**`deploy` hangs on "Pulling latest changes…"**
No SSH key for `git@github.com:…` in that environment. Add a key, or switch the remote to HTTPS.

**The sync refused to apply my plan**
It says the plan was built by an older engine → run the sync again (nothing was applied).

**A sync stopped and asked for a number**
The upstream inventory collapsed by more than 40 %. Verify the seller page, then type how many
cars will be deleted — or press *Apply without deleting* and handle it later.

**Cars are missing from the site**
Check `data/sync-state.json` and `data/jobs/`: every run records what it saw, what it changed and
what it removed. Deletion is permanent, so that job file is the only record of what went.

**Translation fails with 401 "Invalid API Key"**
Key and endpoint come from different Xiaomi MiMo plans and cannot be mixed (Xiaomi policy):
pay-as-you-go keys (`sk-`) work only with `https://api.xiaomimimo.com/v1`; Token Plan keys
(`tp-`/`ttp-`) work only with `token-plan-{cn,sgp,ams}.xiaomimimo.com`. Fix
`TRANSLATION_API_KEY` and `TRANSLATION_BASE_URL` (legacy `OPENCODE_GO_*`) so the pair matches.
Also note: Token Plan keys are restricted to coding tools and must not be used for this app
backend — pay-as-you-go is the correct plan for this use. The backend logs an unmistakable
warning whenever a Token Plan key is used (it does not refuse the request).

**Translation fails with 402 "insufficient_balance"**
The pay-as-you-go balance is empty — top it up in the Xiaomi MiMo console. This error is never
retried against fallback models.

---

## Deployment (VPS)

```bash
ssh root@<server>
apt update && apt install -y curl git
mkdir -p /opt/autonova && cd /opt/autonova
git clone git@github.com:aazanabili/autonova-nextjs.git .

cp .env.example .env && nano .env      # real secrets, NEXT_PUBLIC_SITE_URL
chmod +x server.sh && ./server.sh setup
```

`setup` ends with `pm2 startup`; run the command it prints once so the app survives a reboot.

**Deploying updates**

```bash
./server.sh deploy        # pull (branch master) → install → build → restart
```

**Reverse proxy + SSL**

Caddy (automatic HTTPS):

```
autonova.work, www.autonova.work {
    reverse_proxy localhost:80
}
```

or Nginx + Certbot:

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
sudo certbot --nginx -d autonova.work -d www.autonova.work
```

**Monitoring**

```bash
pm2 monit              # live CPU/memory
pm2 status
pm2 logs autonova
```

---

## Tests & CI

Regression tests are dependency-free Node scripts (no framework) that exercise the real
modules with only the third-party APIs faked:

```bash
node scripts/test-translation-fill.ts    # auto-translation trigger + dictionary rules
node scripts/test-image-ownership.ts     # photo-ownership rule (real kleinanzeigen fixture)
```

Pull requests to `master` are validated by GitHub Actions (`.github/workflows/ci.yml`), which
mirrors the `server.sh deploy` pipeline: `pnpm install --frozen-lockfile` → `pnpm build`, plus
lint (non-blocking, diagnostics only) and `pnpm test --if-present` (a no-op until a `test`
script exists). To make a failing check block the merge, mark the workflow as a required status
check in the branch protection rules for `master`.

---

## Quick reference

| Task | Command |
|---|---|
| Dev server (3000) | `pnpm dev` |
| Production build | `pnpm build` |
| Lint | `pnpm lint` |
| Regression tests | `node scripts/test-translation-fill.ts`, `node scripts/test-image-ownership.ts` |
| Start via PM2 | `./server.sh start` |
| Unprivileged port | `PORT=3000 ./server.sh start` |
| Deploy | `./server.sh deploy` |
| Clean rebuild | `pnpm deploy:rebuild` |
| Stop & remove app | `pnpm deploy:down` |
| First-time setup | `./server.sh setup` |
| Admin panel | `/admin` |
| Sync with kleinanzeigen | `/admin` → Sync |
| Auto-Translate All Fields | `/admin` → car form → Auto-Translate |
