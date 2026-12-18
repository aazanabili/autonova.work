'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { Car } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { content } from './content';
import { Icon } from './icons';
import { Field, Rows, Summary, usePopulated } from './VehicleFields';
import { vehicleImages } from './vehicleData';
import Gallery from './Gallery';
import s from './Cars.module.css';
import p from './Pulse.module.css';

function Share({title}:{title:string}){
  const {language}=useLanguage();
  const {t}=content(language);
  const [url,setUrl]=useState('');
  async function share(){
    const link=window.location.href;
    if(!navigator.share) return setUrl(link);
    try {
      await navigator.share({title,url:link});
    } catch(error){
      if(error instanceof DOMException && error.name==='AbortError') return;
      setUrl(link);
    }
  }
  return <>
    <button onClick={share}>{t('Teilen','مشاركة','Share')}<Icon name="arrow"/></button>
    {url && <p role="status">{t('Link kopieren','انسخ الرابط','Copy link')}: <bdi>{url}</bdi></p>}
  </>;
}

function features(car:Car){
  if(car.features?.length) return car.features.map(value=>({value}));
  return car.featuresKeys?.map(valueKey=>({valueKey}));
}

function Details({car}:{car:Car}){
  const {t,m}=useLanguage();
  const rows=usePopulated([
    {labelKey:'cars.brand',value:car.brand},{labelKey:'cars.model',value:car.model},...(car.technicalData??[])
  ]);
  const equipment=usePopulated(features(car));
  const description=car.descriptionKey || m(car.description).trim();
  if(!rows.length && !equipment.length && !description) return null;
  return <div className={s.equipment}>
    {rows.length>0 && <div><h2>{t('cars.technicalData')}</h2><dl><Rows items={rows}/></dl></div>}
    {equipment.length>0 && <div><h2>{t('cars.equipment')}</h2>
      <ul>{equipment.map((feature,i)=><li className={s.group} key={i}>
        <span><Icon name="check"/><Field value={feature.value} id={feature.valueKey}/></span>
      </li>)}</ul>
    </div>}
    {description && <div className={s.description}><h2>{t('cars.description')}</h2>
      <p><Field value={car.description} id={car.descriptionKey}/></p></div>}
  </div>;
}

export default function Vehicle({car}:{car:Car}){
  const {t,m,language}=useLanguage();
  const c=content(language);
  const title=car.titleKey?t(car.titleKey):m(car.title);
  const request=c.t(`Hallo AutoNova, ich möchte ${title} Probe fahren. Wann wäre das möglich?`,
    `مرحبًا أوتونوفا، أود تجربة قيادة ${title}. متى يمكنني ذلك؟`,
    `Hello AutoNova, when could I test drive ${title}?`);
  return <div className={s.cars}>
    <Link href="/cars" className={s.back}><Icon name="arrow"/>{t('cars.backToInventory')}</Link>
    <div className={s.detail}>
      <Gallery key={car.id} images={vehicleImages(car)} title={title}/>
      <div className={s.summary}>
        <Summary car={car} detail/>
        <a className={p.primary} href={`${c.wa}?text=${encodeURIComponent(request)}`}>
          <Icon name="chat"/>{c.t('Probefahrt anfragen','طلب تجربة قيادة','Request a test drive')}
        </a>
        <a className={p.outline} href={c.tel}><Icon name="phone"/><bdi dir="ltr">{c.phone}</bdi></a>
        <Share title={title}/>
      </div>
    </div>
    <Details car={car}/>
  </div>;
}
