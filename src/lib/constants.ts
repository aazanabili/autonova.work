import { Car, Service, GalleryImage } from '@/types';

export const WHATSAPP_NUMBER = '491634054094';
export const EMAIL = 'Nova.i@gmx.de';
export const ADDRESS = 'Leerer Landstraße 105, 26605 Aurich, Germany';
export const PHONE = '01634054094';

export const cars: Car[] = [
  {
    id: 'bmw-3-series',
    title: 'BMW 3 Series Touring',
    year: '2022',
    mileage: '15,000 km',
    image: 'https://images.unsplash.com/photo-1619767886558-efdc259cde1a?w=600',
    featured: true,
    specs: [
      { icon: 'fa-gas-pump', value: 'Diesel', labelKey: 'cars.fuel' },
      { icon: 'fa-cogs', value: 'Auto', labelKey: 'cars.transmission' },
      { icon: 'fa-horse', value: '190 HP', labelKey: 'cars.power' },
      { icon: 'fa-users', value: '5', labelKey: 'cars.seats' },
    ],
    price: '€38,500',
  },
  {
    id: 'mercedes-c-class',
    title: 'Mercedes-Benz C-Class',
    year: '2023',
    mileage: '8,500 km',
    image: 'https://images.unsplash.com/photo-1619767886558-efdc259cde1a?w=600',
    badgeKey: 'cars.new',
    specs: [
      { icon: 'fa-gas-pump', value: 'Petrol', labelKey: 'cars.fuel' },
      { icon: 'fa-cogs', value: 'Auto', labelKey: 'cars.transmission' },
      { icon: 'fa-horse', value: '204 HP', labelKey: 'cars.power' },
    ],
    price: '€45,900',
  },
  {
    id: 'audi-a4',
    title: 'Audi A4 Avant',
    year: '2021',
    mileage: '32,000 km',
    image: 'https://images.unsplash.com/photo-1619767886558-efdc259cde1a?w=600',
    specs: [
      { icon: 'fa-gas-pump', value: 'Diesel', labelKey: 'cars.fuel' },
      { icon: 'fa-cogs', value: 'Auto', labelKey: 'cars.transmission' },
      { icon: 'fa-horse', value: '163 HP', labelKey: 'cars.power' },
    ],
    price: '€32,500',
  },
  {
    id: 'vw-golf',
    title: 'Volkswagen Golf 8',
    year: '2022',
    mileage: '18,000 km',
    image: 'https://images.unsplash.com/photo-1619767886558-efdc259cde1a?w=600',
    badgeKey: 'cars.hot',
    specs: [
      { icon: 'fa-gas-pump', value: 'Petrol', labelKey: 'cars.fuel' },
      { icon: 'fa-cogs', value: 'Manual', labelKey: 'cars.transmission' },
      { icon: 'fa-horse', value: '130 HP', labelKey: 'cars.power' },
    ],
    price: '€24,900',
  },
];

export const services: Service[] = [
  { icon: 'fa-wrench', titleKey: 'services.s1.title', descKey: 'services.s1.desc' },
  { icon: 'fa-oil-can', titleKey: 'services.s2.title', descKey: 'services.s2.desc' },
  { icon: 'fa-car-crash', titleKey: 'services.s3.title', descKey: 'services.s3.desc' },
  { icon: 'fa-tire', titleKey: 'services.s4.title', descKey: 'services.s4.desc' },
  { icon: 'fa-snowflake', titleKey: 'services.s5.title', descKey: 'services.s5.desc' },
  { icon: 'fa-clipboard-check', titleKey: 'services.s6.title', descKey: 'services.s6.desc' },
];

export const galleryImages: GalleryImage[] = [
  {
    src: 'https://images.unsplash.com/photo-1625047509248-ec889b1e8b8a?w=800&q=80',
    alt: 'AutoNova Registration',
    caption: 'AutoNova Registration',
  },
  {
    src: 'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?w=800&q=80',
    alt: 'Our Workplace',
    caption: 'Our Workplace',
  },
  {
    src: 'https://images.unsplash.com/photo-1580273916550-e3a1e2d0e7b5?w=800&q=80',
    alt: 'Waiting Room',
    caption: 'Waiting Room',
  },
  {
    src: 'https://images.unsplash.com/photo-1487754180454-aa7c6a8c0d1a?w=800&q=80',
    alt: 'Our Building',
    caption: 'Our Building',
  },
  {
    src: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&q=80',
    alt: 'Entrance',
    caption: 'Entrance',
  },
];
