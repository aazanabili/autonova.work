'use client';

import { useState, useEffect, useRef } from 'react';
import { Car, CarSpec, CarTechnicalData, MultiLingualString, Language } from '@/types';
import { useLanguage } from '@/hooks/useLanguage';
import { translations } from '@/lib/translations';

interface CarFormProps {
  car: Car | null;
  onSave: (car: Car) => void;
  onCancel: () => void;
}

const LANGUAGES: Language[] = ['en', 'de', 'ar'];
const DEFAULT_MULTILINGUAL: MultiLingualString = { en: '', de: '', ar: '' };

const STANDARD_TECH_PROPS = [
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

// Helper for resolving data values (handles keys, strings, or objects)
const resolveValue = (item: any): MultiLingualString => {
  if (!item) return { ...DEFAULT_MULTILINGUAL };
  if (item.valueKey) {
    return {
      en: (translations.en as any)[item.valueKey] || item.valueKey,
      de: (translations.de as any)[item.valueKey] || item.valueKey,
      ar: (translations.ar as any)[item.valueKey] || item.valueKey
    };
  }
  // If it's a key that looks like a translation key but is stored in 'value' field
  if (typeof item.value === 'string' && item.value.includes('.')) {
    const key = item.value;
    const resolved = {
      en: (translations.en as any)[key] || key,
      de: (translations.de as any)[key] || key,
      ar: (translations.ar as any)[key] || key
    };
    // Only return if it actually resolved to something else (sanity check)
    if (resolved.en !== key) return resolved;
  }
  if (typeof item.value === 'string') {
    return { en: item.value, de: item.value, ar: item.value };
  }
  // If item is already an object but might be missing languages
  if (typeof item === 'object' && (item.en || item.de || item.ar)) {
    return { ...DEFAULT_MULTILINGUAL, ...item };
  }
  return { ...DEFAULT_MULTILINGUAL, ...(item.value || {}) };
};

// Custom component for auto-expanding textarea (DECLARED OUTSIDE TO PREVENT RE-MOUNTING)
const AutoExpandingTextarea = ({ value, onChange, placeholder, className, style }: any) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  
  const adjustHeight = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  };

  useEffect(() => {
    adjustHeight();
  }, [value]);

  return (
    <textarea
      ref={textareaRef}
      value={value}
      onChange={(e) => {
        onChange(e.target.value);
      }}
      placeholder={placeholder}
      className={className}
      rows={3}
      style={{ ...style, overflow: 'hidden' }}
    />
  );
};

