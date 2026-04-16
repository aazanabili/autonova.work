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
    title: 'Cars Inventory | AutoNova',
    description: 'Browse our extensive inventory of high-quality cars. Find the perfect vehicle for your needs with AutoNova.',
    openGraph: {
      title: 'Cars Inventory | AutoNova',
      description: 'Find your dream car at AutoNova. Explore our wide selection of premium vehicles.',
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
