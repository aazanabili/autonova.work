'use client';

import { useState, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faGasPump, faCogs, faHorse, faUsers, faHeart, faArrowRight,
  faChevronLeft, faChevronRight,
  faRoad, faCalendarAlt, faCalendarCheck, faUser, faCamera, faTag,
} from '@fortawesome/free-solid-svg-icons';
import { faHeart as faHeartRegular } from '@fortawesome/free-regular-svg-icons';
import { useLanguage } from '@/hooks/useLanguage';
import SourceBadge from '@/components/SourceBadge';
import { Car, MultiLingualString } from '@/types';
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

/** The one fallback image — a car card must never render a dead <img>. */
const FALLBACK_IMAGE = '/placeholder-car.svg';

/**
 * Card anatomy (one shape for every grid on the site):
 *   media stage (fixed aspect) → title block → spec strip (max 4 chips)
 *   → footer (price + CTA) → details link.
 * The full data sheet lives on the detail page — an accordion inside the grid
 * used to break every row's alignment ("the card explodes").
 */
const MAX_CHIPS = 4;

interface CarCardProps {
  car: Car;
  onOpenLightbox: (carId: string, index: number) => void;
  priority?: boolean;
}

export default function CarCard({ car, onOpenLightbox, priority = false }: CarCardProps) {
  const { t, m } = useLanguage();

  // PER-CARD STATE - completely isolated
  const [imageIndex, setImageIndex] = useState(0);
  const [isFavorite, setIsFavorite] = useState(false);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const images = car.images && car.images.length > 0
    ? car.images
    : (car.image ? [car.image] : [FALLBACK_IMAGE]);

  const chips = (car.specs || []).slice(0, MAX_CHIPS);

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

  // The WhatsApp message speaks the visitor's language and is URL-encoded —
  // German umlauts and Arabic titles used to corrupt the prefilled text.
  const waText = t('cars.whatsappMessage').replace('{title}', m(car.title));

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
        <Link href={`/cars/${car.id}`} className="car-title">
          {/* No SourceBadge on the title: it is `verbatim` by decree —
              identical in every language, never a translation gap. */}
          {m(car.title)}
        </Link>
        <p className="car-year">{car.year} &bull; {car.mileage}</p>
        {(car.brand || car.model) && (
          <div className="car-brand-model-row">
            {car.brand && <span className="car-brand">{t('cars.brand')}: {m(car.brand)}</span>}
            {car.model && <span className="car-model">{t('cars.model')}: {m(car.model)}</span>}
          </div>
        )}

        {chips.length > 0 && (
          <div className="car-specs">
            {chips.map((spec, idx) => (
              <div key={idx} className="car-spec">
                <div className="car-spec-icon">
                  <FontAwesomeIcon icon={iconMap[spec.icon] || faGasPump} />
                </div>
                {/* The dictionary (labelKey) always wins — a label object may be
                    a legacy German copy that must not shadow the translation. */}
                <div className="car-spec-value">
                  {spec.valueKey ? t(spec.valueKey) : m(spec.value)}
                  {!spec.valueKey && <SourceBadge compact value={spec.value as string | MultiLingualString | undefined} />}
                </div>
                <div className="car-spec-label">{spec.labelKey ? t(spec.labelKey) : (spec.label ? m(spec.label) : '')}</div>
              </div>
            ))}
          </div>
        )}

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
            href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`}
            target="_blank"
            className="car-btn"
            onClick={(e) => e.stopPropagation()}
          >
            <span>{t('cars.inquire')}</span>
            <FontAwesomeIcon icon={faArrowRight} />
          </a>
        </div>

        {/* The details live on the detail page — one card, one shape. */}
        <Link href={`/cars/${car.id}`} className="car-details-toggle">
          <span>{t('cars.showDetails')}</span>
          <FontAwesomeIcon icon={faArrowRight} />
        </Link>
      </div>
    </div>
  );
}
