export type Language = 'en' | 'de' | 'ar';

export interface Translation {
  [key: string]: string | Translation;
}

export type MultiLingualString = Record<Language, string>;

export interface CarSpec {
  icon: string;
  value?: string | MultiLingualString;
  valueKey?: string;
  labelKey?: string;
  label?: MultiLingualString;
}

export interface CarTechnicalData {
  labelKey?: string;
  label?: MultiLingualString;
  value?: string | MultiLingualString;
  valueKey?: string;
}

export interface Car {
  id: string;
  brand?: string | MultiLingualString;
  model?: string | MultiLingualString;
  title: string | MultiLingualString;
  titleKey?: string;
  year: string;
  mileage: string;
  image: string;
  images?: string[];
  badge?: string | MultiLingualString;
  badgeKey?: string;
  specs: CarSpec[];
  price: string;
  negotiable?: boolean;
  featured?: boolean;
  description?: string | MultiLingualString;
  descriptionKey?: string;
  featuresKeys?: string[];
  features?: (string | MultiLingualString)[];
  technicalData?: CarTechnicalData[];
  // Timestamps — auto-set by saveCar(), used by sitemap for lastModified
  createdAt?: string;
  updatedAt?: string;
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
