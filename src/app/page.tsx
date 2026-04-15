import dynamic from 'next/dynamic';
import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import CarsSection from '@/components/CarsSection';
import AnimationInitializer from '@/components/AnimationInitializer';
import { getCars } from '@/lib/db';

const ParticleCanvas = dynamic(() => import('@/components/ParticleCanvas'));
const ServicesSection = dynamic(() => import('@/components/ServicesSection'));
const AboutSection = dynamic(() => import('@/components/AboutSection'));
const ContactSection = dynamic(() => import('@/components/ContactSection'));
const Footer = dynamic(() => import('@/components/Footer'));
const WhatsAppButton = dynamic(() => import('@/components/WhatsAppButton'));
const BackToTopButton = dynamic(() => import('@/components/BackButton'));

export const revalidate = 900;

export default async function Home() {
  const cars = await getCars();

  return (
    <>
      <AnimationInitializer />
      <ParticleCanvas />
      <Navbar />
      <BackToTopButton />
      <Hero />
      <CarsSection initialCars={cars} />
      <ServicesSection />
      <AboutSection />
      <ContactSection />
      <Footer />
      <WhatsAppButton />
    </>
  );
}
