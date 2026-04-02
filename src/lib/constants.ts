import { Car, Service, GalleryImage } from '@/types';

export const WHATSAPP_NUMBER = '491634054094';
export const EMAIL = 'Nova.i@gmx.de';
export const ADDRESS = 'Leerer Landstraße 105, 26605 Aurich, Germany';
export const PHONE = '01634054094';

export const cars: Car[] = [
  {
    id: 'ford-focus-ecoboost',
    title: 'Ford Focus 1.0 EcoBoost',
    year: '2017',
    mileage: '97,000 km',
    image: '/cars/auto1/1.avif',
    images: [
      '/cars/auto1/1.avif',
      '/cars/auto1/2.avif',
      '/cars/auto1/3.avif',
      '/cars/auto1/4.avif',
      '/cars/auto1/5.avif',
      '/cars/auto1/6.avif',
      '/cars/auto1/7.avif',
      '/cars/auto1/8.avif',
      '/cars/auto1/9.avif',
      '/cars/auto1/10.avif',
      '/cars/auto1/11.avif',
      '/cars/auto1/12.avif',
      '/cars/auto1/13.avif',
    ],
    featured: true,
    negotiable: true,
    specs: [
      { icon: 'fa-gas-pump', value: 'Gasoline', labelKey: 'cars.fuel' },
      { icon: 'fa-cogs', value: 'Manual', labelKey: 'cars.transmission' },
      { icon: 'fa-horse', value: '74 kW (101 HP)', labelKey: 'cars.power' },
      { icon: 'fa-road', value: '97,000 km', labelKey: 'cars.mileage' },
      { icon: 'fa-calendar', value: '10/2017', labelKey: 'cars.registration' },
      { icon: 'fa-user', value: '1', labelKey: 'cars.owners' },
    ],
    price: '€7,900',
    technicalData: {
      'Condition': 'Used vehicle, repaired accident damage',
      'Category': 'Sedan',
      'Engine Capacity': '999 cm³',
      'Drive Type': 'Internal combustion engine',
      'Seats': '5',
      'Doors': '4/5',
      'Emission Class': 'Euro 6',
      'General Inspection (HU)': '04/2028',
      'Air Conditioning': 'Automatic climate control',
      'Parking Sensors': 'Rear',
      'Airbags': 'Front, side, and other airbags',
      'Color': 'Silver Metallic',
      'Interior': 'Fabric, Black',
    },
    features: [
      'ABS', 'All-season tires', 'Android Auto', 'Apple CarPlay', 'Armrest',
      'Hill-start assist', 'Bluetooth', 'Trip computer', 'CD player',
      'Power windows', 'Power side mirrors', 'Electric immobilizer', 'ESP',
      'Hands-free system', 'Warranty', 'Wireless smartphone charging', 'Isofix',
      'Leather steering wheel', 'LED daytime running lights', 'Alloy wheels',
      'Lumbar support', 'Air suspension', 'Fatigue warning system',
      'Multifunction steering wheel', 'Integrated music streaming',
      'Navigation system', 'Fog lights', 'Emergency call system',
      'Breakdown kit', 'DAB radio', 'Rain sensor', 'Tire pressure monitoring',
      'Power steering', 'Voice control', 'Start/stop system', 'Cruise control',
      'Touchscreen', 'Traction control', 'Tuner/Radio', 'USB',
      'WLAN / Wifi Hotspot', 'Central locking',
    ],
    description: `To sell: Ford Focus 1.0 EcoBoost 2017 – Top Offer!

Vehicle Data: First registration: 2017 | Mileage: 97,000 km | Motor: 1.0 EcoBoost | Fuel: Gasoline | Emission Standard: Euro 6 | Color: Silver | Vehicle Type: Hatchback

Equipment: Start/Stop system, Alloy wheels + all-season tires, Navigation system, Android System + Apple CarPlay, Bluetooth + Radio, USB port, Cruise control, Rear parking sensors, Air conditioning, Power windows (front), Central locking, 2 vehicle keys, Non-smoker vehicle.

Condition & Service: New MOT/TÜV (2 years), New timing belt, New oil + oil filter + air filter. Very economical and reliable.

Note: Slight engine noise present.

Sold by Dealer: Autonova Fahrzeughandel & Fahrzeugservice, Leerer Landstraße 105, 26605 Aurich. (Mon–Fri: 08:00 – 17:00, Sat: by appointment). Contact us if interested – viewing and test drive possible at any time!`,
  },
  {
    id: 'ford-fiesta-ecoboost',
    title: 'Ford Fiesta 1.0 EcoBoost Automatic',
    year: '2015',
    mileage: '114,788 km',
    image: '/cars/auto2/1.avif',
    images: [
      '/cars/auto2/1.avif',
      '/cars/auto2/2.avif',
      '/cars/auto2/3.avif',
      '/cars/auto2/4.avif',
      '/cars/auto2/5.avif',
      '/cars/auto2/6.avif',
      '/cars/auto2/7.avif',
      '/cars/auto2/8.avif',
      '/cars/auto2/9.avif',
    ],
    negotiable: true,
    specs: [
      { icon: 'fa-gas-pump', value: 'Gasoline', labelKey: 'cars.fuel' },
      { icon: 'fa-cogs', value: 'Automatic', labelKey: 'cars.transmission' },
      { icon: 'fa-horse', value: '74 kW (101 HP)', labelKey: 'cars.power' },
      { icon: 'fa-road', value: '114,788 km', labelKey: 'cars.mileage' },
      { icon: 'fa-calendar', value: '07/2015', labelKey: 'cars.registration' },
      { icon: 'fa-user', value: '1', labelKey: 'cars.owners' },
    ],
    price: '€8,999',
    technicalData: {
      'Condition': 'Used vehicle, accident-free',
      'Category': 'Small car',
      'Engine Capacity': '998 cm³',
      'Drive Type': 'Internal combustion engine',
      'Seats': '5',
      'Doors': '4/5',
      'Emission Class': 'Euro 6',
      'General Inspection (HU)': '03/2028',
      'Air Conditioning': 'Automatic climate control',
      'Parking Sensors': 'Rear',
      'Airbags': 'Front and side airbags',
      'Color': 'White',
      'Interior': 'Fabric, Black',
    },
    features: [
      'ABS', 'All-season tires', 'Ambient lighting', 'Hill-start assist',
      'Bluetooth', 'Trip computer', 'CD player', 'Power windows',
      'Power side mirrors', 'Electric immobilizer', 'ESP', 'Hands-free system',
      'Warranty', 'Speed limiter', 'Auto-dimming interior mirror', 'Isofix',
      'Leather steering wheel', 'LED headlights', 'Alloy wheels',
      'Light sensor', 'Lumbar support', 'Multifunction steering wheel',
      'Fog lights', 'Emergency brake assist', 'Emergency call system',
      'Particulate filter', 'Rain sensor', 'Tire pressure monitoring',
      'Keyless central locking', 'Power steering', 'Voice control',
      'Daytime running lights', 'Cruise control', 'Traction control',
      'Tuner/Radio', 'Fold-flat passenger seat', 'USB', 'Central locking',
    ],
    description: `Ford Fiesta 1.0 EcoBoost Automatic – 2015 – Very good condition
For sale is a well-maintained Ford Fiesta 1.0 EcoBoost Automatic from 2015. The vehicle is technically and visually in very good condition and was carefully inspected in our workshop.

Vehicle Data: Brand: Ford | Model: Fiesta | Year: 2015 | First Registration: 07/2015 | Engine: 1.0 EcoBoost | Power: 101 HP | Fuel: Gasoline | Transmission: Automatic | Vehicle Type: Sedan | Emission Class: Euro 6 | Doors: 5

Equipment: Air conditioning, Power windows, Central locking, ABS / ESP, Airbags, Power steering, Trip computer, Radio / Bluetooth, Alloy wheels.

Maintenance / Service: The vehicle has been thoroughly inspected by us. The following parts were replaced: New timing belt, New brakes, New all-weather tires, New engine oil, All filters new, New MOT/TÜV. The car is ready to drive immediately and requires no further investments.

Note: We are a small, newly founded company, and our goal is to offer our customers the best possible quality. Therefore, everything that was necessary has already been renewed. All important wear parts have already been replaced, so no further investments are currently necessary.

Viewing & Additional Notes: Be sure to check and see if there is any connection between them. Trade-ins (Inzahlungnahme) are not possible here.`,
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
    src: '/gallery/registration.jpg',
    alt: 'AutoNova Registration',
    caption: 'AutoNova Registration',
  },
  {
    src: '/gallery/workplace.jpg',
    alt: 'Our Workplace',
    caption: 'Our Workplace',
  },
  {
    src: '/gallery/waiting-room.jpg',
    alt: 'Waiting Room',
    caption: 'Waiting Room',
  },
  {
    src: '/gallery/building.jpg',
    alt: 'Our Building',
    caption: 'Our Building',
  },
  {
    src: '/gallery/entrance.jpg',
    alt: 'Entrance',
    caption: 'Entrance',
  },
];
