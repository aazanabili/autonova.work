'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import type { Car, CarTechnicalData, MultiLingualString } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { content, type PulseGroup } from './content';
import { Icon } from './icons';
import { Field, Rows, DetailSummary, usePopulated } from './VehicleFields';
import { vehicleImages } from './vehicleData';
import Gallery from './Gallery';
import s from './Cars.module.css';
import p from './Pulse.module.css';

type RuleGroup='safety'|'media'|'drive'|'comfort';

// First match wins, so the more specific vocabulary sits in front.
const RULES:Record<RuleGroup,RegExp>={
  safety:/abs|esp|airbag|isofix|wegfahrsperre|notruf|müdigkeits|berganfahr|traktions|reifendruck|pannen|fernlicht|tagfahrlicht|sicherheit|immobilis|emergency|fatigue|hill.?start|traction|tyre.?pressure|tire.?pressure|breakdown|safety|فرملة|أمان|وسادة|إنذار|إطار|طوارئ/i,
  media:/radio|navigat|bluetooth|usb|cd.?player|mp3|sound|audio|lautsprecher|freisprech|streaming|apple|android|carplay|touchscreen|tuner|wlan|wifi|hotspot|dab|بث|راديو|ملاحة|بلوتوث|سماعة|شاشة/i,
  drive:/felgen|reifen|alufelgen|leichtmetall|anhänger|allrad|antrieb|luftfederung|lenkrad|servolenkung|getriebe|schaltgetriebe|start.?stop|alloy|wheel|tyre|tire|tow.?bar|all.?wheel|drive|suspension|steering|gearbox|جنوط|إطارات|مقطورة|قيادة|تعليق|مقود/i,
  comfort:/sitz|heiz|klima|klimatis|leder|armlehne|fenster|spiegel|tempomat|geschwindigkeitsbegrenzer|komfort|ambient|seat|heat|climate|leather|armrest|window|mirror|cruise|comfort|limiter|مقعد|تدفئة|تكييف|جلد|مسند|نافذة|مرآة|سرعة/i
};
const RULE_ORDER:RuleGroup[]=['safety','media','drive','comfort'];
const DISPLAY_ORDER:PulseGroup[]=['safety','media','drive','comfort','other'];

function featureText(value?:string|MultiLingualString){
  if(!value) return '';
  if(typeof value==='string') return value;
  return `${value.de} ${value.en} ${value.ar}`;
}

function groupOf(text:string):PulseGroup{
  for(const group of RULE_ORDER) if(RULES[group].test(text)) return group;
  return 'other';
}

function groupEquipment(items:CarTechnicalData[],t:(key:string)=>string){
  const buckets=new Map<PulseGroup,CarTechnicalData[]>(
    DISPLAY_ORDER.map((group):[PulseGroup,CarTechnicalData[]]=>[group,[]])
  );
  for(const item of items){
    const text=item.valueKey?t(item.valueKey):featureText(item.value);
    buckets.get(groupOf(text))?.push(item);
  }
  return DISPLAY_ORDER.map(group=>[group,buckets.get(group)??[]] as const)
    .filter(([,list])=>list.length>0);
}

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

function Section({n,title,children}:{n:number;title:string;children:ReactNode}){
  const {language}=useLanguage();
  const number=new Intl.NumberFormat(language,{minimumIntegerDigits:2});
  return <section className={s.section}>
    <p className={s.sectionNum}>{number.format(n)}</p>
    <h2 data-reveal="mask"><span>{title}</span></h2>
    {children}
  </section>;
}

function Details({car}:{car:Car}){
  const {t,m,language}=useLanguage();
  const c=content(language);
  const rows=usePopulated([
    {labelKey:'cars.brand',value:car.brand},{labelKey:'cars.model',value:car.model},...(car.technicalData??[])
  ]);
  const equipment=usePopulated(features(car));
  const description=car.descriptionKey || m(car.description).trim();
  if(!rows.length && !equipment.length && !description) return null;
  return <div className={s.sections}>
    {rows.length>0 && <Section n={1} title={t('cars.technicalData')}>
      <dl className={s.specs}><Rows items={rows}/></dl>
    </Section>}
    {equipment.length>0 && <Section n={2} title={t('cars.equipment')}>
      <div className={s.chips}>{groupEquipment(equipment,t).map(([group,items])=>
        <div className={s.chipGroup} key={group}>
          <h3>{c.groups[group]}</h3>
          <ul>{items.map((feature,i)=><li className={s.chip} key={i}>
            <Icon name="check"/><Field value={feature.value} id={feature.valueKey}/>
          </li>)}</ul>
        </div>)}</div>
    </Section>}
    {description && <Section n={3} title={t('cars.description')}>
      <div className={s.description}><p><Field value={car.description} id={car.descriptionKey}/></p></div>
    </Section>}
  </div>;
}

export default function Vehicle({car}:{car:Car}){
  const {t,m,language}=useLanguage();
  const c=content(language);
  const title=car.titleKey?t(car.titleKey):m(car.title);
  const request=c.t(`Hallo AutoNova, ich möchte ${title} Probe fahren. Wann wäre das möglich?`,
    `مرحبًا أوتونوفا، أود تجربة قيادة ${title}. متى يمكنني ذلك؟`,
    `Hello AutoNova, when could I test drive ${title}?`);
  const ask=c.t('Probefahrt anfragen','طلب تجربة قيادة','Request a test drive');
  const whatsapp=`${c.wa}?text=${encodeURIComponent(request)}`;
  return <div className={s.cars}>
    <Link href="/cars" className={s.back}><Icon name="arrow"/>{t('cars.backToInventory')}</Link>
    <div className={s.detail}>
      <Gallery key={car.id} images={vehicleImages(car)} title={title}/>
      <div className={s.summary}>
        <DetailSummary car={car}/>
        <a className={p.primary} data-magnet href={whatsapp}><Icon name="chat"/>{ask}</a>
        <a className={p.outline} href={c.tel}><Icon name="phone"/><bdi dir="ltr">{c.phone}</bdi></a>
        <Share title={title}/>
      </div>
    </div>
    <Details car={car}/>
    <div className={s.stickyBar}>
      <bdi className={s.price}>{car.price}</bdi>
      <a className={p.primary} href={whatsapp}><Icon name="chat"/>{ask}</a>
    </div>
  </div>;
}
