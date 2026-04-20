'use client';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPhone, faEnvelope, faMapMarkerAlt, faClock } from '@fortawesome/free-solid-svg-icons';
import { useLanguage } from '@/hooks/useLanguage';
import { WHATSAPP_NUMBER, EMAIL, ADDRESS, PHONE, obfuscateEmail } from '@/lib/constants';

export default function ContactSection() {
  const { t } = useLanguage();

  const contactItems = [
    {
      icon: faPhone,
      titleKey: 'contact.phone',
      content: <a href={`tel:+${WHATSAPP_NUMBER}`}>{PHONE}</a>,
    },
    {
      icon: faEnvelope,
      titleKey: 'contact.email',
      content: (
        <a
          href={obfuscateEmail(`mailto:${EMAIL}`)}
          dangerouslySetInnerHTML={{ __html: obfuscateEmail(EMAIL) }}
        />
      ),
    },
    {
      icon: faMapMarkerAlt,
      titleKey: 'contact.address',
      content: <p>Leerer Landstraße 105<br />26605 Aurich, Germany</p>,
    },
    {
      icon: faClock,
      titleKey: 'contact.hours',
      content: <p>Mon - Fri: 8:00 - 17:00<br />Sat: By appointment</p>,
    },
  ];

  return (
    <section className="section contact-section" id="contact">
      <div className="container">
        <div className="section-header">
          <h2 className="section-title fade-in">{t('contact.title')}</h2>
          <p className="section-subtitle fade-in">{t('contact.subtitle')}</p>
        </div>

        <div className="contact-grid">
          <div className="contact-info fade-in">
            <h3>{t('contact.info')}</h3>

            {contactItems.map((item, idx) => (
              <div key={idx} className="contact-item">
                <div className="contact-icon">
                  <FontAwesomeIcon icon={item.icon} />
                </div>
                <div className="contact-details">
                  <h4>{t(item.titleKey)}</h4>
                  {item.content}
                </div>
              </div>
            ))}
          </div>

          <div className="map-container fade-in">
            <iframe 
              src="https://maps.google.com/maps?q=Leerer%20Landstra%C3%9Fe%20105,%2026605%20Aurich,%20Germany&t=&z=15&ie=UTF8&iwloc=&output=embed" 
              width="100%" 
              height="100%" 
              style={{ border: 0 }} 
              allowFullScreen 
              loading="lazy" 
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
