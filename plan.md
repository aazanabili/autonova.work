# AutoNova Admin Control Panel — Implementation Plan

**Project:** AutoNova Fahrzeughandel & Fahrzeugservice  
**Date:** 2026-04-12  
**Purpose:** Step-by-step plan for a small, locally hosted AI model to execute without errors

---

## Critical Rules for the AI Executor

1. **Execute tasks in exact numerical order.** Do not skip ahead.
2. **After each task, run `pnpm build` to verify no TypeScript or build errors.** If it fails, fix the error before proceeding.
3. **Never modify homepage CSS.** Only add new admin CSS files.
4. **Never exceed ~600 lines in any single file.** Split into sub-components or partials.
5. **Every new file must be created with `write` tool, not by editing.**
6. **Every existing file must be modified with `edit` tool, not rewriting the whole file.**
7. **After all tasks are done, run `pnpm build` and `pnpm lint` to verify.**
8. **Do not delete any existing file.** Only add new files or modify existing ones.
9. **All new API routes must use `'use server'` patterns or be in `route.ts` files under `app/api/`.**
10. **Never hardcode secrets.** Always read from `process.env`.

---

## Phase 1: Infrastructure & Configuration

### Task 1.1 — Update `next.config.ts`
**File:** `next.config.ts`  
**Action:** Edit  
**Change:** Remove `output: 'export'` line. Keep `trailingSlash: true` and `images.unoptimized: true`.  
**New content:**
```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
```
**Verify:** `pnpm build` should still succeed (it will now build for server mode).

### Task 1.2 — Create `/data/` directory and `.gitkeep`
**Files:**  
- Create directory: `data/`  
- Create file: `data/.gitkeep` (empty file)  
**Action:** Write new file  
**Content of `data/.gitkeep`:** (empty)

### Task 1.3 — Update `.gitignore`
**File:** `.gitignore`  
**Action:** Edit — append at end  
**Add:**
```
# Admin data store (keep .gitkeep only)
data/*.json
```

### Task 1.4 — Update `package.json` scripts
**File:** `package.json`  
**Action:** Edit  
**Add to scripts:**
```json
"start:prod": "next start -p 3000"
```
No other changes to package.json.

### Task 1.5 — Update `.env.example`
**File:** `.env.example`  
**Action:** Edit — replace entire content  
**New content:**
```
# Environment Variables
# Copy this file to .env.local and fill in real values.
# NEVER commit .env.local — it is git-ignored.

# Admin panel password (used for login)
ADMIN_PASSWORD=zanabili

# Admin panel secret key (for session token signing — use a long random hex string)
ADMIN_SECRET=change_me_to_a_random_64_char_hex_string
```

### Task 1.6 — Verify `.env.local` exists
**File:** `.env.local`  
**Action:** Read (do not modify)  
**Ensure it has both `ADMIN_PASSWORD` and `ADMIN_SECRET` set.** The current file already has them.

**Verify:** `pnpm build` passes after Phase 1.

---

## Phase 2: Types & Data Store

### Task 2.1 — Add new types to `src/types/index.ts`
**File:** `src/types/index.ts`  
**Action:** Edit — append at end  
**Add:**
```ts
export interface ServiceData {
  id: string;
  icon: string;
  titleKey?: string;
  descKey?: string;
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

export interface CarData extends Car {
  description?: { en: string; de: string; ar: string };
}

export interface AdminSession {
  token: string;
  expiresAt: number;
}
```

### Task 2.2 — Create `src/lib/admin/` directory and files

#### Task 2.2a — Create `src/lib/admin/data-store.ts`
**File:** `src/lib/admin/data-store.ts` (NEW)  
**Max lines:** ~150  
**Content:**
```ts
import fs from 'fs';
import path from 'path';
import { cars as defaultCars } from '@/lib/cars';
import { services as defaultServices, galleryImages as defaultGallery, WHATSAPP_NUMBER, EMAIL, ADDRESS, PHONE } from '@/lib/constants';
import { CarData, ServiceData, GalleryImageData, ContactData } from '@/types';

const DATA_DIR = path.join(process.cwd(), 'data');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function readData<T>(filename: string): T | null {
  const filePath = path.join(DATA_DIR, filename);
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    if (!parsed || (Array.isArray(parsed) && parsed.length === 0)) return null;
    return parsed as T;
  } catch {
    return null;
  }
}

export function writeData<T>(filename: string, data: T): void {
  ensureDataDir();
  const filePath = path.join(DATA_DIR, filename);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function getDefaultServices(): ServiceData[] {
  return defaultServices.map((s, i) => ({
    id: `service-${i + 1}`,
    icon: s.icon,
    titleKey: s.titleKey,
    descKey: s.descKey,
    order: i,
  }));
}

function getDefaultGallery(): GalleryImageData[] {
  return defaultGallery.map((img, i) => ({
    id: `gallery-${i + 1}`,
    src: img.src,
    alt: { en: img.alt, de: img.alt, ar: img.alt },
    caption: { en: img.caption, de: img.caption, ar: img.caption },
    order: i,
  }));
}

function getDefaultContact(): ContactData {
  return {
    phone: PHONE,
    whatsapp: WHATSAPP_NUMBER,
    email: EMAIL,
    address: ADDRESS,
    mapEmbedUrl: 'https://maps.google.com/maps?q=Leerer%20Landstra%C3%9Fe%20105,%2026605%20Aurich,%20Germany&t=&z=15&ie=UTF8&iwloc=&output=embed',
    openingHours: {
      en: 'Mon - Fri: 8:00 - 17:00\nSat: By appointment',
      de: 'Mo - Fr: 08:00 - 17:00\nSa: nach Vereinbarung',
      ar: 'الإثنين - الجمعة: 8:00 - 17:00\nالسبت: بتحديد موعد',
    },
    instagram: 'https://www.instagram.com/auto_nova26603/',
  };
}

export function seedIfNeeded(): void {
  ensureDataDir();
  if (!readData<CarData[]>('cars.json')) {
    const carData: CarData[] = defaultCars.map(car => ({
      ...car,
      description: {
        en: '',
        de: '',
        ar: '',
      },
    }));
    writeData('cars.json', carData);
  }
  if (!readData<ServiceData[]>('services.json')) {
    writeData('services.json', getDefaultServices());
  }
  if (!readData<GalleryImageData[]>('gallery.json')) {
    writeData('gallery.json', getDefaultGallery());
  }
  if (!readData<ContactData>('contact.json')) {
    writeData('contact.json', getDefaultContact());
  }
}

export function getCars(): CarData[] {
  return readData<CarData[]>('cars.json') || [];
}

export function getServices(): ServiceData[] {
  const data = readData<ServiceData[]>('services.json');
  return data || [];
}

export function getGallery(): GalleryImageData[] {
  const data = readData<GalleryImageData[]>('gallery.json');
  return data || [];
}

export function getContact(): ContactData {
  return readData<ContactData>('contact.json') || {
    phone: PHONE,
    whatsapp: WHATSAPP_NUMBER,
    email: EMAIL,
    address: ADDRESS,
    mapEmbedUrl: '',
    openingHours: { en: '', de: '', ar: '' },
    instagram: '',
  };
}
```

