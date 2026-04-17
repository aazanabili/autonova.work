import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCars } from '@/lib/db';
import { Car } from '@/types';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import BackToTopButton from '@/components/BackButton';
import WhatsAppButton from '@/components/WhatsAppButton';
import AnimationInitializer from '@/components/AnimationInitializer';
import CarDetailClient from '@/components/CarDetailClient';
import { ADDRESS } from '@/lib/constants';

export const revalidate = 900;

export async function generateStaticParams() {
  const cars = await getCars();
  return cars.map((car) => ({ id: car.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const cars = await getCars();
  const car = cars.find((c) => c.id === id);

  if (!car) {
    return { title: 'Car Not Found | AutoNova' };
  }

  const title = typeof car.title === 'string' ? car.title : car.title.en;
  const description = car.descriptionKey
    ? `Kaufen Sie ${title} ${car.year} bei AutoNova in Aurich. ${car.mileage}, ${car.price}. Ihr zuverlässiger Partner für Gebrauchtwagen.`
    : `Sichern Sie sich den ${title} ${car.year} bei AutoNova für ${car.price}. Kilometerstand: ${car.mileage}. Besuchen Sie uns in Aurich.`;

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://autonova.work';
  const carUrl = `${baseUrl}/cars/${car.id}`;
  const imageUrl = car.images?.[0]
    ? `${baseUrl}${car.images[0]}`
    : car.image
      ? `${baseUrl}${car.image}`
      : `${baseUrl}/assets/og-default.jpg`;

  return {
    title: `${title} ${car.year} | AutoNova`,
    description,
    alternates: {
      canonical: carUrl,
    },
    openGraph: {
      title: `${title} ${car.year} | AutoNova`,
      description,
      url: carUrl,
      siteName: 'AutoNova',
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
      type: 'website',
      locale: 'de_DE',
    },
    twitter: {
      card: 'summary_large_image',
      title: `${title} ${car.year} | AutoNova`,
      description,
      images: [imageUrl],
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}

export default async function CarDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const cars = await getCars();
  const car = cars.find((c) => c.id === id);

  if (!car) {
    notFound();
  }

  const title = typeof car.title === 'string' ? car.title : car.title.en;
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://autonova.work';
  const carUrl = `${baseUrl}/cars/${car.id}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CarForSale',
    name: title,
    url: carUrl,
    image: car.images || (car.image ? [car.image] : []),
    brand: {
      '@type': 'Brand',
      name: title.split(' ')[0],
    },
    modelDate: car.year,
    mileageFromOdometer: car.mileage
      ? {
          '@type': 'QuantitativeValue',
          value: parseInt(car.mileage.replace(/[^\d]/g, '')),
          unitCode: 'KMT',
        }
      : undefined,
    offers: {
      '@type': 'Offer',
      price: car.price.replace(/[^\d,]/g, '').replace(',', '.'),
      priceCurrency: 'EUR',
      availability: 'https://schema.org/InStock',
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
    description: car.descriptionKey || undefined,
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
    </>
  );
}
