'use client';

import { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCheckCircle, faTimes } from '@fortawesome/free-solid-svg-icons';
import { useLanguage } from '@/hooks/useLanguage';
import Image from 'next/image';
import { galleryImages } from '@/lib/constants';

interface LightboxProps {
  isOpen: boolean;
  image: { src: string; alt: string } | null;
  onClose: () => void;
}

function Lightbox({ isOpen, image, onClose }: LightboxProps) {
  if (!isOpen || !image) return null;

  return (
    <div className={`lightbox ${isOpen ? 'active' : ''}`} onClick={onClose}>
      <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
        <button className="lightbox-close" onClick={onClose}>
          <FontAwesomeIcon icon={faTimes} />
        </button>
        <Image 
          src={image.src} 
          alt={image.alt} 
          width={1200} 
          height={800} 
          style={{ width: '100%', height: 'auto', maxHeight: '80vh', objectFit: 'contain' }} 
        />
      </div>
    </div>
  );
}

export default function AboutSection() {
  const { t } = useLanguage();
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; alt: string } | null>(null);

  const openLightbox = (src: string, alt: string) => {
    setLightboxImage({ src, alt });
    setLightboxOpen(true);
  };

  const closeLightbox = () => {
    setLightboxOpen(false);
    setLightboxImage(null);
  };

  const features = [
    { key: 'about.f1' },
    { key: 'about.f2' },
    { key: 'about.f3' },
    { key: 'about.f4' },
  ];

  return (
    <>
      <section className="section about-section" id="about">
        <div className="container">
          <div className="about-grid">
            <div className="about-content fade-in">
              <h3>{t('about.title')}</h3>
              <p>{t('about.p1')}</p>
              <p>{t('about.p2')}</p>
              <div className="about-features">
                {features.map((feature) => (
                  <div key={feature.key} className="about-feature">
                    <FontAwesomeIcon icon={faCheckCircle} />
                    <span>{t(feature.key)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="gallery-grid fade-in">
              {galleryImages.map((image, idx) => (
                <div 
                  key={idx} 
                  className="gallery-item"
                  onClick={() => openLightbox(image.src, image.alt)}
                >
                  <div style={{ position: 'relative', width: '100%', height: '100%' }}>
                    <Image 
                      src={image.src} 
                      alt={image.alt} 
                      fill
                      sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      style={{ objectFit: 'cover' }} 
                    />
                  </div>
                  <div className="gallery-overlay">{image.caption}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <Lightbox 
        isOpen={lightboxOpen} 
        image={lightboxImage} 
        onClose={closeLightbox} 
      />
    </>
  );
}
