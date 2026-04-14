'use client';

import Navbar from '@/components/Navbar';
import ParticleCanvas from '@/components/ParticleCanvas';
import Hero from '@/components/Hero';
import CarsSection from '@/components/CarsSection';
import ServicesSection from '@/components/ServicesSection';
import AboutSection from '@/components/AboutSection';
import ContactSection from '@/components/ContactSection';
import Footer from '@/components/Footer';
import WhatsAppButton from '@/components/WhatsAppButton';
import BackToTopButton from '@/components/BackButton';
import { useAnimations } from '@/hooks/useAnimations';

export default function Home() {
  useAnimations();

  return (
    <>
      <ParticleCanvas />
      <Navbar />
      <BackToTopButton />
      <Hero />
      <CarsSection />
      <ServicesSection />
      <AboutSection />
      <ContactSection />
      <Footer />
      <WhatsAppButton />
    </>
  );
}
