'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Car } from '@/types';
import CarForm from './CarForm';
import PasswordChangeForm from './PasswordChangeForm';
import BackToTopButton from './BackButton';
import { useLanguage } from '@/hooks/useLanguage';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPlus, faSignOutAlt, faShieldAlt, faArrowLeft } from '@fortawesome/free-solid-svg-icons';

export default function AdminDashboard({ initialCars }: { initialCars: Car[] }) {
  const { t, language } = useLanguage();
  const [cars, setCars] = useState<Car[]>(initialCars);
  const [editingCar, setEditingCar] = useState<Car | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const router = useRouter();

  const handleLogout = async () => {
    await fetch('/api/admin/logout', { method: 'POST' });
    router.refresh();
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this car?')) return;

    try {
      const res = await fetch(`/api/admin/cars?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        setCars(prev => prev.filter(c => c.id !== id));
      } else {
        alert('Failed to delete car');
      }
    } catch (err) {
      alert('An error occurred');
    }
  };

  const handleSave = (savedCar: Car, previousId?: string) => {
    setCars(prev => {
      // When a rename happened, the existing list entry is keyed by the
      // OLD id; the saved car has the NEW id. Find by previousId first so
      // the old row gets replaced in place instead of being left behind.
      const oldId = previousId && previousId !== savedCar.id ? previousId : savedCar.id;
      const index = prev.findIndex(c => c.id === oldId);
      if (index >= 0) {
        const newCars = [...prev];
        newCars[index] = savedCar;
        return newCars;
      }
      return [...prev, savedCar];
    });
    setEditingCar(null);
    setIsAdding(false);
  };

  const exitForm = () => {
    setIsAdding(false);
    setEditingCar(null);
  };

  return (
    <div className="container admin-page">
      <div className="glass-panel admin-header">
        <h1 className="admin-header__title">
          <span className="text-gradient">{t('admin.dashboard')}</span>
        </h1>
        <div className="admin-header__actions">
          <button
            className="btn btn-secondary"
            onClick={() => setIsChangingPassword(!isChangingPassword)}
            aria-pressed={isChangingPassword}
          >
            <FontAwesomeIcon icon={faShieldAlt} /> {t('admin.security')}
          </button>
          <button
            className="btn btn-primary"
            onClick={() => { setIsAdding(true); setIsChangingPassword(false); }}
          >
            <FontAwesomeIcon icon={faPlus} /> {t('admin.addCar')}
          </button>
          <button
            className="btn btn-secondary"
            onClick={handleLogout}
          >
            <FontAwesomeIcon icon={faSignOutAlt} /> {t('admin.logout')}
          </button>
        </div>
      </div>

      {isChangingPassword ? (
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <PasswordChangeForm onCancel={() => setIsChangingPassword(false)} />
        </div>
      ) : isAdding || editingCar ? (
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <button
            type="button"
            onClick={exitForm}
            className="admin-back-btn"
          >
            <FontAwesomeIcon icon={faArrowLeft} />
            {t('admin.backToDashboard')}
          </button>
          <CarForm
            car={editingCar}
            existingIds={cars.map(c => c.id)}
            onSave={handleSave}
            onCancel={exitForm}
          />
          <BackToTopButton />
        </div>
      ) : (
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <h2 className="admin-section-title">
            {t('admin.manageFleet')}
            <span className="admin-section-title__hint">
              {cars.length === 1
                ? t('admin.carsCount').split('|')[0].replace('{count}', String(cars.length)).trim()
                : t('admin.carsCount').split('|')[1].replace('{count}', String(cars.length)).trim()}
            </span>
          </h2>

          <div className="admin-fleet-grid">
            {cars.map(car => {
              const title = typeof car.title === 'string' ? car.title : (car.title?.[language] || car.title?.en || 'Unnamed Car');
              const badgeText = typeof car.badge === 'string'
                ? car.badge
                : car.badge?.[language] || car.badge?.en;

              return (
                <article key={car.id} className="admin-fleet-card">
                  <div className="admin-fleet-card__image">
                    {badgeText && <span className="admin-fleet-card__badge">{badgeText}</span>}
                    <img
                      src={car.images?.[0] || car.image || '/placeholder.jpg'}
                      alt={title}
                      loading="lazy"
                    />
                  </div>
                  <div className="admin-fleet-card__body">
                    <h3 className="admin-fleet-card__title">{title}</h3>
                    <p className="admin-fleet-card__meta">
                      {car.year} • {car.mileage} • {car.price}
                    </p>
                    <div className="admin-fleet-card__actions">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setEditingCar(car)}
                      >
                        {t('admin.form.edit')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleDelete(car.id)}
                        style={{ borderColor: 'rgba(255, 77, 77, 0.6)', color: '#ff4d4d' }}
                      >
                        {t('admin.form.delete')}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {cars.length === 0 && (
            <div className="admin-empty">
              <p style={{ margin: 0 }}>{t('admin.emptyState')}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
