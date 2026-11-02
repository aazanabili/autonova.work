'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { gsap } from 'gsap';
import ParticleCanvas from '@/components/ParticleCanvas';

const RESET_MESSAGE = 'تم إعادة تعيين كلمة المرور. يرجى تسجيل الدخول بكلمة المرور الجديدة.';

export default function AdminLogin() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const pageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('.admin-login-visual', { opacity: 0, x: -32, duration: 0.85, ease: 'power3.out' });
      gsap.from('.admin-login-card', { opacity: 0, y: 32, duration: 0.85, ease: 'power3.out', delay: 0.15 });
      gsap.from('.admin-login-stagger', {
        opacity: 0,
        y: 18,
        duration: 0.6,
        stagger: 0.1,
        ease: 'power3.out',
        delay: 0.35,
      });
    }, pageRef);
    return () => ctx.revert();
  }, []);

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
    <div className="admin-login-page" ref={pageRef}>
      <ParticleCanvas />

      <div className="admin-login-visual">
        <Image
          src="/images/services/workshop-hero.webp"
          alt="AutoNova workshop"
          fill
          priority
          sizes="(max-width: 900px) 100vw, 50vw"
          className="admin-login-visual__img"
        />
        <div className="admin-login-visual__overlay" />
        <div className="admin-login-visual__content">
          <span className="admin-login-kicker">AUTO NOVA</span>
          <h1 className="admin-login-visual__title">
            Admin <span className="admin-login-visual__accent">Access</span>
          </h1>
          <p className="admin-login-visual__sub">
            Fleet management, kleinanzeigen sync and inventory control in one place.
          </p>
        </div>
      </div>

      <div className="admin-login-panel">
        <div className="glass-panel admin-login-card">
          <h2 className="admin-login-title admin-login-stagger">Admin Access</h2>
          <p className="admin-login-sub admin-login-stagger">
            Enter the administrator password to manage cars.
          </p>

          {success && (
            <div className="admin-login-status admin-login-status--success" role="status">
              {success}
            </div>
          )}

          <form onSubmit={handleLogin} className="admin-login-form">
            <div className="admin-login-field admin-login-stagger">
              <label htmlFor="admin-password">Password</label>
              <input
                id="admin-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="admin-login-input"
                required
              />
            </div>

            {error && <div className="admin-login-error" role="alert">{error}</div>}

            <button
              type="submit"
              className="btn btn-primary admin-login-btn admin-login-stagger"
              disabled={loading}
            >
              {loading ? 'Authenticating...' : 'Login'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
