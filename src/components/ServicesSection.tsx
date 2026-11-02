'use client';

import Image from 'next/image';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faWrench,
  faOilCan,
  faCarCrash,
  faCircleNotch,
  faSnowflake,
  faClipboardCheck,
} from '@fortawesome/free-solid-svg-icons';
import { useLanguage } from '@/hooks/useLanguage';
import { services } from '@/lib/constants';

const iconMap: Record<string, typeof faWrench> = {
  'fa-wrench': faWrench,
  'fa-oil-can': faOilCan,
  'fa-car-crash': faCarCrash,
  'fa-tire': faCircleNotch,
  'fa-snowflake': faSnowflake,
  'fa-clipboard-check': faClipboardCheck,
};

/** One maintenance photo per service, in `services` order. */
const serviceImages = [
  '/images/services/service-diagnostics.webp',
  '/images/services/service-oil.webp',
  '/images/services/service-body.webp',
  '/images/services/service-tires.webp',
  '/images/services/service-ac.webp',
  '/images/services/service-inspection.webp',
];

export default function ServicesSection() {
  const { t } = useLanguage();

  return (
    <section className="section" id="services">
      <div className="container">
        <div className="section-header">
          <h2 className="section-title fade-in">{t('services.title')}</h2>
          <p className="section-subtitle fade-in">{t('services.subtitle')}</p>
        </div>

        <div className="services-grid">
          {services.map((service, idx) => (
            <article key={idx} className="service-card stagger-card">
              <div className="service-card__media">
                <Image
                  src={serviceImages[idx] ?? serviceImages[0]}
                  alt={t(service.titleKey)}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                  className="service-card__img"
                />
              </div>
              <div className="service-card__body">
                <span className="service-icon">
                  <FontAwesomeIcon icon={iconMap[service.icon] || faWrench} />
                </span>
                <h3 className="service-title">{t(service.titleKey)}</h3>
                <p className="service-desc">{t(service.descKey)}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
