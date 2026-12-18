'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { Car, CarSpec } from '@/types';
import { useLanguage } from '@/contexts/LanguageContext';
import { content } from './content';
import { Icon } from './icons';
import { fuel,fuelKey,source,selectCars,vehicleImages,vehiclePath } from './vehicleData';
import { Summary } from './VehicleFields';
import { Photo } from './Gallery';
import Frame from './Frame';
import s from './Cars.module.css';

type Option=[string,string];
function Filter({label,value,options,change}:{label:string;value:string;options:Option[];change:(value:string)=>void}){
  return <label>{label}<select value={value} onChange={event=>{
    const next=event.target.value;
    if(options.some(([id])=>id===next)) change(next);
  }}>{options.map(([id,text])=><option key={id} value={id}>{text}</option>)}</select></label>;
}

function useOptions(cars:Car[]){
  const {m,t}=useLanguage();
  const makes=new Map<string,string>();
  const fuels=new Map<string,string>();
  for(const car of cars){
    const make=source(car.brand);
    if(make) makes.set(make,m(car.brand));
    const spec=fuel(car);
    const key=fuelKey(spec);
    if(key && spec) fuels.set(key,spec.valueKey?t(spec.valueKey):m(spec.value));
  }
  return {makes,fuels};
}

/** Every language variant of a spec, so the accent line never depends on the UI locale. */
function specText(spec?:CarSpec){
  if(!spec) return '';
  const parts=[spec.valueKey ?? ''];
  if(typeof spec.value==='string') parts.push(spec.value);
  else if(spec.value) parts.push(spec.value.de,spec.value.en,spec.value.ar);
  return parts.join(' ');
}

function fuelKind(car:Car){
  const text=specText(fuel(car));
  if(/diesel|ديزل/i.test(text)) return 'diesel';
  if(/benzin|petrol|gasoline|بنزين/i.test(text)) return 'petrol';
  return 'other';
}

export default function Showroom({cars}:{cars:Car[]}){
  const {language,m,t:translate}=useLanguage();
  const c=content(language);
  const {t}=c;
  const [make,setMake]=useState('');
  const [type,setType]=useState('');
  const [sort,setSort]=useState('');
  const {makes,fuels}=useOptions(cars);
  const matches=selectCars(cars,make,type,sort);
  function reset(){
    setMake('');
    setType('');
    setSort('');
  }
  return <div className={s.cars}>
    <Link href="/" className={s.back}><Icon name="arrow"/>{c.home}</Link>
    <h1 data-reveal="mask"><span>{c.titles.cars.lead} <em>{c.titles.cars.accent}</em></span></h1>
    {cars.length===0 ? <p>{t('Derzeit keine Fahrzeuge verfügbar.','لا توجد سيارات متاحة حاليًا.','No vehicles currently available.')} <Link href="/#contact">{c.contact}</Link></p> : <>
      <div className={s.filters}>
        <Filter label={translate('cars.brand')} value={make} change={setMake}
          options={[[ '',t('Alle Marken','كل الماركات','All makes')],...makes]}/>
        <Filter label={t('Kraftstoff','الوقود','Fuel')} value={type} change={setType}
          options={[[ '',t('Alle Kraftstoffe','كل الأنواع','All fuels')],...fuels]}/>
        <Filter label={t('Sortierung','الترتيب','Sort by')} value={sort} change={setSort} options={[
          ['',t('Standard','الافتراضي','Default')],['asc',t('Preis aufsteigend','الأقل سعرًا','Lowest price')],
          ['desc',t('Preis absteigend','الأعلى سعرًا','Highest price')],['km',t('Wenigste Kilometer','الأقل مسافة','Lowest mileage')]
        ]}/>
        <button className={s.reset} onClick={reset}>{t('Zurücksetzen','إعادة ضبط','Reset')}</button>
      </div>
      <p className={s.count} role="status">{matches.length?
        `${t('Treffer','النتائج','Results')}: ${matches.length.toLocaleString(language)}`:
        t('Keine Treffer. Setzen Sie die Filter zurück.','لا توجد نتائج. جرّب إعادة ضبط الفلاتر.','No matches. Try resetting the filters.')}</p>
      <div className={s.fleet}>{matches.map((car,i)=><Link className={s.listing} key={car.id} href={vehiclePath(car.id)}
        prefetch={false} data-fuel={fuelKind(car)} data-reveal="" data-i={i}>
        <Frame variant="card" reveal={false}>
          <Photo src={vehicleImages(car)[0]} alt={car.titleKey?translate(car.titleKey):m(car.title)} eager={i===0}/>
        </Frame>
        <Summary car={car}/>
        <span className={s.more}>{t('Details ansehen','عرض التفاصيل','View details')}<Icon name="arrow"/></span>
      </Link>)}</div>
    </>}
  </div>;
}
