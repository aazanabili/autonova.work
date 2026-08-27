'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Car } from '@/types';
import CarForm from './CarForm';
import PasswordChangeForm from './PasswordChangeForm';
import BackToTopButton from './BackButton';
import { useLanguage } from '@/hooks/useLanguage';
import { streamImport, type ImportStreamEvent } from '@/lib/import-stream';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faPlus,
  faSignOutAlt,
  faShieldAlt,
  faArrowLeft,
  faDownload,
  faSpinner,
  faCircleCheck,
  faTriangleExclamation,
  faXmark,
  faBan,
} from '@fortawesome/free-solid-svg-icons';

export default function AdminDashboard({ initialCars }: { initialCars: Car[] }) {
  const { t, language } = useLanguage();
  const [cars, setCars] = useState<Car[]>(initialCars);
  const [editingCar, setEditingCar] = useState<Car | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [importedDraft, setImportedDraft] = useState<Car | null>(null);
  const [importId, setImportId] = useState<string | null>(null);
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [importProgress, setImportProgress] = useState(0);
  const [importStep, setImportStep] = useState<string | null>(null);
  const [importDetail, setImportDetail] = useState<string | null>(null);
  const [importAbort, setImportAbort] = useState<AbortController | null>(null);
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
    // Clear the imported draft so the form unmounts and the discard
    // cleanup sees `savedRef.current === true` (no leftover draft dir
    // to delete on the next render).
    setImportedDraft(null);
  };

  const exitForm = () => {
    setIsAdding(false);
    setEditingCar(null);
    setImportedDraft(null);
    setImportId(null);
  };

  const openImportPanel = () => {
    setShowImportPanel(true);
    setImportStatus(null);
    setImportUrl('');
    setImportProgress(0);
    setImportStep(null);
    setImportDetail(null);
  };

  const closeImportPanel = () => {
    if (importBusy) return;
    setShowImportPanel(false);
    setImportStatus(null);
    setImportUrl('');
    setImportProgress(0);
    setImportStep(null);
    setImportDetail(null);
  };

  const handleImport = async () => {
    const url = importUrl.trim();
    if (!url) {
      setImportStatus({ type: 'error', message: t('admin.import.error.invalidUrl') });
      return;
    }
    setImportBusy(true);
    setImportStatus(null);
    setImportProgress(0);
    setImportStep(null);
    setImportDetail(null);

    const abort = new AbortController();
    setImportAbort(abort);

    await streamImport({ url }, abort.signal, (event: ImportStreamEvent) => {
      switch (event.type) {
        case 'progress':
          if (typeof event.progress === 'number') setImportProgress(event.progress);
          setImportStep(typeof event.message === 'string' ? event.message : null);
          setImportDetail(typeof event.detail === 'string' ? event.detail : null);
          break;
        case 'done': {
          const draft = event.draft as Car | undefined;
          if (draft?.id) {
            setImportedDraft(draft);
            if (event.importId) setImportId(event.importId as string);
            setIsAdding(true);
            setIsChangingPassword(false);
            setEditingCar(null);
            setShowImportPanel(false);
            setImportUrl('');
            setImportStatus({ type: 'success', message: t('admin.import.success') });
          } else {
            setImportStatus({ type: 'error', message: t('admin.import.error.network') });
          }
          break;
        }
        case 'error':
          setImportStatus({ type: 'error', message: (event.message as string) || t('admin.import.error.network') });
          break;
        case 'cancelled':
          setImportStatus({ type: 'error', message: t('admin.import.cancelled') });
          break;
        default:
          break;
      }
    });

    setImportBusy(false);
    setImportStep(null);
    setImportDetail(null);
    setImportAbort(null);
  };

  const handleImportCancel = () => {
    importAbort?.abort();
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
            className="btn btn-secondary"
            onClick={openImportPanel}
          >
            <FontAwesomeIcon icon={faDownload} /> {t('admin.import.button')}
          </button>
          <button
            className="btn btn-primary"
            onClick={() => { setIsAdding(true); setImportedDraft(null); setIsChangingPassword(false); }}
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
      ) : isAdding || editingCar || importedDraft ? (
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
            importedDraft={importedDraft}
            importId={importId}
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

      {showImportPanel && (
        <div
          className="admin-import-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-import-modal-title"
          onClick={(e) => { if (e.target === e.currentTarget) closeImportPanel(); }}
        >
          <div className="admin-import-modal__panel glass-panel">
            <div className="admin-import-modal__header">
              <h2 id="admin-import-modal-title" className="admin-import-modal__title">
                <FontAwesomeIcon icon={faDownload} />
                {t('admin.import.button')}
              </h2>
              <button
                type="button"
                className="admin-import-modal__close"
                onClick={closeImportPanel}
                aria-label={t('admin.import.close')}
                disabled={importBusy}
              >
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </div>

            <label className="admin-field__label" htmlFor="admin-import-url">
              {t('admin.import.modalLabel')}
            </label>
            {importBusy ? (
              <div className="admin-import-progress">
                <div
                  className="admin-import-progress__bar"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={importProgress}
                >
                  <div className="admin-import-progress__fill" style={{ width: `${importProgress}%` }} />
                </div>
                <div className="admin-import-progress__row">
                  <span className="admin-import-progress__status">
                    <FontAwesomeIcon icon={faSpinner} spin />
                    <span>{importStep ? t(importStep) : t('admin.import.fetching')}</span>
                    {importDetail && <span className="admin-import-progress__detail">{importDetail}</span>}
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary admin-import-progress__cancel"
                    onClick={handleImportCancel}
                  >
                    <FontAwesomeIcon icon={faBan} /> {t('admin.import.cancel')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="admin-import__row">
                <input
                  id="admin-import-url"
                  type="url"
                  value={importUrl}
                  onChange={(e) => setImportUrl(e.target.value)}
                  placeholder={t('admin.import.placeholder')}
                  className="admin-input"
                  disabled={importBusy}
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (!importBusy) handleImport();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      closeImportPanel();
                    }
                  }}
                />
                <button
                  type="button"
                  className="btn btn-primary admin-import__btn"
                  onClick={handleImport}
                  disabled={importBusy || !importUrl.trim()}
                >
                  <>{t('admin.import.fetch')}</>
                </button>
              </div>
            )}

            {importStatus && (
              <p
                className={`admin-import__status ${importStatus.type === 'success' ? 'admin-import__status--success' : 'admin-import__status--error'}`}
                role={importStatus.type === 'error' ? 'alert' : 'status'}
              >
                <FontAwesomeIcon
                  icon={importStatus.type === 'success' ? faCircleCheck : faTriangleExclamation}
                />
                {importStatus.message}
              </p>
            )}

            <p className="admin-import__hint">{t('admin.import.help')}</p>
          </div>
        </div>
      )}
    </div>
  );
}
