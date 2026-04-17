import { Metadata, ResolvingMetadata } from 'next';
import dynamic from 'next/dynamic';
import CarsSection from '@/components/CarsSection';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import BackToTopButton from '@/components/BackButton';
import WhatsAppButton from '@/components/WhatsAppButton';
import AnimationInitializer from '@/components/AnimationInitializer';
import { getCars } from '@/lib/db';

type Props = {
  params: { lang?: string };
  searchParams: { [key: string]: string | string[] | undefined };
};

export const revalidate = 900;

export async function generateMetadata(
  { params, searchParams }: Props,
  parent: ResolvingMetadata
): Promise<Metadata> {
  return {
    title: 'Gebrauchtwagen in Aurich | Ihr Partner für Qualität - AutoNova',
    description: 'Entdecken Sie unsere Auswahl an erstklassigen Gebrauchtwagen in Aurich. Geprüfte Fahrzeuge, faire Preise und erstklassiger Service bei AutoNova.',
    keywords: ['Gebrauchtwagen Aurich', 'Auto kaufen Aurich', 'second hand cars germany', 'Gebrauchtwagenhändler', 'Autohaus Aurich'],
    openGraph: {
      title: 'Premium Gebrauchtwagen in Aurich | AutoNova',
      description: 'Finden Sie Ihr perfektes Auto bei AutoNova. Aktuelle Angebote und Top-Deals für geprüfte Gebrauchtwagen.',
      images: ['/cars-og.jpg'],
    },
  };
}


export default async function CarsPage() {
  const initialCars = await getCars();
  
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
