'use client';

import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import BackButton from '@/components/BackButton';
import { useLanguage } from '@/hooks/useLanguage';

interface LegalPageLayoutProps {
  titleKey: string;
  lastUpdatedKey: string;
  children: React.ReactNode;
}

export default function LegalPageLayout({ titleKey, lastUpdatedKey, children }: LegalPageLayoutProps) {
  const { t, isRTL } = useLanguage();

  return (
    <div className="legal-page" dir={isRTL ? 'rtl' : 'ltr'}>
      <Navbar />
      <BackButton />
      
      <main className="legal-content">
        <div className="container">
          <h1 className="legal-title">{t(titleKey)}</h1>
          <p className="legal-updated">{t(lastUpdatedKey)}</p>
          
          <div className="legal-body">
            {children}
          </div>
        </div>
      </main>
      
      <Footer />
    </div>
  );
}
