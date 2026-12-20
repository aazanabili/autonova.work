import { expect, test } from 'vitest';
import type { Car } from '@/types';
import { extractPrice, mileage, selectCars, vehicleImages, vehiclePath } from '@/components/pulse/vehicleData';

const car: Car = {
  id:'test-1', title:'Test', brand:'A', year:'2020', mileage:'125.000 km',
  image:'/uploads/cars/test-1/a.webp', price:'999.999.999.999.999,99 €',
  specs:[{icon:'fuel',labelKey:'cars.fuel',value:'Diesel'}],
};

test('only unique local photos from this vehicle are gallery candidates',()=>{
  const invalid=['https://example.invalid/a.jpg','//example.invalid/a.jpg','/uploads/cars/other/a.jpg',
    ...['../a.jpg','%2e%2e/a.jpg','a.svg','a.jpg?x','a.png#x'].map(name=>'/uploads/cars/test-1/'+name)];
  expect(vehicleImages({...car,images:[...invalid,car.image]})).toEqual([car.image]);
  expect(vehicleImages({...car,images:invalid,image:''})).toEqual(['/placeholder-car.svg']);
  expect(vehiclePath('x/y ?#')).toBe('/cars/x%2Fy%20%3F%23');
});

test('German prices retain cents and reject ambiguous data',()=>{
  expect(extractPrice('14.990,5 € VB')).toBe('14990.50');
  expect(extractPrice(car.price)).toBe('999999999999999.99');
  for(const price of ['Preis auf Anfrage','-123 €','1,234','12.34.500','100 € 200 €'])
    expect(extractPrice(price)).toBeUndefined();
  expect(mileage('1.234 km')).toBe(1234);
  expect(mileage('100-200')).toBeUndefined();
});

test('combined filter, no matches, stable source order and exact sorting with unknowns last',()=>{
  const cheaper={...car,id:'b',price:'999.999.999.999.999,98 €',mileage:'9 km',brand:'B'};
  const unknown={...car,id:'c',price:'VB',mileage:'?',specs:[]};
  const cars=[unknown,car,cheaper];
  expect(selectCars(cars,'A','Diesel','')).toEqual([car]);
  expect(selectCars(cars,'B','Benzin','')).toEqual([]);
  expect(selectCars(cars,'','','asc')).toEqual([cheaper,car,unknown]);
  expect(selectCars(cars,'','','desc')).toEqual([car,cheaper,unknown]);
  expect(selectCars(cars,'','','km')).toEqual([cheaper,car,unknown]);
  expect(cars).toEqual([unknown,car,cheaper]);
});
