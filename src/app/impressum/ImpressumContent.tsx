'use client';

import LegalPageLayout from '@/components/LegalPageLayout';
import { useLanguage } from '@/hooks/useLanguage';
import { EMAIL, ADDRESS, PHONE, obfuscateEmail } from '@/lib/constants';

export default function ImpressumContent() {
  const { t } = useLanguage();

  return (
    <LegalPageLayout titleKey="impressum.title" lastUpdatedKey="impressum.lastUpdated">
      <section className="legal-section">
        <h2>{t('impressum.companyInfo')}</h2>
        <p><strong>AutoNova Fahrzeughandel &amp; Fahrzeugservice</strong></p>
        <p>{t('impressum.owner')}: Jamal Kurd</p>
        <p>{ADDRESS}</p>
      </section>

      <section className="legal-section">
        <h2>{t('impressum.contact')}</h2>
        <p>{t('impressum.phone')}: {PHONE}</p>
        <p>{t('impressum.email')}: <span dangerouslySetInnerHTML={{ __html: obfuscateEmail(EMAIL) }} /></p>
      </section>

      <section className="legal-section">
        <h2>{t('impressum.businessInfo')}</h2>
        <p>{t('impressum.registerCourt')}: [Amtsgericht Aurich]</p>
        <p>{t('impressum.registerNumber')}: [Handelsregisternummer]</p>
        <p>{t('impressum.vatId')}: [USt-IdNr. gemäß § 27a UStG]</p>
      </section>

      <section className="legal-section">
        <h2>{t('impressum.responsible')}</h2>
        <p>{t('impressum.responsiblePerson')}: Jamal Kurd</p>
        <p>{ADDRESS}</p>
      </section>

      <section className="legal-section">
        <h2>{t('impressum.dispute')}</h2>
        <p>{t('impressum.disputeText')}</p>
        <p>{t('impressum.disputePlatform')}: <a href="https://ec.europa.eu/consumers/odr/" target="_blank" rel="noopener noreferrer">ec.europa.eu/consumers/odr/</a></p>
      </section>

      <section className="legal-section">
        <h2>{t('impressum.liability')}</h2>
        <h3>{t('impressum.contentLiability')}</h3>
        <p>{t('impressum.contentLiabilityText')}</p>

        <h3>{t('impressum.linksLiability')}</h3>
        <p>{t('impressum.linksLiabilityText')}</p>
      </section>

      <section className="legal-section">
        <h2>{t('impressum.copyright')}</h2>
        <p>{t('impressum.copyrightText')}</p>
      </section>
    </LegalPageLayout>
  );
}
