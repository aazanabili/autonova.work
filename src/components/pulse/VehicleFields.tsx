import { useLanguage } from '@/contexts/LanguageContext';
import SourceBadge from '@/components/SourceBadge';
import { isSourceFallback } from '@/lib/ml-contract';
import type { Car, CarTechnicalData, MultiLingualString } from '@/types';
import { Icon } from './icons';
import { content } from './content';
import s from './Cars.module.css';

type Value=string|MultiLingualString;
type Glyph='calendar'|'gauge'|'pump'|'gear'|'engine'|'seat'|'check';

type Tile={icon:Glyph;label?:Value;labelKey?:string;value?:Value;valueKey?:string};

export function Field({value,id,compact=false}:{value?:Value;id?:string;compact?:boolean}){
  const {t,m,language}=useLanguage();
  if(id) return <bdi>{t(id)}</bdi>;
  if(!m(value).trim()) return null;
  return <><bdi lang={isSourceFallback(value,language)?'de':undefined}>{m(value)}</bdi>
    <SourceBadge value={value} compact={compact}/></>;
}

function glyph(label=''):Glyph{
  if(label.includes('fuel')) return 'pump';
  if(label.includes('transmission')) return 'gear';
  if(label.includes('power')) return 'engine';
  if(label.includes('seats')) return 'seat';
  return 'check';
}

/**
 * One row per attribute. `facts` renders the compact 2x2 card cell (icon +
 * stacked label/value); otherwise it is a technical-data row with a dotted
 * leader between the label and the right-aligned value.
 */
export function Rows({items,facts=false}:{items:CarTechnicalData[];facts?:boolean}){
  return <>{items.map((item,i)=><div key={i}>
    <dt>{facts && <Icon name={glyph(item.labelKey)}/>}<Field value={item.label} id={item.labelKey} compact/></dt>
    {!facts && <i className={s.leader} aria-hidden="true"/>}
    <dd><Field value={item.value} id={item.valueKey} compact={facts}/></dd>
  </div>)}</>;
}

export function usePopulated(items:CarTechnicalData[]=[]){
  const {m,t}=useLanguage();
  return items.filter(item=>(item.valueKey?t(item.valueKey):m(item.value)).trim());
}

/** Specs that would only repeat the year and the mileage already shown. */
function useHeadlineSpecs(car:Car){
  return usePopulated(car.specs).filter(item=>{
    if(car.mileage && /mileage/i.test(item.labelKey??'')) return false;
    return !car.year || item.labelKey!=='cars.registration';
  });
}

function Facts({car}:{car:Car}){
  const {t,language}=useLanguage();
  const rows=useHeadlineSpecs(car);
  return <dl className={s.facts}>
    {car.year && <div><dt><Icon name="calendar"/>{content(language).t('Jahr / Erstzulassung','السنة / التسجيل الأول','Year / registration')}</dt><dd><bdi>{car.year}</bdi></dd></div>}
    {car.mileage && <div><dt><Icon name="gauge"/>{t('cars.mileage')}</dt><dd><bdi>{car.mileage}</bdi></dd></div>}
    <Rows items={rows.slice(0,2)} facts/>
  </dl>;
}

/** Showroom card body: exactly four grid rows, so a row of cards aligns. */
export function Summary({car}:{car:Car}){
  const {t,m}=useLanguage();
  return <>
    <h2 className={s.title}><bdi className={s.model}>{car.titleKey?t(car.titleKey):m(car.title)}</bdi></h2>
    <div className={s.variant}><Field value={car.badge} id={car.badgeKey}/></div>
    <div className={s.priceRow}>
      <bdi className={s.price}>{car.price}</bdi>
      {car.negotiable && <span className={s.vb}>{t('cars.negotiable')}</span>}
    </div>
    <Facts car={car}/>
  </>;
}

/** Detail page key facts as raised stat tiles. */
export function StatTiles({car}:{car:Car}){
  const {language}=useLanguage();
  const rows=useHeadlineSpecs(car);
  const tiles:Tile[]=[];
  if(car.year) tiles.push({icon:'calendar',label:content(language).t('Jahr / Erstzulassung','السنة / التسجيل الأول','Year / registration'),value:car.year});
  if(car.mileage) tiles.push({icon:'gauge',labelKey:'cars.mileage',value:car.mileage});
  for(const item of rows) tiles.push({icon:glyph(item.labelKey),...item});
  return <dl className={s.tiles}>
    {tiles.map((tile,i)=><div key={i}>
      <dt><Icon name={tile.icon}/><Field value={tile.label} id={tile.labelKey} compact/></dt>
      <dd><Field value={tile.value} id={tile.valueKey}/></dd>
    </div>)}
  </dl>;
}

/** Detail page title block: eyebrow, Playfair title, variant line, price. */
export function DetailSummary({car}:{car:Car}){
  const {t,m}=useLanguage();
  const brand=m(car.brand).trim();
  return <>
    <p className={s.eyebrow}>{brand && <bdi>{brand}</bdi>}{brand && <span aria-hidden="true">·</span>}<bdi>{car.year}</bdi></p>
    <h1 className={s.detailTitle} data-reveal="mask"><span><bdi>{car.titleKey?t(car.titleKey):m(car.title)}</bdi></span></h1>
    <div className={s.variant}><Field value={car.badge} id={car.badgeKey}/></div>
    <div className={s.priceRow}>
      <bdi className={s.price}>{car.price}</bdi>
      {car.negotiable && <span className={s.vb} title={t('cars.negotiable')}>VB</span>}
    </div>
    <StatTiles car={car}/>
  </>;
}
