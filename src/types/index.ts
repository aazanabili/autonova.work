export type Language = 'en' | 'de' | 'ar';

export interface Translation {
  [key: string]: string | Translation;
}

export interface CarSpec {
  icon: string;
  value?: string;
  valueKey?: string;
  labelKey: string;
}

export interface CarTechnicalData {
  labelKey: string;
  value?: string;
  valueKey?: string;
}

export interface Car {
  id: string;
  title: string;
  year: string;
  mileage: string;
  image: string;
  images?: string[];
  badge?: string;
  badgeKey?: string;
  specs: CarSpec[];
  price: string;
  negotiable?: boolean;
  featured?: boolean;
  descriptionKey?: string;
  featuresKeys?: string[];
  technicalData?: CarTechnicalData[];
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