#### Task 2.2b — Create `src/lib/admin/auth.ts`
**File:** `src/lib/admin/auth.ts` (NEW)  
**Max lines:** ~150  
**Content:**
```ts
import { createHmac, timingSafeEqual } from 'crypto';
import fs from 'fs';
import path from 'path';

const SESSION_DURATION = 24 * 60 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000;

const attemptMap = new Map<string, { count: number; lockedUntil: number }>();

function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD || 'zanabili';
}

function getAdminSecret(): string {
  return process.env.ADMIN_SECRET || 'default-secret-change-me';
}

function hashPassword(password: string): string {
  return createHmac('sha256', getAdminSecret()).update(password).digest('hex');
}

function isPasswordCorrect(password: string): boolean {
  const stored = getAdminPassword();
  if (password === stored) return true;
  const providedHash = hashPassword(password);
  const storedHash = hashPassword(stored);
  try {
    return timingSafeEqual(Buffer.from(providedHash), Buffer.from(storedHash));
  } catch {
    return false;
  }
}

export function createSessionToken(): { token: string; expiresAt: number } {
  const timestamp = Date.now();
  const signature = createHmac('sha256', getAdminSecret())
    .update(`${timestamp}`)
    .digest('hex');
  const token = `${timestamp}.${signature}`;
  return { token, expiresAt: timestamp + SESSION_DURATION };
}

export function validateSession(token: string): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [timestampStr, signature] = parts;
  const timestamp = parseInt(timestampStr, 10);
  if (isNaN(timestamp)) return false;
  if (Date.now() - timestamp > SESSION_DURATION) return false;
  const expected = createHmac('sha256', getAdminSecret())
    .update(`${timestamp}`)
    .digest('hex');
  try {
    return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}

export function checkRateLimit(ip: string): { allowed: boolean; remainingAttempts: number } {
  const entry = attemptMap.get(ip);
  if (!entry) return { allowed: true, remainingAttempts: MAX_ATTEMPTS };
  if (Date.now() < entry.lockedUntil) {
    return { allowed: false, remainingAttempts: 0 };
  }
  if (entry.count >= MAX_ATTEMPTS) {
    attemptMap.delete(ip);
    return { allowed: true, remainingAttempts: MAX_ATTEMPTS };
  }
  return { allowed: true, remainingAttempts: MAX_ATTEMPTS - entry.count };
}

export function recordFailedAttempt(ip: string): void {
  const entry = attemptMap.get(ip) || { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= MAX_ATTEMPTS) {
    entry.lockedUntil = Date.now() + LOCKOUT_DURATION;
  }
  attemptMap.set(ip, entry);
}

export function clearFailedAttempts(ip: string): void {
  attemptMap.delete(ip);
}

export function authenticate(password: string, ip: string): {
  success: boolean;
  token?: string;
  resetWarning?: boolean;
  error?: string;
} {
  const rateCheck = checkRateLimit(ip);
  if (!rateCheck.allowed) {
    return { success: false, error: 'Too many attempts. Try again in 15 minutes.' };
  }

  if (password === 'aaz') {
    resetPasswordToDefault();
    const { token } = createSessionToken();
    clearFailedAttempts(ip);
    console.log(`[ADMIN] Password reset via magic keyword at ${new Date().toISOString()}`);
    return { success: true, token, resetWarning: true };
  }

  if (isPasswordCorrect(password)) {
    const { token } = createSessionToken();
    clearFailedAttempts(ip);
    return { success: true, token };
  }

  recordFailedAttempt(ip);
  const remaining = MAX_ATTEMPTS - (attemptMap.get(ip)?.count || 0);
  if (remaining <= 0) {
    return { success: false, error: 'Too many attempts. Try again in 15 minutes.' };
  }
  return { success: false, error: `Invalid password. ${remaining} attempts remaining.` };
}

function resetPasswordToDefault(): void {
  const defaultPassword = 'zanabili';
  process.env.ADMIN_PASSWORD = defaultPassword;
  const envPath = path.join(process.cwd(), '.env.local');
  try {
    let envContent = '';
    if (fs.existsSync(envPath)) {
      envContent = fs.readFileSync(envPath, 'utf-8');
    }
    const lines = envContent.split('\n');
    const updated = lines.map(line => {
      if (line.startsWith('ADMIN_PASSWORD=')) {
        return `ADMIN_PASSWORD=${defaultPassword}`;
      }
      return line;
    });
    fs.writeFileSync(envPath, updated.join('\n'), 'utf-8');
  } catch (err) {
    console.error('[ADMIN] Failed to update .env.local:', err);
  }
}

export function changePassword(currentPassword: string, newPassword: string): {
  success: boolean;
  error?: string;
} {
  if (!isPasswordCorrect(currentPassword)) {
    return { success: false, error: 'Current password is incorrect.' };
  }
  if (newPassword.length < 8) {
    return { success: false, error: 'New password must be at least 8 characters.' };
  }
  if (newPassword === currentPassword) {
    return { success: false, error: 'New password cannot be the same as current.' };
  }
  process.env.ADMIN_PASSWORD = newPassword;
  const envPath = path.join(process.cwd(), '.env.local');
  try {
    let envContent = '';
    if (fs.existsSync(envPath)) {
      envContent = fs.readFileSync(envPath, 'utf-8');
    }
    const lines = envContent.split('\n');
    const updated = lines.map(line => {
      if (line.startsWith('ADMIN_PASSWORD=')) {
        return `ADMIN_PASSWORD=${newPassword}`;
      }
      return line;
    });
    fs.writeFileSync(envPath, updated.join('\n'), 'utf-8');
    return { success: true };
  } catch {
    return { success: false, error: 'Failed to save new password.' };
  }
}

export function validateRequest(request: Request): { valid: boolean; token?: string } {
  const cookieHeader = request.headers.get('cookie') || '';
  const match = cookieHeader.match(/admin_session=([^;]+)/);
  if (!match) return { valid: false };
  const token = match[1];
  if (!validateSession(token)) return { valid: false };
  return { valid: true, token };
}

export function getSessionCookieHeader(token: string): string {
  return `admin_session=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400`;
}

export function getDeleteCookieHeader(): string {
  return `admin_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;
}
```

**Verify:** `pnpm build` passes after Phase 2.

---

## Phase 3: Public Data API Endpoints

### Task 3.1 — Create `src/app/api/data/cars/route.ts`
**File:** `src/app/api/data/cars/route.ts` (NEW)  
**Max lines:** ~30  
**Content:**
```ts
import { NextResponse } from 'next/server';
import { getCars } from '@/lib/admin/data-store';
import { cars as defaultCars } from '@/lib/cars';
import { CarData } from '@/types';

export async function GET() {
  const data = getCars();
  const result: CarData[] = data.length > 0 ? data : defaultCars.map(c => ({ ...c, description: { en: '', de: '', ar: '' } }));
  return NextResponse.json(result, {
    headers: { 'Cache-Control': 'public, max-age=60' },
  });
}
```

### Task 3.2 — Create `src/app/api/data/services/route.ts`
**File:** `src/app/api/data/services/route.ts` (NEW)  
**Max lines:** ~30  
**Content:**
```ts
import { NextResponse } from 'next/server';
import { getServices } from '@/lib/admin/data-store';
import { services as defaultServices } from '@/lib/constants';
import { ServiceData } from '@/types';

export async function GET() {
  const data = getServices();
  const result: ServiceData[] = data.length > 0 ? data : defaultServices.map((s, i) => ({
    id: `service-${i + 1}`,
    icon: s.icon,
    titleKey: s.titleKey,
    descKey: s.descKey,
    order: i,
  }));
  return NextResponse.json(result, {
    headers: { 'Cache-Control': 'public, max-age=60' },
  });
}
```

### Task 3.3 — Create `src/app/api/data/gallery/route.ts`
**File:** `src/app/api/data/gallery/route.ts` (NEW)  
**Max lines:** ~30  
**Content:**
```ts
import { NextResponse } from 'next/server';
import { getGallery } from '@/lib/admin/data-store';
import { galleryImages as defaultGallery } from '@/lib/constants';
import { GalleryImageData } from '@/types';

export async function GET() {
  const data = getGallery();
  const result: GalleryImageData[] = data.length > 0 ? data : defaultGallery.map((img, i) => ({
    id: `gallery-${i + 1}`,
    src: img.src,
    alt: { en: img.alt, de: img.alt, ar: img.alt },
    caption: { en: img.caption, de: img.caption, ar: img.caption },
    order: i,
  }));
  return NextResponse.json(result, {
    headers: { 'Cache-Control': 'public, max-age=60' },
  });
}
```

### Task 3.4 — Create `src/app/api/data/contact/route.ts`
**File:** `src/app/api/data/contact/route.ts` (NEW)  
**Max lines:** ~40  
**Content:**
```ts
import { NextResponse } from 'next/server';
import { getContact } from '@/lib/admin/data-store';
import { WHATSAPP_NUMBER, EMAIL, ADDRESS, PHONE } from '@/lib/constants';
import { ContactData } from '@/types';

const defaultContact: ContactData = {
  phone: PHONE,
  whatsapp: WHATSAPP_NUMBER,
  email: EMAIL,
  address: ADDRESS,
  mapEmbedUrl: 'https://maps.google.com/maps?q=Leerer%20Landstra%C3%9Fe%20105,%2026605%20Aurich,%20Germany&t=&z=15&ie=UTF8&iwloc=&output=embed',
  openingHours: {
    en: 'Mon - Fri: 8:00 - 17:00\nSat: By appointment',
    de: 'Mo - Fr: 08:00 - 17:00\nSa: nach Vereinbarung',
    ar: 'الإثنين - الجمعة: 8:00 - 17:00\nالسبت: بتحديد موعد',
  },
  instagram: 'https://www.instagram.com/auto_nova26603/',
};

