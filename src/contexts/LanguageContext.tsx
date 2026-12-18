'use client';

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { Language } from '@/types';
import { translations } from '@/lib/translations';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  m: (val: string | Record<Language, string> | undefined) => string;
  isRTL: boolean;
  mounted: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>('de');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem('autonova-lang');
        if (saved === 'en' || saved === 'ar' || saved === 'de') setLanguageState(saved);
      } catch {
        setLanguageState('de');
      }
      setMounted(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!mounted) return;

    if (language === 'ar') {
      document.documentElement.setAttribute('dir', 'rtl');
      document.documentElement.setAttribute('lang', 'ar');
    } else {
      document.documentElement.setAttribute('dir', 'ltr');
      document.documentElement.setAttribute('lang', language);
    }
  }, [language, mounted]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem('autonova-lang', lang);
    } catch {
      // Private browsing: retain the choice in this provider only.
      return;
    }
  }, []);

  const t = useCallback((key: string): string => {
    const translation = translations[language];
    const text = Object.hasOwn(translation, key) ? translation[key] : undefined;
    return typeof text === 'string' ? text : key;
  }, [language]);

  const m = useCallback((val: string | Record<Language, string> | undefined): string => {
    if (!val) return '';
    if (typeof val === 'string') return val;
    // Translation contract: an empty slot falls back to the German SOURCE —
    // visibly, behind the "original from the seller" badge (see SourceBadge),
    // never as a silent mirror inside the data.
    return val[language] || val['de'] || val['en'] || '';
  }, [language]);

  const isRTL = language === 'ar';

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, m, isRTL, mounted }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return context;
}
