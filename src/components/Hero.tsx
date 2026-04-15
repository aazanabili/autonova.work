'use client';

import Image from 'next/image';
import { useState, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCar, faCog, faWrench, faCogs } from '@fortawesome/free-solid-svg-icons';
import { faWhatsapp as faWhatsappBrand } from '@fortawesome/free-brands-svg-icons';
import { useLanguage } from '@/hooks/useLanguage';
import { WHATSAPP_NUMBER } from '@/lib/constants';

export default function Hero() {
  const { t } = useLanguage();
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 768px)');
    setIsMobile(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return (
    <section className="hero" id="home">
      <div className="hero-video-container">
        {/* Only load heavy video on desktop */}
        {!isMobile && (
          <video
            className="hero-video"
            autoPlay
            muted
            loop
            playsInline
            preload="none"
          >
            <source src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4" type="video/mp4" />
          </video>
        )}
        <div className="hero-video-poster">
          <Image
            src="https://images.unsplash.com/photo-1486262715615-1c96fd8cfaee?w=1200&q=80"
            alt="AutoNova hero background"
            fill
            priority
            sizes="100vw"
            style={{ objectFit: 'cover' }}
          />
        </div>
        <div className="hero-video-overlay" />
      </div>
      <div className="hero-animated-bg">
        <FontAwesomeIcon icon={faCog} className="hero-floating-element" style={{ color: 'var(--accent-blue)' }} />
        <FontAwesomeIcon icon={faWrench} className="hero-floating-element" style={{ color: 'var(--accent-red)' }} />
        <FontAwesomeIcon icon={faCar} className="hero-floating-element" style={{ color: 'var(--accent-blue)' }} />
        <FontAwesomeIcon icon={faCogs} className="hero-floating-element" style={{ color: 'var(--hover-blue)' }} />
      </div>
      <div className="hero-content">
        <span className="hero-badge">{t('hero.badge')}</span>
        <h1 className="hero-title">
          {t('hero.title1')}<br />
          <span className="highlight">{t('hero.title2')}</span>
        </h1>
        <p className="hero-subtitle">{t('hero.subtitle')}</p>
        <div className="hero-buttons">
          <a href="#cars" className="btn btn-primary">
            <FontAwesomeIcon icon={faCar} />
            <span>{t('hero.btn1')}</span>
          </a>
          <a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp">
            <FontAwesomeIcon icon={faWhatsappBrand} />
            <span>{t('hero.btn2')}</span>
          </a>
        </div>

        <div className="hero-stats">
          <div className="stat-item">
            <h4 className="stat-number">Many</h4>
            <p className="stat-label">{t('hero.stat1')}</p>
          </div>
          <div className="stat-item">
            <h4 className="stat-number">10+</h4>
            <p className="stat-label">{t('hero.stat2')}</p>
          </div>
          <div className="stat-item">
            <h4 className="stat-number">100%</h4>
            <p className="stat-label">{t('hero.stat3')}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
