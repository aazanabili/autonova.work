/**
 * cars.ts
 * Car inventory data — extracted from constants.ts for clarity.
 */

import { Car } from '@/types';

/**
 * Convert a free-form title into a URL-safe slug.
 *
 *   "Ford Fiesta 1.0 EcoBoost"  -> "ford-fiesta-1-0-ecoboost"
 *   "  BMW X3 — M-Sport! "       -> "bmw-x3-m-sport"
 *   "فورد فوكس"                 -> "ford-fokus"
 *
 * Non-ASCII characters are transliterated via Unicode NFD so accented
 * Latin letters collapse to their ASCII base, and Arabic / Cyrillic / etc.
 * fall back to a best-effort ASCII approximation. Anything that cannot be
 * transliterated is dropped. The result is trimmed of leading/trailing
 * hyphens and collapsed to single hyphens.
 */
export function slugifyTitle(input: string | null | undefined): string {
  if (!input) return '';

  const ascii = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // strip combining marks
    .replace(/[ß]/g, 'ss')
    .replace(/[ø]/g, 'o')
    .replace(/[æ]/g, 'ae')
    .replace(/[œ]/g, 'oe')
    .replace(/[Α-Ωα-ω]/g, (m) => greekMap[m] ?? '')
    .replace(/[\u0600-\u06FF]/g, (m) => arabicMap[m] ?? ''); // Arabic block

  return ascii
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, 80);
}

const greekMap: Record<string, string> = {
  α: 'a', β: 'b', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'h', θ: 'th',
  ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'x', ο: 'o', π: 'p',
  ρ: 'r', σ: 's', τ: 't', υ: 'y', φ: 'f', χ: 'ch', ψ: 'ps', ω: 'o',
};

const arabicMap: Record<string, string> = {
  ا: 'a', أ: 'a', إ: 'i', آ: 'a', ب: 'b', ت: 't', ث: 'th', ج: 'j',
  ح: 'h', خ: 'kh', د: 'd', ذ: 'th', ر: 'r', ز: 'z', س: 's', ش: 'sh',
  ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a', غ: 'gh', ف: 'f', ق: 'q',
  ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w', ي: 'y', ى: 'a',
  ة: 'h', ئ: 'y', ؤ: 'w',
};

/**
 * Pick the best available title string for slug generation.
 * Prefers English, falls back to German, then Arabic.
 */
export function pickTitleForSlug(title: Car['title']): string {
  if (typeof title === 'string') return title;
  return title?.en || title?.de || title?.ar || '';
}

/**
 * Resolve a car's public URL path segment.
 * Prefers the explicit `slug` field, falls back to the legacy `id`
 * (which for seed entries is already a clean slug like "ford-fiesta-ecoboost").
 */
export function getCarSlug(car: Pick<Car, 'id' | 'slug'>): string {
  return car.slug || car.id;
}

