/**
 * constants.ts
 *
 * Shared application constants.
 * Car inventory has been moved to src/lib/cars.ts for clarity;
 * it is re-exported here so all existing imports remain unchanged.
 */

import { Service, GalleryImage } from '@/types';

// ── Contact Details ──────────────────────────────────────────
export const WHATSAPP_NUMBER = '491634054094';
export const EMAIL = 'Nova.i@gmx.de';
export const ADDRESS = 'Leerer Landstraße 105, 26605 Aurich, Germany';
export const PHONE = '01634054094';

/**
 * Converts a string to HTML character entities (e.g. "a@b.c" → "&#97;&#64;&#98;&#46;&#99;").
 * Use dangerouslySetInnerHTML with the result to render clickable email links without
 * Cloudflare detecting a plain-text address and injecting its render-blocking email-decode script.
 *
 * Usage:
 *   <a href={obfuscateEmail(`mailto:${EMAIL}`)}
 *      dangerouslySetInnerHTML={{ __html: obfuscateEmail(EMAIL) }} />
 */
export function obfuscateEmail(str: string): string {
  return str
    .split('')
    .map(c => `&#${c.charCodeAt(0)};`)
    .join('');
}

// ── Car Inventory (sourced from cars.ts) ─────────────────────
export { cars } from './cars';

// ── Services ─────────────────────────────────────────────────
export const services: Service[] = [
  { icon: 'fa-wrench',          titleKey: 'services.s1.title', descKey: 'services.s1.desc' },
  { icon: 'fa-oil-can',         titleKey: 'services.s2.title', descKey: 'services.s2.desc' },
  { icon: 'fa-car-crash',       titleKey: 'services.s3.title', descKey: 'services.s3.desc' },
  { icon: 'fa-tire',            titleKey: 'services.s4.title', descKey: 'services.s4.desc' },
  { icon: 'fa-snowflake',       titleKey: 'services.s5.title', descKey: 'services.s5.desc' },
  { icon: 'fa-clipboard-check', titleKey: 'services.s6.title', descKey: 'services.s6.desc' },
];

// ── Gallery Images ────────────────────────────────────────────
export const galleryImages: GalleryImage[] = [
  { src: '/gallery/registration.jpg',  alt: 'AutoNova Registration', caption: 'AutoNova Registration' },
  { src: '/gallery/workplace.jpg',     alt: 'Our Workplace',         caption: 'Our Workplace'         },
  { src: '/gallery/waiting-room.jpg',  alt: 'Waiting Room',          caption: 'Waiting Room'          },
  { src: '/gallery/building.jpg',      alt: 'Our Building',          caption: 'Our Building'          },
  { src: '/gallery/entrance.jpg',      alt: 'Entrance',              caption: 'Entrance'              },
];
