'use client';

import { useState } from 'react';
import { useLanguage } from '@/hooks/useLanguage';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLock, faShieldAlt, faCheckCircle, faExclamationTriangle, faArrowLeft } from '@fortawesome/free-solid-svg-icons';

export default function PasswordChangeForm({ onCancel }: { onCancel: () => void }) {
  const { t } = useLanguage();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error' | null; message: string }>({
    type: null,
    message: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setStatus({ type: 'error', message: 'كلمات المرور الجديدة غير متطابقة' });
      return;
    }

    setLoading(true);
    setStatus({ type: null, message: '' });

    try {
      const res = await fetch('/api/admin/password', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await res.json();

      if (res.ok) {
        setStatus({ type: 'success', message: 'تم تحديث كلمة المرور بنجاح' });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } else {
        setStatus({ type: 'error', message: data.error || 'حدث خطأ ما' });
      }
    } catch (err) {
      setStatus({ type: 'error', message: 'تعذر الاتصال بالخادم' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="password-change">
      <button type="button" className="admin-back-btn" onClick={onCancel}>
        <FontAwesomeIcon icon={faArrowLeft} />
        {t('admin.backToDashboard')}
      </button>

      <div className="password-change__intro">
        <h2>
          <FontAwesomeIcon icon={faShieldAlt} className="text-gradient" />
          تغيير كلمة <span className="text-gradient">المرور</span>
        </h2>
        <p>قم بتحديث بيانات الدخول الخاصة بك بانتظام للحفاظ على أمان الموقع.</p>
      </div>

      <form onSubmit={handleSubmit} className="password-change__form">
        {status.type && (
          <div
            className={`password-change__status password-change__status--${status.type}`}
            role={status.type === 'error' ? 'alert' : 'status'}
          >
            <FontAwesomeIcon icon={status.type === 'success' ? faCheckCircle : faExclamationTriangle} />
            <span>{status.message}</span>
          </div>
        )}

        <div className="admin-field">
          <label className="admin-field__label" htmlFor="current-password">كلمة المرور الحالية</label>
          <div className="password-change__input-wrap">
            <input
              id="current-password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              className="admin-input"
              placeholder="أدخل كلمة المرور الحالية"
            />
            <FontAwesomeIcon icon={faLock} className="password-change__input-icon" />
          </div>
          <small className="password-change__hint">
            ملاحظة: إذا نسيت كلمة السر، استخدم المفتاح المتفق عليه.
          </small>
        </div>

        <div className="admin-row admin-row--3">
          <div className="admin-field">
            <label className="admin-field__label" htmlFor="new-password">كلمة المرور الجديدة</label>
            <input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              className="admin-input"
              placeholder="كلمة مرور جديدة"
            />
          </div>
          <div className="admin-field">
            <label className="admin-field__label" htmlFor="confirm-password">تأكيد كلمة المرور</label>
            <input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="admin-input"
              placeholder="تأكيد الكلمة الجديدة"
            />
          </div>
        </div>

        <div className="password-change__actions">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading}
          >
            {loading ? 'جاري التحديث...' : 'تحديث كلمة المرور'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
          >
            إلغاء
          </button>
        </div>
      </form>
    </div>
  );
}
