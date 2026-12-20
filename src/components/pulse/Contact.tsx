import { useState } from 'react';
import Image from 'next/image';
import { EMAIL } from '@/lib/constants';
import { useLanguage } from '@/contexts/LanguageContext';
import { content } from './content';
import { Icon } from './icons';
import Frame from './Frame';
import p from './Pulse.module.css';
import s from './Workshop.module.css';

export default function Contact({book}:{book:()=>void}){
  const {language}=useLanguage();
  const c=content(language);
  const {t,address,titles}=c;
  const [map,allow]=useState(false);
  const destination=encodeURIComponent(address);
  return <section id="contact" tabIndex={-1} className={s.contact}>
    <div>
      <h2 data-reveal="mask"><span>{titles.contact.lead} <em>{titles.contact.accent}</em></span></h2>
      <address><strong><Icon name="pin"/>{t('Adresse','العنوان','Address')}</strong><bdi>{address}</bdi>
        <a href={`https://www.google.com/maps/dir/?api=1&destination=${destination}`}>{t('Route planen','الاتجاهات','Get directions')}<Icon name="arrow"/></a>
      </address>
      <div className={s.hours}><strong><Icon name="clock"/>{t('Öffnungszeiten','أوقات العمل','Opening hours')}</strong>
        <div>{t('Montag – Freitag','الإثنين – الجمعة','Monday – Friday')}<bdi dir="ltr">08:00 – 17:00</bdi></div>
        <div>{t('Samstag','السبت','Saturday')}<span>{t('Nach Vereinbarung','بموعد مسبق','By appointment')}</span></div>
      </div>
      <div className={s.reach}>
        <a className={p.primary} data-magnet href={c.tel}><Icon name="phone"/><bdi dir="ltr">{c.phone}</bdi></a>
        <a className={p.outline} href={c.wa}><Icon name="chat"/>WhatsApp</a>
      </div>
      <div className={s.reach}>
        <a href={`mailto:${EMAIL}`}><Icon name="mail"/><bdi>{EMAIL}</bdi></a>
        <button onClick={book}><Icon name="calendar"/>{c.book}</button>
      </div>
    </div>
    <div>
      <Frame index={0}><Image unoptimized width={900} height={666} src="/gallery/building.jpg" alt="AutoNova Aurich"/></Frame>
      <div className={s.map}>{map?
        <iframe title={address} referrerPolicy="no-referrer" src={`https://www.google.com/maps?q=${destination}&output=embed`}/>:
        <><p>{t('Beim Laden wird Ihre IP-Adresse an Google übermittelt.','عند تحميل الخريطة، يتلقى Google عنوان IP الخاص بك.','Loading the map shares your IP address with Google.')}</p>
          <button onClick={()=>allow(true)}>{t('Google Maps laden','تحميل خرائط Google','Load Google Maps')}<Icon name="arrow"/></button></>}
      </div>
    </div>
  </section>;
}
