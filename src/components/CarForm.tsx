'use client';

import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Car, CarSpec, CarTechnicalData, MultiLingualString, Language, Translation } from '@/types';
import { translations } from '@/lib/translations';
import { useLanguage } from '@/hooks/useLanguage';
import { slugify, ensureUniqueSlug } from '@/lib/slug';
import { streamImport, type ImportStreamEvent } from '@/lib/import-stream';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faDownload, faSpinner, faCircleCheck, faTriangleExclamation, faBan, faLanguage } from '@fortawesome/free-solid-svg-icons';

interface CarFormProps {
  car: Car | null;
  importedDraft?: Car | null;
  importId?: string | null;
  existingIds: string[];
  onSave: (car: Car, previousId?: string) => void;
  onCancel: () => void;
}

const LANGUAGES: Language[] = ['en', 'de', 'ar'];
const DEFAULT_MULTILINGUAL: MultiLingualString = { en: '', de: '', ar: '' };

const STANDARD_TECH_PROPS = [
  { key: 'cars.brand', icon: 'fa-industry' },
  { key: 'cars.model', icon: 'fa-car' },
  { key: 'cars.tech.condition', icon: 'fa-info-circle' },
  { key: 'cars.tech.category', icon: 'fa-layer-group' },
  { key: 'cars.tech.mileage', icon: 'fa-road' },
  { key: 'cars.tech.engine', icon: 'fa-microchip' },
  { key: 'cars.tech.power', icon: 'fa-horse' },
  { key: 'cars.tech.drive', icon: 'fa-random' },
  { key: 'cars.fuel', icon: 'fa-gas-pump' },
  { key: 'cars.tech.seats', icon: 'fa-chair' },
  { key: 'cars.tech.doors', icon: 'fa-door-open' },
  { key: 'cars.transmission', icon: 'fa-cogs' },
  { key: 'cars.tech.emission', icon: 'fa-leaf' },
  { key: 'cars.tech.environmentalBadge', icon: 'fa-recycle' },
  { key: 'cars.registration', icon: 'fa-calendar-check' },
  { key: 'cars.owners', icon: 'fa-users' },
  { key: 'cars.tech.inspection', icon: 'fa-clipboard-check' },
  { key: 'cars.tech.ac', icon: 'fa-snowflake' },
  { key: 'cars.tech.parking', icon: 'fa-dot-circle' },
  { key: 'cars.tech.airbags', icon: 'fa-shield-virus' },
  { key: 'cars.tech.color', icon: 'fa-palette' },
  { key: 'cars.tech.interior', icon: 'fa-couch' }
];

const ICON_SPEC_KEYS = ['cars.fuel', 'cars.transmission', 'cars.tech.power', 'cars.tech.mileage', 'cars.registration', 'cars.owners'];

const DEFAULT_SPECS = ICON_SPEC_KEYS.map(key => {
  const p = STANDARD_TECH_PROPS.find(sp => sp.key === key)!;
  return {
    icon: p.icon,
    labelKey: p.key,
    value: { ...DEFAULT_MULTILINGUAL }
  };
});

/** Typed lookup into the flat dotted-key UI translations dictionary. */
const translationLookup = (lang: Language, key: string): string => {
  const entry = (translations[lang] as Record<string, string | Translation | undefined>)[key];
  return typeof entry === 'string' && entry ? entry : key;
};

/** The shapes `resolveValue` accepts: rows, `{ valueKey }`, `{ value }` or legacy text. */
interface ResolvableValue {
  valueKey?: string;
  value?: string | MultiLingualString;
  en?: string;
  de?: string;
  ar?: string;
}

/** One slot of a multilingual value as plain text (legacy strings render empty). */
const mlSlot = (value: string | MultiLingualString | undefined, lang: Language): string =>
  value != null && typeof value === 'object' ? value[lang] || '' : '';

const resolveValue = (item: ResolvableValue | string | undefined): MultiLingualString => {
  if (!item) return { ...DEFAULT_MULTILINGUAL };
  if (typeof item === 'string') return { ...DEFAULT_MULTILINGUAL, en: item, de: item, ar: item };
  if (item.valueKey) {
    return {
      en: translationLookup('en', item.valueKey),
      de: translationLookup('de', item.valueKey),
      ar: translationLookup('ar', item.valueKey)
    };
  }
  if (typeof item.value === 'string' && item.value.includes('.')) {
    const key = item.value;
    const resolved = {
      en: translationLookup('en', key),
      de: translationLookup('de', key),
      ar: translationLookup('ar', key)
    };
    if (resolved.en !== key) return resolved;
  }
  if (typeof item.value === 'string') {
    return { en: item.value, de: item.value, ar: item.value };
  }
  if (item.en || item.de || item.ar) {
    return { ...DEFAULT_MULTILINGUAL, en: item.en ?? '', de: item.de ?? '', ar: item.ar ?? '' };
  }
  return { ...DEFAULT_MULTILINGUAL, ...(typeof item.value === 'object' && item.value ? item.value : {}) };
};

