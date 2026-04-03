'use client';

import { useState, useCallback, useEffect } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGasPump, faCogs, faHorse, faUsers, faHeart, faStar, faArrowRight,
  faChevronLeft, faChevronRight, faChevronDown, faChevronUp,
  faRoad, faCalendarAlt, faUser, faCamera, faTag, faTimes,
} from '@fortawesome/free-solid-svg-icons';
import { faHeart as faHeartRegular } from '@fortawesome/free-regular-svg-icons';
import { useLanguage } from '@/hooks/useLanguage';
import { cars } from '@/lib/constants';
import { WHATSAPP_NUMBER } from '@/lib/constants';

const iconMap: Record<string, typeof faGasPump> = {
  'fa-gas-pump': faGasPump,
  'fa-cogs': faCogs,
  'fa-horse': faHorse,
  'fa-users': faUsers,
  'fa-road': faRoad,
  'fa-calendar': faCalendarAlt,
  'fa-user': faUser,
};

export default function CarsSection() {
  const { t } = useLanguage();
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [imageIndexes, setImageIndexes] = useState<Record<string, number>>({});
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());
  const [lightboxCarId, setLightboxCarId] = useState<string | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [touchStart, setTouchStart] = useState<number | null>(null);

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setFavorites(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const getImageIndex = (carId: string) => imageIndexes[carId] || 0;

  const navigateImage = useCallback((carId: string, direction: 'prev' | 'next', totalImages: number, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setImageIndexes(prev => {
      const current = prev[carId] || 0;
      let next: number;
      if (direction === 'next') {
        next = current < totalImages - 1 ? current + 1 : 0;
      } else {
        next = current > 0 ? current - 1 : totalImages - 1;
      }
      return { ...prev, [carId]: next };
    });
  }, []);

  const toggleDetails = useCallback((carId: string) => {
    setExpandedCards(prev => {
      const next = new Set(prev);
      if (next.has(carId)) {
        next.delete(carId);
      } else {
        next.add(carId);
      }
      return next;
    });
  }, []);

  const openLightbox = (carId: string, index: number) => {
    setLightboxCarId(carId);
    setLightboxIndex(index);
  };

  const closeLightbox = () => {
    setLightboxCarId(null);
  };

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
    const images = car.images || [car.image];
    
    setLightboxIndex(prev => {
      if (direction === 'next') {
        return prev < images.length - 1 ? prev + 1 : 0;
      } else {
        return prev > 0 ? prev - 1 : images.length - 1;
      }
    });
  }, [lightboxCarId]);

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
  }, [lightboxCarId, navigateLightbox]);

  const activeCar = lightboxCarId ? cars.find(c => c.id === lightboxCarId) : null;
  const activeImages = activeCar ? (activeCar.images || [activeCar.image]) : [];

  return (
    <section className="section cars-section" id="cars">
      <div className="container">
        <div className="section-header">
          <h2 className="section-title fade-in">{t('cars.title')}</h2>
          <p className="section-subtitle fade-in">{t('cars.subtitle')}</p>
        </div>

        <div className="cars-grid">
          {cars.map((car) => {
            const images = car.images || [car.image];
            const currentIndex = getImageIndex(car.id);
            const isExpanded = expandedCards.has(car.id);

            return (
              <div
                key={car.id}
                className={`car-card fade-in ${car.featured ? 'featured-car' : ''}`}
              >
                <div className="car-image-container" onClick={() => openLightbox(car.id, currentIndex)}>
                  <img src={images[currentIndex]} alt={car.title} className="car-image" style={{ cursor: 'zoom-in' }} />

                  {images.length > 1 && (
                    <>
                      <button
                        className="car-image-nav car-image-nav-prev"
                        onClick={(e) => navigateImage(car.id, 'prev', images.length, e)}
                        aria-label="Previous image"
                      >
                        <FontAwesomeIcon icon={faChevronLeft} />
                      </button>
                      <button
                        className="car-image-nav car-image-nav-next"
                        onClick={(e) => navigateImage(car.id, 'next', images.length, e)}
                        aria-label="Next image"
                      >
                        <FontAwesomeIcon icon={faChevronRight} />
                      </button>
                      <span className="car-image-counter">
                        <FontAwesomeIcon icon={faCamera} />
                        <span>{currentIndex + 1}/{images.length}</span>
                      </span>
                    </>
                  )}

                  {car.badgeKey && (
                    <span className="car-badge">{t(car.badgeKey)}</span>
                  )}
                  {!car.featured && (
                    <button
                      className="car-favorite"
                      onClick={(e) => toggleFavorite(car.id, e)}
                    >
                      <FontAwesomeIcon icon={favorites.has(car.id) ? faHeart : faHeartRegular} />
                    </button>
                  )}
                </div>
                <div className="car-content">
                  {car.featured && (
                    <span className="featured-badge">
                      <FontAwesomeIcon icon={faStar} />
                      <span>{t('cars.featured')}</span>
                    </span>
                  )}
                  <h3 className="car-title">{car.title}</h3>
                  <p className="car-year">{car.year} &bull; {car.mileage}</p>
                  <div className="car-specs">
                    {car.specs.map((spec, idx) => (
                      <div key={idx} className="car-spec">
                        <div className="car-spec-icon">
                          <FontAwesomeIcon icon={iconMap[spec.icon] || faGasPump} />
                        </div>
                        <div className="car-spec-value">{spec.valueKey ? t(spec.valueKey) : spec.value}</div>
                        <div className="car-spec-label">{t(spec.labelKey)}</div>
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
                      href={`https://wa.me/${WHATSAPP_NUMBER}?text=I'm interested in the ${car.title}`}
                      target="_blank"
                      className="car-btn"
                    >
                      <span>{t('cars.inquire')}</span>
                      <FontAwesomeIcon icon={faArrowRight} />
                    </a>
                  </div>

                  {(car.descriptionKey || car.technicalData || car.featuresKeys) && (
                    <>
                      <button
                        className="car-details-toggle"
                        onClick={() => toggleDetails(car.id)}
                      >
                        <span>{isExpanded ? t('cars.hideDetails') : t('cars.showDetails')}</span>
                        <FontAwesomeIcon icon={isExpanded ? faChevronUp : faChevronDown} />
                      </button>

                      {isExpanded && (
                        <div className="car-details">
                          {car.technicalData && (
                            <div className="car-details-section">
                              <h4>{t('cars.technicalData')}</h4>
                              <div className="car-technical-grid">
                                {car.technicalData.map((item, idx) => (
                                  <div key={idx} className="car-technical-item">
                                    <span className="car-technical-label">{t(item.labelKey)}</span>
                                    <span className="car-technical-value">{item.valueKey ? t(item.valueKey) : item.value}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {car.featuresKeys && car.featuresKeys.length > 0 && (
                            <div className="car-details-section">
                              <h4>{t('cars.equipment')}</h4>
                              <div className="car-features-grid">
                                {car.featuresKeys.map((key, idx) => (
                                  <span key={idx} className="car-feature-tag">{t(key)}</span>
                                ))}
                              </div>
                            </div>
                          )}

                          {car.descriptionKey && (
                            <div className="car-details-section">
                              <h4>{t('cars.description')}</h4>
                              <p className="car-description">{t(car.descriptionKey)}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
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
            
            <img src={activeImages[lightboxIndex]} alt={activeCar.title} />
            
            <div className="lightbox-footer">
              <div className="lightbox-info">
                <h3>{activeCar.title}</h3>
                <p>{lightboxIndex + 1} / {activeImages.length}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