export const cars: Car[] = [
  {
    id: 'ford-focus-ecoboost',
    slug: 'ford-focus-ecoboost',
    title: 'Ford Focus 1.0 EcoBoost',
    year: '2017',
    mileage: '97,000 km',
    image: '/cars/auto1/1.avif',
    images: [
      '/cars/auto1/1.avif',
      '/cars/auto1/2.avif',
      '/cars/auto1/3.avif',
      '/cars/auto1/4.avif',
      '/cars/auto1/5.avif',
      '/cars/auto1/6.avif',
      '/cars/auto1/7.avif',
      '/cars/auto1/8.avif',
      '/cars/auto1/9.avif',
      '/cars/auto1/10.avif',
      '/cars/auto1/11.avif',
      '/cars/auto1/12.avif',
      '/cars/auto1/13.avif',
    ],
    negotiable: true,
    specs: [
      { icon: 'fa-gas-pump', valueKey: 'cars.value.gasoline', labelKey: 'cars.fuel' },
      { icon: 'fa-cogs', valueKey: 'cars.value.manual', labelKey: 'cars.transmission' },
      { icon: 'fa-horse', value: '74 kW (101 HP)', labelKey: 'cars.power' },
      { icon: 'fa-road', value: '97,000 km', labelKey: 'cars.mileage' },
      { icon: 'fa-calendar', value: '10/2017', labelKey: 'cars.registration' },
      { icon: 'fa-user', value: '1', labelKey: 'cars.owners' },
    ],
    price: '€7,499',
    technicalData: [
      { labelKey: 'cars.tech.condition', valueKey: 'cars.tech.used_repaired' },
      { labelKey: 'cars.tech.category', valueKey: 'cars.tech.sedan' },
      { labelKey: 'cars.tech.mileage', value: '97,000 km' },
      { labelKey: 'cars.tech.engine', value: '999 cm³' },
      { labelKey: 'cars.tech.power', value: '74 kW (101 PS)' },
      { labelKey: 'cars.tech.drive', valueKey: 'cars.tech.drive_unit' },
      { labelKey: 'cars.fuel', valueKey: 'cars.value.gasoline' },
      { labelKey: 'cars.tech.seats', value: '5' },
      { labelKey: 'cars.tech.doors', value: '4/5' },
      { labelKey: 'cars.transmission', valueKey: 'cars.value.manual' },
      { labelKey: 'cars.tech.emission', value: 'Euro 6' },
      { labelKey: 'cars.registration', value: '10/2017' },
      { labelKey: 'cars.owners', value: '1' },
      { labelKey: 'cars.tech.inspection', value: '04/2028' },
      { labelKey: 'cars.tech.ac', valueKey: 'cars.tech.ac_auto' },
      { labelKey: 'cars.tech.parking', valueKey: 'cars.tech.rear' },
      { labelKey: 'cars.tech.airbags', valueKey: 'cars.tech.airbags_all' },
      { labelKey: 'cars.tech.color', valueKey: 'cars.tech.silver_metallic' },
      { labelKey: 'cars.tech.interior', valueKey: 'cars.tech.fabric_black' },
    ],
    featuresKeys: [
      'feature.abs', 'feature.all-season-tires', 'feature.android-auto', 'feature.apple-carplay', 'feature.armrest',
      'feature.hill-start-assist', 'feature.bluetooth', 'feature.trip-computer', 'feature.cd-player',
      'feature.power-windows', 'feature.power-side-mirrors', 'feature.electric-immobilizer', 'feature.esp',
      'feature.hands-free-system', 'feature.warranty', 'feature.wireless-charging', 'feature.isofix',
      'feature.leather-steering-wheel', 'feature.led-daytime-running-lights', 'feature.alloy-wheels',
      'feature.lumbar-support', 'feature.air-suspension', 'feature.fatigue-warning',
      'feature.multifunction-steering-wheel', 'feature.music-streaming',
      'feature.navigation-system', 'feature.fog-lights', 'feature.emergency-call-system',
      'feature.breakdown-kit', 'feature.radio-dab', 'feature.rain-sensor', 'feature.tire-pressure-monitoring',
      'feature.power-steering', 'feature.voice-control', 'feature.start-stop-system', 'feature.cruise-control',
      'feature.touchscreen', 'feature.traction-control', 'feature.tuner-radio', 'feature.usb',
      'feature.wlan-wifi-hotspot', 'feature.central-locking',
    ],
    descriptionKey: 'cars.ford-focus.description',
  },
  {
    id: 'ford-fiesta-ecoboost',
    slug: 'ford-fiesta-ecoboost',
    title: 'Ford Fiesta 1.0 EcoBoost Automatic',
    year: '2015',
    mileage: '114,788 km',
    image: '/cars/auto2/1.avif',
    images: [
      '/cars/auto2/1.avif',
      '/cars/auto2/2.avif',
      '/cars/auto2/3.avif',
      '/cars/auto2/4.avif',
      '/cars/auto2/5.avif',
      '/cars/auto2/6.avif',
      '/cars/auto2/7.avif',
      '/cars/auto2/8.avif',
      '/cars/auto2/9.avif',
    ],
    negotiable: true,
    specs: [
      { icon: 'fa-gas-pump', valueKey: 'cars.value.gasoline', labelKey: 'cars.fuel' },
      { icon: 'fa-cogs', valueKey: 'cars.value.automatic', labelKey: 'cars.transmission' },
      { icon: 'fa-horse', value: '74 kW (101 HP)', labelKey: 'cars.power' },
      { icon: 'fa-road', value: '114,788 km', labelKey: 'cars.mileage' },
      { icon: 'fa-calendar', value: '07/2015', labelKey: 'cars.registration' },
      { icon: 'fa-user', value: '1', labelKey: 'cars.owners' },
    ],
    price: '€7,800',
    technicalData: [
      { labelKey: 'cars.tech.condition', valueKey: 'cars.tech.used_clean' },
      { labelKey: 'cars.tech.category', valueKey: 'cars.tech.small' },
      { labelKey: 'cars.tech.mileage', value: '114,788 km' },
      { labelKey: 'cars.tech.engine', value: '998 cm³' },
      { labelKey: 'cars.tech.power', value: '74 kW (101 PS)' },
      { labelKey: 'cars.tech.drive', valueKey: 'cars.tech.drive_unit' },
      { labelKey: 'cars.fuel', valueKey: 'cars.value.gasoline' },
      { labelKey: 'cars.tech.seats', value: '5' },
      { labelKey: 'cars.tech.doors', value: '4/5' },
      { labelKey: 'cars.transmission', valueKey: 'cars.value.automatic' },
      { labelKey: 'cars.tech.emission', value: 'Euro 6' },
      { labelKey: 'cars.registration', value: '07/2015' },
      { labelKey: 'cars.owners', value: '1' },
      { labelKey: 'cars.tech.inspection', value: '03/2028' },
      { labelKey: 'cars.tech.ac', valueKey: 'cars.tech.ac_auto' },
      { labelKey: 'cars.tech.parking', valueKey: 'cars.tech.rear' },
      { labelKey: 'cars.tech.airbags', valueKey: 'cars.tech.airbags_front_side' },
      { labelKey: 'cars.tech.color', valueKey: 'cars.tech.white' },
      { labelKey: 'cars.tech.interior', valueKey: 'cars.tech.fabric_black' },
    ],
    featuresKeys: [
      'feature.abs', 'feature.all-season-tires', 'feature.ambient-lighting', 'feature.hill-start-assist',
      'feature.bluetooth', 'feature.trip-computer', 'feature.cd-player', 'feature.power-windows',
      'feature.power-side-mirrors', 'feature.electric-immobilizer', 'feature.esp', 'feature.hands-free-system',
      'feature.warranty', 'feature.speed-limiter', 'feature.auto-dimming-mirror', 'feature.isofix',
      'feature.leather-steering-wheel', 'feature.led-headlights', 'feature.alloy-wheels',
      'feature.light-sensor', 'feature.lumbar-support', 'feature.multifunction-steering-wheel',
      'feature.fog-lights', 'feature.emergency-brake-assist', 'feature.emergency-call-system',
      'feature.particulate-filter', 'feature.rain-sensor', 'feature.tire-pressure-monitoring',
      'feature.keyless-central-locking', 'feature.power-steering', 'feature.voice-control',
      'feature.daytime-running-lights', 'feature.cruise-control', 'feature.traction-control',
      'feature.tuner-radio', 'feature.fold-flat-passenger-seat', 'feature.usb', 'feature.central-locking',
    ],
    descriptionKey: 'cars.ford-fiesta.description',
  },
];
