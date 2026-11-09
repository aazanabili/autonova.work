'use client';

import { Fragment, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCar, faCog, faWrench, faCogs, faChevronDown } from '@fortawesome/free-solid-svg-icons';
import { faWhatsapp as faWhatsappBrand } from '@fortawesome/free-brands-svg-icons';
import { useLanguage } from '@/hooks/useLanguage';
import { WHATSAPP_NUMBER } from '@/lib/constants';
import MaintenanceScene from './MaintenanceScene';

/** Split text into word spans so GSAP can reveal them one by one. */
function splitWords(text: string, keyPrefix: string) {
  return text.split(' ').map((word, i) => (
    <Fragment key={`${keyPrefix}-${i}`}>
      <span className="hero-word">{word}</span>{' '}
    </Fragment>
  ));
}

const MOBILE_QUERY = '(max-width: 768px)';

function subscribeToMobile(callback: () => void): () => void {
  const mq = window.matchMedia(MOBILE_QUERY);
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}

function readMobile(): boolean {
  return window.matchMedia(MOBILE_QUERY).matches;
}

const getServerMobile = (): boolean => false;

export default function Hero() {
  const { t } = useLanguage();
  // External-store sync (matchMedia) instead of setState inside an effect.
  const isMobile = useSyncExternalStore(subscribeToMobile, readMobile, getServerMobile);

  return (
    <section className="hero" id="home">
      <div className="hero-animated-bg">
        {!isMobile && (
          <>
            <FontAwesomeIcon icon={faCog} className="hero-floating-element" style={{ color: 'var(--accent-blue)' }} />
            <FontAwesomeIcon icon={faWrench} className="hero-floating-element" style={{ color: 'var(--accent-red)' }} />
            <FontAwesomeIcon icon={faCar} className="hero-floating-element" style={{ color: 'var(--accent-blue)' }} />
            <FontAwesomeIcon icon={faCogs} className="hero-floating-element" style={{ color: 'var(--hover-blue)' }} />
          </>
        )}
      </div>

      <div className="hero-inner">
        <div className="hero-content">
          <span className="hero-badge">
            <span className="hero-badge__dot" />
            {t('hero.badge')}
          </span>
          <h1 className="hero-title">
            {splitWords(t('hero.title1'), 't1')}
            <br />
            <span className="highlight">{splitWords(t('hero.title2'), 't2')}</span>
          </h1>
          <p className="hero-subtitle">{t('hero.subtitle')}</p>
          <div className="hero-buttons">
            <Link href="/cars" className="btn btn-primary">
              <FontAwesomeIcon icon={faCar} />
              <span>{t('hero.btn1')}</span>
            </Link>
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

        <div className="hero-visual">
          <MaintenanceScene />
        </div>
      </div>

      <a href="#services" className="hero-scroll" aria-label="Scroll to services">
        <span className="hero-scroll__mouse">
          <span className="hero-scroll__wheel" />
        </span>
        <FontAwesomeIcon icon={faChevronDown} className="hero-scroll__arrow" />
      </a>
    </section>
  );
}