export async function GET() {
  const data = getContact();
  return NextResponse.json(data || defaultContact, {
    headers: { 'Cache-Control': 'public, max-age=60' },
  });
}
```

**Verify:** `pnpm build` passes after Phase 3.

---

## Phase 4: Admin API Endpoints

### Task 4.1 — Create `src/app/api/admin/auth/route.ts`
**File:** `src/app/api/admin/auth/route.ts` (NEW)  
**Max lines:** ~60  
**Content:**
```ts
import { NextRequest, NextResponse } from 'next/server';
import { authenticate, validateRequest, getSessionCookieHeader, getDeleteCookieHeader } from '@/lib/admin/auth';

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { password } = body;

  if (!password || typeof password !== 'string') {
    return NextResponse.json({ error: 'Password is required.' }, { status: 400 });
  }

  const ip = request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown';
  const result = authenticate(password, ip);

  if (!result.success) {
    return NextResponse.json({ error: result.error }, { status: 401 });
  }

  const headers = new Headers();
  headers.set('Set-Cookie', getSessionCookieHeader(result.token!));

  return NextResponse.json({
    success: true,
    resetWarning: result.resetWarning || false,
  }, { headers });
}

export async function DELETE(request: NextRequest) {
  const { valid } = validateRequest(request);
  const headers = new Headers();
  headers.set('Set-Cookie', getDeleteCookieHeader());
  return NextResponse.json({ success: true }, { headers });
}
```

### Task 4.2 — Create `src/app/api/admin/cars/route.ts`
**File:** `src/app/api/admin/cars/route.ts` (NEW)  
**Max lines:** ~80  
**Content:**
```ts
import { NextRequest, NextResponse } from 'next/server';
import { validateRequest } from '@/lib/admin/auth';
import { readData, writeData, getCars } from '@/lib/admin/data-store';
import { CarData } from '@/types';

export async function GET(request: NextRequest) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const cars = getCars();
  return NextResponse.json(cars);
}

export async function POST(request: NextRequest) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  if (!body.title || !body.year || !body.price) {
    return NextResponse.json({ error: 'Title, year, and price are required.' }, { status: 400 });
  }
  const cars = getCars();
  const newCar: CarData = {
    id: `car-${Date.now()}`,
    title: body.title,
    year: body.year,
    mileage: body.mileage || '',
    image: body.image || '',
    images: body.images || [],
    badge: body.badge,
    badgeKey: body.badgeKey,
    specs: body.specs || [],
    price: body.price,
    negotiable: body.negotiable || false,
    featured: body.featured || false,
    descriptionKey: body.descriptionKey,
    featuresKeys: body.featuresKeys || [],
    technicalData: body.technicalData || [],
    description: body.description || { en: '', de: '', ar: '' },
  };
  cars.push(newCar);
  writeData('cars.json', cars);
  return NextResponse.json(newCar, { status: 201 });
}
```

### Task 4.3 — Create `src/app/api/admin/cars/[id]/route.ts`
**File:** `src/app/api/admin/cars/[id]/route.ts` (NEW)  
**Max lines:** ~70  
**Content:**
```ts
import { NextRequest, NextResponse } from 'next/server';
import { validateRequest } from '@/lib/admin/auth';
import { getCars, writeData } from '@/lib/admin/data-store';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const cars = getCars();
  const car = cars.find(c => c.id === id);
  if (!car) return NextResponse.json({ error: 'Car not found' }, { status: 404 });
  return NextResponse.json(car);
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const body = await request.json();
  const cars = getCars();
  const index = cars.findIndex(c => c.id === id);
  if (index === -1) return NextResponse.json({ error: 'Car not found' }, { status: 404 });
  cars[index] = { ...cars[index], ...body, id };
  writeData('cars.json', cars);
  return NextResponse.json(cars[index]);
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const cars = getCars();
  const filtered = cars.filter(c => c.id !== id);
  if (filtered.length === cars.length) return NextResponse.json({ error: 'Car not found' }, { status: 404 });
  writeData('cars.json', filtered);
  return NextResponse.json({ success: true });
}
```

### Task 4.4 — Create `src/app/api/admin/services/route.ts`
**File:** `src/app/api/admin/services/route.ts` (NEW)  
**Max lines:** ~70  
Same pattern as cars route but for `ServiceData`.

```ts
import { NextRequest, NextResponse } from 'next/server';
import { validateRequest } from '@/lib/admin/auth';
import { getServices, writeData } from '@/lib/admin/data-store';
import { ServiceData } from '@/types';

export async function GET(request: NextRequest) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const services = getServices();
  return NextResponse.json(services);
}

export async function POST(request: NextRequest) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  if (!body.icon && !body.titleKey && !body.title) {
    return NextResponse.json({ error: 'Icon and title are required.' }, { status: 400 });
  }
  const services = getServices();
  const newService: ServiceData = {
    id: `service-${Date.now()}`,
    icon: body.icon || 'fa-wrench',
    titleKey: body.titleKey,
    descKey: body.descKey,
    title: body.title,
    desc: body.desc,
    order: body.order ?? services.length,
  };
  services.push(newService);
  writeData('services.json', services);
  return NextResponse.json(newService, { status: 201 });
}
```

### Task 4.5 — Create `src/app/api/admin/services/[id]/route.ts`
**File:** `src/app/api/admin/services/[id]/route.ts` (NEW)  
**Max lines:** ~70  
Same pattern as cars/[id] but for `ServiceData`.

```ts
import { NextRequest, NextResponse } from 'next/server';
import { validateRequest } from '@/lib/admin/auth';
import { getServices, writeData } from '@/lib/admin/data-store';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const services = getServices();
  const service = services.find(s => s.id === id);
  if (!service) return NextResponse.json({ error: 'Service not found' }, { status: 404 });
  return NextResponse.json(service);
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const body = await request.json();
  const services = getServices();
  const index = services.findIndex(s => s.id === id);
  if (index === -1) return NextResponse.json({ error: 'Service not found' }, { status: 404 });
  services[index] = { ...services[index], ...body, id };
  writeData('services.json', services);
  return NextResponse.json(services[index]);
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const services = getServices();
  const filtered = services.filter(s => s.id !== id);
  if (filtered.length === services.length) return NextResponse.json({ error: 'Service not found' }, { status: 404 });
  writeData('services.json', filtered);
  return NextResponse.json({ success: true });
}
```

### Task 4.6 — Create `src/app/api/admin/gallery/route.ts`
**File:** `src/app/api/admin/gallery/route.ts` (NEW)  
**Max lines:** ~70  
Same pattern but for `GalleryImageData`.

```ts
import { NextRequest, NextResponse } from 'next/server';
import { validateRequest } from '@/lib/admin/auth';
import { getGallery, writeData } from '@/lib/admin/data-store';
import { GalleryImageData } from '@/types';

export async function GET(request: NextRequest) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const gallery = getGallery();
  return NextResponse.json(gallery);
}

export async function POST(request: NextRequest) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  if (!body.src) {
    return NextResponse.json({ error: 'Image source is required.' }, { status: 400 });
  }
  const gallery = getGallery();
  const newImage: GalleryImageData = {
    id: `gallery-${Date.now()}`,
    src: body.src,
    alt: body.alt || { en: '', de: '', ar: '' },
    caption: body.caption || { en: '', de: '', ar: '' },
    order: body.order ?? gallery.length,
  };
  gallery.push(newImage);
  writeData('gallery.json', gallery);
  return NextResponse.json(newImage, { status: 201 });
}
```

### Task 4.7 — Create `src/app/api/admin/gallery/[id]/route.ts`
**File:** `src/app/api/admin/gallery/[id]/route.ts` (NEW)  
**Max lines:** ~70  
Same pattern as cars/[id] but for `GalleryImageData`.

```ts
import { NextRequest, NextResponse } from 'next/server';
import { validateRequest } from '@/lib/admin/auth';
import { getGallery, writeData } from '@/lib/admin/data-store';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const gallery = getGallery();
  const image = gallery.find(g => g.id === id);
  if (!image) return NextResponse.json({ error: 'Image not found' }, { status: 404 });
  return NextResponse.json(image);
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const body = await request.json();
  const gallery = getGallery();
  const index = gallery.findIndex(g => g.id === id);
  if (index === -1) return NextResponse.json({ error: 'Image not found' }, { status: 404 });
  gallery[index] = { ...gallery[index], ...body, id };
  writeData('gallery.json', gallery);
  return NextResponse.json(gallery[index]);
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const gallery = getGallery();
  const filtered = gallery.filter(g => g.id !== id);
  if (filtered.length === gallery.length) return NextResponse.json({ error: 'Image not found' }, { status: 404 });
  writeData('gallery.json', filtered);
  return NextResponse.json({ success: true });
}
```

### Task 4.8 — Create `src/app/api/admin/contact/route.ts`
**File:** `src/app/api/admin/contact/route.ts` (NEW)  
**Max lines:** ~40  
**Content:**
```ts
import { NextRequest, NextResponse } from 'next/server';
import { validateRequest } from '@/lib/admin/auth';
import { getContact, writeData } from '@/lib/admin/data-store';

