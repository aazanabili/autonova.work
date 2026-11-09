import { Metadata, ResolvingMetadata } from 'next';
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

// The inventory is a live local store (public/uploads/cars) that several
// write paths update (admin CRUD, sync engine apply). The listing must
// never serve a cached render: a 15-minute ISR window (and any shared cache
// it feeds) is exactly why cars added or edited in the admin panel stayed
// invisible on the frontend. Render from the store on every request.
export const dynamic = 'force-dynamic';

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
