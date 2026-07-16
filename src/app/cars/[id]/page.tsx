import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCars } from '@/lib/cars-db';
import { Car } from '@/types';
import { getCarSlug } from '@/lib/cars';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import BackToTopButton from '@/components/BackButton';
import WhatsAppButton from '@/components/WhatsAppButton';
import AnimationInitializer from '@/components/AnimationInitializer';
import CarDetailClient from '@/components/CarDetailClient';

export const revalidate = 900;

export async function generateStaticParams() {
  const cars = getCars();
  // Use slug for the URL segment; fall back to id for legacy seed entries
  // that don't have an explicit slug field.
  return cars.map((car) => ({ id: getCarSlug(car) }));
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Find a car by either its slug (preferred) or its legacy id.
 * New cars use slug; old seed cars have slug === id which is already a
 * clean slug, so this works for both.
 */
function findCar(cars: Car[], slugOrId: string): Car | undefined {
  return cars.find((c) => c.slug === slugOrId) ?? cars.find((c) => c.id === slugOrId);
}

function getTitle(car: Car): string {
  return typeof car.title === 'string' ? car.title : car.title.de || car.title.en;
}

/** Extract a numeric price string safe for schema.org ("14990.00") */
function extractPrice(priceStr: string): string | undefined {
  const digits = priceStr.replace(/[^\d,\.]/g, '');
  // Handle German format "14.990,00" → "14990.00"
  const normalized = digits.replace(/\.(?=\d{3})/g, '').replace(',', '.');
  const num = parseFloat(normalized);
  return isNaN(num) ? undefined : num.toFixed(2);
}

/** Find a spec value by its labelKey or label text (case-insensitive) */
function getSpecValue(car: Car, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const spec = car.specs?.find(s =>
      s.labelKey?.toLowerCase().includes(key) ||
      (typeof s.label === 'object' && Object.values(s.label).some(v =>
        v.toLowerCase().includes(key)
      ))
    );
    if (spec) {
      return typeof spec.value === 'string' ? spec.value : undefined;
    }
  }
  return undefined;
}

// ─── Metadata ────────────────────────────────────────────────────────────────

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const cars = getCars();
  const car = findCar(cars, id);

  if (!car) {
    return { title: 'Fahrzeug nicht gefunden' };
  }

  const title = getTitle(car);
  const description =
    `${title} ${car.year} bei AutoNova in Aurich kaufen. ` +
    `Kilometerstand: ${car.mileage}. Preis: ${car.price}. ` +
    `Ihr zuverlässiger Gebrauchtwagenhändler in Ostfriesland.`;

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://autonova.work';
  const carUrl = `${baseUrl}/cars/${getCarSlug(car)}`;
  const imageUrl = car.images?.[0]
    ? `${baseUrl}${car.images[0].startsWith('/') ? '' : '/'}${car.images[0]}`
    : car.image
      ? `${baseUrl}${car.image.startsWith('/') ? '' : '/'}${car.image}`
      : `${baseUrl}/og-image.jpg`;

  return {
    // No suffix here — the root layout's `template: "%s | AutoNova Aurich"`
    // appends the site name automatically. Previously the suffix was added
    // twice (here and by the template), producing
    // "… kaufen | AutoNova Aurich | AutoNova Aurich".
    title: `${title} ${car.year} kaufen`,
    description,
    keywords: [
      title, `${title} kaufen`, `${title} ${car.year}`,
      'Gebrauchtwagen Aurich', 'AutoNova', `Auto kaufen Aurich`,
    ],
    alternates: { canonical: carUrl },
    openGraph: {
      title: `${title} ${car.year} | AutoNova`,
      description,
      url: carUrl,
      siteName: 'AutoNova',
      images: [{ url: imageUrl, width: 1200, height: 630, alt: `${title} ${car.year}` }],
      type: 'website',
      locale: 'de_DE',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} ${car.year} | AutoNova`,
      description,
      images: [imageUrl],
    },
    robots: { index: true, follow: true },
  };
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default async function CarDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cars = getCars();
  const car = findCar(cars, id);

  if (!car) {
    notFound();
  }

  const title = getTitle(car);
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://autonova.work';
  const carUrl = `${baseUrl}/cars/${getCarSlug(car)}`;
  const priceValue = extractPrice(car.price);

  // ─── CarForSale JSON-LD ─────────────────────────────────────────────────
  const carJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Car',
    name: `${title} ${car.year}`,
    url: carUrl,
    image: [
      ...(car.images?.map(img =>
        `${baseUrl}${img.startsWith('/') ? '' : '/'}${img}`
      ) || []),
      ...(car.image && !car.images?.includes(car.image)
        ? [`${baseUrl}${car.image.startsWith('/') ? '' : '/'}${car.image}`]
        : []),
    ].filter(Boolean),
    brand: { '@type': 'Brand', name: title.split(' ')[0] },
    modelDate: car.year,
    ...(car.mileage && {
      mileageFromOdometer: {
        '@type': 'QuantitativeValue',
        value: parseInt(car.mileage.replace(/\D/g, ''), 10),
        unitCode: 'KMT',
      },
    }),
    // Extract fuel, color, transmission from specs if available
    ...(getSpecValue(car, 'fuel', 'kraftstoff', 'treibstoff') && {
      fuelType: getSpecValue(car, 'fuel', 'kraftstoff', 'treibstoff'),
    }),
    ...(getSpecValue(car, 'color', 'farbe') && {
      color: getSpecValue(car, 'color', 'farbe'),
    }),
    ...(getSpecValue(car, 'transmission', 'getriebe', 'schaltung') && {
      vehicleTransmission: getSpecValue(car, 'transmission', 'getriebe', 'schaltung'),
    }),
    offers: {
      '@type': 'Offer',
      ...(priceValue && { price: priceValue }),
      priceCurrency: 'EUR',
      availability: 'https://schema.org/InStock',
      url: carUrl,
      seller: {
        '@type': 'AutoDealer',
        name: 'AutoNova',
        address: {
          '@type': 'PostalAddress',
          streetAddress: 'Leerer Landstraße 105',
          addressLocality: 'Aurich',
          postalCode: '26605',
          addressCountry: 'DE',
        },
      },
    },
  };

  // ─── BreadcrumbList JSON-LD ─────────────────────────────────────────────
  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'AutoNova', item: baseUrl },
      { '@type': 'ListItem', position: 2, name: 'Fahrzeuge', item: `${baseUrl}/cars` },
      { '@type': 'ListItem', position: 3, name: `${title} ${car.year}`, item: carUrl },
    ],
  };

  return (
    <>
      <AnimationInitializer />
      <Navbar />
      <BackToTopButton />
      <main style={{ paddingTop: '80px', minHeight: '100vh' }}>
        <CarDetailClient car={car} />
      </main>
      <Footer />
      <WhatsAppButton />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(carJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
      />
    </>
  );
}