export async function GET(request: NextRequest) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json(getContact());
}

export async function PUT(request: NextRequest) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await request.json();
  writeData('contact.json', body);
  return NextResponse.json({ success: true });
}
```

### Task 4.9 — Create `src/app/api/admin/password/route.ts`
**File:** `src/app/api/admin/password/route.ts` (NEW)  
**Max lines:** ~40  
**Content:**
```ts
import { NextRequest, NextResponse } from 'next/server';
import { validateRequest, changePassword, createSessionToken, getSessionCookieHeader } from '@/lib/admin/auth';

export async function PUT(request: NextRequest) {
  const { valid } = validateRequest(request);
  if (!valid) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json();
  const { currentPassword, newPassword, confirmPassword } = body;

  if (!currentPassword || !newPassword || !confirmPassword) {
    return NextResponse.json({ error: 'All fields are required.' }, { status: 400 });
  }

  if (newPassword !== confirmPassword) {
    return NextResponse.json({ error: 'New passwords do not match.' }, { status: 400 });
  }

  const result = changePassword(currentPassword, newPassword);
  if (!result.success) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  const { token } = createSessionToken();
  const headers = new Headers();
  headers.set('Set-Cookie', getSessionCookieHeader(token));

  return NextResponse.json({ success: true }, { headers });
}
```

**Verify:** `pnpm build` passes after Phase 4.

---

## Phase 5: Admin Panel CSS

### Task 5.1 — Create `src/app/styles/admin/admin-layout.css`
**File:** `src/app/styles/admin/admin-layout.css` (NEW)  
**Max lines:** ~200  
**Content:** CSS for admin shell, sidebar, header, page layout. Dark theme by default (matches site aesthetic). Sidebar with navigation links. Responsive: sidebar collapses on mobile.

**Key classes:**
- `.admin-shell` — flex container (sidebar + main)
- `.admin-sidebar` — fixed left sidebar, 260px wide
- `.admin-sidebar-logo` — AUTO NOVA branding
- `.admin-sidebar-nav` — navigation links
- `.admin-sidebar-link` — individual nav link, active state
- `.admin-header` — top bar with language switcher + logout
- `.admin-main` — content area, scrollable
- `.admin-page-title` — h1 for each section
- RTL: `[dir="rtl"] .admin-sidebar` moves right, etc.

### Task 5.2 — Create `src/app/styles/admin/admin-forms.css`
**File:** `src/app/styles/admin/admin-forms.css` (NEW)  
**Max lines:** ~200  
**Content:** Form styling for all admin forms.

**Key classes:**
- `.admin-form` — form container with max-width
- `.admin-form-group` — label + input wrapper
- `.admin-form-label` — form label
- `.admin-form-input`, `.admin-form-textarea`, `.admin-form-select` — input styling
- `.admin-form-checkbox` — checkbox with label
- `.admin-lang-tabs` — tab bar for EN/DE/AR
- `.admin-lang-tab` — individual tab button
- `.admin-lang-tab.active` — selected tab
- `.admin-lang-panel` — tab content area
- `.admin-repeatable-list` — list of repeatable items (specs, images)
- `.admin-repeatable-item` — single repeatable row with remove button
- `.admin-repeatable-add` — "Add row" button
- `.admin-tag-input` — tag selector for features
- `.admin-tag` — individual tag chip
- `.admin-btn`, `.admin-btn-primary`, `.admin-btn-danger` — button styles
- `.admin-form-error` — validation error message

### Task 5.3 — Create `src/app/styles/admin/admin-tables.css`
**File:** `src/app/styles/admin/admin-tables.css` (NEW)  
**Max lines:** ~150  
**Content:** Table/card list styling.

**Key classes:**
- `.admin-table` — responsive table
- `.admin-table-header` — table header
- `.admin-table-row` — table row
- `.admin-table-cell` — table cell
- `.admin-table-thumb` — thumbnail image in table
- `.admin-table-actions` — edit/delete buttons column
- `.admin-card-grid` — card grid alternative layout
- `.admin-card-item` — single card
- `.admin-order-btn` — up/down reorder buttons
- `.admin-empty-state` — empty state message

### Task 5.4 — Create `src/app/styles/admin/admin-auth.css`
**File:** `src/app/styles/admin/admin-auth.css` (NEW)  
**Max lines:** ~100  
**Content:** Login page styling.

**Key classes:**
- `.admin-login-page` — centered login container
- `.admin-login-card` — card with logo, form
- `.admin-login-logo` — AUTO NOVA branding
- `.admin-login-input` — password input
- `.admin-login-submit` — submit button
- `.admin-login-error` — error message
- `.admin-login-warning` — reset warning banner
- `.admin-login-rate-limit` — rate limit message

### Task 5.5 — Import admin CSS in `src/app/globals.css`
**File:** `src/app/globals.css`  
**Action:** Edit — append imports at end  
**Add:**
```css
@import "styles/admin/admin-layout.css";
@import "styles/admin/admin-forms.css";
@import "styles/admin/admin-tables.css";
@import "styles/admin/admin-auth.css";
```

**Verify:** `pnpm build` passes after Phase 5.

---

## Phase 6: Admin Translation Keys

### Task 6.1 — Add admin keys to `src/lib/translations/en.ts`
**File:** `src/lib/translations/en.ts`  
**Action:** Edit — append before closing `};`  
**Add ~60 keys** (all `admin.*` keys listed in PRD Section 8.2):
```ts
  'admin.login.title': 'Admin Login',
  'admin.login.password': 'Password',
  'admin.login.submit': 'Log In',
  'admin.login.error': 'Invalid password.',
  'admin.login.rateLimit': 'Too many attempts. Try again in 15 minutes.',
  'admin.login.resetWarning': 'Password was reset to default. Please change it immediately.',
  'admin.dashboard.title': 'Dashboard',
  'admin.dashboard.cars': 'Cars',
  'admin.dashboard.services': 'Services',
  'admin.dashboard.gallery': 'Gallery',
  'admin.dashboard.contact': 'Contact Info',
  'admin.dashboard.password': 'Password',
  'admin.dashboard.totalCars': 'Total Cars',
  'admin.dashboard.totalServices': 'Total Services',
  'admin.dashboard.totalGallery': 'Gallery Images',
  'admin.dashboard.welcome': 'Welcome to the Admin Panel',
  'admin.cars.title': 'Car Management',
  'admin.cars.add': 'Add New Car',
  'admin.cars.edit': 'Edit Car',
  'admin.cars.delete': 'Delete',
  'admin.cars.confirm': 'Are you sure you want to delete this car?',
  'admin.cars.fieldTitle': 'Title',
  'admin.cars.fieldYear': 'Year',
  'admin.cars.fieldMileage': 'Mileage',
  'admin.cars.fieldPrice': 'Price',
  'admin.cars.fieldNegotiable': 'Negotiable',
  'admin.cars.fieldBadge': 'Badge',
  'admin.cars.fieldImage': 'Main Image',
  'admin.cars.fieldImages': 'Additional Images',
  'admin.cars.fieldSpecs': 'Specifications',
  'admin.cars.fieldTechData': 'Technical Data',
  'admin.cars.fieldFeatures': 'Features',
  'admin.cars.fieldDescription': 'Description',
  'admin.cars.save': 'Save Car',
  'admin.cars.cancel': 'Cancel',
  'admin.cars.saved': 'Car saved successfully.',
  'admin.cars.deleted': 'Car deleted.',
  'admin.cars.requiredFields': 'Title, year, and price are required.',
  'admin.services.title': 'Service Management',
  'admin.services.add': 'Add Service',
  'admin.services.edit': 'Edit Service',
  'admin.services.delete': 'Delete',
  'admin.services.confirm': 'Are you sure you want to delete this service?',
  'admin.services.fieldIcon': 'Icon',
  'admin.services.fieldTitle': 'Title',
  'admin.services.fieldDesc': 'Description',
  'admin.services.save': 'Save Service',
  'admin.services.cancel': 'Cancel',
  'admin.services.saved': 'Service saved.',
  'admin.services.deleted': 'Service deleted.',
  'admin.services.moveUp': 'Move Up',
  'admin.services.moveDown': 'Move Down',
  'admin.gallery.title': 'Gallery Management',
  'admin.gallery.add': 'Add Image',
  'admin.gallery.edit': 'Edit Image',
  'admin.gallery.delete': 'Delete',
  'admin.gallery.confirm': 'Are you sure you want to delete this image?',
  'admin.gallery.fieldSrc': 'Image Path',
  'admin.gallery.fieldAlt': 'Alt Text',
  'admin.gallery.fieldCaption': 'Caption',
  'admin.gallery.save': 'Save Image',
  'admin.gallery.cancel': 'Cancel',
  'admin.gallery.saved': 'Image saved.',
  'admin.gallery.deleted': 'Image deleted.',
  'admin.gallery.moveUp': 'Move Up',
  'admin.gallery.moveDown': 'Move Down',
  'admin.contact.title': 'Contact Information',
  'admin.contact.fieldPhone': 'Phone Number',
  'admin.contact.fieldWhatsapp': 'WhatsApp Number',
  'admin.contact.fieldEmail': 'Email Address',
  'admin.contact.fieldAddress': 'Address',
  'admin.contact.fieldMap': 'Google Maps Embed URL',
  'admin.contact.fieldHours': 'Opening Hours',
  'admin.contact.fieldInstagram': 'Instagram Profile URL',
  'admin.contact.save': 'Save Contact Info',
  'admin.contact.saved': 'Contact info saved.',
  'admin.password.title': 'Change Password',
  'admin.password.current': 'Current Password',
  'admin.password.new': 'New Password',
  'admin.password.confirm': 'Confirm New Password',
  'admin.password.save': 'Change Password',
  'admin.password.saved': 'Password changed successfully.',
  'admin.password.mismatch': 'New passwords do not match.',
  'admin.password.tooShort': 'Password must be at least 8 characters.',
  'admin.password.wrongCurrent': 'Current password is incorrect.',
  'admin.password.sameAsOld': 'New password cannot be the same as current.',
  'admin.common.save': 'Save',
  'admin.common.cancel': 'Cancel',
  'admin.common.delete': 'Delete',
  'admin.common.edit': 'Edit',
  'admin.common.add': 'Add',
  'admin.common.confirm': 'Confirm',
  'admin.common.lang': 'Language',
  'admin.common.logout': 'Log Out',
  'admin.common.loading': 'Loading...',
  'admin.common.error': 'An error occurred.',
  'admin.common.success': 'Success!',
  'admin.common.noData': 'No data found.',
  'admin.common.search': 'Search...',
  'admin.common.en': 'English',
  'admin.common.de': 'German',
  'admin.common.ar': 'Arabic',
