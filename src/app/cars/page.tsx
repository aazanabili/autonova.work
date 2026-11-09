import { Metadata, ResolvingMetadata } from 'next';
import dynamic from 'next/dynamic';
import CarsSection from '@/components/CarsSection';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import BackToTopButton from '@/components/BackButton';
import WhatsAppButton from '@/components/WhatsAppButton';
import AnimationInitializer from '@/components/AnimationInitializer';
import { getCars } from '@/lib/cars-db';

type Props = {
  params: { lang?: string };
  searchParams: { [key: string]: string | string[] | undefined };
};

// The car catalogue is admin-mutable: every add/edit/delete in the admin
// panel must be visible on the next request ("immediately", per product
// expectation). An ISR window here served stale inventories, and cached
// copies cannot be reliably purged (see /sitemap.xml), so this route
// renders from disk on every request. The inventory is a handful of small
// JSON files — the cost is negligible.
export const revalidate = 0;

export async function generateMetadata(
  { params, searchParams }: Props,
  parent: ResolvingMetadata
): Promise<Metadata> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://autonova.work';
  return {
    title: 'Gebrauchtwagen in Aurich | AutoNova — Faire Preise & Topauswahl',
    description:
      'Gebrauchtwagen kaufen in Aurich: gepflegte Fahrzeuge, faire Preise und erstklassiger Service bei AutoNova. Jetzt aktuelle Angebote entdecken!',
    keywords: [
      'Gebrauchtwagen Aurich', 'Auto kaufen Aurich', 'Autohaus Aurich',
      'Gebrauchtwagenhändler Ostfriesland', 'KFZ Aurich', 'Gebrauchtfahrzeuge',
      'AutoNova Aurich', 'PKW kaufen Aurich',
    ],
    alternates: {
      canonical: `${baseUrl}/cars`,
    },
    openGraph: {
      title: 'Gebrauchtwagen in Aurich | AutoNova',
      description: 'Aktuelle Gebrauchtwagenauswahl bei AutoNova in Aurich — geprüfte Fahrzeuge, faire Preise.',
      url: `${baseUrl}/cars`,
      siteName: 'AutoNova',
      images: [{ url: '/cars-og.jpg', width: 1200, height: 630, alt: 'Gebrauchtwagen bei AutoNova' }],
      locale: 'de_DE',
      type: 'website',
    },
    robots: {
      index: true,
      follow: true,
    },
  };
}


export default async function CarsPage() {
  const initialCars = getCars();
  
  return (
    <>
      <AnimationInitializer />
      <Navbar />
      <BackToTopButton />
      <main style={{ paddingTop: '80px', minHeight: '100vh' }}>
        <CarsSection initialCars={initialCars} />
      </main>
      <Footer />
      <WhatsAppButton />
    </>
  );
}
