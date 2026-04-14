'use client';

import { useState, useCallback } from 'react';
import { Car, CarSpec, CarTechnicalData, MultiLingualString, Language } from '@/types';
import { useLanguage } from '@/hooks/useLanguage';
import { translations } from '@/lib/translations';

interface CarFormProps {
  car: Car | null;
  onSave: (car: Car) => void;
  onCancel: () => void;
}

const LANGUAGES: Language[] = ['en', 'de', 'ar'];
const DEFAULT_MULTILINGUAL = { en: '', de: '', ar: '' };

const DEFAULT_SPECS = [
  { icon: 'fa-gas-pump', labelKey: 'cars.fuel', value: { ...DEFAULT_MULTILINGUAL } },
  { icon: 'fa-cogs', labelKey: 'cars.transmission', value: { ...DEFAULT_MULTILINGUAL } },
  { icon: 'fa-horse', labelKey: 'cars.power', value: { ...DEFAULT_MULTILINGUAL } },
  { icon: 'fa-road', labelKey: 'cars.mileage', value: { ...DEFAULT_MULTILINGUAL } },
  { icon: 'fa-calendar', labelKey: 'cars.registration', value: { ...DEFAULT_MULTILINGUAL } },
  { icon: 'fa-user', labelKey: 'cars.owners', value: { ...DEFAULT_MULTILINGUAL } }
];

export default function CarForm({ car, onSave, onCancel }: CarFormProps) {
  const { t } = useLanguage();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [formData, setFormData] = useState<Car>(() => {
    if (car) {
      const existingSpecs = car.specs || [];
      const mergedSpecs = DEFAULT_SPECS.map(ds => {
        const legacyLabelKey = ds.labelKey.replace('cars.', 'cars.specs.');
        const existing = existingSpecs.find(es => es.labelKey === ds.labelKey || es.labelKey === legacyLabelKey);
        
        if (existing) {
          let translatedValue = { ...DEFAULT_MULTILINGUAL };
          
          if (existing.valueKey) {
            translatedValue = {
              en: (translations.en as Record<string, string>)[existing.valueKey] || existing.valueKey,
              de: (translations.de as Record<string, string>)[existing.valueKey] || existing.valueKey,
              ar: (translations.ar as Record<string, string>)[existing.valueKey] || existing.valueKey
            };
          } else if (existing.value) {
            translatedValue = typeof existing.value === 'string' 
              ? { ...DEFAULT_MULTILINGUAL, en: existing.value } 
              : { ...DEFAULT_MULTILINGUAL, ...existing.value };
          }

          return {
            ...ds,
            value: translatedValue,
          };
        }
        return ds;
      });

      // Existing features handling
      // We convert whatever features map to MultiLingualString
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

      return {
        ...car,
        title: typeof car.title === 'string' ? { ...DEFAULT_MULTILINGUAL, en: car.title } : (car.title || { ...DEFAULT_MULTILINGUAL }),
        description: typeof car.description === 'string' ? { ...DEFAULT_MULTILINGUAL, en: car.description } : (car.description || { ...DEFAULT_MULTILINGUAL }),
        badge: typeof car.badge === 'string' ? { ...DEFAULT_MULTILINGUAL, en: car.badge } : (car.badge || { ...DEFAULT_MULTILINGUAL }),
        images: car.images && car.images.length > 0 ? car.images : (car.image ? [car.image] : []),
        specs: mergedSpecs,
        features: processedFeatures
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
      technicalData: [],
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

  // Drag and Drop Handlers
  const uploadFile = async (file: File) => {
    const data = new FormData();
    data.append('file', file);

    const res = await fetch('/api/admin/upload', {
      method: 'POST',
      body: data
    });

    if (res.ok) {
      const responseData = await res.json();
      const imageUrl = responseData.url;
      setFormData(prev => {
        const newImages = [...(prev.images || []), imageUrl];
        return { ...prev, images: newImages, image: newImages[0] };
      });
    } else {
      alert('Failed to upload image.');
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      setUploading(true);
      for (let i = 0; i < e.dataTransfer.files.length; i++) {
        await uploadFile(e.dataTransfer.files[i]);
      }
      setUploading(false);
    }
  };

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setUploading(true);
      for (let i = 0; i < e.target.files.length; i++) {
        await uploadFile(e.target.files[i]);
      }
      setUploading(false);
      e.target.value = ''; // reset input
    }
  };

  const removeImage = async (index: number) => {
    const imageUrl = formData.images?.[index];
    if (imageUrl && imageUrl.startsWith('/uploads/')) {
      // Physical delete
      await fetch('/api/admin/upload', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: imageUrl })
      });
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
      
      const payload = {
        ...formData,
        images: formData.images?.filter(url => typeof url === 'string' && url.trim() !== '') || [],
        image: formData.images?.[0] || formData.image || ''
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
              <textarea
                value={(formData[field] as MultiLingualString)?.[lang] || ''}
                onChange={(e) => handleMultilingualChange(field, lang, e.target.value)}
                className="admin-input"
                rows={3}
                style={{ width: '100%', resize: 'vertical' }}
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
        
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Year</label>
            <input type="text" name="year" value={formData.year} onChange={handleChange} className="admin-input" style={{ width: '100%' }} required />
          </div>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Mileage</label>
            <input type="text" name="mileage" value={formData.mileage} onChange={handleChange} className="admin-input" style={{ width: '100%' }} required />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', paddingBottom: '1rem' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Price</label>
            <input type="text" name="price" value={formData.price} onChange={handleChange} className="admin-input" style={{ width: '100%' }} required />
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
          onClick={() => document.getElementById('fileUpload')?.click()}
        >
          {uploading ? (
            <p>Uploading files...</p>
          ) : (
            <p>Drag and drop images here, or click to select files</p>
          )}
          <input 
            type="file" 
            id="fileUpload" 
            multiple 
            accept="image/*" 
            style={{ display: 'none' }} 
            onChange={handleFileInput}
          />
        </div>
      </div>

      {/* TECHNICAL DATA */}
      <div className="form-section">
        <h3 style={{ borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '0.5rem', marginBottom: '1rem' }}>Technical Data (Specs)</h3>
        {formData.specs.map((spec, idx) => (
          <div key={idx} style={{ marginBottom: '1.5rem', background: 'rgba(0,0,0,0.1)', padding: '1rem', borderRadius: '8px' }}>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>
              <i className={`fas ${spec.icon}`} style={{ marginRight: '0.5rem' }}></i>
              {t(spec.labelKey)}
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              {LANGUAGES.map(lang => (
                <div key={lang}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--primary-color)', marginBottom: '0.2rem', textTransform: 'uppercase' }}>{lang}</div>
                  <input
                    type="text"
                    value={(spec.value as MultiLingualString)?.[lang] || ''}
                    onChange={(e) => handleSpecChange(idx, lang, e.target.value)}
                    className="admin-input"
                    style={{ width: '100%' }}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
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