```

### Task 6.2 — Add admin keys to `src/lib/translations/de.ts`
**File:** `src/lib/translations/de.ts`  
**Action:** Edit — append same keys with German translations before closing `};`  
**Translations (German):**
```ts
  'admin.login.title': 'Admin-Anmeldung',
  'admin.login.password': 'Passwort',
  'admin.login.submit': 'Anmelden',
  'admin.login.error': 'Ungültiges Passwort.',
  'admin.login.rateLimit': 'Zu viele Versuche. Versuchen Sie es in 15 Minuten erneut.',
  'admin.login.resetWarning': 'Passwort wurde zurückgesetzt. Bitte ändern Sie es sofort.',
  'admin.dashboard.title': 'Dashboard',
  'admin.dashboard.cars': 'Fahrzeuge',
  'admin.dashboard.services': 'Services',
  'admin.dashboard.gallery': 'Galerie',
  'admin.dashboard.contact': 'Kontaktinfos',
  'admin.dashboard.password': 'Passwort',
  'admin.dashboard.totalCars': 'Fahrzeuge gesamt',
  'admin.dashboard.totalServices': 'Services gesamt',
  'admin.dashboard.totalGallery': 'Galeriebilder',
  'admin.dashboard.welcome': 'Willkommen im Admin-Bereich',
  'admin.cars.title': 'Fahrzeugverwaltung',
  'admin.cars.add': 'Fahrzeug hinzufügen',
  'admin.cars.edit': 'Fahrzeug bearbeiten',
  'admin.cars.delete': 'Löschen',
  'admin.cars.confirm': 'Möchten Sie dieses Fahrzeug wirklich löschen?',
  'admin.cars.fieldTitle': 'Titel',
  'admin.cars.fieldYear': 'Jahr',
  'admin.cars.fieldMileage': 'Kilometerstand',
  'admin.cars.fieldPrice': 'Preis',
  'admin.cars.fieldNegotiable': 'Verhandelbar',
  'admin.cars.fieldBadge': 'Badge',
  'admin.cars.fieldImage': 'Hauptbild',
  'admin.cars.fieldImages': 'Weitere Bilder',
  'admin.cars.fieldSpecs': 'Spezifikationen',
  'admin.cars.fieldTechData': 'Technische Daten',
  'admin.cars.fieldFeatures': 'Ausstattung',
  'admin.cars.fieldDescription': 'Beschreibung',
  'admin.cars.save': 'Fahrzeug speichern',
  'admin.cars.cancel': 'Abbrechen',
  'admin.cars.saved': 'Fahrzeug gespeichert.',
  'admin.cars.deleted': 'Fahrzeug gelöscht.',
  'admin.cars.requiredFields': 'Titel, Jahr und Preis sind erforderlich.',
  'admin.services.title': 'Serviceverwaltung',
  'admin.services.add': 'Service hinzufügen',
  'admin.services.edit': 'Service bearbeiten',
  'admin.services.delete': 'Löschen',
  'admin.services.confirm': 'Möchten Sie diesen Service wirklich löschen?',
  'admin.services.fieldIcon': 'Symbol',
  'admin.services.fieldTitle': 'Titel',
  'admin.services.fieldDesc': 'Beschreibung',
  'admin.services.save': 'Service speichern',
  'admin.services.cancel': 'Abbrechen',
  'admin.services.saved': 'Service gespeichert.',
  'admin.services.deleted': 'Service gelöscht.',
  'admin.services.moveUp': 'Nach oben',
  'admin.services.moveDown': 'Nach unten',
  'admin.gallery.title': 'Galerieverwaltung',
  'admin.gallery.add': 'Bild hinzufügen',
  'admin.gallery.edit': 'Bild bearbeiten',
  'admin.gallery.delete': 'Löschen',
  'admin.gallery.confirm': 'Möchten Sie dieses Bild wirklich löschen?',
  'admin.gallery.fieldSrc': 'Bildpfad',
  'admin.gallery.fieldAlt': 'Alt-Text',
  'admin.gallery.fieldCaption': 'Bildunterschrift',
  'admin.gallery.save': 'Bild speichern',
  'admin.gallery.cancel': 'Abbrechen',
  'admin.gallery.saved': 'Bild gespeichert.',
  'admin.gallery.deleted': 'Bild gelöscht.',
  'admin.gallery.moveUp': 'Nach oben',
  'admin.gallery.moveDown': 'Nach unten',
  'admin.contact.title': 'Kontaktinformationen',
  'admin.contact.fieldPhone': 'Telefonnummer',
  'admin.contact.fieldWhatsapp': 'WhatsApp-Nummer',
  'admin.contact.fieldEmail': 'E-Mail-Adresse',
  'admin.contact.fieldAddress': 'Adresse',
  'admin.contact.fieldMap': 'Google Maps Embed-URL',
  'admin.contact.fieldHours': 'Öffnungszeiten',
  'admin.contact.fieldInstagram': 'Instagram-Profil-URL',
  'admin.contact.save': 'Kontaktinfos speichern',
  'admin.contact.saved': 'Kontaktinfos gespeichert.',
  'admin.password.title': 'Passwort ändern',
  'admin.password.current': 'Aktuelles Passwort',
  'admin.password.new': 'Neues Passwort',
  'admin.password.confirm': 'Neues Passwort bestätigen',
  'admin.password.save': 'Passwort ändern',
  'admin.password.saved': 'Passwort erfolgreich geändert.',
  'admin.password.mismatch': 'Neue Passwörter stimmen nicht überein.',
  'admin.password.tooShort': 'Passwort muss mindestens 8 Zeichen lang sein.',
  'admin.password.wrongCurrent': 'Aktuelles Passwort ist falsch.',
  'admin.password.sameAsOld': 'Neues Passwort darf nicht mit dem aktuellen übereinstimmen.',
  'admin.common.save': 'Speichern',
  'admin.common.cancel': 'Abbrechen',
  'admin.common.delete': 'Löschen',
  'admin.common.edit': 'Bearbeiten',
  'admin.common.add': 'Hinzufügen',
  'admin.common.confirm': 'Bestätigen',
  'admin.common.lang': 'Sprache',
  'admin.common.logout': 'Abmelden',
  'admin.common.loading': 'Laden...',
  'admin.common.error': 'Ein Fehler ist aufgetreten.',
  'admin.common.success': 'Erfolgreich!',
  'admin.common.noData': 'Keine Daten gefunden.',
  'admin.common.search': 'Suchen...',
  'admin.common.en': 'Englisch',
  'admin.common.de': 'Deutsch',
  'admin.common.ar': 'Arabisch',
