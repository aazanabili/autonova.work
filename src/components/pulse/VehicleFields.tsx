import { useLanguage } from '@/contexts/LanguageContext';
import SourceBadge from '@/components/SourceBadge';
import { isSourceFallback } from '@/lib/ml-contract';
import type { Car, CarTechnicalData, MultiLingualString } from '@/types';
import { Icon } from './icons';
import { content } from './content';
import s from './Cars.module.css';

type Value=string|MultiLingualString;

export function Field({value,id,compact=false}:{value?:Value;id?:string;compact?:boolean}){
  const {t,m,language}=useLanguage();
  if(id) return <bdi>{t(id)}</bdi>;
  if(!m(value).trim()) return null;
  return <><bdi lang={isSourceFallback(value,language)?'de':undefined}>{m(value)}</bdi>
    <SourceBadge value={value} compact={compact}/></>;
}

function glyph(label=''){
  if(label.includes('fuel')) return 'pump';
  if(label.includes('transmission')) return 'gear';
  if(label.includes('power')) return 'engine';
  if(label.includes('seats')) return 'seat';
  return 'check';
}

export function Rows({items,facts=false}:{items:CarTechnicalData[];facts?:boolean}){
  return <>{items.map((item,i)=><div key={i}>
    <dt>{facts && <Icon name={glyph(item.labelKey)}/>}<Field value={item.label} id={item.labelKey} compact/></dt>
    <dd><Field value={item.value} id={item.valueKey} compact={facts}/></dd>
  </div>)}</>;
}

export function usePopulated(items:CarTechnicalData[]=[]){
  const {m,t}=useLanguage();
  return items.filter(item=>(item.valueKey?t(item.valueKey):m(item.value)).trim());
}

function Facts({car,detail}:{car:Car;detail:boolean}){
  const {t,language}=useLanguage();
  const rows=usePopulated(car.specs).filter(item=>{
    if(car.mileage && /mileage/i.test(item.labelKey??'')) return false;
    return !car.year || item.labelKey!=='cars.registration';
  });
  return <dl className={s.facts}>
    {car.year && <div><dt><Icon name="calendar"/>{content(language).t('Jahr / Erstzulassung','السنة / التسجيل الأول','Year / registration')}</dt><dd><bdi>{car.year}</bdi></dd></div>}
    {car.mileage && <div><dt><Icon name="gauge"/>{t('cars.mileage')}</dt><dd><bdi>{car.mileage}</bdi></dd></div>}
    <Rows items={detail?rows:rows.slice(0,2)} facts/>
  </dl>;
}

export function Summary({car,detail=false}:{car:Car;detail?:boolean}){
  const {t,m}=useLanguage();
  const Title=detail?'h1':'h2';
  return <>
    <Title><bdi className={s.model}>{car.titleKey?t(car.titleKey):m(car.title)}</bdi></Title>
    <div className={s.variant}><Field value={car.badge} id={car.badgeKey}/></div>
    <bdi className={s.price}>{car.price}</bdi>
    {car.negotiable && <span>{t('cars.negotiable')}</span>}
    <Facts car={car} detail={detail}/>
  </>;
}
