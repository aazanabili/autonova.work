'use client';

import { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLock, faShieldAlt, faCheckCircle, faExclamationTriangle } from '@fortawesome/free-solid-svg-icons';

export default function PasswordChangeForm({ onCancel }: { onCancel: () => void }) {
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
    <div className="password-change-container">
      <div style={{ marginBottom: '2rem' }}>
        <h2 style={{ fontSize: '1.8rem', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <FontAwesomeIcon icon={faShieldAlt} className="text-gradient" />
          تغيير كلمة <span className="text-gradient">المرور</span>
        </h2>
        <p style={{ color: 'rgba(255,255,255,0.6)' }}>قم بتحديث بيانات الدخول الخاصة بك بانتظام للحفاظ على أمان الموقع.</p>
      </div>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
        {status.type && (
          <div style={{ 
            padding: '1rem', 
            borderRadius: '8px', 
            backgroundColor: status.type === 'success' ? 'rgba(46, 213, 115, 0.1)' : 'rgba(255, 71, 87, 0.1)',
            border: `1px solid ${status.type === 'success' ? '#2ed573' : '#ff4757'}`,
            color: status.type === 'success' ? '#2ed573' : '#ff4757',
            display: 'flex',
            alignItems: 'center',
            gap: '0.75rem'
          }}>
            <FontAwesomeIcon icon={status.type === 'success' ? faCheckCircle : faExclamationTriangle} />
            {status.message}
          </div>
        )}

        <div className="form-group">
          <label style={{ display: 'block', marginBottom: '0.5rem', color: 'rgba(255,255,255,0.8)' }}>كلمة المرور الحالية</label>
          <div style={{ position: 'relative' }}>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
              className="form-input"
              style={{ width: '100%', padding: '0.75rem 1rem 0.75rem 2.5rem' }}
              placeholder="أدخل كلمة المرور الحالية"
            />
            <FontAwesomeIcon icon={faLock} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', opacity: 0.5 }} />
          </div>
          <small style={{ display: 'block', marginTop: '0.4rem', color: 'rgba(255,255,255,0.4)', fontSize: '0.8rem' }}>
            ملاحظة: إذا نسيت كلمة السر، استخدم المفتاح المتفق عليه.
          </small>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <div className="form-group">
            <label style={{ display: 'block', marginBottom: '0.5rem', color: 'rgba(255,255,255,0.8)' }}>كلمة المرور الجديدة</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              className="form-input"
              style={{ width: '100%' }}
              placeholder="كلمة مرور جديدة"
            />
          </div>
          <div className="form-group">
            <label style={{ display: 'block', marginBottom: '0.5rem', color: 'rgba(255,255,255,0.8)' }}>تأكيد كلمة المرور</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="form-input"
              style={{ width: '100%' }}
              placeholder="تأكيد الكلمة الجديدة"
            />
          </div>
        </div>

        <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem' }}>
          <button 
            type="submit" 
            className="btn btn-primary" 
            disabled={loading}
            style={{ flex: 1 }}
          >
            {loading ? 'جاري التحديث...' : 'تحديث كلمة المرور'}
          </button>
          <button 
            type="button" 
            className="btn btn-secondary" 
            onClick={onCancel}
            style={{ padding: '0.75rem 2rem' }}
          >
            إلغاء
          </button>
        </div>
      </form>

      <style jsx>{`
        .form-input {
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 8px;
          color: white;
          padding: 0.75rem 1rem;
          transition: all 0.3s ease;
        }
        .form-input:focus {
          outline: none;
          border-color: var(--accent-color, #00d2ff);
          background: rgba(255, 255, 255, 0.1);
          box-shadow: 0 0 15px rgba(0, 210, 255, 0.2);
        }
      `}</style>
    </div>
  );
}
