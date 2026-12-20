'use client';

import { useState, useEffect } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import styles from './CookieConsent.module.css';
import Script from 'next/script';

function consent() {
  try {
    return localStorage.getItem('autonova-cookie-consent');
  } catch {
    return 'unavailable';
  }
}

export default function CookieConsent() {
  const [visible, setVisible] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const { language } = useLanguage();

  useEffect(() => {
    const timer = setTimeout(() => {
      const saved = consent();
      setAccepted(saved === 'accepted');
      setVisible(saved !== 'accepted' && saved !== 'declined' && saved !== 'unavailable');
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const choose = (choice: 'accepted' | 'declined') => {
    setVisible(false);
    try {
      localStorage.setItem('autonova-cookie-consent-date', new Date().toISOString());
      localStorage.setItem('autonova-cookie-consent', choice);
      setAccepted(choice === 'accepted' && consent() === choice);
    } catch {
      setAccepted(false);
    }
  };

  if (accepted) return <>
    <Script src="https://www.googletagmanager.com/gtag/js?id=AW-17954267162" strategy="lazyOnload" />
    <Script id="google-tag" strategy="lazyOnload">{`
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
      gtag('config', 'AW-17954267162', { send_page_view: true });
    `}</Script>
  </>;
  if (!visible) return null;

  const texts = {
    en: {
      title: 'Cookie Notice',
      message: 'We use cookies to enhance your browsing experience and analyze site traffic. Do you agree to the use of cookies?',
      accept: 'Accept',
      decline: 'Decline',
      privacy: 'Privacy Policy',
    },
    de: {
      title: 'Cookie-Hinweis',
      message: 'Wir verwenden Cookies, um Ihr Surferlebnis zu verbessern und den Website-Traffic zu analysieren. Stimmen Sie der Verwendung von Cookies zu?',
      accept: 'Akzeptieren',
      decline: 'Ablehnen',
      privacy: 'Datenschutzerklärung',
    },
    ar: {
      title: 'إشعار ملفات تعريف الارتباط',
      message: 'نستخدم ملفات تعريف الارتباط لتحسين تجربة التصفح وتحليل حركة الموقع. هل توافق على استخدام ملفات تعريف الارتباط؟',
      accept: 'قبول',
      decline: 'رفض',
      privacy: 'سياسة الخصوصية',
    },
  };

  const langText = texts[language] || texts.en;

  return (
    <div className={styles.banner} style={{ maxHeight: '85svh', overflow: 'auto' }}>
      <div className={styles.content}>
        <div className={styles.icon}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 15v-2h2v2h-2zm0-4V7h2v6h-2z" fill="currentColor"/>
          </svg>
        </div>
        <div className={styles.text}>
          <h3 className={styles.title}>{langText.title}</h3>
          <p className={styles.message}>{langText.message}</p>
        </div>
      </div>
      <div className={styles.actions}>
        <a href="/datenschutz" className={styles.privacyLink}>{langText.privacy}</a>
        <div className={styles.buttons}>
          <button onClick={() => choose('declined')} className={styles.declineBtn}>
            {langText.decline}
          </button>
          <button onClick={() => choose('accepted')} className={styles.acceptBtn}>
            {langText.accept}
          </button>
        </div>
      </div>
    </div>
  );
}
