'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useLanguage } from '@/contexts/LanguageContext';
import { content } from './content';
import { Icon } from './icons';
import Booking from './Booking';
import Story from './Story';
import Contact from './Contact';
import Frame from './Frame';
import s from './Workshop.module.css';

export default function Workshop(){
  const {language}=useLanguage();
  const c=content(language);
  const [service,book]=useState<number|null>(null);
  const captions=[
    c.t('Einfahrt','المدخل','Entrance'),c.t('Annahme','الاستقبال','Reception'),
    c.t('Werkstatt','الورشة','Workshop'),c.t('Wartebereich','صالة الانتظار','Waiting area')
  ];
  const number=new Intl.NumberFormat(language,{minimumIntegerDigits:2});
  const title=(pair:{lead:string;accent:string})=>
    <h2 data-reveal="mask"><span>{pair.lead} <em>{pair.accent}</em></span></h2>;
  return <>
    <Story book={book}/>
    <div className={s.workshop}>
      <section id="services" tabIndex={-1} className={s.services}>
        {title(c.titles.offers)}
        <div className={s.grid}>{c.services.map((service,i)=><article key={service.photo}>
          <Frame index={i}><Image unoptimized width={600} height={700} src={service.photo} alt=""/></Frame>
          <div><h3>{service.name}</h3><p>{service.text}</p>
            <button onClick={()=>book(i)}>{c.book}<Icon name="arrow"/></button>
          </div>
        </article>)}</div>
      </section>
      <section id="about" tabIndex={-1} className={s.about}>
        {title(c.titles.about)}
        <p>{c.t('An der Leerer Landstraße in Aurich finden Sie unsere Werkstatt und unseren Fahrzeughandel unter einem Dach. Bringen Sie Ihr Auto zur Annahme und besprechen Sie mit uns, was Ihnen aufgefallen ist.',
          'في شارع ليرر لاندشتراسه في أوريخ تجتمع ورشتنا ومعرض سياراتنا تحت سقف واحد. أخبرنا بما لاحظته في سيارتك عند الاستقبال لنناقش الخطوة التالية.',
          'Our workshop and showroom share a home on Leerer Landstraße in Aurich. Tell us what you’ve noticed about your car at reception and we’ll discuss the next steps.')}</p>
        <div className={s.grid}>{['entrance','registration','workplace','waiting-room'].map((file,i)=><figure key={file}>
          <Frame index={i} caption={<figcaption><b>{number.format(i+1)}</b>{captions[i]}</figcaption>}>
            <Image unoptimized width={600} height={700} src={`/gallery/${file}.jpg`} alt=""/>
          </Frame>
        </figure>)}</div>
      </section>
      <Contact book={()=>book(0)}/>
    </div>
    {service!==null && <Booking initial={service} close={()=>book(null)}/>}
  </>;
}
