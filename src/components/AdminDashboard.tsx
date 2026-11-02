'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Car } from '@/types';
import CarForm from './CarForm';
import PasswordChangeForm from './PasswordChangeForm';
import BackToTopButton from './BackButton';
import { useLanguage } from '@/hooks/useLanguage';
import { streamImport, type ImportStreamEvent } from '@/lib/import-stream';
import type { SyncJob } from '@/lib/sync-engine';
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
  faArrowsRotate,
  faTrashCan,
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

  // ─── kleinanzeigen sync ────────────────────────────────────────────────
  const [showSyncPanel, setShowSyncPanel] = useState(false);
  const [syncJob, setSyncJob] = useState<SyncJob | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncUrl, setSyncUrl] = useState('');
  /** ONE yes for the whole removal list — not a checkbox per car. */
  const [confirmRemovals, setConfirmRemovals] = useState(false);
  /** Typed count, required only when the upstream list collapsed. */
  const [collapseInput, setCollapseInput] = useState('');
  /** The kill switch for the 10:00 / 17:00 automatic runs. */
  const [autoSyncEnabled, setAutoSyncEnabled] = useState<boolean | null>(null);
  const [autoSyncBusy, setAutoSyncBusy] = useState(false);
  const syncTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load the kill-switch state whenever the sync panel opens.
  useEffect(() => {
    if (!showSyncPanel) return;
    let cancelled = false;
    fetch('/api/admin/cars/sync/settings')
      .then(res => (res.ok ? res.json() : null))
      .then((data: { autoSyncEnabled?: boolean } | null) => {
        if (!cancelled && data && typeof data.autoSyncEnabled === 'boolean') {
          setAutoSyncEnabled(data.autoSyncEnabled);
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [showSyncPanel]);

  /** Stops or resumes the automatic runs. The manual button is unaffected. */
  const handleToggleAutoSync = async () => {
    if (autoSyncEnabled === null) return;
    const next = !autoSyncEnabled;
    if (!next && !window.confirm('Stop the automatic sync (10:00 & 17:00)? The manual button keeps working.')) {
      return;
    }
    setAutoSyncBusy(true);
    try {
      const res = await fetch('/api/admin/cars/sync/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autoSyncEnabled: next }),
      });
      const data = (await res.json().catch(() => ({}))) as { autoSyncEnabled?: boolean };
      if (res.ok && typeof data.autoSyncEnabled === 'boolean') {
        setAutoSyncEnabled(data.autoSyncEnabled);
      } else {
        setSyncError(t('admin.sync.error'));
      }
    } catch {
      setSyncError(t('admin.sync.error'));
    } finally {
      setAutoSyncBusy(false);
    }
  };

  const activeCars = cars;

  useEffect(() => {
    return () => {
      if (syncTimer.current) clearInterval(syncTimer.current);
    };
  }, []);

  const refreshCars = async () => {
    try {
      const res = await fetch('/api/admin/cars');
      if (res.ok) setCars((await res.json()) as Car[]);
    } catch { /* keep the current list */ }
  };
  const pollSync = (jobId: string) => {
    if (syncTimer.current) clearInterval(syncTimer.current);
    syncTimer.current = setInterval(async () => {
      try {
        const res = await fetch(`/api/admin/cars/sync/${jobId}`);
        if (!res.ok) return;
        const data = (await res.json()) as { job: SyncJob };
        setSyncJob(data.job);
        if (
          data.job.phase === 'awaiting_approval' ||
          data.job.phase === 'done' ||
          data.job.phase === 'failed' ||
          data.job.phase === 'cancelled'
        ) {
          if (syncTimer.current) clearInterval(syncTimer.current);
          syncTimer.current = null;
        }
      } catch { /* retry on the next tick */ }
    }, 2000);
  };

  const handleStartSync = async (url?: string) => {
    setShowSyncPanel(true);
    setSyncError(null);
    setSyncJob(null);
    setConfirmRemovals(false);
    setCollapseInput('');
    try {
      const link = (url ?? '').trim();
      const res = await fetch('/api/admin/cars/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(link ? { url: link } : {}),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setSyncError(data.error || t('admin.sync.error'));
        return;
      }
      const data = (await res.json()) as { jobId: string };
      pollSync(data.jobId);
    } catch {
      setSyncError(t('admin.sync.error'));
    }
  };

  const handleApplySync = async (skipRemovals = false) => {
    if (!syncJob) return;
    const plan = syncJob.plan;
    const removals = plan?.removedCars ?? [];
    const guard = plan?.removalGuard;
    const hardBlocked = Boolean(guard && !guard.allowed && guard.reason !== 'remote-count-dropped');
    const collapsed = Boolean(guard && !guard.allowed && guard.reason === 'remote-count-dropped');

    if (!skipRemovals && removals.length > 0 && !hardBlocked) {
      if (collapsed) {
        // The inventory really collapsed. The only way a human may open this
        // gate is to type the number of cars that will disappear.
        if (collapseInput.trim() !== String(removals.length)) {
          setSyncError(t('admin.sync.collapseMismatch'));
          return;
        }
      } else if (!confirmRemovals) {
        setSyncError(t('admin.sync.confirmRequired'));
        return;
      }
    }

    const carIds =
      !skipRemovals && removals.length > 0 && !hardBlocked ? removals.map(c => c.carId) : [];

    setSyncBusy(true);
    setSyncError(null);
    try {
      const res = await fetch(`/api/admin/cars/sync/${syncJob.id}/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          confirmRemovalCarIds: carIds,
          acknowledgeCollapse: collapsed && carIds.length > 0,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setSyncError(data.error || t('admin.sync.error'));
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { job?: SyncJob };
      if (data.job) setSyncJob(data.job);
      await refreshCars();
    } catch {
      setSyncError(t('admin.sync.error'));
    } finally {
      setSyncBusy(false);
    }
  };

  /** Cancels a running job — the server also removes its temp files. */
  const handleCancelSync = async () => {
    if (!syncJob) {
      setShowSyncPanel(false);
      return;
    }
    setSyncBusy(true);
    try {
      await fetch(`/api/admin/cars/sync/${syncJob.id}`, { method: 'DELETE' });
      if (syncTimer.current) clearInterval(syncTimer.current);
      syncTimer.current = null;
      setSyncJob(prev => (prev ? { ...prev, phase: 'cancelled' } : prev));
    } catch {
      setSyncError(t('admin.sync.error'));
    } finally {
      setSyncBusy(false);
    }
  };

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

  // The removal gate, as the panel must show it:
  //   • hardBlocked  → the list itself could not be trusted; nothing is deleted
  //   • collapsed    → the inventory really shrank; the dealer must type the count
  //   • otherwise    → one checkbox, one click, permanent deletion
  const syncGuard = syncJob?.plan?.removalGuard;
  const removalHardBlocked = Boolean(
    syncGuard && !syncGuard.allowed && syncGuard.reason !== 'remote-count-dropped',
  );
  const removalCollapsed = Boolean(
    syncGuard && !syncGuard.allowed && syncGuard.reason === 'remote-count-dropped',
  );
  const removalsPending = (syncJob?.plan?.removedCars.length ?? 0) > 0;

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
            className="btn btn-danger"
            onClick={() => handleStartSync()}
            title={t('admin.sync.subtitle')}
          >
            <FontAwesomeIcon icon={faArrowsRotate} /> {t('admin.sync.button')}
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
            {activeCars.map(car => {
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

          {activeCars.length === 0 && (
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

      {showSyncPanel && (
        <div
          className="admin-sync-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-sync-modal-title"
          onClick={(e) => { if (e.target === e.currentTarget && !syncBusy) setShowSyncPanel(false); }}
        >
          <div className="admin-sync-modal__panel glass-panel">
            <div className="admin-sync-modal__header">
              <h2 id="admin-sync-modal-title" className="admin-sync-modal__title">
                <FontAwesomeIcon icon={faArrowsRotate} />
                {t('admin.sync.title')}
              </h2>
              <button
                type="button"
                className="admin-sync-modal__close"
                onClick={() => setShowSyncPanel(false)}
                aria-label={t('admin.sync.close')}
                disabled={syncBusy}
              >
                <FontAwesomeIcon icon={faXmark} />
              </button>
            </div>

            <p className="admin-sync-modal__subtitle">{t('admin.sync.subtitle')}</p>

            {/* ── the automatic runs (10:00 / 17:00) and the kill switch ─── */}
            <div className="admin-sync-auto">
              <label className="admin-sync-auto__toggle">
                <input
                  type="checkbox"
                  checked={autoSyncEnabled === true}
                  onChange={handleToggleAutoSync}
                  disabled={autoSyncBusy || autoSyncEnabled === null}
                />
                <span>
                  {t('admin.sync.autoSyncLabel')}{' '}
                  <strong>
                    {autoSyncEnabled === false ? t('admin.sync.autoSyncOff') : t('admin.sync.autoSyncOn')}
                  </strong>
                </span>
              </label>
              <p className="admin-sync__hint">{t('admin.sync.autoSyncSchedule')}</p>
              <p className="admin-sync__hint">{t('admin.sync.autoSyncHint')}</p>
            </div>

            {/* ── the link that is the source of truth ───────────────────── */}
            <div className="admin-sync-link">
              <label className="admin-sync-link__label" htmlFor="admin-sync-url">
                {t('admin.sync.linkLabel')}
              </label>
              <div className="admin-sync-link__row">
                <input
                  id="admin-sync-url"
                  type="url"
                  className="admin-sync-link__input"
                  placeholder={t('admin.sync.linkPlaceholder')}
                  value={syncUrl}
                  onChange={e => setSyncUrl(e.target.value)}
                  disabled={syncBusy}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => handleStartSync(syncUrl)}
                  disabled={syncBusy}
                >
                  <FontAwesomeIcon icon={faArrowsRotate} /> {t('admin.sync.start')}
                </button>
              </div>
            </div>

            {/* ── running ─────────────────────────────────────────────────── */}
            {(syncJob?.phase === 'fetching' || syncJob?.phase === 'planning' || syncJob?.phase === 'applying') && (
              <div className="admin-sync-progress">
                <div
                  className="admin-sync-progress__bar"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={syncJob.total ? Math.round((syncJob.done / syncJob.total) * 100) : 5}
                >
                  <div
                    className="admin-sync-progress__fill"
                    style={{ width: `${syncJob.total ? Math.round((syncJob.done / syncJob.total) * 100) : 5}%` }}
                  />
                </div>
                <div className="admin-sync-progress__row">
                  <span className="admin-sync-progress__status">
                    <FontAwesomeIcon icon={faSpinner} spin />
                    <span>
                      {syncJob.phase === 'applying'
                        ? t('admin.sync.planning')
                        : syncJob.phase === 'fetching'
                          ? t('admin.sync.phase.fetching')
                          : t('admin.sync.planning')}
                    </span>
                    {syncJob.total > 0 && (
                      <span className="admin-sync-progress__detail">
                        {syncJob.done} / {syncJob.total}
                        {syncJob.current ? ` · ${syncJob.current}` : ''}
                      </span>
                    )}
                  </span>
                </div>
              </div>
            )}

            {/* ── plan awaiting approval ─────────────────────────────────── */}
            {syncJob?.phase === 'awaiting_approval' && syncJob.plan && (
              <>
                <div className="admin-sync-summary">
                  <span className="admin-sync-chip admin-sync-chip--new">
                    {syncJob.plan.newCars.length} {t('admin.sync.new')}
                  </span>
                  <span className="admin-sync-chip admin-sync-chip--changed">
                    {syncJob.plan.changedCars.length} {t('admin.sync.changed')}
                  </span>
                  <span className="admin-sync-chip admin-sync-chip--removed">
                    {syncJob.plan.removedCars.length} {t('admin.sync.removed')}
                  </span>
                  <span className="admin-sync-chip">
                    {syncJob.plan.unchanged} {t('admin.sync.unchanged')}
                  </span>
                </div>

                {!syncJob.plan.complete && (
                  <p className="admin-sync-status--error">
                    <FontAwesomeIcon icon={faTriangleExclamation} />
                    {t('admin.sync.error.incomplete')}
                  </p>
                )}

                {syncJob.plan.removalGuard && !syncJob.plan.removalGuard.allowed && (
                  <p className="admin-sync-status--error">
                    <FontAwesomeIcon icon={faTriangleExclamation} />
                    {syncJob.plan.removalGuard.message}
                  </p>
                )}

                <p className="admin-sync__hint">{t('admin.sync.awaiting')}</p>

                <div className="admin-sync-plan">
                  {syncJob.plan.newCars.map(c => (
                    <div key={`new-${c.externalId}`} className="admin-sync-plan__car">
                      <div className="admin-sync-plan__car-head">
                        <span className="admin-sync-plan__car-title">{c.title}</span>
                        <span className="admin-sync-plan__status admin-sync-chip admin-sync-chip--new">
                          {t('admin.sync.new')}
                        </span>
                      </div>
                      <div className="admin-sync-plan__car-meta">
                        {c.price} · {t('admin.sync.sourceLabel')}
                      </div>
                    </div>
                  ))}

                  {syncJob.plan.changedCars.map(c => (
                    <div key={`chg-${c.externalId}`} className="admin-sync-plan__car">
                      <div className="admin-sync-plan__car-head">
                        <span className="admin-sync-plan__car-title">{c.title}</span>
                        <span className="admin-sync-plan__status admin-sync-chip admin-sync-chip--changed">
                          {t('admin.sync.changed')}
                        </span>
                      </div>
                      <div className="admin-sync-plan__fields">
                        <div className="admin-sync-plan__field admin-sync-plan__field--head">
                          <span className="admin-sync-plan__field-name">{t('admin.sync.field')}</span>
                          <span className="admin-sync-plan__from">{t('admin.sync.from')}</span>
                          <span className="admin-sync-plan__to">{t('admin.sync.to')}</span>
                        </div>
                        {c.changes.map(change => (
                          <div key={change.key} className="admin-sync-plan__field">
                            <span className="admin-sync-plan__field-name">{change.label}</span>
                            <span className="admin-sync-plan__from" data-label={t('admin.sync.from')}>{change.from || '—'}</span>
                            <span className="admin-sync-plan__to" data-label={t('admin.sync.to')}>{change.to || '—'}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}

                  {syncJob.plan.removedCars.length > 0 && (
                    <div className="admin-sync-plan__car">
                      <div className="admin-sync-plan__car-head">
                        <span className="admin-sync-plan__car-title">{t('admin.sync.dangerConfirm')}</span>
                        <span className="admin-sync-plan__status admin-sync-chip admin-sync-chip--removed">
                          <FontAwesomeIcon icon={faTrashCan} /> {t('admin.sync.removed')}
                        </span>
                      </div>
                      <div className="admin-sync-plan__fields">
                        {syncJob.plan.removedCars.map(c => (
                          <div key={c.carId} className="admin-sync-plan__field">
                            <span className="admin-sync-plan__field-name">
                              {c.title}
                              {c.firstMissingAt && (
                                <small className="admin-sync-plan__absence">
                                  {t('admin.sync.absentSince')} {c.firstMissingAt.slice(0, 10)} ·{' '}
                                  {c.missingRuns >= 2
                                    ? t('admin.sync.absentNextRun')
                                    : t('admin.sync.absentFirstRun')}
                                </small>
                              )}
                            </span>
                            <span className="admin-sync-plan__from" data-label={t('admin.sync.from')}>{c.price || '—'}</span>
                            <span className="admin-sync-plan__to" data-label={t('admin.sync.to')}>{t('admin.sync.removed')}</span>
                          </div>
                        ))}
                      </div>
                      <p className="admin-sync__hint">{t('admin.sync.dangerHint')}</p>
                      {removalHardBlocked ? (
                        <p className="admin-sync-status--error">
                          <FontAwesomeIcon icon={faTriangleExclamation} /> {t('admin.sync.removalBlocked')}
                        </p>
                      ) : removalCollapsed ? (
                        <label className="admin-sync-confirm">
                          <span>
                            {t('admin.sync.collapsePrompt')}{' '}
                            <strong>{syncJob.plan.removedCars.length}</strong>
                          </span>
                          <input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            value={collapseInput}
                            onChange={e => setCollapseInput(e.target.value)}
                            disabled={syncBusy}
                          />
                        </label>
                      ) : (
                        <label className="admin-sync-confirm">
                          <input
                            type="checkbox"
                            checked={confirmRemovals}
                            onChange={e => setConfirmRemovals(e.target.checked)}
                            disabled={syncBusy}
                          />
                          <span>{t('admin.sync.confirmAll')}</span>
                        </label>
                      )}
                    </div>
                  )}
                </div>

                {syncJob.plan.newCars.length === 0 &&
                 syncJob.plan.changedCars.length === 0 &&
                 syncJob.plan.removedCars.length === 0 && (
                  <p className="admin-sync__hint">{t('admin.sync.empty')}</p>
                )}

                {syncJob.plan.warnings.length > 0 && (
                  <ul className="admin-sync__warnings">
                    {syncJob.plan.warnings.slice(0, 8).map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                )}

                <div className="admin-sync-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={handleCancelSync}
                    disabled={syncBusy}
                  >
                    {t('admin.sync.cancel')}
                  </button>
                  {removalsPending && !removalHardBlocked && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => handleApplySync(true)}
                      disabled={syncBusy}
                    >
                      {t('admin.sync.applyWithoutDelete')}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => handleApplySync()}
                    disabled={syncBusy}
                  >
                    {syncBusy ? <FontAwesomeIcon icon={faSpinner} spin /> : <FontAwesomeIcon icon={faCircleCheck} />}
                    {removalsPending && !removalHardBlocked && !removalCollapsed
                      ? t('admin.sync.confirmDelete')
                      : t('admin.sync.apply')}
                  </button>
                </div>
              </>
            )}

            {/* ── finished ────────────────────────────────────────────────── */}
            {syncJob?.phase === 'done' && syncJob.applied && (
              <>
                <p className="admin-sync-status--success">
                  <FontAwesomeIcon icon={faCircleCheck} /> {t('admin.sync.applied')}
                </p>
                <div className="admin-sync-summary">
                  <span className="admin-sync-chip admin-sync-chip--new">
                    {syncJob.applied.created} {t('admin.sync.new')}
                  </span>
                  <span className="admin-sync-chip admin-sync-chip--changed">
                    {syncJob.applied.updated} {t('admin.sync.changed')}
                  </span>
                  <span className="admin-sync-chip admin-sync-chip--removed">
                    {syncJob.applied.removed} {t('admin.sync.removed')}
                  </span>
                </div>

                {syncJob.applied.removed > 0 && (
                  <p className="admin-sync__hint">{t('admin.sync.removedFinal')}</p>
                )}

                <div className="admin-sync-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setShowSyncPanel(false)}
                  >
                    {t('admin.sync.close')}
                  </button>
                </div>
              </>
            )}

            {syncJob?.phase === 'failed' && (
              <p className="admin-sync-status--error">
                <FontAwesomeIcon icon={faTriangleExclamation} />
                {syncJob.error || t('admin.sync.error')}
              </p>
            )}

            {syncError && (
              <p className="admin-sync-status--error" role="alert">
                <FontAwesomeIcon icon={faTriangleExclamation} />
                {syncError}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
