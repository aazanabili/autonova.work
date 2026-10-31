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
  // ─── Sync metadata (kleinanzeigen.de inventory mirroring) ───────────────
  /**
   * The kleinanzeigen ad id (`data-adid`). This is the NATURAL key for the
   * inventory: the site's `id` is a slug derived from the title, so a title
   * change would otherwise create a duplicate and orphan the old car.
   */
  externalId?: string;
  /**
   * Hash of the upstream German TEXT this car was built from. A sync skips
   * re-translating when it is unchanged. (Before the hash split this also
   * covered the images — such legacy values are still recognised.)
   */
  sourceHash?: string;
  /**
   * Hash of the OWNED upstream photo identities this gallery was built from.
   * A sync re-downloads the gallery when it changes — and ONLY then. A photo
   * repair never re-translates, and a text edit never re-downloads photos.
   * Missing on records written before the split: their next sync rebuilds the
   * gallery once and stores it.
   */
  imagesHash?: string;
  /**
   * True when the last translation attempt failed. The German content is
   * still in place — the next sync retries the translation WITHOUT
   * re-downloading the images.
   */
  translationFailed?: boolean;
  // ─── Translation contract (invariant I1 — see src/lib/ml-contract.ts) ────
  /**
   * Field paths still holding German behind the "original from the seller"
   * badge, e.g. `description.ar`, `specs.2.value.en`. Language-neutral values
   * (units, codes, dates) are `verbatim` and never appear here.
   */
  untranslated?: string[];
  // ─── Photo parity ledger (invariant I2) ─────────────────────────────────
  /** Photos the source link exposes (after de-duplicating `?rule=` variants). */
  photosExpected?: number;
  /** Photos actually published on the site. */
  photosPublished?: number;
  /** Upstream photo identities that failed to download — retried on the next run. */
  photosMissing?: string[];
  /**
   * False while the published gallery is known to be shorter than the source
   * gallery — the next run repairs it EVEN WHEN the content hash is unchanged.
   */
  imagesComplete?: boolean;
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
