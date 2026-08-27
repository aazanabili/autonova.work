'use client';

import { useState, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGasPump, faCogs, faHorse, faUsers, faHeart, faArrowRight,
  faChevronLeft, faChevronRight, faChevronDown, faChevronUp,
  faRoad, faCalendarAlt, faCalendarCheck, faUser, faCamera, faTag,
} from '@fortawesome/free-solid-svg-icons';
import { faHeart as faHeartRegular } from '@fortawesome/free-regular-svg-icons';
import { useLanguage } from '@/hooks/useLanguage';
import { Car } from '@/types';
import { WHATSAPP_NUMBER } from '@/lib/constants';

const iconMap: Record<string, typeof faGasPump> = {
  'fa-gas-pump': faGasPump,
  'fa-cogs': faCogs,
  'fa-horse': faHorse,
  'fa-users': faUsers,
  'fa-road': faRoad,
  'fa-calendar': faCalendarAlt,
  'fa-calendar-check': faCalendarCheck,
  'fa-user': faUser,
};

interface CarCardProps {
  car: Car;
  onOpenLightbox: (carId: string, index: number) => void;
  priority?: boolean;
}

export default function CarCard({ car, onOpenLightbox, priority = false }: CarCardProps) {
  const { t, m } = useLanguage();
  
  // PER-CARD STATE - completely isolated
  const [isExpanded, setIsExpanded] = useState(false);
  const [imageIndex, setImageIndex] = useState(0);
  const [isFavorite, setIsFavorite] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const defaultPlaceholder = '/assets/placeholder-car.jpg'; // Adjust if you have a specific placeholder path, otherwise use a fallback string
  const images = car.images && car.images.length > 0 
    ? car.images 
    : (car.image ? [car.image] : ['/placeholder.jpg']); // Assuming /placeholder.jpg exists based on AdminDashboard

  // Hide technical specs whose value is empty (e.g. brand/model/emission left blank)
  const visibleTech = (car.technicalData || []).filter((item) =>
    (item.valueKey ? t(item.valueKey) : m(item.value)).trim().length > 0
  );

  const toggleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsFavorite(prev => !prev);
  };

  const navigateImage = useCallback((direction: 'prev' | 'next', e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    
    setImageIndex(prev => {
      if (direction === 'next') {
        return prev < images.length - 1 ? prev + 1 : 0;
      } else {
        return prev > 0 ? prev - 1 : images.length - 1;
      }
    });
  }, [images.length]);

  const toggleDetails = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsExpanded(prev => !prev);
  };

  const handleImageClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onOpenLightbox(car.id, imageIndex);
  };

  // Touch handlers for image swiping
  const handleTouchStart = (e: React.TouchEvent) => {
    e.stopPropagation();
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    e.stopPropagation();
    if (touchStart === null) return;
    
    const touchEnd = e.changedTouches[0].clientX;
    const diff = touchStart - touchEnd;

    if (Math.abs(diff) > 50) { // Threshold for swipe
      if (diff > 0) {
        navigateImage('next');
      } else {
        navigateImage('prev');
      }
    }
    setTouchStart(null);
  };

  return (
    <div className="car-card fade-in">
      <div 
        className="car-image-container" 
        onClick={handleImageClick}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        style={{ position: 'relative' }}
      >
        <Image
          src={images[imageIndex]}
          alt={`${m(car.title)} ${car.year} - ${car.price}${imageIndex > 0 ? ` (${imageIndex + 1})` : ''} | AutoNova`}
          className="car-image"
          fill
          priority={priority}
          sizes="(max-width: 600px) 100vw, (max-width: 1200px) 50vw, 400px"
          style={{ cursor: 'zoom-in', objectFit: 'cover' }}
        />

        {images.length > 1 && (
          <>
            <button
              className="car-image-nav car-image-nav-prev"
              onClick={(e) => navigateImage('prev', e)}
              aria-label="Previous image"
            >
              <FontAwesomeIcon icon={faChevronLeft} />
            </button>
            <button
              className="car-image-nav car-image-nav-next"
              onClick={(e) => navigateImage('next', e)}
              aria-label="Next image"
            >
              <FontAwesomeIcon icon={faChevronRight} />
            </button>
            <span className="car-image-counter">
              <FontAwesomeIcon icon={faCamera} />
              <span>{imageIndex + 1}/{images.length}</span>
            </span>
          </>
        )}

        <button
          className="car-favorite"
          onClick={toggleFavorite}
        >
          <FontAwesomeIcon icon={isFavorite ? faHeart : faHeartRegular} />
        </button>
      </div>
      <div className="car-content">
        <Link href={`/cars/${car.id}`} className="car-title">{m(car.title)}</Link>
        <p className="car-year">{car.year} &bull; {car.mileage}</p>
        {(car.brand || car.model) && (
          <div className="car-brand-model-row">
            {car.brand && <span className="car-brand">{t('cars.brand')}: {m(car.brand)}</span>}
            {car.model && <span className="car-model">{t('cars.model')}: {m(car.model)}</span>}
          </div>
        )}
        <div className="car-specs">
          {car.specs.map((spec, idx) => (
            <div key={idx} className="car-spec">
              <div className="car-spec-icon">
                <FontAwesomeIcon icon={iconMap[spec.icon] || faGasPump} />
              </div>
              <div className="car-spec-value">{spec.valueKey ? t(spec.valueKey) : m(spec.value)}</div>
              <div className="car-spec-label">{spec.label ? m(spec.label) : (spec.labelKey ? t(spec.labelKey) : '')}</div>
            </div>
          ))}
        </div>

        <div className="car-footer">
          <div>
            <p className="car-price">
              {car.price}
              {car.negotiable && (
                <span className="car-negotiable">
                  <FontAwesomeIcon icon={faTag} />
                  {t('cars.negotiable')}
                </span>
              )}
            </p>
            <p className="car-price-label">{t('cars.price')}</p>
          </div>
          <a
            href={`https://wa.me/${WHATSAPP_NUMBER}?text=I'm interested in the ${m(car.title)}`}
            target="_blank"
            className="car-btn"
            onClick={(e) => e.stopPropagation()}
          >
            <span>{t('cars.inquire')}</span>
            <FontAwesomeIcon icon={faArrowRight} />
          </a>
        </div>

        {(car.descriptionKey || car.description || visibleTech.length > 0 || (car.featuresKeys && car.featuresKeys.length > 0) || (car.features && car.features.length > 0)) && (
          <>
            <button
              className="car-details-toggle"
              onClick={toggleDetails}
            >
              <span>{isExpanded ? t('cars.hideDetails') : t('cars.showDetails')}</span>
              <FontAwesomeIcon icon={isExpanded ? faChevronUp : faChevronDown} />
            </button>

            {isExpanded && (
              <div className="car-details">
                {visibleTech.length > 0 && (
                  <div className="car-details-section">
                    <h4>{t('cars.technicalData')}</h4>
                    <div className="car-technical-grid">
                      {visibleTech.map((item, idx) => (
                        <div key={idx} className="car-technical-item">
                          <span className="car-technical-label">{item.label ? m(item.label) : (item.labelKey ? t(item.labelKey) : '')}</span>
                          <span className="car-technical-value">{item.valueKey ? t(item.valueKey) : m(item.value)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {((car.features?.length ?? 0) > 0 || (car.featuresKeys?.length ?? 0) > 0) && (
                  <div className="car-details-section">
                    <h4>{t('cars.equipment')}</h4>
                    <div className="car-features-grid">
                      {(car.features?.length ?? 0) > 0 
                        ? car.features?.map((feature, idx) => (
                            <span key={idx} className="car-feature-tag">
                              {typeof feature === 'string' ? feature : m(feature)}
                            </span>
                          ))
                        : car.featuresKeys?.map((key, idx) => (
                            <span key={idx} className="car-feature-tag">{t(key)}</span>
                          ))
                      }
                    </div>
                  </div>
                )}

                {(car.descriptionKey || car.description) && (
                  <div className="car-details-section">
                    <h4>{t('cars.description')}</h4>
                    <p className="car-description">{car.descriptionKey ? t(car.descriptionKey) : m(car.description)}</p>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}