interface AutoExpandingTextareaProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
  readOnly?: boolean;
  lang?: Language;
}

const AutoExpandingTextarea = ({ value, onChange, placeholder, className, style, readOnly, lang }: AutoExpandingTextareaProps) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const adjustHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };

  // Sync height on every value change, after DOM mutations (useLayoutEffect)
  useLayoutEffect(() => {
    adjustHeight();
  }, [value]);

  // Re-sync whenever the element's box size changes — this is the critical
  // fix for sections that mount while collapsed (display: none) and are
  // expanded later: scrollHeight was 0 on first mount, so the textarea was
  // stuck at min-height. ResizeObserver fires when the element becomes
  // visible (its box changes from 0×0 to its real size).
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => adjustHeight());
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Window resize can also change wrapping/width, which affects scrollHeight
  useEffect(() => {
    window.addEventListener('resize', adjustHeight);
    return () => window.removeEventListener('resize', adjustHeight);
  }, []);

  return (
    <textarea
      ref={textareaRef}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={className}
      rows={1}
      readOnly={readOnly}
      lang={lang}
      style={{ ...style, overflow: 'hidden', width: '100%' }}
    />
  );
};

const SECTION_IDS = ['general', 'images', 'technical', 'features', 'description'] as const;

type SectionId = (typeof SECTION_IDS)[number];

const SECTION_KEYS: Record<SectionId, string> = {
  general: 'admin.form.section.general',
  images: 'admin.form.section.images',
  technical: 'admin.form.section.technical',
  features: 'admin.form.section.features',
  description: 'admin.form.section.description',
};

