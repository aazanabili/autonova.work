import type { Car, CarSpec, MultiLingualString } from '@/types';

export const placeholder='/placeholder-car.svg';

export function vehicleImages(car:Car):string[]{
  const paths=Array.isArray(car.images)?car.images:[];
  const valid=[...paths,car.image].filter(path=>{
    if(typeof path!=='string' || path.length>512) return false;
    const match=/^\/uploads\/cars\/([a-z0-9-]+)\/[\w-]+\.(?:webp|jpe?g|png|avif)$/i.exec(path);
    return match?.[1]===car.id;
  });
  return valid.length?[...new Set(valid)]:[placeholder];
}

export function vehiclePath(id:string){
  return `/cars/${encodeURIComponent(id)}`;
}

export function source(value?:string|MultiLingualString){
  return (typeof value==='string'?value:value?.de || value?.en || '').trim();
}

export function fuel(car:Car){
  return car.specs?.find(item=>/^(?:cars\.(?:tech\.)?)?(?:fuel(?:type)?|kraftstoff(?:art)?|treibstoff)$/i.test(
    item.labelKey || source(item.label)
  ));
}

export function fuelKey(item?:CarSpec){
  return item?.valueKey || source(item?.value);
}

// Keep decimal strings exact for schema.org; convert to minor units only for ordering.
export function extractPrice(value:string):string|undefined{
  if(typeof value!=='string' || value.length>48) return;
  const match=/^(\d{1,15}|\d{1,3}(?:\.\d{3}){1,4})(?:,(\d{1,2}))?\s*(?:€|EUR)?(?:\s+VB)?$/i.exec(value.trim());
  if(!match) return;
  const whole=BigInt(match[1].replaceAll('.',''));
  return `${whole}.${(match[2]??'').padEnd(2,'0')}`;
}

export function mileage(value:string):number|undefined{
  if(typeof value!=='string' || value.length>32) return;
  const match=/^(\d{1,12}|\d{1,3}(?:\.\d{3}){1,3})\s*(?:km)?$/i.exec(value.trim());
  if(match) return Number(match[1].replaceAll('.',''));
}

function sortKey(car:Car,sort:string){
  if(sort==='km') return mileage(car.mileage);
  const price=extractPrice(car.price);
  if(price) return BigInt(price.replace('.',''));
}

function compare(a:Car,b:Car,sort:string){
  const x=sortKey(a,sort);
  const y=sortKey(b,sort);
  if(x===y) return 0;
  if(x===undefined) return 1;
  if(y===undefined) return -1;
  return (x<y?-1:1)*(sort==='desc'?-1:1);
}

export function selectCars(cars:Car[],make:string,type:string,sort:string){
  const matches=cars.filter(car=>(!make || make===source(car.brand)) && (!type || type===fuelKey(fuel(car))));
  if(['asc','desc','km'].includes(sort)) matches.sort((a,b)=>compare(a,b,sort));
  return matches;
}
