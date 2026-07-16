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
  // URL slug derived from the title (e.g. "ford-fiesta-ecoboost").
  // Falls back to `id` for older seed entries that pre-date the slug field.
  slug?: string;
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
