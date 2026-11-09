'use client';

import { useState, useCallback, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChevronLeft, faChevronRight, faTimes } from '@fortawesome/free-solid-svg-icons';
import { useLanguage } from '@/hooks/useLanguage';
import Image from 'next/image';
import CarCard from './CarCard';
import { Car } from '@/types';

export default function CarsSection({ initialCars }: { initialCars: Car[] }) {
  const { t, m } = useLanguage();
  const [lightboxCarId, setLightboxCarId] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  
  // You might want to optionally fetch inside useEffect, but for SSR, using initialCars is enough.
  const cars = initialCars;

  const openLightbox = useCallback((carId: string, index: number) => {
    setLightboxCarId(carId);
    setLightboxIndex(index);
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxCarId(null);
  }, []);

  useEffect(() => {
    if (lightboxCarId) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [lightboxCarId]);

  const navigateLightbox = useCallback((direction: 'prev' | 'next') => {
    if (!lightboxCarId) return;
    const car = cars.find(c => c.id === lightboxCarId);
    if (!car) return;
    const images = car.images && car.images.length > 0 ? car.images : (car.image ? [car.image] : ['/placeholder.jpg']);
    
    setLightboxIndex(prev => {
      if (direction === 'next') {
        return prev < images.length - 1 ? prev + 1 : 0;
      } else {
        return prev > 0 ? prev - 1 : images.length - 1;
      }
    });
  }, [lightboxCarId, cars]);

  // Touch handlers for swiping
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStart === null) return;
    const touchEnd = e.changedTouches[0].clientX;
    const diff = touchStart - touchEnd;

    if (Math.abs(diff) > 50) { // Threshold for swipe
      if (diff > 0) {
        navigateLightbox('next');
      } else {
        navigateLightbox('prev');
      }
    }
    setTouchStart(null);
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!lightboxCarId) return;
      if (e.key === 'ArrowRight') navigateLightbox('next');
      if (e.key === 'ArrowLeft') navigateLightbox('prev');
      if (e.key === 'Escape') closeLightbox();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxCarId, navigateLightbox, closeLightbox]);

  const activeCar = lightboxCarId ? cars.find(c => c.id === lightboxCarId) : null;
  const activeImages = activeCar ? (activeCar.images && activeCar.images.length > 0 ? activeCar.images : (activeCar.image ? [activeCar.image] : ['/placeholder.jpg'])) : [];

  return (
    <section className="section cars-section" id="cars">
      <div className="container">
        <div className="section-header">
          <h2 className="section-title fade-in">{t('cars.title')}</h2>
          <p className="section-subtitle fade-in">{t('cars.subtitle')}</p>
        </div>

        <div className="cars-grid">
          {cars.map((car, index) => (
            <CarCard
              key={car.id}
              car={car}
              onOpenLightbox={openLightbox}
              priority={index < 2}
            />
          ))}
        </div>
      </div>

      {/* Car Image Lightbox */}
      {lightboxCarId && activeCar && (
        <div 
          className="lightbox active" 
          onClick={closeLightbox}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <button className="lightbox-close" onClick={closeLightbox}>
              <FontAwesomeIcon icon={faTimes} />
            </button>
            
            {activeImages.length > 1 && (
              <>
                <button 
                  className="lightbox-nav lightbox-nav-prev" 
                  onClick={(e) => { e.stopPropagation(); navigateLightbox('prev'); }}
                >
                  <FontAwesomeIcon icon={faChevronLeft} />
                </button>
                <button 
                  className="lightbox-nav lightbox-nav-next" 
                  onClick={(e) => { e.stopPropagation(); navigateLightbox('next'); }}
                >
                  <FontAwesomeIcon icon={faChevronRight} />
                </button>
              </>
            )}
            
            <Image
              src={activeImages[lightboxIndex]}
              alt={typeof activeCar.title === 'string' ? activeCar.title : m(activeCar.title)}
              width={1600}
              height={1067}
              priority
              style={{ width: '100%', height: 'auto', maxHeight: '80vh', objectFit: 'contain' }}
            />
            
            <div className="lightbox-footer">
              <div className="lightbox-info">
                <h3>{typeof activeCar.title === 'string' ? activeCar.title : m(activeCar.title)}</h3>
                <p>{lightboxIndex + 1} / {activeImages.length}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}