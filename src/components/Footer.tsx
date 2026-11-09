'use client';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import Link from 'next/link';
import { faCar, faEnvelope, faMapMarkerAlt } from '@fortawesome/free-solid-svg-icons';
import { faWhatsapp, faInstagram } from '@fortawesome/free-brands-svg-icons';
import { useLanguage } from '@/hooks/useLanguage';
import { WHATSAPP_NUMBER, EMAIL, PHONE, obfuscateEmail } from '@/lib/constants';

export default function Footer() {
  const { t } = useLanguage();

  const quickLinks = [
    { href: '/#home', labelKey: 'nav.home' },
    { href: '/cars', labelKey: 'nav.cars' },
    { href: '/#services', labelKey: 'nav.services' },
    { href: '/#about', labelKey: 'nav.about' },
  ];

  const serviceLinks = [
    { href: '/#services', labelKey: 'services.s1.title' },
    { href: '/#services', labelKey: 'services.s2.title' },
    { href: '/#services', labelKey: 'services.s3.title' },
    { href: '/#services', labelKey: 'services.s4.title' },
  ];

  return (
    <footer className="footer">
      <div className="footer-grid">
        <div className="footer-brand">
          <Link href="/" className="logo">
            <FontAwesomeIcon icon={faCar} />
            AUTO<span>NOVA</span>
          </Link>
          <p>{t('footer.desc')}</p>
          <div className="footer-social">
            <a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" aria-label="WhatsApp">
              <FontAwesomeIcon icon={faWhatsapp} />
            </a>
            <a
              href={obfuscateEmail(`mailto:${EMAIL}`)}
              aria-label="Email"
            >
              <FontAwesomeIcon icon={faEnvelope} />
            </a>
            <a href="https://www.instagram.com/auto_nova26603/" target="_blank" aria-label="Instagram">
              <FontAwesomeIcon icon={faInstagram} />
            </a>
            <a href="https://maps.app.goo.gl/8aoCpoBWYFbApukWA" target="_blank" aria-label="Location">
              <FontAwesomeIcon icon={faMapMarkerAlt} />
            </a>
          </div>
        </div>

        <div className="footer-links-section">
          <h4 className="footer-title">{t('footer.quick')}</h4>
          <ul className="footer-links">
            {quickLinks.map((link) => (
              <li key={link.labelKey}>
                <a href={link.href}>{t(link.labelKey)}</a>
              </li>
            ))}
          </ul>
        </div>

        <div className="footer-links-section">
          <h4 className="footer-title">{t('footer.services')}</h4>
          <ul className="footer-links">
            {serviceLinks.map((link) => (
              <li key={link.labelKey}>
                <a href={link.href}>{t(link.labelKey)}</a>
              </li>
            ))}
          </ul>
        </div>

        <div className="footer-links-section">
          <h4 className="footer-title">{t('footer.contact')}</h4>
          <ul className="footer-links">
            <li>{PHONE}</li>
            <li dangerouslySetInnerHTML={{ __html: obfuscateEmail(EMAIL) }} />
            <li>Leerer Landstraße 105</li>
            <li>26605 Aurich</li>
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <p>© 2026 AutoNova. {t('footer.rights')}</p>
        <div className="footer-legal">
          <a href="/impressum">{t('footer.impressum')}</a>
          <a href="/datenschutz">{t('footer.datenschutz')}</a>
        </div>
      </div>
    </footer>
  );
}