```

### Task 6.3 — Add admin keys to `src/lib/translations/ar.ts`
**File:** `src/lib/translations/ar.ts`  
**Action:** Edit — append same keys with Arabic translations before closing `};`  
**Translations (Arabic):**
```ts
  'admin.login.title': 'تسجيل دخول المسؤول',
  'admin.login.password': 'كلمة المرور',
  'admin.login.submit': 'تسجيل الدخول',
  'admin.login.error': 'كلمة المرور غير صحيحة.',
  'admin.login.rateLimit': 'محاولات كثيرة. حاول مرة أخرى بعد 15 دقيقة.',
  'admin.login.resetWarning': 'تم إعادة تعيين كلمة المرور. يرجى تغييرها فوراً.',
  'admin.dashboard.title': 'لوحة التحكم',
  'admin.dashboard.cars': 'السيارات',
  'admin.dashboard.services': 'الخدمات',
  'admin.dashboard.gallery': 'المعرض',
  'admin.dashboard.contact': 'معلومات الاتصال',
  'admin.dashboard.password': 'كلمة المرور',
  'admin.dashboard.totalCars': 'إجمالي السيارات',
  'admin.dashboard.totalServices': 'إجمالي الخدمات',
  'admin.dashboard.totalGallery': 'صور المعرض',
  'admin.dashboard.welcome': 'مرحباً بك في لوحة الإدارة',
  'admin.cars.title': 'إدارة السيارات',
  'admin.cars.add': 'إضافة سيارة',
  'admin.cars.edit': 'تعديل سيارة',
  'admin.cars.delete': 'حذف',
  'admin.cars.confirm': 'هل أنت متأكد من حذف هذه السيارة؟',
  'admin.cars.fieldTitle': 'العنوان',
  'admin.cars.fieldYear': 'السنة',
  'admin.cars.fieldMileage': 'الكيلومترات',
  'admin.cars.fieldPrice': 'السعر',
  'admin.cars.fieldNegotiable': 'قابل للتفاوض',
  'admin.cars.fieldBadge': 'الشارة',
  'admin.cars.fieldImage': 'الصورة الرئيسية',
  'admin.cars.fieldImages': 'صور إضافية',
  'admin.cars.fieldSpecs': 'المواصفات',
  'admin.cars.fieldTechData': 'البيانات التقنية',
  'admin.cars.fieldFeatures': 'المميزات',
  'admin.cars.fieldDescription': 'الوصف',
  'admin.cars.save': 'حفظ السيارة',
  'admin.cars.cancel': 'إلغاء',
  'admin.cars.saved': 'تم حفظ السيارة.',
  'admin.cars.deleted': 'تم حذف السيارة.',
  'admin.cars.requiredFields': 'العنوان والسنة والسعر مطلوبة.',
  'admin.services.title': 'إدارة الخدمات',
  'admin.services.add': 'إضافة خدمة',
  'admin.services.edit': 'تعديل خدمة',
  'admin.services.delete': 'حذف',
  'admin.services.confirm': 'هل أنت متأكد من حذف هذه الخدمة؟',
  'admin.services.fieldIcon': 'الأيقونة',
  'admin.services.fieldTitle': 'العنوان',
  'admin.services.fieldDesc': 'الوصف',
  'admin.services.save': 'حفظ الخدمة',
  'admin.services.cancel': 'إلغاء',
  'admin.services.saved': 'تم حفظ الخدمة.',
  'admin.services.deleted': 'تم حذف الخدمة.',
  'admin.services.moveUp': 'نقل للأعلى',
  'admin.services.moveDown': 'نقل للأسفل',
  'admin.gallery.title': 'إدارة المعرض',
  'admin.gallery.add': 'إضافة صورة',
  'admin.gallery.edit': 'تعديل صورة',
  'admin.gallery.delete': 'حذف',
  'admin.gallery.confirm': 'هل أنت متأكد من حذف هذه الصورة؟',
  'admin.gallery.fieldSrc': 'مسار الصورة',
  'admin.gallery.fieldAlt': 'النص البديل',
  'admin.gallery.fieldCaption': 'التسمية التوضيحية',
  'admin.gallery.save': 'حفظ الصورة',
  'admin.gallery.cancel': 'إلغاء',
  'admin.gallery.saved': 'تم حفظ الصورة.',
  'admin.gallery.deleted': 'تم حذف الصورة.',
  'admin.gallery.moveUp': 'نقل للأعلى',
  'admin.gallery.moveDown': 'نقل للأسفل',
  'admin.contact.title': 'معلومات الاتصال',
  'admin.contact.fieldPhone': 'رقم الهاتف',
  'admin.contact.fieldWhatsapp': 'رقم واتساب',
  'admin.contact.fieldEmail': 'البريد الإلكتروني',
  'admin.contact.fieldAddress': 'العنوان',
  'admin.contact.fieldMap': 'رابط خريطة جوجل',
  'admin.contact.fieldHours': 'ساعات العمل',
  'admin.contact.fieldInstagram': 'رابط إنستغرام',
  'admin.contact.save': 'حفظ معلومات الاتصال',
  'admin.contact.saved': 'تم حفظ معلومات الاتصال.',
  'admin.password.title': 'تغيير كلمة المرور',
  'admin.password.current': 'كلمة المرور الحالية',
  'admin.password.new': 'كلمة المرور الجديدة',
  'admin.password.confirm': 'تأكيد كلمة المرور الجديدة',
  'admin.password.save': 'تغيير كلمة المرور',
  'admin.password.saved': 'تم تغيير كلمة المرور بنجاح.',
  'admin.password.mismatch': 'كلمات المرور الجديدة غير متطابقة.',
  'admin.password.tooShort': 'يجب أن تكون كلمة المرور 8 أحرف على الأقل.',
  'admin.password.wrongCurrent': 'كلمة المرور الحالية غير صحيحة.',
  'admin.password.sameAsOld': 'لا يمكن استخدام نفس كلمة المرور الحالية.',
  'admin.common.save': 'حفظ',
  'admin.common.cancel': 'إلغاء',
  'admin.common.delete': 'حذف',
  'admin.common.edit': 'تعديل',
  'admin.common.add': 'إضافة',
  'admin.common.confirm': 'تأكيد',
  'admin.common.lang': 'اللغة',
  'admin.common.logout': 'تسجيل الخروج',
  'admin.common.loading': 'جاري التحميل...',
  'admin.common.error': 'حدث خطأ.',
  'admin.common.success': 'تم بنجاح!',
  'admin.common.noData': 'لا توجد بيانات.',
  'admin.common.search': 'بحث...',
  'admin.common.en': 'الإنجليزية',
  'admin.common.de': 'الألمانية',
  'admin.common.ar': 'العربية',
