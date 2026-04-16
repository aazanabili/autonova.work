import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import BackToTopButton from '@/components/BackButton';
import WhatsAppButton from '@/components/WhatsAppButton';
import AnimationInitializer from '@/components/AnimationInitializer';

export default function CarNotFound() {
  return (
    <>
      <AnimationInitializer />
      <Navbar />
      <BackToTopButton />
      <main style={{ paddingTop: '80px', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', padding: '2rem' }}>
          <h1 style={{ fontSize: '3rem', fontFamily: 'var(--font-bebas), sans-serif', color: 'var(--accent-blue)', marginBottom: '1rem' }}>404</h1>
          <p style={{ color: 'var(--text-light)', fontSize: '1.2rem', marginBottom: '2rem' }}>This vehicle is no longer available.</p>
          <Link href="/cars" style={{
            background: 'var(--accent-blue)',
            color: 'white',
            padding: '0.85rem 2rem',
            borderRadius: '12px',
            fontWeight: 600,
            textDecoration: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.5rem',
          }}>
            Browse All Cars
          </Link>
        </div>
      </main>
      <Footer />
      <WhatsAppButton />
    </>
  );
}
