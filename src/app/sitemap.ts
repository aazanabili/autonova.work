import { MetadataRoute } from 'next';
import { getCars } from '@/lib/cars-db';

// The sitemap mirrors the car inventory, which the admin panel mutates.
// Without a time-based revalidation this metadata route is prerendered
// ONCE (`initialRevalidateSeconds: false`) and `revalidatePath('/sitemap.xml')`
// does not invalidate metadata-route cache entries — the published sitemap
// then keeps listing deleted cars and old slugs indefinitely. Rendering on
// every request keeps it in lockstep with the inventory.
export const revalidate = 0;

// Trailing-slash canonical policy: `trailingSlash: true` makes every
// slash-less URL 308-redirect, so sitemap entries must match the canonicals
// the pages emit (root normalized to `…/` as well).
const baseUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'https://autonova.work').replace(/\/+$/, '');

// Safe URL builder — returns null if the path is clearly broken
function buildImageUrl(img: string): string | null {
  if (!img) return null;
  // Already absolute
  if (img.startsWith('http://') || img.startsWith('https://')) return img;
  // Must start with / to be a valid root-relative path
  const clean = img.startsWith('/') ? img : `/${img}`;
  return `${baseUrl}${clean}`;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // ─── Static pages ──────────────────────────────────────────────────────────
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/cars/`,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/impressum/`,
      lastModified: new Date('2025-01-01'),
      changeFrequency: 'yearly',
      priority: 0.2,
    },
    {
      url: `${baseUrl}/datenschutz/`,
      lastModified: new Date('2025-01-01'),
      changeFrequency: 'yearly',
      priority: 0.2,
    },
  ];

  // ─── Dynamic car pages ─────────────────────────────────────────────────────
  const cars = getCars();

  const carPages: MetadataRoute.Sitemap = cars.map((car) => {
    // Use real updatedAt from DB, fall back to now for seeded/legacy cars
    const lastModified = car.updatedAt
      ? new Date(car.updatedAt)
      : new Date();

    // Build valid image URLs only — skip empty/malformed strings
    const rawImages = [car.image, ...(car.images || [])].filter(Boolean) as string[];
    const images = rawImages
      .map(buildImageUrl)
      .filter((url): url is string => url !== null);

    return {
      url: `${baseUrl}/cars/${car.id}/`,
      lastModified,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
      images,
    };
  });

  return [...staticPages, ...carPages];
}