```

**Verify:** `pnpm build` passes after Phase 6.

---

## Phase 7: Admin Shared Components

### Task 7.1 — Create `src/components/admin/LangTabs.tsx`
**File:** `src/components/admin/LangTabs.tsx` (NEW)  
**Max lines:** ~60  
**Purpose:** Reusable EN/DE/AR tab switcher for i18n form fields.  
**Props:**
```ts
interface LangTabsProps {
  value: { en: string; de: string; ar: string };
  onChange: (value: { en: string; de: string; ar: string }) => void;
  multiline?: boolean;
  label?: string;
}
```
**Behavior:** Shows 3 tabs (EN | DE | AR). Clicking a tab shows the corresponding textarea. Changes update the parent state.

### Task 7.2 — Create `src/components/admin/FormField.tsx`
**File:** `src/components/admin/FormField.tsx` (NEW)  
**Max lines:** ~50  
**Purpose:** Reusable form field wrapper with label, error display.  
**Props:**
```ts
interface FormFieldProps {
  label: string;
  error?: string;
  children: React.ReactNode;
  required?: boolean;
}
```

### Task 7.3 — Create `src/components/admin/ConfirmDialog.tsx`
**File:** `src/components/admin/ConfirmDialog.tsx` (NEW)  
**Max lines:** ~50  
**Purpose:** Delete confirmation modal.  
**Props:**
```ts
interface ConfirmDialogProps {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}
```

### Task 7.4 — Create `src/components/admin/Toast.tsx`
**File:** `src/components/admin/Toast.tsx` (NEW)  
**Max lines:** ~60  
**Purpose:** Success/error notification popup (auto-dismisses after 3 seconds).  
**Props:**
```ts
interface ToastProps {
  message: string;
  type: 'success' | 'error';
  onClose: () => void;
}
```

### Task 7.5 — Create `src/components/admin/AdminLayout.tsx`
**File:** `src/components/admin/AdminLayout.tsx` (NEW)  
**Max lines:** ~150  
**Purpose:** Admin shell with sidebar, header, language switcher, auth guard.  
**Features:**
- Checks if user is authenticated (calls `/api/admin/auth` with GET or checks cookie)
- If not authenticated, redirects to `/admin/login`
- Sidebar with nav links: Dashboard, Cars, Services, Gallery, Contact, Password
- Header with admin language switcher (EN/DE/AR) and Logout button
- Admin language is stored in `localStorage('autonova-admin-lang')`
- Admin has its own `useAdminLang` hook or uses independent state
- When Arabic is selected, the entire admin layout gets `dir="rtl"`

### Task 7.6 — Create `src/components/admin/AdminSidebar.tsx`
**File:** `src/components/admin/AdminSidebar.tsx` (NEW)  
**Max lines:** ~80  
**Purpose:** Navigation sidebar extracted from AdminLayout for code size.  

### Task 7.7 — Create `src/components/admin/AdminHeader.tsx`
**File:** `src/components/admin/AdminHeader.tsx` (NEW)  
**Max lines:** ~80  
**Purpose:** Top header bar with language switcher, logout button.  

**Verify:** `pnpm build` passes after Phase 7.

---

## Phase 8: Admin Pages

### Task 8.1 — Create `src/app/admin/layout.tsx`
**File:** `src/app/admin/layout.tsx` (NEW)  
**Max lines:** ~30  
**Purpose:** Admin layout wrapper. Wraps children in AdminLayout component.  
**Content:**
```tsx
'use client';
import AdminLayout from '@/components/admin/AdminLayout';

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return <AdminLayout>{children}</AdminLayout>;
}
```

### Task 8.2 — Create `src/app/admin/page.tsx`
**File:** `src/app/admin/page.tsx` (NEW)  
**Max lines:** ~15  
**Purpose:** Redirect to `/admin/login`.  
**Content:**
```tsx
'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminPage() {
  const router = useRouter();
  useEffect(() => { router.replace('/admin/login'); }, [router]);
  return null;
}
```

### Task 8.3 — Create `src/app/admin/login/page.tsx`
**File:** `src/app/admin/login/page.tsx` (NEW)  
**Max lines:** ~120  
**Purpose:** Login page.  
**Features:**
- Centered card with AUTO NOVA branding
- Password input with show/hide toggle
- Submit button → calls `POST /api/admin/auth`
- On success: redirect to `/admin/dashboard`
- On failure: show error message
- If `resetWarning` is true: show prominent warning banner
- Language switcher for login page (minimal, 3 flags/buttons at bottom)
- This page does NOT show the sidebar layout

### Task 8.4 — Create `src/app/admin/dashboard/page.tsx`
**File:** `src/app/admin/dashboard/page.tsx` (NEW)  
**Max lines:** ~100  
**Purpose:** Dashboard overview.  
**Features:**
- Welcome message
- 4 stat cards: Total Cars, Total Services, Gallery Images, Contact Updated
- Each card links to its management page
- Fetches counts from `/api/admin/cars`, `/api/admin/services`, `/api/admin/gallery`

### Task 8.5 — Create `src/app/admin/dashboard/cars/page.tsx`
**File:** `src/app/admin/dashboard/cars/page.tsx` (NEW)  
**Max lines:** ~200  
**Purpose:** Cars list page.  
**Features:**
- Table: thumbnail, title, year, mileage, price, actions
- "Add New Car" button → navigates to `/admin/dashboard/cars/new`
- Edit button → navigates to `/admin/dashboard/cars/[id]`
- Delete button → shows ConfirmDialog, then calls `DELETE /api/admin/cars/[id]`
- Toast on success/error
- Fetches from `GET /api/admin/cars`

### Task 8.6 — Create `src/app/admin/dashboard/cars/[id]/page.tsx`
**File:** `src/app/admin/dashboard/cars/[id]/page.tsx` (NEW)  
**Max lines:** ~500  
**Purpose:** Car add/edit form.  
**Features:**
- If `id` is "new": empty form for adding
- If `id` is existing car ID: pre-filled form for editing
- All car fields as listed in PRD Section 6.1
- LangTabs for description (EN/DE/AR)
- Repeatable rows for specs, technical data, additional images
- Feature tags selector
- Save → `POST` (new) or `PUT` (edit) to `/api/admin/cars`
- Cancel → back to cars list
- Client-side validation before submit

### Task 8.7 — Create `src/app/admin/dashboard/services/page.tsx`
**File:** `src/app/admin/dashboard/services/page.tsx` (NEW)  
**Max lines:** ~200  
**Purpose:** Services list page with inline add/edit or separate form.  
**Features:**
- Card list: icon, title (in admin language), description preview, reorder arrows, edit/delete
- "Add Service" button
- Edit → expand inline or navigate to form page
- Reorder → calls `PUT /api/admin/services/[id]` with updated order
- Delete → ConfirmDialog → `DELETE /api/admin/services/[id]`
- Fetches from `GET /api/admin/services`

### Task 8.8 — Create `src/app/admin/dashboard/services/[id]/page.tsx`
**File:** `src/app/admin/dashboard/services/[id]/page.tsx` (NEW)  
**Max lines:** ~250  
**Purpose:** Service add/edit form.  
**Features:**
- Icon dropdown (list of all supported FA icons)
- Title: LangTabs (EN/DE/AR)
- Description: LangTabs (EN/DE/AR)
- Save / Cancel buttons

### Task 8.9 — Create `src/app/admin/dashboard/gallery/page.tsx`
**File:** `src/app/admin/dashboard/gallery/page.tsx` (NEW)  
**Max lines:** ~200  
**Purpose:** Gallery grid management.  
**Features:**
- Thumbnail grid with captions and order numbers
- Up/down arrows for reorder
- Edit/Delete per image
- "Add Image" → navigate to form

### Task 8.10 — Create `src/app/admin/dashboard/gallery/[id]/page.tsx`
**File:** `src/app/admin/dashboard/gallery/[id]/page.tsx` (NEW)  
**Max lines:** ~200  
**Purpose:** Gallery image add/edit form.  
**Features:**
- Image path text input
- Alt text: LangTabs (EN/DE/AR)
- Caption: LangTabs (EN/DE/AR)
- Save / Cancel

### Task 8.11 — Create `src/app/admin/dashboard/contact/page.tsx`
**File:** `src/app/admin/dashboard/contact/page.tsx` (NEW)  
**Max lines:** ~250  
**Purpose:** Contact info form (single record).  
**Features:**
- All fields from PRD Section 6.4
- Opening hours: LangTabs (EN/DE/AR textarea)
- Save → `PUT /api/admin/contact`
- Fetches current data from `GET /api/admin/contact`

### Task 8.12 — Create `src/app/admin/dashboard/password/page.tsx`
**File:** `src/app/admin/dashboard/password/page.tsx` (NEW)  
**Max lines:** ~150  
**Purpose:** Password change form.  
**Features:**
- Current password, New password, Confirm password
- Client-side validation (match, min 8 chars)
- Save → `PUT /api/admin/password`
- Toast on success/error

**Verify:** `pnpm build` passes after Phase 8.

---

## Phase 9: Homepage Data Integration

### Task 9.1 — Create `src/hooks/useAdminData.ts`
**File:** `src/hooks/useAdminData.ts` (NEW)  
**Max lines:** ~40  
**Content:**
```ts
'use client';
import { useState, useEffect, useCallback } from 'react';