export default function CarForm({ car, onSave, onCancel }: CarFormProps) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);

  const [formData, setFormData] = useState<Car>(() => {
    if (car) {
      const existingSpecs = car.specs || [];
      const existingTech = car.technicalData || [];

      // Improved lookup helper
      const findItem = (list: any[], key: string) => {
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

      // Existing features handling
      let processedFeatures: MultiLingualString[] = [];
      if (car.features) {
        processedFeatures = car.features.map(f => {
          if (typeof f === 'string') return { ...DEFAULT_MULTILINGUAL, en: f };
          return { ...DEFAULT_MULTILINGUAL, ...f };
        });
      } else if (car.featuresKeys && car.featuresKeys.length > 0) {
        processedFeatures = car.featuresKeys.map(k => ({ 
          en: (translations.en as Record<string, string>)[k] || k,
          de: (translations.de as Record<string, string>)[k] || k,
          ar: (translations.ar as Record<string, string>)[k] || k
        }));
      }

      const resolvedTitle = car.titleKey 
        ? resolveValue({ valueKey: car.titleKey }) 
        : resolveValue({ value: car.title });

      const resolvedDescription = car.descriptionKey 
        ? resolveValue({ valueKey: car.descriptionKey }) 
        : resolveValue({ value: car.description });

      const resolvedBadge = car.badgeKey 
        ? resolveValue({ valueKey: car.badgeKey }) 
        : resolveValue({ value: car.badge });

      return {
        ...car,
        title: resolvedTitle,
        description: resolvedDescription,
        badge: resolvedBadge,
        images: car.images && car.images.length > 0 ? car.images : (car.image ? [car.image] : []),
        specs: mergedSpecs,
        features: processedFeatures,
        technicalData: STANDARD_TECH_PROPS.map(prop => {
          const foundInTech = findItem(existingTech, prop.key);
          const foundInSpecs = findItem(existingSpecs, prop.key);
          
          return {
            labelKey: prop.key,
            label: {
              en: (translations.en as any)[prop.key] || prop.key,
              de: (translations.de as any)[prop.key] || prop.key,
              ar: (translations.ar as any)[prop.key] || prop.key
            },
            value: foundInTech ? resolveValue(foundInTech) : (foundInSpecs ? resolveValue(foundInSpecs) : { ...DEFAULT_MULTILINGUAL })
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
          en: (translations.en as any)[p.key] || p.key,
          de: (translations.de as any)[p.key] || p.key,
          ar: (translations.ar as any)[p.key] || p.key
        },
        value: { ...DEFAULT_MULTILINGUAL }
      })),
      featuresKeys: [],
      features: []
    } as unknown as Car;
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    // @ts-ignore
    const checked = type === 'checkbox' ? e.target.checked : undefined;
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

  const handleSpecChange = (idx: number, lang: Language, value: string) => {
    setFormData(prev => {
      const newSpecs = [...prev.specs];
      const currentVal = newSpecs[idx].value as MultiLingualString;
      newSpecs[idx] = { ...newSpecs[idx], value: { ...currentVal, [lang]: value } };
      return { ...prev, specs: newSpecs };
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

  const addTechDataItem = () => {
    setFormData(prev => ({
      ...prev,
      technicalData: [...(prev.technicalData || []), { label: { ...DEFAULT_MULTILINGUAL }, value: { ...DEFAULT_MULTILINGUAL } }]
    }));
  };

  const removeTechDataItem = (idx: number) => {
    setFormData(prev => {
      const next = [...(prev.technicalData || [])];
      next.splice(idx, 1);
      return { ...prev, technicalData: next };
    });
  };

  const handleTechDataChange = (idx: number, part: 'label' | 'value', lang: Language, value: string) => {
    setFormData(prev => {
      const next = [...(prev.technicalData || [])];
      // @ts-ignore
      const currentPart = next[idx][part] as MultiLingualString;
      next[idx] = { ...next[idx], [part]: { ...currentPart, [lang]: value } };
      return { ...prev, technicalData: next };
    });
  };

  // ── Client-side compression before upload ──────────────────────────────────
  const compressImageClient = (file: File): Promise<Blob> => {
    return new Promise((resolve) => {
      // Skip compression for small files < 300KB — not worth the CPU cost
      if (file.size < 300 * 1024) { resolve(file); return; }

      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const MAX = 1800; // cap before sending to server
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
          0.82   // ~82% JPEG quality — sharp will re-encode to WebP server-side
        );
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
      img.src = url;
    });
  };

  // ── Single file upload (compressed first) ─────────────────────────────────
  const uploadFile = async (file: File): Promise<string | null> => {
    const carId = formData.id;
    if (!carId) {
      alert('Please save the car first before uploading images.');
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

  // ── Parallel batch upload with progress tracking ───────────────────────────
  const uploadFiles = async (files: File[]) => {
    if (!files.length) return;
    setUploading(true);
    setUploadProgress({ done: 0, total: files.length });

    const CONCURRENCY = 3; // upload up to 3 at once
    const results: (string | null)[] = new Array(files.length).fill(null);
    let done = 0;

    // Process in batches of CONCURRENCY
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const isEditing = !!car;
      
      // Sync specs from technicalData before saving
      const updatedSpecs = DEFAULT_SPECS.map(spec => {
        const found = formData.technicalData?.find((it: any) => it.labelKey === spec.labelKey || (it.label?.en && it.label.en === (translations.en as any)[spec.labelKey]));
        return {
          ...spec,
          value: found?.value || spec.value
        };
      });

      // Also sync top-level year and mileage if they changed in the table
      const yearSpec = updatedSpecs.find(s => s.labelKey === 'cars.registration');
      const mileageSpec = updatedSpecs.find(s => s.labelKey === 'cars.mileage');

      const payload = {
        ...formData,
        year: yearSpec?.value && typeof yearSpec.value !== 'string' ? yearSpec.value.en : formData.year,
        mileage: mileageSpec?.value && typeof mileageSpec.value !== 'string' ? mileageSpec.value.en : formData.mileage,
        images: formData.images?.filter((url): url is string => typeof url === 'string' && url.trim() !== '') || [],
        image: (formData.images?.[0] as string) || formData.image || '',
        specs: updatedSpecs
      };

      const res = await fetch('/api/admin/cars', {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        const data = await res.json();
        onSave(data.car);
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
  
  // Helper bindings
  const renderMultiLingualInput = (label: string, field: keyof Car, isTextArea = false) => (
    <div style={{ marginBottom: '1.5rem' }}>
      <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>{label}</label>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
        {LANGUAGES.map(lang => (
          <div key={`${field}-${lang}`}>
            <div style={{ fontSize: '0.8rem', color: 'var(--primary-color)', marginBottom: '0.2rem', textTransform: 'uppercase' }}>{lang}</div>
            {isTextArea ? (
              <AutoExpandingTextarea
                value={(formData[field] as MultiLingualString)?.[lang] || ''}
                onChange={(val: string) => handleMultilingualChange(field, lang, val)}
                className="admin-input"
                style={{ width: '100%', resize: 'none' }}
              />
            ) : (
              <input
                type="text"
                value={(formData[field] as MultiLingualString)?.[lang] || ''}
                onChange={(e) => handleMultilingualChange(field, lang, e.target.value)}
                className="admin-input"
                style={{ width: '100%' }}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="car-form" style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
      
      <style>{`
        .admin-input {
          padding: 0.75rem 1rem;
          border-radius: 8px;
          border: 1px solid rgba(255, 255, 255, 0.1);
          background: rgba(0, 0, 0, 0.2);
          color: var(--text-light);
          outline: none;
          font-family: inherit;
        }
        .admin-input:focus {
          border-color: var(--primary-color);
        }
        .dropzone {
          border: 2px dashed rgba(255, 255, 255, 0.2);
          border-radius: 12px;
          padding: 3rem 1rem;
          text-align: center;
          cursor: pointer;
          transition: all 0.3s ease;
          background: rgba(0, 0, 0, 0.2);
        }
        .dropzone.drag-active, .dropzone:hover {
          border-color: var(--primary-color);
          background: rgba(var(--primary-color-rgb, 14, 165, 233), 0.1);
        }
      `}</style>
      
      <div className="form-section">
        <h3 style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>General Details</h3>
        
        {renderMultiLingualInput('Car Title', 'title')}
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', paddingBottom: '1rem' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Price (€)</label>
            <input type="text" name="price" value={formData.price} onChange={handleChange} className="admin-input" style={{ width: '100%' }} required placeholder="e.g. 15.900" />
          </div>
          <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center', paddingTop: '1.5rem' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input type="checkbox" name="negotiable" checked={formData.negotiable} onChange={handleChange} style={{ width: '1.2rem', height: '1.2rem' }} />
              Negotiable
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
              <input type="checkbox" name="featured" checked={formData.featured} onChange={handleChange} style={{ width: '1.2rem', height: '1.2rem' }} />
              Featured (Homepage)
            </label>
          </div>
        </div>

        {renderMultiLingualInput('Badge (e.g. SOLD, NEW)', 'badge')}
      </div>

      {/* DRAG & DROP IMAGES */}
      <div className="form-section">
        <h3 style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>Images</h3>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '1rem', marginBottom: '1.5rem' }}>
          {formData.images?.map((img, idx) => (
            <div key={idx} style={{ position: 'relative', borderRadius: '8px', overflow: 'hidden', background: '#111', aspectRatio: '16/9' }}>
              <img src={img} alt={`Img ${idx}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              <button
                type="button"
                onClick={() => removeImage(idx)}
                style={{ position: 'absolute', top: '5px', right: '5px', background: 'rgba(255,0,0,0.8)', color: 'white', border: 'none', borderRadius: '50%', width: '25px', height: '25px', cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '12px' }}
              >
                ✕
              </button>
            </div>
          ))}
        </div>

        <div
          className={`dropzone ${dragActive ? 'drag-active' : ''}`}
          onDragEnter={(e) => { e.preventDefault(); e.stopPropagation(); setDragActive(true); }}
          onDragLeave={(e) => { e.preventDefault(); e.stopPropagation(); setDragActive(false); }}
          onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
          onDrop={handleDrop}
          onClick={() => !uploading && document.getElementById('fileUpload')?.click()}
          style={{ cursor: uploading ? 'not-allowed' : 'pointer' }}
        >
          {uploading ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.75rem' }}>
              <p style={{ margin: 0 }}>
                {uploadProgress
                  ? `Uploading ${uploadProgress.done} / ${uploadProgress.total} images…`
                  : 'Preparing upload…'}
              </p>
              {uploadProgress && (
                <div style={{ width: '80%', maxWidth: '300px', height: '6px', background: 'rgba(255,255,255,0.1)', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%',
                    width: `${(uploadProgress.done / uploadProgress.total) * 100}%`,
                    background: 'var(--primary-color)',
                    borderRadius: '3px',
                    transition: 'width 0.3s ease',
                  }} />
                </div>
              )}
              <p style={{ margin: 0, fontSize: '0.8rem', opacity: 0.6 }}>Images are auto-compressed &amp; converted to WebP</p>
            </div>
          ) : (
            <>
              <p style={{ margin: 0 }}>Drag &amp; drop images here, or click to select</p>
              <p style={{ margin: '0.4rem 0 0', fontSize: '0.8rem', opacity: 0.5 }}>Auto-compressed to WebP · Multiple files supported</p>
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

      {/* TECHNICAL SPECS (ICONS) REMOVED - NOW DERIVED FROM TABLE */}

      {/* DETAILED TECHNICAL DATA - REDESIGNED FOR SIMPLICITY */}
      <div className="form-section">
        <h3 style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.5rem', marginBottom: '1.5rem' }}>
          Technical Specifications
        </h3>

        {/* Header for the grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '160px 1fr 1fr 1fr 40px', gap: '1rem', marginBottom: '0.5rem', padding: '0 0.5rem', opacity: 0.6, fontSize: '0.75rem', fontWeight: 600, textTransform: 'uppercase' }}>
          <div>Property</div>
          <div>English</div>
          <div>Deutsch</div>
          <div>العربية</div>
          <div></div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {(formData.technicalData || []).map((item: any, idx) => {
            const standardProp = STANDARD_TECH_PROPS.find(p => p.key === item.labelKey);

            return (
              <div 
                key={idx} 
                className="tech-data-row"
                style={{ 
                  display: 'grid', 
                  gridTemplateColumns: '170px 1fr 1fr 1fr', 
                  gap: '1rem', 
                  alignItems: 'center',
                  background: 'rgba(var(--primary-color-rgb), 0.03)',
                  padding: '0.5rem',
                  borderBottom: '1px solid rgba(255,255,255,0.05)'
                }}
              >
                {/* Property Label */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <i className={`fas ${standardProp?.icon}`} style={{ color: 'var(--primary-color)', width: '1.2rem' }}></i>
                  <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>{item.label?.en}</span>
                </div>

                {/* Multilingual Values */}
                {LANGUAGES.map(lang => (
                  <input 
                    key={lang}
                    type="text" 
                    value={item.value?.[lang] || ''} 
                    onChange={(e) => handleTechDataChange(idx, 'value', lang, e.target.value)}
                    placeholder={`${lang.toUpperCase()} Value...`}
                    className="admin-input"
                    style={{ width: '100%', fontSize: '0.85rem', padding: '0.4rem' }}
                  />
                ))}
              </div>
            );
          })}
        </div>
      </div>

      {/* EQUIPMENT (FEATURES) */}
      <div className="form-section">
        <h3 style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>Equipment / Ausstattung</h3>
        {formData.features?.map((feature, idx) => (
          <div key={idx} style={{ display: 'flex', gap: '1rem', marginBottom: '1rem', alignItems: 'flex-start' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem', flex: 1 }}>
              {LANGUAGES.map(lang => (
                <div key={lang}>
                  <input
                    type="text"
                    value={(feature as MultiLingualString)?.[lang] || ''}
                    onChange={(e) => handleFeatureChange(idx, lang, e.target.value)}
                    className="admin-input"
                    style={{ width: '100%' }}
                    placeholder={`Feature in ${lang}`}
                  />
                </div>
              ))}
            </div>
            <button type="button" className="btn btn-secondary" style={{ padding: '0.75rem', borderColor: '#ff4d4d', color: '#ff4d4d' }} onClick={() => removeFeature(idx)}>
              ✕
            </button>
          </div>
        ))}
        <button type="button" className="btn btn-secondary" style={{ marginTop: '0.5rem' }} onClick={addFeature}>+ Add Feature</button>
      </div>

      <div className="form-section">
        <h3 style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>Description</h3>
        {renderMultiLingualInput('Detailed Description', 'description', true)}
      </div>

      <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '2rem' }}>
        <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={loading || uploading}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={loading || uploading}>
          {loading ? 'Saving...' : 'Save Car'}
        </button>
      </div>
    </form>
  );
}
