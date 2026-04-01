'use client';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { 
  faWrench, 
  faOilCan, 
  faCarCrash, 
  faCircleNotch, 
  faSnowflake, 
  faClipboardCheck 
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
            <div key={idx} className="service-card fade-in">
              <div className="service-icon">
                <FontAwesomeIcon icon={iconMap[service.icon] || faWrench} />
              </div>
              <h3 className="service-title">{t(service.titleKey)}</h3>
              <p className="service-desc">{t(service.descKey)}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
