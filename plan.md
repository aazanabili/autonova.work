# AutoNova Admin Panel — Implementation Plan

**Purpose:** Step-by-step plan for a small AI model to build the admin control panel.  
**Rule:** Each task must be completed and verified before moving to the next.  
**Rule:** No file should exceed ~600 lines. If it gets too long, split it.  
**Rule:** Never modify homepage CSS or homepage visual design.  
**Rule:** Run `pnpm build` after every major phase to verify no build errors.

---

## Phase 1 — Foundation & Types

### Task 1.1: Update TypeScript Types

**File:** `src/types/index.ts`

Add these new types at the bottom of the file (keep all existing types unchanged):

```ts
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

**Verify:** File stays under 600 lines. Existing `Car`, `Service`, `GalleryImage`, `CarSpec`, `CarTechnicalData`, `Language`, `Translation` types are untouched.

### Task 1.2: Update Next.js Config

**File:** `next.config.ts`

Change:
```ts
const nextConfig: NextConfig = {
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};
```

Remove `output: 'export'`. The project will now run as a Node.js server.

### Task 1.3: Update .gitignore

**File:** `.gitignore`

Add these lines at the end:
```
# Admin data files (keep .gitkeep)
/data/*.json
```

### Task 1.4: Ensure data directory exists

Create `data/.gitkeep` (empty file) if it doesn't already exist.

### Task 1.5: Build Check

Run: `pnpm build`

Verify it builds successfully. If there are errors related to `output: 'export'` removal (like "unsupported features for static export"), that's expected — they're gone now. If other errors appear, fix them before proceeding.

---

## Phase 2 — Translation Keys

### Task 2.1: Add Admin Translation Keys to English

**File:** `src/lib/translations/en.ts`

Add all `admin.*` keys at the end of the `en` object (before the closing `}`). Here are ALL the keys needed:

```
  'admin.login.title': 'Admin Login',
  'admin.login.password': 'Password',
  'admin.login.submit': 'Sign In',
  'admin.login.error': 'Invalid password',
  'admin.login.rateLimit': 'Too many attempts. Please try again in 15 minutes.',
  'admin.login.resetWarning': 'Password was reset to default. Please change it immediately.',
  'admin.dashboard.title': 'Dashboard',
  'admin.dashboard.cars': 'Cars',
  'admin.dashboard.services': 'Services',
  'admin.dashboard.gallery': 'Gallery',
  'admin.dashboard.contact': 'Contact Info',
  'admin.dashboard.password': 'Change Password',
  'admin.dashboard.totalCars': 'Total Cars',
  'admin.dashboard.totalServices': 'Total Services',
  'admin.dashboard.totalGallery': 'Total Images',
  'admin.dashboard.welcome': 'Welcome to AutoNova Admin',
  'admin.dashboard.quickLinks': 'Quick Links',
  'admin.cars.title': 'Manage Cars',
  'admin.cars.add': 'Add New Car',
  'admin.cars.edit': 'Edit Car',
  'admin.cars.delete': 'Delete Car',
  'admin.cars.confirmDelete': 'Are you sure you want to delete this car?',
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
  'admin.cars.saved': 'Car saved successfully',
  'admin.cars.deleted': 'Car deleted successfully',
  'admin.cars.requiredFields': 'Please fill in all required fields',
  'admin.cars.noCars': 'No cars found. Add your first car!',
  'admin.services.title': 'Manage Services',
  'admin.services.add': 'Add Service',
  'admin.services.edit': 'Edit Service',
  'admin.services.delete': 'Delete Service',
  'admin.services.confirmDelete': 'Are you sure you want to delete this service?',
  'admin.services.fieldIcon': 'Icon',
  'admin.services.fieldTitle': 'Title',
  'admin.services.fieldDesc': 'Description',
  'admin.services.save': 'Save Service',
  'admin.services.cancel': 'Cancel',
  'admin.services.saved': 'Service saved successfully',
  'admin.services.deleted': 'Service deleted successfully',
  'admin.services.moveUp': 'Move Up',
  'admin.services.moveDown': 'Move Down',
  'admin.services.noServices': 'No services found. Add your first service!',
  'admin.gallery.title': 'Manage Gallery',
  'admin.gallery.add': 'Add Image',
  'admin.gallery.edit': 'Edit Image',
  'admin.gallery.delete': 'Delete Image',
  'admin.gallery.confirmDelete': 'Are you sure you want to delete this image?',
  'admin.gallery.fieldSrc': 'Image Path',
  'admin.gallery.fieldAlt': 'Alt Text',
  'admin.gallery.fieldCaption': 'Caption',
  'admin.gallery.save': 'Save Image',
  'admin.gallery.cancel': 'Cancel',
  'admin.gallery.saved': 'Image saved successfully',
  'admin.gallery.deleted': 'Image deleted successfully',
  'admin.gallery.moveUp': 'Move Up',
  'admin.gallery.moveDown': 'Move Down',
  'admin.gallery.noImages': 'No gallery images found. Add your first image!',
  'admin.contact.title': 'Contact Information',
  'admin.contact.fieldPhone': 'Phone Number',
  'admin.contact.fieldWhatsapp': 'WhatsApp Number',
  'admin.contact.fieldEmail': 'Email Address',
  'admin.contact.fieldAddress': 'Street Address',
  'admin.contact.fieldMap': 'Google Maps Embed URL',
  'admin.contact.fieldHours': 'Opening Hours',
  'admin.contact.fieldInstagram': 'Instagram Profile URL',
  'admin.contact.save': 'Save Contact Info',
  'admin.contact.saved': 'Contact information saved successfully',
  'admin.password.title': 'Change Password',
  'admin.password.current': 'Current Password',
  'admin.password.new': 'New Password',
  'admin.password.confirm': 'Confirm New Password',
  'admin.password.save': 'Change Password',
  'admin.password.saved': 'Password changed successfully',
  'admin.password.mismatch': 'New passwords do not match',
  'admin.password.tooShort': 'Password must be at least 8 characters',
  'admin.password.wrongCurrent': 'Current password is incorrect',
  'admin.password.sameAsOld': 'New password must be different from current password',
  'admin.common.save': 'Save',
  'admin.common.cancel': 'Cancel',
  'admin.common.delete': 'Delete',
  'admin.common.edit': 'Edit',
  'admin.common.add': 'Add',
  'admin.common.confirm': 'Confirm',
  'admin.common.lang': 'Language',
  'admin.common.logout': 'Logout',
  'admin.common.loading': 'Loading...',
  'admin.common.error': 'An error occurred',
  'admin.common.success': 'Saved successfully',
  'admin.common.noData': 'No data available',
  'admin.common.search': 'Search',
```

### Task 2.2: Add Admin Translation Keys to German

**File:** `src/lib/translations/de.ts`

Add all `admin.*` keys with German translations at the end of the `de` object:

```
  'admin.login.title': 'Admin-Login',
  'admin.login.password': 'Passwort',
  'admin.login.submit': 'Anmelden',
  'admin.login.error': 'Ungültiges Passwort',
  'admin.login.rateLimit': 'Zu viele Versuche. Bitte versuchen Sie es in 15 Minuten erneut.',
  'admin.login.resetWarning': 'Passwort wurde auf den Standardwert zurückgesetzt. Bitte ändern Sie es sofort.',
  'admin.dashboard.title': 'Dashboard',
  'admin.dashboard.cars': 'Fahrzeuge',
  'admin.dashboard.services': 'Dienstleistungen',
  'admin.dashboard.gallery': 'Galerie',
  'admin.dashboard.contact': 'Kontaktinformationen',
  'admin.dashboard.password': 'Passwort ändern',
  'admin.dashboard.totalCars': 'Fahrzeuge gesamt',
  'admin.dashboard.totalServices': 'Dienstleistungen gesamt',
  'admin.dashboard.totalGallery': 'Bilder gesamt',
  'admin.dashboard.welcome': 'Willkommen im AutoNova-Admin',
  'admin.dashboard.quickLinks': 'Schnelllinks',
  'admin.cars.title': 'Fahrzeuge verwalten',
  'admin.cars.add': 'Neues Fahrzeug',
  'admin.cars.edit': 'Fahrzeug bearbeiten',
  'admin.cars.delete': 'Fahrzeug löschen',
  'admin.cars.confirmDelete': 'Möchten Sie dieses Fahrzeug wirklich löschen?',
  'admin.cars.fieldTitle': 'Titel',
  'admin.cars.fieldYear': 'Baujahr',
  'admin.cars.fieldMileage': 'Kilometerstand',
  'admin.cars.fieldPrice': 'Preis',
  'admin.cars.fieldNegotiable': 'Verhandelbar',
  'admin.cars.fieldBadge': 'Auszeichnung',
  'admin.cars.fieldImage': 'Hauptbild',
  'admin.cars.fieldImages': 'Weitere Bilder',
  'admin.cars.fieldSpecs': 'Spezifikationen',
  'admin.cars.fieldTechData': 'Technische Daten',
  'admin.cars.fieldFeatures': 'Ausstattung',
  'admin.cars.fieldDescription': 'Beschreibung',
  'admin.cars.save': 'Fahrzeug speichern',
  'admin.cars.cancel': 'Abbrechen',
  'admin.cars.saved': 'Fahrzeug gespeichert',
  'admin.cars.deleted': 'Fahrzeug gelöscht',
  'admin.cars.requiredFields': 'Bitte füllen Sie alle Pflichtfelder aus',
  'admin.cars.noCars': 'Keine Fahrzeuge gefunden. Fügen Sie Ihr erstes Fahrzeug hinzu!',
  'admin.services.title': 'Dienstleistungen verwalten',
  'admin.services.add': 'Dienstleistung hinzufügen',
  'admin.services.edit': 'Dienstleistung bearbeiten',
  'admin.services.delete': 'Dienstleistung löschen',
  'admin.services.confirmDelete': 'Möchten Sie diese Dienstleistung wirklich löschen?',
  'admin.services.fieldIcon': 'Symbol',
  'admin.services.fieldTitle': 'Titel',
  'admin.services.fieldDesc': 'Beschreibung',
  'admin.services.save': 'Dienstleistung speichern',
  'admin.services.cancel': 'Abbrechen',
  'admin.services.saved': 'Dienstleistung gespeichert',
  'admin.services.deleted': 'Dienstleistung gelöscht',
  'admin.services.moveUp': 'Nach oben',
  'admin.services.moveDown': 'Nach unten',
  'admin.services.noServices': 'Keine Dienstleistungen gefunden. Fügen Sie Ihre erste hinzu!',
  'admin.gallery.title': 'Galerie verwalten',
  'admin.gallery.add': 'Bild hinzufügen',
  'admin.gallery.edit': 'Bild bearbeiten',
  'admin.gallery.delete': 'Bild löschen',
  'admin.gallery.confirmDelete': 'Möchten Sie dieses Bild wirklich löschen?',
  'admin.gallery.fieldSrc': 'Bildpfad',
  'admin.gallery.fieldAlt': 'Alt-Text',
  'admin.gallery.fieldCaption': 'Bildunterschrift',
  'admin.gallery.save': 'Bild speichern',
  'admin.gallery.cancel': 'Abbrechen',
  'admin.gallery.saved': 'Bild gespeichert',
  'admin.gallery.deleted': 'Bild gelöscht',
  'admin.gallery.moveUp': 'Nach oben',
  'admin.gallery.moveDown': 'Nach unten',
  'admin.gallery.noImages': 'Keine Bilder gefunden. Fügen Sie Ihr erstes hinzu!',
  'admin.contact.title': 'Kontaktinformationen',
  'admin.contact.fieldPhone': 'Telefonnummer',
  'admin.contact.fieldWhatsapp': 'WhatsApp-Nummer',
  'admin.contact.fieldEmail': 'E-Mail-Adresse',
  'admin.contact.fieldAddress': 'Straße und Hausnummer',
  'admin.contact.fieldMap': 'Google Maps Embed-URL',
  'admin.contact.fieldHours': 'Öffnungszeiten',
  'admin.contact.fieldInstagram': 'Instagram-Profil-URL',
  'admin.contact.save': 'Kontaktinformationen speichern',
  'admin.contact.saved': 'Kontaktinformationen gespeichert',
  'admin.password.title': 'Passwort ändern',
  'admin.password.current': 'Aktuelles Passwort',
  'admin.password.new': 'Neues Passwort',
  'admin.password.confirm': 'Neues Passwort bestätigen',
  'admin.password.save': 'Passwort ändern',
  'admin.password.saved': 'Passwort erfolgreich geändert',
  'admin.password.mismatch': 'Die neuen Passwörter stimmen nicht überein',
  'admin.password.tooShort': 'Das Passwort muss mindestens 8 Zeichen lang sein',
  'admin.password.wrongCurrent': 'Das aktuelle Passwort ist falsch',
  'admin.password.sameAsOld': 'Das neue Passwort muss sich vom aktuellen unterscheiden',
  'admin.common.save': 'Speichern',
  'admin.common.cancel': 'Abbrechen',
  'admin.common.delete': 'Löschen',
  'admin.common.edit': 'Bearbeiten',
  'admin.common.add': 'Hinzufügen',
  'admin.common.confirm': 'Bestätigen',
  'admin.common.lang': 'Sprache',
  'admin.common.logout': 'Abmelden',
  'admin.common.loading': 'Laden...',
  'admin.common.error': 'Ein Fehler ist aufgetreten',
  'admin.common.success': 'Erfolgreich gespeichert',
  'admin.common.noData': 'Keine Daten verfügbar',
  'admin.common.search': 'Suchen',
```

### Task 2.3: Add Admin Translation Keys to Arabic

**File:** `src/lib/translations/ar.ts`

Add all `admin.*` keys with Arabic translations at the end of the `ar` object:

```
  'admin.login.title': 'تسجيل دخول المشرف',
  'admin.login.password': 'كلمة المرور',
  'admin.login.submit': 'تسجيل الدخول',
  'admin.login.error': 'كلمة المرور غير صحيحة',
  'admin.login.rateLimit': 'محاولات كثيرة. يرجى المحاولة مرة أخرى بعد 15 دقيقة.',
  'admin.login.resetWarning': 'تم إعادة تعيين كلمة المرور إلى القيمة الافتراضية. يرجى تغييرها فورًا.',
  'admin.dashboard.title': 'لوحة التحكم',
  'admin.dashboard.cars': 'السيارات',
  'admin.dashboard.services': 'الخدمات',
  'admin.dashboard.gallery': 'المعرض',
  'admin.dashboard.contact': 'معلومات الاتصال',
  'admin.dashboard.password': 'تغيير كلمة المرور',
  'admin.dashboard.totalCars': 'إجمالي السيارات',
  'admin.dashboard.totalServices': 'إجمالي الخدمات',
  'admin.dashboard.totalGallery': 'إجمالي الصور',
  'admin.dashboard.welcome': 'مرحبًا في لوحة تحكم أوتو نوفا',
  'admin.dashboard.quickLinks': 'روابط سريعة',
  'admin.cars.title': 'إدارة السيارات',
  'admin.cars.add': 'إضافة سيارة جديدة',
  'admin.cars.edit': 'تعديل السيارة',
  'admin.cars.delete': 'حذف السيارة',
  'admin.cars.confirmDelete': 'هل أنت متأكد من حذف هذه السيارة؟',
  'admin.cars.fieldTitle': 'العنوان',
  'admin.cars.fieldYear': 'سنة الصنع',
  'admin.cars.fieldMileage': 'المسافة المقطوعة',
  'admin.cars.fieldPrice': 'السعر',
  'admin.cars.fieldNegotiable': 'قابل للتفاوض',
  'admin.cars.fieldBadge': 'الشارة',
  'admin.cars.fieldImage': 'الصورة الرئيسية',
  'admin.cars.fieldImages': 'صور إضافية',
  'admin.cars.fieldSpecs': 'المواصفات',
  'admin.cars.fieldTechData': 'البيانات التقنية',
  'admin.cars.fieldFeatures': 'المزايا',
  'admin.cars.fieldDescription': 'الوصف',
  'admin.cars.save': 'حفظ السيارة',
  'admin.cars.cancel': 'إلغاء',
  'admin.cars.saved': 'تم حفظ السيارة بنجاح',
  'admin.cars.deleted': 'تم حذف السيارة بنجاح',
  'admin.cars.requiredFields': 'يرجى ملء جميع الحقول المطلوبة',
  'admin.cars.noCars': 'لا توجد سيارات. أضف سيارتك الأولى!',
  'admin.services.title': 'إدارة الخدمات',
  'admin.services.add': 'إضافة خدمة',
  'admin.services.edit': 'تعديل الخدمة',
  'admin.services.delete': 'حذف الخدمة',
  'admin.services.confirmDelete': 'هل أنت متأكد من حذف هذه الخدمة؟',
  'admin.services.fieldIcon': 'الأيقونة',
  'admin.services.fieldTitle': 'العنوان',
  'admin.services.fieldDesc': 'الوصف',
  'admin.services.save': 'حفظ الخدمة',
  'admin.services.cancel': 'إلغاء',
  'admin.services.saved': 'تم حفظ الخدمة بنجاح',
  'admin.services.deleted': 'تم حذف الخدمة بنجاح',
  'admin.services.moveUp': 'تحريك لأعلى',
  'admin.services.moveDown': 'تحريك لأسفل',
  'admin.services.noServices': 'لا توجد خدمات. أضف خدمتك الأولى!',
  'admin.gallery.title': 'إدارة المعرض',
  'admin.gallery.add': 'إضافة صورة',
  'admin.gallery.edit': 'تعديل الصورة',
  'admin.gallery.delete': 'حذف الصورة',
  'admin.gallery.confirmDelete': 'هل أنت متأكد من حذف هذه الصورة؟',
  'admin.gallery.fieldSrc': 'مسار الصورة',
  'admin.gallery.fieldAlt': 'النص البديل',
  'admin.gallery.fieldCaption': 'التعليق',
  'admin.gallery.save': 'حفظ الصورة',
  'admin.gallery.cancel': 'إلغاء',
  'admin.gallery.saved': 'تم حفظ الصورة بنجاح',
  'admin.gallery.deleted': 'تم حذف الصورة بنجاح',
  'admin.gallery.moveUp': 'تحريك لأعلى',
  'admin.gallery.moveDown': 'تحريك لأسفل',
  'admin.gallery.noImages': 'لا توجد صور. أضف صورتك الأولى!',
  'admin.contact.title': 'معلومات الاتصال',
  'admin.contact.fieldPhone': 'رقم الهاتف',
  'admin.contact.fieldWhatsapp': 'رقم واتساب',
  'admin.contact.fieldEmail': 'البريد الإلكتروني',
  'admin.contact.fieldAddress': 'العنوان',
  'admin.contact.fieldMap': 'رابط خريطة جوجل',
  'admin.contact.fieldHours': 'ساعات العمل',
  'admin.contact.fieldInstagram': 'رابط حساب انستغرام',
  'admin.contact.save': 'حفظ معلومات الاتصال',
  'admin.contact.saved': 'تم حفظ معلومات الاتصال بنجاح',
  'admin.password.title': 'تغيير كلمة المرور',
  'admin.password.current': 'كلمة المرور الحالية',
  'admin.password.new': 'كلمة المرور الجديدة',
  'admin.password.confirm': 'تأكيد كلمة المرور الجديدة',
  'admin.password.save': 'تغيير كلمة المرور',
  'admin.password.saved': 'تم تغيير كلمة المرور بنجاح',
  'admin.password.mismatch': 'كلمتا المرور الجديدتان غير متطابقتين',
  'admin.password.tooShort': 'يجب أن تكون كلمة المرور 8 أحرف على الأقل',
  'admin.password.wrongCurrent': 'كلمة المرور الحالية غير صحيحة',
  'admin.password.sameAsOld': 'يجب أن تختلف كلمة المرور الجديدة عن الحالية',
  'admin.common.save': 'حفظ',
  'admin.common.cancel': 'إلغاء',
  'admin.common.delete': 'حذف',
  'admin.common.edit': 'تعديل',
  'admin.common.add': 'إضافة',
  'admin.common.confirm': 'تأكيد',
  'admin.common.lang': 'اللغة',
  'admin.common.logout': 'تسجيل الخروج',
  'admin.common.loading': 'جارٍ التحميل...',
  'admin.common.error': 'حدث خطأ',
  'admin.common.success': 'تم الحفظ بنجاح',
  'admin.common.noData': 'لا توجد بيانات',
  'admin.common.search': 'بحث',
```

### Task 2.4: Build Check

Run: `pnpm build`  
Verify: Translations compile without errors.

---

## Phase 3 — Server-Side Logic

### Task 3.1: Create Admin Auth Module

**File:** `src/lib/admin/auth.ts` (create the `src/lib/admin/` directory first)

This module must contain:

1. `hashPassword(password: string): string` — returns HMAC-SHA256 of password using ADMIN_SECRET
2. `verifyPassword(password: string): boolean` — hashes input and compares against ADMIN_PASSWORD
3. `createSessionToken(): string` — creates `timestamp.hmac_signature` using ADMIN_SECRET
4. `validateSession(request: Request): { valid: boolean; token?: string }` — validates admin_session cookie
5. `MAGIC_KEYWORD = 'aaz'` — constant for the password reset backdoor
6. `resetPasswordToDefault(): void` — overwrites ADMIN_PASSWORD in .env.local to 'zanabili' and updates process.env
7. Rate limiting: `checkRateLimit(ip: string): { allowed: boolean; retryAfterMs?: number }` — 5 attempts, 15-min lockout
8. `getSessionCookie(token: string): string` — returns `Set-Cookie` header value with HttpOnly, Secure, SameSite=Strict, max-age 86400
9. `clearSessionCookie(): string` — returns `Set-Cookie` header value that clears the cookie

Important implementation details:
- Use `crypto` from Node.js (not browser crypto)
- ADMIN_PASSWORD is read from `process.env.ADMIN_PASSWORD`
- ADMIN_SECRET is read from `process.env.ADMIN_SECRET`
- Rate limit store: `Map<string, { attempts: number; lockoutUntil: number }>`
- Password reset writes to `.env.local` using `fs.writeFileSync`

### Task 3.2: Create Data Store Module

**File:** `src/lib/admin/data-store.ts`

This module must contain:

1. `readData<T>(filename: string): T | null` — reads JSON from `data/` directory, returns null if missing
2. `writeData<T>(filename: string, data: T): void` — writes JSON with pretty formatting (2-space indent)
3. `generateId(): string` — generates a UUID-like string using `crypto.randomUUID()` or timestamp + random

Use `path.join(process.cwd(), 'data', filename)` for file paths. Use `fs.readFileSync`/`fs.writeFileSync` for simplicity.

### Task 3.3: Create Seed Module

**File:** `src/lib/admin/seed.ts`

This module must contain:

1. `seedIfNeeded(): void` — checks if each of the 4 JSON files exists; if not, seeds from TS defaults

Seeding logic:
- `cars.json` ← seeded from `cars` in `src/lib/cars.ts` (add `id` from existing `car.id`, add empty `description` object)
- `services.json` ← seeded from `services` in `src/lib/constants.ts` (add `id`, `order`, empty `title`/`desc` overrides)
- `gallery.json` ← seeded from `galleryImages` in `src/lib/constants.ts` (add `id`, `order`, convert `alt`/`caption` strings to `{en, de, ar}` objects)
- `contact.json` ← seeded from constants + hardcoded values from ContactSection/Footer components

**Important:** The seed data must match the exact structure the homepage currently renders, so switching from hardcoded to JSON data produces zero visible changes.

### Task 3.4: Build Check

Run: `pnpm build`  
Verify: New files compile without errors. The build should still succeed since nothing references them yet client-side.

---

## Phase 4 — Public Data API Routes

### Task 4.1: Create Public Cars API

**File:** `src/app/api/data/cars/route.ts`

```ts
import { NextResponse } from 'next/server';
import { readData } from '@/lib/admin/data-store';
import { seedIfNeeded } from '@/lib/admin/seed';
import { cars as defaultCars } from '@/lib/cars';

export async function GET() {
  seedIfNeeded();
  const data = readData('cars.json');
  return NextResponse.json(data || defaultCars, {
    headers: { 'Cache-Control': 'public, max-age=60' }
  });
}
```

### Task 4.2: Create Public Services API

**File:** `src/app/api/data/services/route.ts`

Similar to Task 4.1 but for services. Falls back to `services` from `@/lib/constants`.

### Task 4.3: Create Public Gallery API

**File:** `src/app/api/data/gallery/route.ts`

Similar to Task 4.1 but for gallery. Falls back to `galleryImages` from `@/lib/constants`.

### Task 4.4: Create Public Contact API

**File:** `src/app/api/data/contact/route.ts`

Falls back to default contact data constructed from constants.

### Task 4.5: Build Check

Run: `pnpm build`  
Verify: Routes compile. Test by running `pnpm dev` and visiting `http://localhost:3000/api/data/cars` — should return the default cars data as JSON.

---

## Phase 5 — Admin Auth API Route

### Task 5.1: Create Auth API Route

**File:** `src/app/api/admin/auth/route.ts`

This handles:
- `POST` — Login: accepts `{ password }`, checks against ADMIN_PASSWORD (with magic keyword "aaz" support), creates session, returns response with session cookie
- `DELETE` — Logout: clears session cookie

Implementation:
1. Extract password from request body
2. If password === 'aaz': call `resetPasswordToDefault()`, then authenticate with 'zanabili'
3. Otherwise: call `verifyPassword(password)`
4. If valid: create session token, set cookie, return `{ success: true }`
5. If invalid: check rate limit, return appropriate error
6. On DELETE: return response with `clearSessionCookie()`

### Task 5.2: Build Check

Run: `pnpm build`  
Verify: Auth route compiles.

---

## Phase 6 — Admin API Routes (CRUD)

### Task 6.1: Cars CRUD API

**File:** `src/app/api/admin/cars/route.ts`

- `GET` — list all cars (requires auth)
- `POST` — create new car (requires auth, generates id, writes to cars.json)

**File:** `src/app/api/admin/cars/[id]/route.ts`

- `GET` — get single car by id
- `PUT` — update car by id
- `DELETE` — delete car by id

All admin routes must call `validateSession(request)` first and return 401 if not authenticated.

### Task 6.2: Services CRUD API

**File:** `src/app/api/admin/services/route.ts`

- `GET` — list all services sorted by `order`
- `POST` — create new service

**File:** `src/app/api/admin/services/[id]/route.ts`

- `GET`, `PUT`, `DELETE` by id

### Task 6.3: Gallery CRUD API

**File:** `src/app/api/admin/gallery/route.ts`

- `GET` — list all gallery images sorted by `order`
- `POST` — create new gallery image

**File:** `src/app/api/admin/gallery/[id]/route.ts`

- `GET`, `PUT`, `DELETE` by id

### Task 6.4: Contact API

**File:** `src/app/api/admin/contact/route.ts`

- `GET` — current contact info
- `PUT` — update contact info (single record, no id needed)

### Task 6.5: Password Change API

**File:** `src/app/api/admin/password/route.ts`

- `PUT` — change password. Accepts `{ currentPassword, newPassword }`. Verifies current password, writes new password to `.env.local` and `process.env`, invalidates old session, creates new session.

### Task 6.6: Build Check

Run: `pnpm build`  
Verify: All API routes compile successfully.

---

## Phase 7 — useAdminData Hook

### Task 7.1: Create the Hook

**File:** `src/hooks/useAdminData.ts`

```ts
'use client';

import { useState, useEffect, useCallback } from 'react';

export function useAdminData<T>(url: string, fallback: T): { data: T; loading: boolean; refetch: () => void } {
  const [data, setData] = useState<T>(fallback);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(() => {
    setLoading(true);
    fetch(url)
      .then(res => res.json())
      .then(json => {
        setData(json);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, [url]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  return { data, loading, refetch };
}
```

### Task 7.2: Add to hooks barrel

**File:** `src/hooks/index.ts`

Add: `export { useAdminData } from './useAdminData';`

### Task 7.3: Build Check

Run: `pnpm build`

---

## Phase 8 — Admin CSS

### Task 8.1: Create Admin Layout CSS

**File:** `src/app/styles/admin/admin-layout.css`

Contains styles for:
- Admin page shell (full-height flex layout)
- Sidebar (width 250px, fixed, collapsible on mobile)
- Header (position fixed top, with language switcher and logout)
- Main content area (margin-left for sidebar)
- RTL support via `[dir="rtl"]` selectors

Design principles:
- Dark sidebar with primary color (#1a1a2e or similar)
- Light content area
- Smooth transitions on hover/active states
- Responsive: sidebar collapses to hamburger menu on mobile (<768px)

### Task 8.2: Create Admin Forms CSS

**File:** `src/app/styles/admin/admin-forms.css`

Contains styles for:
- Form layouts (grid, field groups)
- Input fields, textareas, selects (consistent styling)
- LangTabs component (tab bar for EN/DE/AR, active tab highlight)
- FormField wrapper (label + input + error)
- Save/Cancel buttons
- RTL adjustments

### Task 8.3: Create Admin Tables CSS

**File:** `src/app/styles/admin/admin-tables.css`

Contains styles for:
- Data tables/cards (responsive)
- Action buttons (edit/delete icons)
- Sort/order arrows (up/down)
- Thumbnail images in car list
- Dashboard stat cards

### Task 8.4: Create Admin Auth CSS

**File:** `src/app/styles/admin/admin-auth.css`

Contains styles for:
- Login page (centered card, background gradient)
- Password change form
- Warning banners

### Task 8.5: Update globals.css

**File:** `src/app/globals.css`

Add these import lines at the end:
```css
@import './styles/admin/admin-layout.css';
@import './styles/admin/admin-forms.css';
@import './styles/admin/admin-tables.css';
@import './styles/admin/admin-auth.css';
```

### Task 8.6: Build Check

Run: `pnpm build`

---

## Phase 9 — Admin Shared Components

### Task 9.1: Create AdminLayout Component

**File:** `src/components/admin/AdminLayout.tsx`

The main admin shell. Contains:
- Sidebar (AdminSidebar)
- Header (AdminHeader)
- Main content area (children)
- Auth guard: checks session on mount, redirects to `/admin/login` if not authenticated
- Admin language state (separate from homepage language)
- RTL support when Arabic is selected

### Task 9.2: Create AdminSidebar Component

**File:** `src/components/admin/AdminSidebar.tsx`

Navigation sidebar with links:
- Dashboard
- Cars
- Services
- Gallery
- Contact
- Password

Uses admin translation keys for labels. Icons for each section. Active link highlighting.

### Task 9.3: Create AdminHeader Component

**File:** `src/components/admin/AdminHeader.tsx`

Top bar with:
- Page title (from admin translations)
- Language switcher (EN/DE/AR flags or buttons)
- Current admin language display
- Logout button

### Task 9.4: Create LangTabs Component

**File:** `src/components/admin/LangTabs.tsx`

Tab switcher for i18n fields:
- Three tabs: EN, DE, AR
- Receives `activeLang` and `onLangChange` props
- Shows flag emoji + language name
- Highlights active tab

### Task 9.5: Create FormField Component

**File:** `src/components/admin/FormField.tsx`

Reusable form field wrapper:
- Props: `label`, `type`, `value`, `onChange`, `placeholder`, `required`, `error`, `rows` (for textarea)
- Renders label + input/textarea with consistent styling
- Shows error message if provided

### Task 9.6: Create ConfirmDialog Component

**File:** `src/components/admin/ConfirmDialog.tsx`

Modal dialog for delete confirmation:
- Props: `open`, `title`, `message`, `onConfirm`, `onCancel`
- Dark overlay, centered card
- Confirm (red) and Cancel buttons

### Task 9.7: Create Toast Component

**File:** `src/components/admin/Toast.tsx`

Notification toasts:
- Props: `message`, `type` ('success' | 'error'), `onClose`
- Auto-dismiss after 3 seconds
- Positioned top-right
- Green for success, red for error

### Task 9.8: Build Check

Run: `pnpm build`

---

## Phase 10 — Admin Pages

### Task 10.1: Admin Root Layout

**File:** `src/app/admin/layout.tsx`

- Uses `AdminLayout` component wrapping `{children}`
- Does NOT include homepage navbar/footer
- Has its own meta tags
- Handles admin language state independently

### Task 10.2: Admin Root Page

**File:** `src/app/admin/page.tsx`

Redirects to `/admin/login` using `next/navigation` redirect.

### Task 10.3: Admin Login Page

**File:** `src/app/admin/login/page.tsx`

- Standalone page (no sidebar)
- Password input with show/hide toggle
- Submit button
- Error message display
- Success → redirect to `/admin/dashboard`
- Magic keyword "aaz" handling (backend-side, UI just shows the warning)

### Task 10.4: Admin Dashboard Page

**File:** `src/app/admin/dashboard/page.tsx`

- Stats cards: total cars, services, gallery images
- Quick links to each section
- Fetches counts from API endpoints
- Welcomes the admin

### Task 10.5: Admin Cars List Page

**File:** `src/app/admin/dashboard/cars/page.tsx`

- Fetches `/api/admin/cars` to list all cars
- Responsive table/card layout showing: thumbnail, title, year, price, actions
- "Add New Car" button
- Edit → navigates to `/admin/dashboard/cars/[id]`
- Delete → shows `ConfirmDialog`, calls `DELETE /api/admin/cars/[id]`
- Each car links to its edit page

### Task 10.6: Admin Car New Page

**File:** `src/app/admin/dashboard/cars/new/page.tsx`

- Car form with all fields from PRD Section 6.1
- Uses `CarForm` component
- On submit: `POST /api/admin/cars`
- On success: redirect to `/admin/dashboard/cars` with toast

### Task 10.7: Admin Car Edit Page

**File:** `src/app/admin/dashboard/cars/[id]/page.tsx`

- Fetches car data from `GET /api/admin/cars/[id]`
- Pre-fills `CarForm` component with existing data
- On submit: `PUT /api/admin/cars/[id]`
- On success: redirect to `/admin/dashboard/cars` with toast

### Task 10.8: CarList Component

**File:** `src/components/admin/CarList.tsx`

Displays cars in a responsive table. Receives cars array as prop. Renders thumbnail, title, year, price, action buttons.

### Task 10.9: CarForm Component

**File:** `src/components/admin/CarForm.tsx`

The main car form. Contains:
- Basic fields (title, year, mileage, price, negotiable, badge)
- Main image path input
- Additional images list (add/remove)
- Uses sub-components for complex sections:
  - `CarFormSpecs.tsx` — repeatable specs rows
  - `CarFormTechData.tsx` — repeatable technical data rows
  - `CarFormFeatures.tsx` — feature tag multi-select
  - `CarFormImages.tsx` — additional images management
- Description with `LangTabs` (EN/DE/AR textareas)
- Save/Cancel buttons

### Task 10.10: Car Form Sub-Components

**File:** `src/components/admin/CarFormSpecs.tsx` — Specs sub-form (repeatable rows with icon, value, labelKey)
**File:** `src/components/admin/CarFormImages.tsx` — Images sub-form (add/remove image paths)
**File:** `src/components/admin/CarFormFeatures.tsx` — Features sub-form (multi-select tags)
**File:** `src/components/admin/CarFormTechData.tsx` — Tech data sub-form (repeatable rows)

Each must be a separate file to keep under 600 lines.

### Task 10.11: Admin Services List Page

**File:** `src/app/admin/dashboard/services/page.tsx`

- Fetches `/api/admin/services`
- ServiceList component with icons, titles, descriptions
- Up/down order arrows
- Edit/Delete buttons

### Task 10.12: ServiceList and ServiceForm Components

**File:** `src/components/admin/ServiceList.tsx`

**File:** `src/components/admin/ServiceForm.tsx`

Form fields:
- Icon selector (dropdown of FA icon names)
- Title with LangTabs (EN/DE/AR)
- Description with LangTabs (EN/DE/AR)

### Task 10.13: Admin Services New/Edit Pages

**Files:**
- `src/app/admin/dashboard/services/new/page.tsx`
- `src/app/admin/dashboard/services/[id]/page.tsx`

Same pattern as cars: new page renders ServiceForm empty, edit page pre-fills.

### Task 10.14: Admin Gallery List Page

**File:** `src/app/admin/dashboard/gallery/page.tsx`

- Fetches `/api/admin/gallery`
- GalleryList component showing thumbnails with captions and order numbers
- Up/down order arrows, edit/delete buttons

### Task 10.15: GalleryList and GalleryForm Components

**File:** `src/components/admin/GalleryList.tsx`

**File:** `src/components/admin/GalleryForm.tsx`

Form fields:
- Image path (text input)
- Alt text with LangTabs
- Caption with LangTabs

### Task 10.16: Admin Gallery New/Edit Pages

**Files:**
- `src/app/admin/dashboard/gallery/new/page.tsx`
- `src/app/admin/dashboard/gallery/[id]/page.tsx`

### Task 10.17: Admin Contact Page

**File:** `src/app/admin/dashboard/contact/page.tsx`

Uses `ContactForm` component. Single form, no list.

### Task 10.18: ContactForm Component

**File:** `src/components/admin/ContactForm.tsx`

Fields:
- Phone number (text input)
- WhatsApp number (text input)
- Email (email input)
- Address (textarea)
- Map embed URL (text input)
- Opening hours with LangTabs (EN/DE/AR textareas)
- Instagram URL (url input)
- Save button → `PUT /api/admin/contact`

### Task 10.19: Admin Password Page

**File:** `src/app/admin/dashboard/password/page.tsx`

Uses `PasswordForm` component.

### Task 10.20: PasswordForm Component

**File:** `src/components/admin/PasswordForm.tsx`

Fields:
- Current password
- New password (min 8 chars)
- Confirm new password
- Validation messages for mismatch, too short, wrong current, same as old
- Save button → `PUT /api/admin/password`

### Task 10.21: Build Check

Run: `pnpm build`  
Fix any compilation errors.

---

## Phase 11 — Homepage Integration

### Task 11.1: Update CarsSection.tsx

**File:** `src/components/CarsSection.tsx`

Change:
- Import `useAdminData` from `@/hooks/useAdminData`
- Replace `import { cars } from '@/lib/constants'` with `useAdminData('/api/data/cars', cars)`
- Pass the fetched `cars` array to the existing rendering logic
- The `cars` from import becomes the fallback
- No visual changes, just data source change

### Task 11.2: Update ServicesSection.tsx

**File:** `src/components/ServicesSection.tsx`

Change:
- Import `useAdminData` from `@/hooks/useAdminData`
- Replace `import { services } from '@/lib/constants'` with `useAdminData('/api/data/services', services)`
- When rendering, check if service has `title`/`desc` overrides → use them, else use `t(titleKey)`/`t(descKey)`

### Task 11.3: Update AboutSection.tsx

**File:** `src/components/AboutSection.tsx`

Change:
- Import `useAdminData` from `@/hooks/useAdminData`
- Replace `import { galleryImages } from '@/lib/constants'` with `useAdminData('/api/data/gallery', galleryImages)`
- Gallery images now have i18n `alt` and `caption` → use current language to display the right one

### Task 11.4: Update ContactSection.tsx

**File:** `src/components/ContactSection.tsx`

Change:
- Import `useAdminData` from `@/hooks/useAdminData`
- Create a `defaultContact` object from the existing constants
- Use `useAdminData('/api/data/contact', defaultContact)`
- Replace hardcoded phone, email, address, opening hours with data from the hook
- Replace hardcoded map iframe URL with data from the hook

### Task 11.5: Update Footer.tsx

**File:** `src/components/Footer.tsx`

Change:
- Import `useAdminData` from `@/hooks/useAdminData`
- Create a `defaultContact` object from existing constants
- Use `useAdminData('/api/data/contact', defaultContact)`
- Replace hardcoded WhatsApp number, email, phone, Instagram URL with data from the hook

### Task 11.6: Update WhatsAppButton.tsx

**File:** `src/components/WhatsAppButton.tsx`

Change:
- Import `useAdminData` from `@/hooks/useAdminData`
- Create a `defaultContact` from `WHATSAPP_NUMBER` constant
- Use `useAdminData('/api/data/contact', defaultContact)`
- Replace hardcoded WhatsApp number with `contact.whatsapp`

### Task 11.7: Build Check

Run: `pnpm build`  
Test homepage loads correctly with fallback data (admin not running).

---

## Phase 12 — Dockerfile & Deployment

### Task 12.1: Update Dockerfile

**File:** `Dockerfile`

Replace the entire file with a Node.js server version:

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

WORKDIR /app

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/data ./data

EXPOSE 3000

ENV NODE_ENV=production

CMD ["node", "server.js"]
```

Note: This requires `output: 'standalone'` in next.config.ts instead of removing `output` entirely. Actually, for simplicity with API routes, just remove `output: 'export'` and the default Next.js build will work with `next start`.

Alternative simpler Dockerfile:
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
RUN pnpm install --frozen-lockfile --prod

COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/next.config.ts ./
COPY --from=builder /app/data ./data

EXPOSE 3000

ENV NODE_ENV=production

CMD ["pnpm", "start"]
```

### Task 12.2: Update next.config.ts

**File:** `next.config.ts`

Ensure it looks like:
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

(`output: 'export'` removed, nothing else changed)

### Task 12.3: Update docker-compose.yml

**File:** `docker-compose.yml`

```yaml
services:
  autonova:
    build: .
    ports:
      - "3000:3000"
    volumes:
      - ./data:/app/data
    environment:
      - ADMIN_PASSWORD=zanabili
      - ADMIN_SECRET=change_me_to_a_random_64_char_hex_string
    restart: unless-stopped
```

### Task 12.4: Update deploy.sh

**File:** `deploy.sh`

Update to handle the new server-mode deployment. May need to add environment variable checks.

### Task 12.5: Update .env.example

**File:** `.env.example`

Already has the correct content (ADMIN_PASSWORD and ADMIN_SECRET).

### Task 12.6: Build Check

Run: `pnpm build`  
Verify the project builds as a Node.js server (no export errors).

---

## Phase 13 — Final Verification

### Task 13.1: Full Build Test

Run: `pnpm build`

Fix any errors.

### Task 13.2: Manual Test Checklist

1. Start dev server: `pnpm dev`
2. Visit `http://localhost:3000` — homepage should look identical to before
3. Visit `http://localhost:3000/api/data/cars` — should return JSON
4. Visit `http://localhost:3000/api/data/services` — should return JSON
5. Visit `http://localhost:3000/api/data/gallery` — should return JSON
6. Visit `http://localhost:3000/api/data/contact` — should return JSON
7. Visit `http://localhost:3000/admin` — should redirect to login
8. Login with password "zanabili" — should succeed
9. Visit dashboard — should show stats
10. Add a car — should appear in list
11. Edit a car — changes should save
12. Delete a car — should be removed
13. Add/edit/delete a service
14. Add/edit/delete a gallery image
15. Edit contact info
16. Change password
17. Logout and login with new password
18. Test magic keyword: enter "aaz" as password — should reset and login
19. Test RTL: switch admin language to Arabic — layout should flip
20. Test rate limiting: try 6 wrong passwords — should lock out

### Task 13.3: Update README.md

Update README.md with the new project structure reflecting all admin panel additions. Keep the existing content and add the admin panel section.

---

## File Size Guidelines

When implementing, ensure these approximate limits:

| File/Component | Target Lines |
|---|---|
| `src/lib/admin/auth.ts` | ~150 |
| `src/lib/admin/data-store.ts` | ~80 |
| `src/lib/admin/seed.ts` | ~120 |
| `src/types/index.ts` | ~100 |
| `src/hooks/useAdminData.ts` | ~30 |
| API routes (each) | ~80-150 |
| `AdminLayout.tsx` | ~200 |
| `AdminSidebar.tsx` | ~150 |
| `AdminHeader.tsx` | ~100 |
| `LangTabs.tsx` | ~60 |
| `FormField.tsx` | ~80 |
| `ConfirmDialog.tsx` | ~60 |
| `Toast.tsx` | ~50 |
| `CarList.tsx` | ~150 |
| `CarForm.tsx` | ~350 |
| `CarFormSpecs.tsx` | ~100 |
| `CarFormImages.tsx` | ~100 |
| `CarFormFeatures.tsx` | ~100 |
| `CarFormTechData.tsx` | ~100 |
| `ServiceList.tsx` | ~120 |
| `ServiceForm.tsx` | ~200 |
| `GalleryList.tsx` | ~120 |
| `GalleryForm.tsx` | ~150 |
| `ContactForm.tsx` | ~200 |
| `PasswordForm.tsx` | ~120 |
| Admin pages (each) | ~50-80 |
| CSS partials (each) | ~100-200 |
| Translation files (each) | ~300-400 |

---

## Execution Order Summary

1. Types → Next config → Gitignore → Build check
2. Translation keys (EN, DE, AR) → Build check
3. Auth module → Data store → Seed module → Build check
4. Public data API routes → Build check → Test
5. Auth API route → Build check
6. Admin CRUD API routes → Build check
7. useAdminData hook → Build check
8. Admin CSS files → globals.css update → Build check
9. Admin shared components → Build check
10. Admin pages (login, dashboard, cars, services, gallery, contact, password) → Build check
11. Homepage component integration → Build check → Visual test
12. Dockerfile, docker-compose, deploy script → Build check
13. Final verification → Manual testing → README update

**Total estimated new files:** ~55-65  
**Total estimated modified files:** ~10-12  
**Estimated total effort:** The plan is designed for incremental, step-by-step execution with build checks at every phase.