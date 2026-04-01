'use client';

import { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGasPump, faCogs, faHorse, faUsers, faHeart, faStar, faArrowRight } from '@fortawesome/free-solid-svg-icons';
import { faHeart as faHeartRegular } from '@fortawesome/free-regular-svg-icons';
import { useLanguage } from '@/hooks/useLanguage';
import { cars } from '@/lib/constants';
import { WHATSAPP_NUMBER } from '@/lib/constants';

const iconMap: Record<string, typeof faGasPump> = {
  'fa-gas-pump': faGasPump,
  'fa-cogs': faCogs,
  'fa-horse': faHorse,
  'fa-users': faUsers,
};

export default function CarsSection() {
  const { t } = useLanguage();
  const [favorites, setFavorites] = useState<Set<string>>(new Set());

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

  return (
    <section className="section cars-section" id="cars">
      <div className="container">
        <div className="section-header">
          <h2 className="section-title fade-in">{t('cars.title')}</h2>
          <p className="section-subtitle fade-in">{t('cars.subtitle')}</p>
        </div>

        <div className="cars-grid">
          {cars.map((car) => (
            <div 
              key={car.id} 
              className={`car-card fade-in ${car.featured ? 'featured-car' : ''}`}
            >
              <div className="car-image-container">
                <img src={car.image} alt={car.title} className="car-image" />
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
                <p className="car-year">{car.year} • {car.mileage}</p>
                <div className="car-specs">
                  {car.specs.map((spec, idx) => (
                    <div key={idx} className="car-spec">
                      <div className="car-spec-icon">
                        <FontAwesomeIcon icon={iconMap[spec.icon] || faGasPump} />
                      </div>
                      <div className="car-spec-value">{spec.value}</div>
                      <div className="car-spec-label">{t(spec.labelKey)}</div>
                    </div>
                  ))}
                </div>
                <div className="car-footer">
                  <div>
                    <p className="car-price">{car.price}</p>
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
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
