'use client';

import { useState, useCallback, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGasPump, faCogs, faHorse, faUsers, faArrowLeft,
  faChevronLeft, faChevronRight, faCamera, faTag,
  faArrowRight, faShareNodes, faCalendarCheck,
} from '@fortawesome/free-solid-svg-icons';
import { useLanguage } from '@/hooks/useLanguage';
import SourceBadge from '@/components/SourceBadge';
import { isSourceFallback } from '@/lib/ml-contract';
import { Car, MultiLingualString } from '@/types';
import { WHATSAPP_NUMBER } from '@/lib/constants';

const iconMap: Record<string, typeof faGasPump> = {
  'fa-gas-pump': faGasPump,
  'fa-cogs': faCogs,
  'fa-horse': faHorse,
  'fa-users': faUsers,
  'fa-calendar-check': faCalendarCheck,
};

export default function CarDetailClient({ car }: { car: Car }) {
  const { t, m, language } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  /**
   * The gallery stage is DYNAMIC: it adopts each photo's own aspect ratio
   * (clamped to keep the page composed) and shows the photo uncropped. The
   * old fixed 16/10 box cropped every car differently — the same complaint
   * on every listing page.
   */
  const [stageRatio, setStageRatio] = useState(1.6);

  const handleStageLoad = useCallback((e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    const ratio = img.naturalWidth / img.naturalHeight;
    if (Number.isFinite(ratio) && ratio > 0) {
      setStageRatio(Math.min(Math.max(ratio, 1.2), 1.9));
    }
  }, []);

  const images = car.images && car.images.length > 0
    ? car.images
    : (car.image ? [car.image] : ['/placeholder.jpg']);

  const navigateImage = useCallback((direction: 'prev' | 'next') => {
    setActiveIndex(prev => {
      if (direction === 'next') {
        return prev < images.length - 1 ? prev + 1 : 0;
      }
      return prev > 0 ? prev - 1 : images.length - 1;
    });
  }, [images.length]);

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStart === null) return;
    const diff = touchStart - e.changedTouches[0].clientX;
    if (Math.abs(diff) > 50) {
      navigateImage(diff > 0 ? 'next' : 'prev');
    }
    setTouchStart(null);
  };

  useEffect(() => {
    if (lightboxOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [lightboxOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!lightboxOpen) return;
      if (e.key === 'ArrowRight') navigateImage('next');
      if (e.key === 'ArrowLeft') navigateImage('prev');
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen, navigateImage]);

  const carTitle = m(car.title);

  // Hide technical specs whose value is empty (e.g. brand/model/emission left blank)
  const visibleTech = (car.technicalData || []).filter((item) =>
    (item.valueKey ? t(item.valueKey) : m(item.value)).trim().length > 0
  );

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: carTitle,
          text: `${carTitle} ${car.year} - ${car.price} | AutoNova`,
          url: window.location.href,
        });
      } catch {}
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(window.location.href);
    }
  };

  return (
    <section className="car-detail-section">
      <div className="container">
        <Link href="/cars" className="car-detail-back">
          <FontAwesomeIcon icon={faArrowLeft} />
          <span>{t('cars.backToInventory')}</span>
        </Link>

        <div className="car-detail-layout">
          <div className="car-detail-gallery">
            <div
              className="car-detail-main-image"
              onClick={() => setLightboxOpen(true)}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              style={{ position: 'relative', cursor: 'zoom-in', aspectRatio: stageRatio }}
            >
              <Image
                src={images[activeIndex]}
                alt={`${carTitle} ${car.year} - ${car.price}${activeIndex > 0 ? ` (${activeIndex + 1})` : ''} | AutoNova`}
                fill
                priority
                sizes="(max-width: 900px) 100vw, 62vw"
                onLoad={handleStageLoad}
                style={{ objectFit: 'contain' }}
              />

              {images.length > 1 && (
                <>
                  <button
                    className="car-image-nav car-image-nav-prev"
                    onClick={(e) => { e.stopPropagation(); navigateImage('prev'); }}
                    aria-label="Previous image"
                  >
                    <FontAwesomeIcon icon={faChevronLeft} />
                  </button>
                  <button
                    className="car-image-nav car-image-nav-next"
                    onClick={(e) => { e.stopPropagation(); navigateImage('next'); }}
                    aria-label="Next image"
                  >
                    <FontAwesomeIcon icon={faChevronRight} />
                  </button>
                  <span className="car-image-counter">
                    <FontAwesomeIcon icon={faCamera} />
                    <span>{activeIndex + 1}/{images.length}</span>
                  </span>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div className="car-detail-thumbnails">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    className={`car-detail-thumbnail ${idx === activeIndex ? 'active' : ''}`}
                    onClick={() => setActiveIndex(idx)}
                  >
                    <Image
                      src={img}
                      alt={`${carTitle} ${car.year} - View ${idx + 1}`}
                      fill
                      sizes="80px"
                      style={{ objectFit: 'cover' }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="car-detail-info">
            <div className="car-detail-header">
              {/* No SourceBadge on the title: `verbatim` by decree. */}
              <h1 className="car-detail-title">{carTitle}</h1>
              <p className="car-detail-subtitle">{car.year} &bull; {car.mileage}</p>
              {(car.brand || car.model) && (
                <div className="car-detail-brand-model">
                  {car.brand && <span className="car-detail-brand">{t('cars.brand')}: {m(car.brand)}</span>}
                  {car.model && <span className="car-detail-model">{t('cars.model')}: {m(car.model)}</span>}
                </div>
              )}
              <div className="car-detail-price-row">
                <div>
                  <p className="car-detail-price">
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
                <button className="car-detail-share" onClick={handleShare} aria-label="Share">
                  <FontAwesomeIcon icon={faShareNodes} />
                </button>
              </div>
            </div>

            <div className="car-detail-specs">
              {car.specs.map((spec, idx) => (
                <div key={idx} className="car-detail-spec">
                  <div className="car-detail-spec-icon">
                    <FontAwesomeIcon icon={iconMap[spec.icon] || faGasPump} />
                  </div>
                  <div>
                    <div className="car-detail-spec-value">
                      {spec.valueKey ? t(spec.valueKey) : m(spec.value)}
                      {!spec.valueKey && <SourceBadge compact value={spec.value as string | MultiLingualString | undefined} />}
                    </div>
                    {/* Dictionary first — a `label` object may be a legacy
                        German copy that must not shadow the translation. */}
                    <div className="car-detail-spec-label">
                      {spec.labelKey ? t(spec.labelKey) : (spec.label ? m(spec.label) : '')}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="car-detail-actions">
              <a
                href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(t('cars.whatsappMessage').replace('{title}', carTitle))}`}
                target="_blank"
                className="car-detail-btn-primary"
              >
                <span>{t('cars.inquire')}</span>
                <FontAwesomeIcon icon={faArrowRight} />
              </a>
              <Link href="/cars" className="car-detail-btn-secondary">
                {t('cars.viewAllCars')}
              </Link>
            </div>
          </div>
        </div>

        {(visibleTech.length > 0 || (car.featuresKeys && car.featuresKeys.length > 0) || (car.features && car.features.length > 0) || car.descriptionKey || car.description) && (
          <div className="car-detail-full-sections">
            {visibleTech.length > 0 && (
              <div className="car-details-section">
                <h3>{t('cars.technicalData')}</h3>
                <div className="car-technical-grid">
                  {visibleTech.map((item, idx) => (
                    <div key={idx} className="car-technical-item">
                      {/* Dictionary first — never let a legacy German label
                          object shadow the translated labelKey. */}
                      <span className="car-technical-label">
                        {item.labelKey ? t(item.labelKey) : (item.label ? m(item.label) : '')}
                      </span>
                      <span className="car-technical-value">
                        {item.valueKey ? t(item.valueKey) : m(item.value)}
                        {!item.valueKey && <SourceBadge value={item.value as string | MultiLingualString | undefined} />}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {((car.features?.length ?? 0) > 0 || (car.featuresKeys?.length ?? 0) > 0) && (
              <div className="car-details-section">
                <h3>
                  {t('cars.equipment')}
                  {(car.features ?? []).some(f => typeof f === 'object' && isSourceFallback(f, language)) && (
                    <span className="source-badge">{t('cars.originalFromSeller')}</span>
                  )}
                </h3>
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
                <h3>{t('cars.description')}</h3>
                <p className="car-description">
                  {car.descriptionKey ? t(car.descriptionKey) : m(car.description)}
                  {!car.descriptionKey && <SourceBadge value={car.description} />}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {lightboxOpen && (
        <div
          className="lightbox active"
          onClick={() => setLightboxOpen(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={(e) => {
            handleTouchEnd(e);
          }}
        >
          <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
            <button className="lightbox-close" onClick={() => setLightboxOpen(false)}>
              <FontAwesomeIcon icon={faChevronLeft} />
            </button>

            {images.length > 1 && (
              <>
                <button
                  className="lightbox-nav lightbox-nav-prev"
                  onClick={(e) => { e.stopPropagation(); navigateImage('prev'); }}
                >
                  <FontAwesomeIcon icon={faChevronLeft} />
                </button>
                <button
                  className="lightbox-nav lightbox-nav-next"
                  onClick={(e) => { e.stopPropagation(); navigateImage('next'); }}
                >
                  <FontAwesomeIcon icon={faChevronRight} />
                </button>
              </>
            )}

            <Image
              src={images[activeIndex]}
              alt={`${carTitle} ${car.year} - ${car.price} | Full View ${activeIndex + 1}`}
              width={1600}
              height={1067}
              priority
              style={{ width: '100%', height: 'auto', maxHeight: '80vh', objectFit: 'contain' }}
            />

            <div className="lightbox-footer">
              <div className="lightbox-info">
                <h3>{carTitle}</h3>
                <p>{activeIndex + 1} / {images.length}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
