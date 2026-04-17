import { Metadata } from 'next';
import dynamic from 'next/dynamic';
import Navbar from '@/components/Navbar';
import Hero from '@/components/Hero';
import AnimationInitializer from '@/components/AnimationInitializer';

const ParticleCanvas = dynamic(() => import('@/components/ParticleCanvas'));
const ServicesSection = dynamic(() => import('@/components/ServicesSection'));
const AboutSection = dynamic(() => import('@/components/AboutSection'));
const ContactSection = dynamic(() => import('@/components/ContactSection'));
const Footer = dynamic(() => import('@/components/Footer'));
const WhatsAppButton = dynamic(() => import('@/components/WhatsAppButton'));
const BackToTopButton = dynamic(() => import('@/components/BackButton'));

export const metadata: Metadata = {
  title: "AutoNova Aurich | Kfz-Werkstatt, Reifenwechsel & Gebrauchtwagen",
  description: "AutoNova in Aurich: Ihre professionelle Kfz-Werkstatt für Reifenwechsel, Wartung & hochwertige Gebrauchtwagen. Meisterqualität seit Jahren. Jetzt Termin vereinbaren!",
  openGraph: {
    title: "AutoNova Aurich | Kfz-Werkstatt & Gebrauchtwagen",
    description: "Professionelle Kfz-Werkstatt und geprüfte Gebrauchtwagen in Aurich. Ihr Partner für Qualität und Service.",
  }
};

export const revalidate = 900;



export default function Home() {
  return (
    <>
      <AnimationInitializer />
      <ParticleCanvas />
      <Navbar />
      <BackToTopButton />
      <Hero />
      <ServicesSection />
      <AboutSection />
      <ContactSection />
      <Footer />
      <WhatsAppButton />
    </>
  );
}
