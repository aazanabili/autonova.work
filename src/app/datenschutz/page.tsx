'use client';

import type { Metadata } from 'next';
import LegalPageLayout from '@/components/LegalPageLayout';
import { useLanguage } from '@/hooks/useLanguage';
import { EMAIL, obfuscateEmail } from '@/lib/constants';

export const metadata: Metadata = {
  title: 'Datenschutzerklärung | AutoNova Aurich',
  description: 'Datenschutzerklärung der AutoNova Fahrzeughandel & Fahrzeugservice gemäß DSGVO.',
  robots: {
    index: false,
    follow: false,
  },
};

export default function DatenschutzPage() {
  const { t } = useLanguage();

  return (
    <LegalPageLayout titleKey="datenschutz.title" lastUpdatedKey="datenschutz.lastUpdated">
      <section className="legal-section">
        <h2>{t('datenschutz.intro')}</h2>
        <p>{t('datenschutz.introText')}</p>
      </section>

      <section className="legal-section">
        <h2>1. {t('datenschutz.controller')}</h2>
        <p><strong>AutoNova Fahrzeughandel & Fahrzeugservice</strong></p>
        <p>Jamal Kurd</p>
        <p>Leerer Landstraße 105, 26605 Aurich</p>
        <p>{t('datenschutz.email')}: <span dangerouslySetInnerHTML={{ __html: obfuscateEmail(EMAIL) }} /></p>
      </section>

      <section className="legal-section">
        <h2>2. {t('datenschutz.collection')}</h2>
        <h3>2.1 {t('datenschutz.contactData')}</h3>
        <p>{t('datenschutz.contactDataText')}</p>
        
        <h3>2.2 {t('datenschutz.whatsapp')}</h3>
        <p>{t('datenschutz.whatsappText')}</p>
      </section>

      <section className="legal-section">
        <h2>3. {t('datenschutz.purpose')}</h2>
        <p>{t('datenschutz.purposeText')}</p>
        <ul>
          <li>{t('datenschutz.purpose1')}</li>
          <li>{t('datenschutz.purpose2')}</li>
          <li>{t('datenschutz.purpose3')}</li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>4. {t('datenschutz.legalBasis')}</h2>
        <p>{t('datenschutz.legalBasisText')}</p>
        <ul>
          <li><strong>Art. 6 Abs. 1 lit. a DSGVO:</strong> {t('datenschutz.basisA')}</li>
          <li><strong>Art. 6 Abs. 1 lit. b DSGVO:</strong> {t('datenschutz.basisB')}</li>
          <li><strong>Art. 6 Abs. 1 lit. f DSGVO:</strong> {t('datenschutz.basisF')}</li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>5. {t('datenschutz.storage')}</h2>
        <p>{t('datenschutz.storageText')}</p>
      </section>

      <section className="legal-section">
        <h2>6. {t('datenschutz.rights')}</h2>
        <p>{t('datenschutz.rightsText')}</p>
        <ul>
          <li><strong>{t('datenschutz.rightAccess')}</strong> (Art. 15 DSGVO)</li>
          <li><strong>{t('datenschutz.rightRectification')}</strong> (Art. 16 DSGVO)</li>
          <li><strong>{t('datenschutz.rightErasure')}</strong> (Art. 17 DSGVO)</li>
          <li><strong>{t('datenschutz.rightRestriction')}</strong> (Art. 18 DSGVO)</li>
          <li><strong>{t('datenschutz.rightPortability')}</strong> (Art. 20 DSGVO)</li>
          <li><strong>{t('datenschutz.rightObject')}</strong> (Art. 21 DSGVO)</li>
        </ul>
      </section>

      <section className="legal-section">
        <h2>7. {t('datenschutz.cookies')}</h2>
        <p>{t('datenschutz.cookiesText')}</p>
      </section>

      <section className="legal-section">
        <h2>8. {t('datenschutz.thirdParty')}</h2>
        <h3>8.1 WhatsApp</h3>
        <p>{t('datenschutz.whatsappPrivacy')}</p>
        
        <h3>8.2 Google Fonts</h3>
        <p>{t('datenschutz.googleFonts')}</p>
      </section>

      <section className="legal-section">
        <h2>9. {t('datenschutz.complaint')}</h2>
        <p>{t('datenschutz.complaintText')}</p>
        <p>
          {t('datenschutz.supervisoryAuthority')}<br />
          Landesbeauftragte für den Datenschutz Niedersachsen<br />
          Postfach 221, 30002 Hannover<br />
          <a href="https://www.lfd.niedersachsen.de" target="_blank" rel="noopener noreferrer">www.lfd.niedersachsen.de</a>
        </p>
      </section>
    </LegalPageLayout>
  );
}