export default function CarForm({ car, importedDraft, importId, existingIds, onSave, onCancel }: CarFormProps) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [saved, setSaved] = useState(false);
  const savedRef = useRef(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [resyncUrl, setResyncUrl] = useState('');
  const [resyncBusy, setResyncBusy] = useState(false);
  const [resyncStatus, setResyncStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [resyncProgress, setResyncProgress] = useState(0);
  const [resyncStep, setResyncStep] = useState<string | null>(null);
  const [resyncDetail, setResyncDetail] = useState<string | null>(null);
  const [resyncAbort, setResyncAbort] = useState<AbortController | null>(null);
  const [autoTranslating, setAutoTranslating] = useState(false);
  const [autoStatus, setAutoStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [openSections, setOpenSections] = useState<Record<SectionId, boolean>>(() => {
    const initial: Record<SectionId, boolean> = {
      general: true,
      images: true,
      technical: true,
      features: true,
      description: true,
    };
    if (car) {
      initial.general = true;
      initial.images = true;
      initial.technical = true;
      initial.features = true;
      initial.description = true;
    }
    return initial;
  });

  const formDataRef = useRef<Car | null>(null);

  const [formData, setFormData] = useState<Car>(() => {
    const seed = car ?? importedDraft;
    if (seed) {
      const existingSpecs = seed.specs || [];
      const existingTech = seed.technicalData || [];

      const findItem = (list: (CarSpec | CarTechnicalData)[], key: string) => {
        const altKey1 = key.replace('cars.tech.', 'cars.specs.').replace('cars.', 'cars.specs.');
        const altKey2 = key.startsWith('cars.tech.') ? key.replace('cars.tech.', 'cars.') : key.replace('cars.', 'cars.tech.');
        const lastPart = key.split('.').pop();

        return list.find(it =>
          it.labelKey === key ||
          it.labelKey === altKey1 ||
          it.labelKey === altKey2 ||
          (it.labelKey && it.labelKey.endsWith('.' + lastPart))
        );
      };

      const mergedSpecs = DEFAULT_SPECS.map(ds => {
        const found = findItem(existingSpecs, ds.labelKey);
        return found ? { ...ds, value: resolveValue(found) } : ds;
      });

      let processedFeatures: MultiLingualString[] = [];
      if (seed.features) {
        processedFeatures = seed.features.map(f => {
          if (typeof f === 'string') return { ...DEFAULT_MULTILINGUAL, en: f };
          return { ...DEFAULT_MULTILINGUAL, ...f };
        });
      } else if (seed.featuresKeys && seed.featuresKeys.length > 0) {
        processedFeatures = seed.featuresKeys.map(k => ({
          en: (translations.en as Record<string, string>)[k] || k,
          de: (translations.de as Record<string, string>)[k] || k,
          ar: (translations.ar as Record<string, string>)[k] || k
        }));
      }

      const resolvedTitle = seed.titleKey
        ? resolveValue({ valueKey: seed.titleKey })
        : resolveValue({ value: seed.title });

      const resolvedDescription = seed.descriptionKey
        ? resolveValue({ valueKey: seed.descriptionKey })
        : resolveValue({ value: seed.description });

      const resolvedBadge = seed.badgeKey
        ? resolveValue({ valueKey: seed.badgeKey })
        : resolveValue({ value: seed.badge });

      return {
        ...seed,
        title: resolvedTitle,
        description: resolvedDescription,
        badge: resolvedBadge,
        images: seed.images && seed.images.length > 0 ? seed.images : (seed.image ? [seed.image] : []),
        specs: mergedSpecs,
        features: processedFeatures,
        technicalData: STANDARD_TECH_PROPS.map(prop => {
          const foundInTech = findItem(existingTech, prop.key);
          const foundInSpecs = findItem(existingSpecs, prop.key);

          let value: MultiLingualString;
          if (foundInTech) {
            value = resolveValue(foundInTech);
          } else if (foundInSpecs) {
            value = resolveValue(foundInSpecs);
          } else if (prop.key === 'cars.brand') {
            value = resolveValue({ value: seed.brand });
          } else if (prop.key === 'cars.model') {
            value = resolveValue({ value: seed.model });
          } else {
            value = { ...DEFAULT_MULTILINGUAL };
          }

          return {
            labelKey: prop.key,
            label: {
              en: translationLookup('en', prop.key),
              de: translationLookup('de', prop.key),
              ar: translationLookup('ar', prop.key)
            },
            value
          };
        }),
      };
    }

    return {
      id: crypto.randomUUID(),
      title: { ...DEFAULT_MULTILINGUAL },
      year: '',
      mileage: '',
      image: '',
      images: [],
      price: '',
      negotiable: false,
      featured: false,
      badge: { ...DEFAULT_MULTILINGUAL },
      description: { ...DEFAULT_MULTILINGUAL },
      specs: [...DEFAULT_SPECS.map(s => ({...s, value: {...s.value}}))],
      technicalData: STANDARD_TECH_PROPS.map(p => ({
        labelKey: p.key,
        label: {
          en: translationLookup('en', p.key),
          de: translationLookup('de', p.key),
          ar: translationLookup('ar', p.key)
        },
        value: { ...DEFAULT_MULTILINGUAL }
      })),
      featuresKeys: [],
      features: []
    } as unknown as Car;
  });

  const toggleSection = (id: SectionId) => {
    setOpenSections(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    const checked = 'checked' in e.target ? e.target.checked : undefined;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleMultilingualChange = (field: keyof Car, lang: Language, value: string) => {
    setFormData(prev => {
      const current = prev[field] as MultiLingualString | undefined;
      return {
        ...prev,
        [field]: { ...DEFAULT_MULTILINGUAL, ...current, [lang]: value }
      };
    });
  };

  const addFeature = () => {
    setFormData(prev => ({ ...prev, features: [...(prev.features || []), { ...DEFAULT_MULTILINGUAL }] }));
  };

  const removeFeature = (idx: number) => {
    setFormData(prev => {
      const newFeatures = [...(prev.features || [])];
      newFeatures.splice(idx, 1);
      return { ...prev, features: newFeatures };
    });
  };

  const handleFeatureChange = (idx: number, lang: Language, value: string) => {
    setFormData(prev => {
      const newFeatures = [...(prev.features || [])];
      const current = newFeatures[idx] as MultiLingualString;
      newFeatures[idx] = { ...current, [lang]: value };
      return { ...prev, features: newFeatures };
    });
  };

  const handleTechDataChange = (idx: number, lang: Language, value: string) => {
    setFormData(prev => {
      const next = [...(prev.technicalData || [])];
      const current = next[idx].value;
      const currentVal: MultiLingualString =
        typeof current === 'string'
          ? { ...DEFAULT_MULTILINGUAL, de: current }
          : { ...DEFAULT_MULTILINGUAL, ...(current ?? {}) };
      next[idx] = { ...next[idx], value: { ...currentVal, [lang]: value } };
      return { ...prev, technicalData: next };
    });
  };

  const compressImageClient = (file: File): Promise<Blob> => {
    return new Promise((resolve) => {
      if (file.size < 300 * 1024) { resolve(file); return; }

      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const MAX = 1800;
        let { width, height } = img;
        if (width > MAX) { height = Math.round(height * MAX / width); width = MAX; }
        if (height > MAX) { width = Math.round(width * MAX / height); height = MAX; }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d')!;
        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => resolve(blob || file),
          'image/jpeg',
          0.82
        );
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  };

  const uploadFile = async (file: File): Promise<string | null> => {
    const carId = formData.id;
    if (!carId) {
      alert('Car ID is missing. Please refresh the form.');
      return null;
    }

    const compressed = await compressImageClient(file);
    const uploadName = file.name.replace(/\.[^.]+$/, '.jpg');

    const data = new FormData();
    data.append('file', compressed, uploadName);
    data.append('carId', carId);

    const res = await fetch('/api/admin/upload', { method: 'POST', body: data });

    if (res.ok) {
      const responseData = await res.json();
      if (responseData.stats) {
        console.log(
          `✅ ${file.name}: ${responseData.stats.originalKB}KB → ${responseData.stats.processedKB}KB ` +
          `(${responseData.stats.compressionRatio}% reduction)`
        );
      }
      return responseData.url || null;
    } else {
      let errorMessage = 'Failed to upload image.';
      try { const e = await res.json(); errorMessage = e.error || errorMessage; } catch { /* use default */ }
      console.error('Upload error:', errorMessage);
      return null;
    }
  };

  const uploadFiles = async (files: File[]) => {
    if (!files.length) return;
    setUploading(true);
    setUploadProgress({ done: 0, total: files.length });

    const CONCURRENCY = 3;
    const results: (string | null)[] = new Array(files.length).fill(null);
    let done = 0;

    for (let i = 0; i < files.length; i += CONCURRENCY) {
      const batch = files.slice(i, i + CONCURRENCY);
      const batchResults = await Promise.all(
        batch.map((f) => uploadFile(f))
      );
      batchResults.forEach((url, j) => { results[i + j] = url; });
      done += batch.length;
      setUploadProgress({ done, total: files.length });
    }

    const successUrls = results.filter((u): u is string => !!u);
    if (successUrls.length > 0) {
      setFormData(prev => {
        const newImages = [...(prev.images || []), ...successUrls];
        return { ...prev, images: newImages, image: prev.image || newImages[0] };
      });
    }

    setUploading(false);
    setUploadProgress(null);
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files?.length) {
      await uploadFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) {
      await uploadFiles(Array.from(e.target.files));
      e.target.value = '';
    }
  };

  const removeImage = async (index: number) => {
    const imageUrl = formData.images?.[index];
    if (imageUrl && (imageUrl.startsWith('/uploads/cars/') || imageUrl.startsWith('/cars/'))) {
      const parts = imageUrl.replace('/uploads/cars/', '').replace('/cars/', '').split('/');
      if (parts.length >= 2) {
        const carId = parts[0];
        const filename = parts.slice(1).join('/');
        await fetch('/api/admin/upload', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ carId, filename })
        });
      }
    }

    setFormData(prev => {
      const newImages = prev.images?.filter((_, i) => i !== index) || [];
      return { ...prev, images: newImages, image: newImages[0] || '' };
    });
  };

  useEffect(() => {
    formDataRef.current = formData;
  }, [formData]);

  // Best-effort cleanup of any uploaded draft images when the form unmounts
  // without being saved (e.g. user clicks the "back" button). Skipped when
  // the form has just successfully saved — the directory now belongs to a
  // persisted car and must not be removed. Skipped in import mode — the
  // `handleCancel` already fires the discard explicitly, and firing it
  // again on every unmount would delete freshly-downloaded images before
  // the rename-to-slug on the save endpoint runs (and would also fire on
  // React Strict Mode's double-mount in dev, which unmounts immediately
  // after the import completes).
  useEffect(() => {
    return () => {
      if (savedRef.current || car || importedDraft) return;
      const draftId = formDataRef.current?.id;
      if (!draftId) return;
      fetch('/api/admin/cars/discard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ carId: draftId, importId: importId ?? undefined }),
        keepalive: true,
      }).catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const isEditing = !!car;

      const titleField = formData.title;
      const titleText =
        typeof titleField === 'string'
          ? titleField
          : (titleField?.en || titleField?.de || titleField?.ar || '');
      if (!titleText.trim()) {
        alert('Please add a title before saving.');
        setLoading(false);
        return;
      }

      const updatedSpecs = DEFAULT_SPECS.map(spec => {
        const found = formData.technicalData?.find((it) => it.labelKey === spec.labelKey || (it.label?.en && it.label.en === translationLookup('en', spec.labelKey)));
        return {
          ...spec,
          value: found?.value || spec.value
        };
      });

      const yearSpec = updatedSpecs.find(s => s.labelKey === 'cars.registration');
      const mileageSpec = updatedSpecs.find(s => s.labelKey === 'cars.mileage');

      const originalId = car?.id ?? formData.id;
      const baseSlug = slugify(titleText);
      // When editing, the car's own current id is about to be vacated by the
      // rename, so it must not count as a collision target for `ensureUniqueSlug`.
      const idsForCollision = car ? existingIds.filter((id) => id !== car.id) : existingIds;
      const desiredSlug = ensureUniqueSlug(baseSlug, idsForCollision);
      const nextId = desiredSlug;
      const previousId = desiredSlug !== originalId ? originalId : undefined;

      const payload = {
        ...formData,
        id: nextId,
        year: yearSpec?.value && typeof yearSpec.value !== 'string' ? yearSpec.value.en : formData.year,
        mileage: mileageSpec?.value && typeof mileageSpec.value !== 'string' ? mileageSpec.value.en : formData.mileage,
        images: formData.images?.filter((url): url is string => typeof url === 'string' && url.trim() !== '') || [],
        image: (formData.images?.[0] as string) || formData.image || '',
        specs: updatedSpecs
      };

      const res = await fetch('/api/admin/cars', {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, previousId, ...(importId ? { importId } : {}) })
      });

      if (res.ok) {
        const data = await res.json();
        // Set the ref synchronously so the unmount cleanup (which closes
        // over the original `saved` state value of `false`) can correctly
        // skip the discard after a successful save.
        savedRef.current = true;
        setSaved(true);
        onSave(data.car, previousId);
        // The save succeeded but the automatic translation did not — the
        // en/ar fields stay German until the next repair round. Say so WITH
        // the reason (e.g. "translation service rejected the API key at
        // api.example.com — check TRANSLATION_API_KEY in .env") instead of
        // leaving empty fields with no explanation.
        if (data.car?.translationFailed) {
          const reason = (data.translation?.warnings ?? []).find((w: string) => w.startsWith('translation failed:'));
          alert(`${t('admin.form.translationFailedSave')}${reason ? `\n\n${reason}` : ''}`);
        }
      } else {
        const error = await res.json();
        alert(`Error saving: ${error.error}`);
      }
    } catch (err) {
      alert('Network error occurred while saving.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!car && formData.id) {
      setDiscarding(true);
      try {
        await fetch('/api/admin/cars/discard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ carId: formData.id, importId: importId ?? undefined })
        });
      } catch {
        // Best-effort cleanup; orphaned files are not security-critical.
      }
      setDiscarding(false);
    }
    onCancel();
  };

  const handleResync = async () => {
    if (!car) return;
    const url = resyncUrl.trim();
    if (!url) {
      setResyncStatus({ type: 'error', message: t('admin.import.error.invalidUrl') });
      return;
    }
    setResyncBusy(true);
    setResyncStatus(null);
    setResyncProgress(0);
    setResyncStep(null);
    setResyncDetail(null);

    const abort = new AbortController();
    setResyncAbort(abort);

    await streamImport({ url, previousId: car.id }, abort.signal, (event: ImportStreamEvent) => {
      switch (event.type) {
        case 'progress':
          if (typeof event.progress === 'number') setResyncProgress(event.progress);
          setResyncStep(typeof event.message === 'string' ? event.message : null);
          setResyncDetail(typeof event.detail === 'string' ? event.detail : null);
          break;
        case 'done': {
          const draft = event.draft as Partial<Car> | undefined;
          if (draft?.title) {
            // Merge into existing formData — keep the existing car.id and any
            // unspecified fields. The imported draft contains everything the
            // AI extracted, but we want the form to remain editable so we don't
            // blow away `negotiable` / `featured` unless the import set them.
            setFormData(prev => ({
              ...prev,
              ...draft,
              id: prev.id,
              negotiable: prev.negotiable ?? false,
              featured: prev.featured ?? false,
            }));
            setResyncStatus({ type: 'success', message: t('admin.import.success') });
            setResyncUrl('');
          } else {
            setResyncStatus({ type: 'error', message: t('admin.import.error.network') });
          }
          break;
        }
        case 'error':
          setResyncStatus({ type: 'error', message: (event.message as string) || t('admin.import.error.network') });
          break;
        case 'cancelled':
          setResyncStatus({ type: 'error', message: t('admin.import.cancelled') });
          break;
        default:
          break;
      }
    });

    setResyncBusy(false);
    setResyncStep(null);
    setResyncDetail(null);
    setResyncAbort(null);
  };

  const handleResyncCancel = () => {
    resyncAbort?.abort();
  };

  /**
   * On-demand full-form auto-translation (issue #16): the automotive
   * dictionary first, then the translation service for any unmapped or
   * custom values — filling the EMPTY en/ar slots of the detailed
   * description, technical data, specs and features. Text the admin already
   * typed is never overwritten; the car title is `verbatim` by decree
   * (ml-contract.ts) and never translated. Nothing is persisted here — the
   * filled fields come back to the form for review before saving.
   */
  const handleAutoTranslate = async () => {
    setAutoTranslating(true);
    setAutoStatus(null);
    try {
      const res = await fetch('/api/admin/cars/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const filled = data.car as Car;

      const fillMl = (
        target: string | MultiLingualString | undefined,
        source: string | MultiLingualString | undefined,
      ): string | MultiLingualString | undefined => {
        if (target == null) return source ?? target;
        if (typeof target === 'string') return target;
        const s = source != null && typeof source === 'object' ? source : undefined;
        return {
          ...DEFAULT_MULTILINGUAL,
          ...target,
          en: target.en || s?.en || '',
          ar: target.ar || s?.ar || '',
        };
      };
      const fillRow = <T extends CarSpec | CarTechnicalData>(target: T, source: T | undefined): T => ({
        ...target,
        ...(target.value != null ? { value: fillMl(target.value, source?.value) } : {}),
        ...(target.label ? { label: fillMl(target.label, source?.label) as MultiLingualString } : {}),
      });

      setFormData(prev => ({
        ...prev,
        brand: fillMl(prev.brand, filled.brand),
        model: fillMl(prev.model, filled.model),
        description: fillMl(prev.description, filled.description),
        specs: (prev.specs ?? []).map((s, i) => fillRow(s, filled.specs?.[i])),
        technicalData: (prev.technicalData ?? []).map((r, i) => fillRow(r, filled.technicalData?.[i])),
        features: (prev.features ?? []).map((f, i) => (fillMl(f, filled.features?.[i]) ?? f)),
        untranslated: filled.untranslated,
        translationFailed: filled.translationFailed,
      }));

      const reason = (data.warnings ?? []).find((w: string) => w.startsWith('translation failed:'));
      setAutoStatus({
        type: data.translationFailed ? 'error' : 'success',
        message:
          t(data.translationFailed ? 'admin.form.autoTranslatePartial' : 'admin.form.autoTranslateDone') +
          (data.translationFailed && reason ? ` — ${reason}` : ''),
      });
    } catch {
      setAutoStatus({ type: 'error', message: t('admin.form.autoTranslateFailed') });
    } finally {
      setAutoTranslating(false);
    }
  };

  const renderMultilingualField = (label: string, field: keyof Car, isTextArea = false, required = false, verbatim = false) => (
    <div className="admin-field">
      <span className="admin-field__label">
        {label}
        {required && <span aria-hidden="true" style={{ color: '#ef4444', marginLeft: 4 }}>*</span>}
      </span>
      <div className="admin-multilingual">
        {LANGUAGES.map(lang => {
          // `verbatim` fields (the TITLE — dealer decree 2026-11-02) are
          // identical in every language and never translated: the de input
          // is the only editable one, en/ar are read-only mirrors of it.
          const editable = !verbatim || lang === 'de';
          const value = verbatim
            ? (formData[field] as MultiLingualString)?.de || ''
            : (formData[field] as MultiLingualString)?.[lang] || '';
          return (
            <div key={`${field}-${lang}`} className="admin-multilingual__lang">
              <span className="admin-multilingual__tag">{lang}</span>
              {isTextArea ? (
                <AutoExpandingTextarea
                  value={value}
                  onChange={(val: string) => handleMultilingualChange(field, lang, val)}
                  className="admin-textarea"
                  style={{ width: '100%' }}
                  placeholder={`${label} (${lang.toUpperCase()})`}
                  readOnly={!editable}
                />
              ) : (
                <input
                  type="text"
                  value={value}
                  onChange={(e) => handleMultilingualChange(field, lang, e.target.value)}
                  className="admin-input"
                  placeholder={`${label} (${lang.toUpperCase()})`}
                  required={required && lang === (verbatim ? 'de' : 'en')}
                  readOnly={!editable}
                  aria-readonly={!editable}
                  title={verbatim && lang !== 'de' ? 'Identisch in allen Sprachen — wird nie übersetzt.' : undefined}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderSectionHeader = (id: SectionId) => (
    <button
      type="button"
      className="admin-form__section-header"
      onClick={() => toggleSection(id)}
      aria-expanded={openSections[id]}
      aria-controls={`section-${id}`}
    >
      <h3 className="admin-form__section-title">{t(SECTION_KEYS[id])}</h3>
      <span className="admin-form__section-toggle" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="6 9 12 15 18 9"></polyline>
        </svg>
      </span>
    </button>
  );

  return (
    <form onSubmit={handleSubmit} className="admin-form">
      <div className="admin-form__section" data-open={openSections.general}>
        {renderSectionHeader('general')}
        <div className="admin-form__section-body" id="section-general">
          {car && (
            <div className="admin-import admin-import--inline">
              <span className="admin-import__icon" aria-hidden="true">
                <FontAwesomeIcon icon={faDownload} />
              </span>
              <div className="admin-import__body">
                <label className="admin-import__label" htmlFor="car-resync-url">
                  {t('admin.import.inlineLabel')}
                </label>
                {resyncBusy ? (
                  <div className="admin-import-progress">
                    <div
                      className="admin-import-progress__bar"
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={resyncProgress}
                    >
                      <div className="admin-import-progress__fill" style={{ width: `${resyncProgress}%` }} />
                    </div>
                    <div className="admin-import-progress__row">
                      <span className="admin-import-progress__status">
                        <FontAwesomeIcon icon={faSpinner} spin />
                        <span>{resyncStep ? t(resyncStep) : t('admin.import.fetching')}</span>
                        {resyncDetail && <span className="admin-import-progress__detail">{resyncDetail}</span>}
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary admin-import-progress__cancel"
                        onClick={handleResyncCancel}
                      >
                        <FontAwesomeIcon icon={faBan} /> {t('admin.import.cancel')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="admin-import__row">
                    <input
                      id="car-resync-url"
                      type="url"
                      value={resyncUrl}
                      onChange={(e) => setResyncUrl(e.target.value)}
                      placeholder={t('admin.import.placeholder')}
                      className="admin-input"
                      disabled={resyncBusy}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          if (!resyncBusy) handleResync();
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary admin-import__btn"
                      onClick={handleResync}
                      disabled={resyncBusy || !resyncUrl.trim()}
                    >
                      <>{t('admin.import.fetch')}</>
                    </button>
                  </div>
                )}
                {resyncStatus && (
                  <p
                    className={`admin-import__status ${resyncStatus.type === 'success' ? 'admin-import__status--success' : 'admin-import__status--error'}`}
                    role={resyncStatus.type === 'error' ? 'alert' : 'status'}
                  >
                    <FontAwesomeIcon
                      icon={resyncStatus.type === 'success' ? faCircleCheck : faTriangleExclamation}
                    />
                    {resyncStatus.message}
                  </p>
                )}
                <p className="admin-import__hint">{t('admin.import.help')}</p>
              </div>
            </div>
          )}

          {renderMultilingualField(t('admin.form.title'), 'title', false, true, true)}

          <div className="admin-row">
            <div className="admin-field">
              <label className="admin-field__label" htmlFor="car-price">{t('admin.form.price')}</label>
              <input
                id="car-price"
                type="text"
                name="price"
                value={formData.price}
                onChange={handleChange}
                className="admin-input"
                required
                placeholder="e.g. 15.900"
              />
            </div>
            <div className="admin-field">
              <div className="admin-checkbox-row" style={{ paddingTop: '0.5rem' }}>
                <label className="admin-checkbox">
                  <input
                    type="checkbox"
                    name="negotiable"
                    checked={formData.negotiable}
                    onChange={handleChange}
                  />
                  {t('admin.form.negotiable')}
                </label>
                <label className="admin-checkbox">
                  <input
                    type="checkbox"
                    name="featured"
                    checked={formData.featured}
                    onChange={handleChange}
                  />
                  {t('admin.form.featured')}
                </label>
              </div>
            </div>
          </div>

          {renderMultilingualField(t('admin.form.badge'), 'badge', true)}
        </div>
      </div>

      <div className="admin-form__section" data-open={openSections.images}>
        {renderSectionHeader('images')}
        <div className="admin-form__section-body" id="section-images">
          <div className="admin-image-grid">
            {formData.images?.map((img, idx) => (
              <div key={idx} className="admin-image-thumb">
                <img src={img} alt={`Image ${idx + 1}`} />
                <button
                  type="button"
                  className="admin-image-thumb__remove"
                  onClick={() => removeImage(idx)}
                  aria-label={`Remove image ${idx + 1}`}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <div
            className={`admin-dropzone ${dragActive ? 'drag-active' : ''}`}
            onDragEnter={(e) => { e.preventDefault(); e.stopPropagation(); setDragActive(true); }}
            onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setDragActive(false); }}
            onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
            onDrop={handleDrop}
            onClick={() => !uploading && document.getElementById('fileUpload')?.click()}
            style={{ cursor: uploading ? 'not-allowed' : 'pointer' }}
          >
            {uploading ? (
              <>
                <p style={{ margin: 0 }}>
                  {uploadProgress
                    ? t('admin.form.uploading').replace('{done}', String(uploadProgress.done)).replace('{total}', String(uploadProgress.total))
                    : t('admin.form.preparingUpload')}
                </p>
                {uploadProgress && (
                  <div className="admin-progress">
                    <div
                      className="admin-progress__bar"
                      style={{ width: `${(uploadProgress.done / uploadProgress.total) * 100}%` }}
                    />
                  </div>
                )}
                <p className="admin-dropzone__hint">{t('admin.form.compressionHint')}</p>
              </>
            ) : (
              <>
                <p style={{ margin: 0 }}>{t('admin.form.imagesHint')}</p>
                <p className="admin-dropzone__hint">{t('admin.form.imagesHint2')}</p>
              </>
            )}
            <input
              type="file"
              id="fileUpload"
              multiple
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleFileInput}
              disabled={uploading}
            />
          </div>
        </div>
      </div>

      <div className="admin-form__section" data-open={openSections.technical}>
        {renderSectionHeader('technical')}
        <div className="admin-form__section-body" id="section-technical">
          <div className="admin-tech-cols-header" aria-hidden="true">
            <div>Property</div>
            <div>English</div>
            <div>Deutsch</div>
            <div>العربية</div>
          </div>

          <div className="admin-tech-table">
            {(formData.technicalData || []).map((item: CarTechnicalData, idx: number) => {
              const standardProp = STANDARD_TECH_PROPS.find(p => p.key === item.labelKey);

              return (
                <div key={idx} className="admin-tech-row">
                  <div className="admin-tech-row__label">
                    <i className={`fas ${standardProp?.icon}`} aria-hidden="true"></i>
                    <span>{item.label?.en}</span>
                  </div>

                  {LANGUAGES.map(lang => (
                    <div key={lang} className="admin-tech-row__cell">
                      <span className="admin-tech-row__lang-tag" aria-hidden="true">{lang}</span>
                      <AutoExpandingTextarea
                        value={mlSlot(item.value, lang)}
                        onChange={(val: string) => handleTechDataChange(idx, lang, val)}
                        placeholder={t('admin.form.valuePlaceholder').replace('{lang}', lang.toUpperCase())}
                        className="admin-textarea"
                        style={{ fontSize: '0.85rem' }}
                        lang={lang}
                      />
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="admin-form__section" data-open={openSections.features}>
        {renderSectionHeader('features')}
        <div className="admin-form__section-body" id="section-features">
          {formData.features?.map((feature, idx) => (
            <div key={idx} className="admin-feature-row">
              <div className="admin-feature-row__inputs">
                {LANGUAGES.map(lang => (
                  <AutoExpandingTextarea
                    key={lang}
                    value={(feature as MultiLingualString)?.[lang] || ''}
                    onChange={(val: string) => handleFeatureChange(idx, lang, val)}
                    className="admin-textarea"
                    placeholder={t('admin.form.featurePlaceholder').replace('{lang}', lang.toUpperCase())}
                  />
                ))}
              </div>
              <button
                type="button"
                className="admin-feature-row__remove"
                onClick={() => removeFeature(idx)}
                aria-label={`Remove feature ${idx + 1}`}
              >
                ✕
              </button>
            </div>
          ))}
          <button type="button" className="admin-add-btn" onClick={addFeature}>
            {t('admin.form.addFeature')}
          </button>
        </div>
      </div>

      <div className="admin-form__section" data-open={openSections.description}>
        {renderSectionHeader('description')}
        <div className="admin-form__section-body" id="section-description">
          {renderMultilingualField(t('admin.form.detailedDescription'), 'description', true)}
        </div>
      </div>

      <div className="admin-form__translate">
        <button
          type="button"
          className="btn btn-secondary"
          onClick={handleAutoTranslate}
          disabled={loading || uploading || autoTranslating}
        >
          <FontAwesomeIcon icon={faLanguage} spin={autoTranslating} />
          {autoTranslating ? t('admin.form.autoTranslating') : t('admin.form.autoTranslate')}
        </button>
        {autoStatus && (
          <p
            className={`admin-import__status ${autoStatus.type === 'success' ? 'admin-import__status--success' : 'admin-import__status--error'}`}
            role={autoStatus.type === 'error' ? 'alert' : 'status'}
          >
            <FontAwesomeIcon icon={autoStatus.type === 'success' ? faCircleCheck : faTriangleExclamation} />
            {autoStatus.message}
          </p>
        )}
      </div>

      <div className="admin-form__footer">
        <button type="button" className="btn btn-secondary" onClick={handleCancel} disabled={loading || uploading || discarding}>
          {discarding ? t('admin.form.saving') : t('admin.form.cancel')}
        </button>
        <button type="submit" className="btn btn-primary" disabled={loading || uploading}>
          {loading ? t('admin.form.saving') : t('admin.form.save')}
        </button>
      </div>
    </form>
  );
}
