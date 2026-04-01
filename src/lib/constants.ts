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
    src: 'https://lh3.googleusercontent.com/sitesv/APaQ0STfi8OFjxz2RyM6VIUmCPYXZBrO4az97-hbz4XG-RC3zixKna4TjAn7f7EXnTtlr3uL3TXvnYJcSrxShXo448n7dScghMEUC3h8fAWnw8Ecnojzz97OsxmzyhSJBkkBZiVTBZFldj5Ex6IaBarcLhlqY9TVMbuKYa0yNvXjL6LfpllDYK8yhd8vLWGoFOig4WF9zNfzm56j62ESMhBNQjCLP5SgDVwWfwk1=w1280',
    alt: 'AutoNova Registration',
    caption: 'AutoNova Registration',
  },
  {
    src: 'https://lh3.googleusercontent.com/sitesv/APaQ0SQpWo_pTM2SP1VH0dXqsJG7-pv6XWvCKeWLFjr59NutE5DNjwCik7g1-RqNCUR8L6YYluXdnvqewhXDCuBeDHIkChhFTX_zeJv5r5a4CoWie-qCoo3a9YOB7DLWjWdVU9HJUR1pWzO41_7KLlkdNkoOQoFY_T777KjnWCXWAWLPx9ph3DoeYAuUlu6QJA4Yctv_hTh4aaTO41eGuyJeiWWUcZRvaUCR7_t4QcM=w1280',
    alt: 'Our Workplace',
    caption: 'Our Workplace',
  },
  {
    src: 'https://lh3.googleusercontent.com/sitesv/APaQ0SQqEDf7yxQsIeB2RhsENqDzLPTKKOk0rMklb2v-EPB5a4MB7qfybe6gRZtbcdZNgUW4ieEWIxyEhzYjarVNzG9F438YhGFcQ9jvhpetvqdBinxRNMsMoDaVFZIRF04yMQZP27HtHK9oTi69DRooQneFkoKa93-Yp906cI5gT8kVoa1VajxyNqtnQdySvfAlMhw4E4Ygx11Qgp_VcuJ1_InZzwSXzdAkj0XM=w1280',
    alt: 'Waiting Room',
    caption: 'Waiting Room',
  },
  {
    src: 'https://lh3.googleusercontent.com/sitesv/APaQ0STca3FOPvNfiVpQ08QiwcgDdDpmdUDeR-oLNI5JTRf4jdrbSzsDL2rIZrroIRgDAnOQ6zZTacWvilAlSU33wzwKD2SlKgruIkIt276ROZQls4X7PE0hkVAk6_q3XDMZZ0Na9iyzuYewPUDpIEF1bfznMWP4uMpAKvF83swvU75NSx_BlZ_eS074aypvGplcxlQdEmr7r9GrlLeKx0wSgEaQkqjWNxnJdK0e=w1280',
    alt: 'Our Building',
    caption: 'Our Building',
  },
  {
    src: 'https://image2url.com/r2/default/images/1775038012033-5a0f5563-e3be-48f8-b497-1d19ff422b14.jpg',
    alt: 'Entrance',
    caption: 'Entrance',
  },
];
