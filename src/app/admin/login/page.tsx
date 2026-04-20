'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import ParticleCanvas from '@/components/ParticleCanvas';

const RESET_MESSAGE = 'تم إعادة تعيين كلمة المرور. يرجى تسجيل الدخول بكلمة المرور الجديدة.';

export default function AdminLogin() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });

      if (res.ok) {
        router.push('/admin');
      } else {
        const data = await res.json();

        if (res.status === 401 && data.error === RESET_MESSAGE) {
          setSuccess(data.error);
          setPassword('');
        } else {
          setError(data.error || 'Login failed');
        }
      }
    } catch {
      setError('An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="admin-login-wrapper" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <ParticleCanvas />

      <div className="glass-panel" style={{ padding: '3rem', maxWidth: '400px', width: '90%', zIndex: 10 }}>
        <h2 style={{ fontFamily: 'var(--font-bebas)', fontSize: '2.5rem', marginBottom: '0.5rem', textAlign: 'center' }}>
          Admin <span className="text-gradient">Access</span>
        </h2>
        <p style={{ textAlign: 'center', marginBottom: '2rem', color: 'rgba(255,255,255,0.7)' }}>
          Enter the administrator password to manage cars.
        </p>

        {success && (
          <div style={{
            padding: '0.75rem 1rem',
            marginBottom: '1rem',
            borderRadius: '8px',
            background: 'rgba(34, 197, 94, 0.2)',
            border: '1px solid rgba(34, 197, 94, 0.4)',
            color: '#22c55e',
            fontSize: '0.9rem',
            textAlign: 'center'
          }}>
            {success}
          </div>
        )}

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{
                width: '100%',
                padding: '0.75rem 1rem',
                borderRadius: '8px',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                background: 'rgba(0, 0, 0, 0.2)',
                color: 'var(--text-light)',
                outline: 'none',
                fontFamily: 'inherit'
              }}
              required
            />
          </div>

          {error && <div style={{ color: '#ff4d4d', fontSize: '0.9rem', textAlign: 'center' }}>{error}</div>}

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '1rem', justifyContent: 'center' }}
            disabled={loading}
          >
            {loading ? 'Authenticating...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
}