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
    title: 'Premium Used Cars Inventory in Aurich | AutoNova',
    description: 'Explore our carefully selected inventory of high-quality used cars in Aurich. From hatchbacks to saloons, find your next reliable vehicle at AutoNova.',
    keywords: ['used cars inventory', 'aurich car dealer', 'second hand cars germany', 'ford focus used', 'car showroom aurich'],
    openGraph: {
      title: 'Premium Used Cars Inventory | AutoNova Aurich',
      description: 'Find your perfect car at AutoNova. View our latest arrivals and hot deals on quality used vehicles.',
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
