export type Language = 'en' | 'de' | 'ar';

export interface Translation {
  [key: string]: string | Translation;
}

export interface CarSpec {
  icon: string;
  value: string;
  labelKey: string;
}

export interface Car {
  id: string;
  title: string;
  year: string;
  mileage: string;
  image: string;
  badge?: string;
  badgeKey?: string;
  specs: CarSpec[];
  price: string;
  featured?: boolean;
}

export interface Service {
  icon: string;
  titleKey: string;
  descKey: string;
}

export interface GalleryImage {
  src: string;
  alt: string;
  caption: string;
}
