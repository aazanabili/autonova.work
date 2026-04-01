'use client';

import { useState, useEffect, useCallback } from 'react';
import { Language, Translation } from '@/types';
import { translations } from '@/lib/translations';

export function useLanguage() {
  const [language, setLanguageState] = useState<Language>('en');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const savedLang = localStorage.getItem('autonova-lang') as Language | null;
    if (savedLang && ['en', 'de', 'ar'].includes(savedLang)) {
      setLanguageState(savedLang);
    }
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
    localStorage.setItem('autonova-lang', language);
  }, [language, mounted]);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
  }, []);

  const t = useCallback((key: string): string => {
    const translation = translations[language];
    return (translation[key] as string) || key;
  }, [language]);

  const isRTL = language === 'ar';

  return { language, setLanguage, t, isRTL, mounted };
}
