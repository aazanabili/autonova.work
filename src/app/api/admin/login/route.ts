import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { getAdminSettings, verifyPassword, updateAdminPassword } from '@/lib/admin/admin_auth';
import { createSession } from '@/lib/admin/sessions';

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientIP(request: Request): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
         request.headers.get('x-real-ip') ||
         'unknown';
}

function isRateLimited(ip: string): boolean {
  const attempt = loginAttempts.get(ip);
  if (!attempt) return false;

  if (Date.now() > attempt.resetAt) {
    loginAttempts.delete(ip);
    return false;
  }

  return attempt.count >= MAX_ATTEMPTS;
}

function recordFailedAttempt(ip: string): void {
  const attempt = loginAttempts.get(ip);
  if (attempt) {
    attempt.count++;
  } else {
    loginAttempts.set(ip, { count: 1, resetAt: Date.now() + RATE_LIMIT_WINDOW_MS });
  }
}

function clearAttempts(ip: string): void {
  loginAttempts.delete(ip);
}

// Constant-time string comparison — prevents timing attacks on recovery keyword
function timingSafeCompare(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  // Pad both to same length before comparing to avoid length-leak
  const bufA = Buffer.from(a.padEnd(256));
  const bufB = Buffer.from(b.padEnd(256));
  return crypto.timingSafeEqual(bufA, bufB) && a.length === b.length;
}

export async function POST(request: Request) {
  const ip = getClientIP(request);

  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: 'تم تجاوز الحد الأقصى من المحاولات. حاول مرة أخرى لاحقاً.' },
      { status: 429 }
    );
  }

  try {
    const { password } = await request.json();

    if (!password || typeof password !== 'string') {
      return NextResponse.json({ error: 'طلب غير صالح' }, { status: 400 });
    }

    const recoveryWord = process.env.ADMIN_RESET_WORD;
    const recoveryPassword = process.env.ADMIN_RESET_PASSWORD;

    if (recoveryWord && recoveryPassword && timingSafeCompare(password, recoveryWord)) {
      await updateAdminPassword(recoveryPassword);
      console.log(`[ADMIN] Password reset via recovery keyword from IP=${ip} at ${new Date().toISOString()}`);
      return NextResponse.json(
        { error: 'تم إعادة تعيين كلمة المرور. يرجى تسجيل الدخول بكلمة المرور الجديدة.' },
        { status: 401 }
      );
    }

    const settings = await getAdminSettings();
    const authenticated = await verifyPassword(password, settings.passwordHash);

    if (authenticated) {
      clearAttempts(ip);

      const token = await createSession();

      const cookieStore = await cookies();
      cookieStore.set({
        name: 'autonova_session',
        value: token,
        httpOnly: true,
        path: '/',
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 60 * 60 * 24,
      });

      return NextResponse.json({ success: true });
    }

    recordFailedAttempt(ip);
    console.warn(`[ADMIN] Failed login attempt from IP=${ip} at ${new Date().toISOString()}`);

    return NextResponse.json(
      { error: 'كلمة مرور غير صحيحة' },
      { status: 401 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: 'طلب غير صالح' },
      { status: 400 }
    );
  }
}