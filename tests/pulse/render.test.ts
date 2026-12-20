import { createElement as h, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test } from 'vitest';
import { LanguageProvider } from '@/contexts/LanguageContext';
import Showroom from '@/components/pulse/Showroom';
import Vehicle from '@/components/pulse/Vehicle';
import { toSafeJsonLd } from '@/lib/safe-json-ld';
import type { Car } from '@/types';

const render=(children:ReactNode)=>renderToStaticMarkup(h(LanguageProvider,{children}));
const title='</script><script>QA()</script>&redirect=bad';
const car:Car={id:'fixture',title,description:title,year:'2018',mileage:'44.500 km',
  price:'9.000 €',image:'https://example.invalid/image.jpg',specs:[]};

test('empty German inventory still has contact and no fabricated results',()=>{
  const html=render(h(Showroom,{cars:[]}));
  expect(html).toContain('keine Fahrzeuge');
  expect(html).toContain('/#contact');
  expect(html).not.toContain('href="/cars/');
});

test('seller text is inert in listings, details, JSON-LD and WhatsApp query',()=>{
  for(const html of [render(h(Showroom,{cars:[car]})),render(h(Vehicle,{car}))]){
    expect(html).toContain('&lt;/script&gt;');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('example.invalid');
    expect(html).toContain('/placeholder-car.svg');
    expect(html).toContain('9.000 €');
  }
  expect(render(h(Vehicle,{car}))).toContain(encodeURIComponent(title));
  const json=toSafeJsonLd({name:title});
  expect(json).not.toContain('</script>');
  expect(JSON.parse(json).name).toBe(title);
});