export function useAdminData<T>(url: string, fallback: T) {
  const [data, setData] = useState<T>(fallback);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(() => {
    fetch(url)
      .then(res => res.json())
      .then(json => { setData(json); setLoading(false); })
      .catch(() => { setData(fallback); setLoading(false); });
  }, [url]);

  useEffect(() => { refetch(); }, [refetch]);

  return { data, loading, refetch };
}
```

### Task 9.2 — Update `src/hooks/index.ts`
**File:** `src/hooks/index.ts`  
**Action:** Edit — add export for useAdminData  
**Add:**
```ts
export { useAdminData } from './useAdminData';
```

### Task 9.3 — Update `src/components/CarsSection.tsx`
**File:** `src/components/CarsSection.tsx`  
**Action:** Edit  
**Changes:**
1. Add import: `import { useAdminData } from '@/hooks/useAdminData';`
2. Add import: `import { cars as defaultCars } from '@/lib/cars';` (change from `@/lib/constants`)
3. Replace: `const { t } = useLanguage();` line with:
```ts
const { t } = useLanguage();
const { data: cars } = useAdminData('/api/data/cars', defaultCars);
```
4. Remove import: `import { cars } from '@/lib/constants';`
5. The rest of the component remains identical

### Task 9.4 — Update `src/components/ServicesSection.tsx`
**File:** `src/components/ServicesSection.tsx`  
**Action:** Edit  
**Changes:**
1. Add import: `import { useAdminData } from '@/hooks/useAdminData';`
2. Replace hardcoded services import with fetch hook
3. Add logic: if service has `title`/`desc` objects, use them directly; otherwise use `t(titleKey)`/`t(descKey)`
4. Extend `iconMap` with more FA icons for custom services

### Task 9.5 — Update `src/components/AboutSection.tsx`
**File:** `src/components/AboutSection.tsx`  
**Action:** Edit  
**Changes:**
1. Add import: `import { useAdminData } from '@/hooks/useAdminData';`
2. Replace hardcoded gallery with fetch hook
3. Use i18n alt/caption from gallery data when available

### Task 9.6 — Update `src/components/ContactSection.tsx`
**File:** `src/components/ContactSection.tsx`  
**Action:** Edit  
**Changes:**
1. Add import: `import { useAdminData } from '@/hooks/useAdminData';`
2. Add import: `import { ContactData } from '@/types';`
3. Replace hardcoded contact items with data from API
4. Use `contact.openingHours[language]` for hours display
5. Use `contact.mapEmbedUrl` for iframe src
6. Fallback to hardcoded defaults if data not loaded

### Task 9.7 — Update `src/components/Footer.tsx`
**File:** `src/components/Footer.tsx`  
**Action:** Edit  
**Changes:**
1. Add import: `import { useAdminData } from '@/hooks/useAdminData';`
2. Replace hardcoded PHONE, EMAIL, WHATSAPP_NUMBER with fetched contact data
3. Use `contact.instagram` URL instead of hardcoded Instagram link
4. Fallback to constants if data not loaded

### Task 9.8 — Update `src/components/WhatsAppButton.tsx`
**File:** `src/components/WhatsAppButton.tsx`  
**Action:** Edit  
**Changes:**
1. Add import: `import { useAdminData } from '@/hooks/useAdminData';`
2. Replace hardcoded WHATSAPP_NUMBER with fetched contact data
3. Fallback to WHATSAPP_NUMBER constant if data not loaded

### Task 9.9 — Update `src/components/CarCard.tsx`
**File:** `src/components/CarCard.tsx`  
**Action:** Edit  
**Changes:**
1. Remove: `import { WHATSAPP_NUMBER } from '@/lib/constants';`
2. Add prop: `whatsapp: string` to CarCardProps
3. Replace `{WHATSAPP_NUMBER}` in WhatsApp link with `{whatsapp}` prop
4. Parent CarsSection passes whatsapp number from contact data

**Verify:** `pnpm build` passes after Phase 9.

---

## Phase 10: Deployment Configuration Updates

### Task 10.1 — Update `Dockerfile`
**File:** `Dockerfile`  
**Action:** Edit — replace entire content  
**New content:**
```dockerfile
# Stage 1: Build
FROM node:20-alpine AS builder

RUN corepack enable && corepack prepare pnpm@10.33.0 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml .npmrc ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm run build

# Stage 2: Run
FROM node:20-alpine

RUN corepack enable && corepack prepare pnpm@10.33.0 --activate

WORKDIR /app

COPY --from=builder /app/package.json /app/pnpm-lock.yaml /app/.npmrc ./
COPY --from=builder /app/next.config.ts /app/tsconfig.json ./
COPY --from=builder /app/.env.local ./
RUN pnpm install --frozen-lockfile --prod

COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public

# Create data directory
RUN mkdir -p /app/data

EXPOSE 3000

ENV NODE_ENV=production

CMD ["pnpm", "start"]
```

### Task 10.2 — Update `docker-compose.yml`
**File:** `docker-compose.yml`  
**Action:** Edit — replace entire content  
**New content:**
```yaml
services:
  autonova:
    build: .
    ports:
      - "3000:3000"
    restart: unless-stopped
    volumes:
      - ./data:/app/data
    env_file:
      - .env.local
```

### Task 10.3 — Update `deploy.sh`
**File:** `deploy.sh`  
**Action:** Edit — replace entire content  
**New content:**
```bash
#!/bin/bash
set -e

echo ">>> Pulling latest changes..."
git pull origin main

echo ">>> Rebuilding Docker image..."
docker compose build

echo ">>> Restarting container..."
docker compose up -d

echo ">>> Pruning stale images..."
docker image prune -f

echo ">>> Done! App running on port 3000"
docker compose ps
```

### Task 10.4 — Update `nginx.conf`
**File:** `nginx.conf`  
**Action:** Edit — modify to add reverse proxy to Next.js server  
**Key changes:**
- Change `root /usr/share/nginx/html;` to `proxy_pass http://autonova:3000;`
- Keep all security headers
- Add `proxy_set_header` directives
- This is optional: nginx can be used as a separate reverse-proxy service in docker-compose, or the app can be exposed directly on port 3000

**Verify:** `pnpm build` passes after Phase 10.

---

## Phase 11: Final Verification & README Update

### Task 11.1 — Run `pnpm build`
**Command:** `pnpm build`  
**Expected:** Build completes with no errors.

### Task 11.2 — Run `pnpm lint`
**Command:** `pnpm lint`  
**Expected:** No lint errors (warnings OK).

### Task 11.3 — Update `README.md`
**File:** `README.md`  
**Action:** Edit — add new sections documenting structural changes  

Add after the "Project Structure" section:

```markdown
## Admin Control Panel

The project includes a password-protected admin panel at `/admin` for managing site content without touching source code.

### Admin Sections
- **Cars** (`/admin/dashboard/cars`) — Add, edit, delete car listings
- **Services** (`/admin/dashboard/services`) — Add, edit, delete services
- **Gallery** (`/admin/dashboard/gallery`) — Add, edit, delete gallery images
- **Contact** (`/admin/dashboard/contact`) — Edit phone, WhatsApp, email, address, map, hours, Instagram
- **Password** (`/admin/dashboard/password`) — Change admin password

### Architecture Changes

| Change | Details |
|---|---|
| Server mode | Removed `output: 'export'`; project now runs as Node.js server |
| /data/ directory | JSON file store (gitignored); seeded from TS defaults on first boot |
| /src/app/admin/ | Admin panel route tree (11 pages) |
| /src/app/api/admin/ | Authenticated API routes (9 route files) |
| /src/app/api/data/ | Public read-only data endpoints (4 route files) |
| src/lib/admin/ | Server-side logic: auth, data store, seeding |
| src/components/admin/ | Shared admin UI components (7 components) |
| src/app/styles/admin/ | Admin panel CSS (4 partial files) |
| src/hooks/useAdminData.ts | Client hook for homepage data fetching |
| Admin i18n | ~60+ new `admin.*` translation keys in EN/DE/AR |
| Homepage integration | 6 components updated to fetch from API with fallback |
| Docker | Container now runs `next start` instead of nginx |
| Environment | `ADMIN_PASSWORD`, `ADMIN_SECRET` required in `.env.local` |

### Password Reset
If the admin password is forgotten, enter `aaz` in the login password field. The password will be reset to `zanabili`. Log in and change it immediately.

### Deployment (Server Mode)

The app now runs as a Node.js server (not static export). Docker exposes port 3000.

```bash
# Development
pnpm dev

# Production
docker compose up -d

# The app runs on port 3000
# For SSL/HTTPS, use nginx as reverse proxy
```
```

### Task 11.4 — Final `pnpm build` + `pnpm lint`
Run both commands. Fix any remaining issues.

---

## Summary of File Count

| Category | New Files | Modified Files |
|---|---|---|
| Config | 1 (.gitkeep) | 5 (next.config.ts, .gitignore, package.json, .env.example, globals.css) |
| Types | 0 | 1 (types/index.ts) |
| Lib/Admin | 2 (data-store.ts, auth.ts) | 0 |
| API/Data | 4 (routes) | 0 |
| API/Admin | 9 (routes) | 0 |
| CSS/Admin | 4 (partials) | 0 |
| Translations | 0 | 3 (en.ts, de.ts, ar.ts) |
| Admin Components | 7 (shared) | 0 |
| Admin Pages | 11 (pages) | 0 |
| Hooks | 1 (useAdminData.ts) | 1 (hooks/index.ts) |
| Homepage | 0 | 6 (CarsSection, ServicesSection, AboutSection, ContactSection, Footer, WhatsAppButton, CarCard) |
| Deployment | 0 | 3 (Dockerfile, docker-compose.yml, deploy.sh) |
| Docs | 0 | 1 (README.md) |
| **Total** | **39** | **20** |

---

*End of Plan*