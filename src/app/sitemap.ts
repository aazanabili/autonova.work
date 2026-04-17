import { MetadataRoute } from 'next';
import { getCars } from '@/lib/db';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://autonova.work';

  // Static public pages
  const staticPages: MetadataRoute.Sitemap = [
    { url: baseUrl, lastModified: new Date(), changeFrequency: 'weekly', priority: 1.0 },
    { url: `${baseUrl}/cars`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.9 },
    { url: `${baseUrl}/impressum`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.3 },
    { url: `${baseUrl}/datenschutz`, lastModified: new Date(), changeFrequency: 'monthly', priority: 0.3 },
  ];



  // Dynamic car detail pages
  const cars = await getCars();
  const carPages: MetadataRoute.Sitemap = cars.map((car) => {
    // Collect all images (featured image + gallery images)
    const carImages = [car.image, ...(car.images || [])]
      .filter(Boolean)
      .map(img => img.startsWith('http') ? img : `${baseUrl}${img.startsWith('/') ? '' : '/'}${img}`);

    return {
      url: `${baseUrl}/cars/${car.id}`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
      images: carImages,
    };
  });

  return [...staticPages, ...carPages];
}
