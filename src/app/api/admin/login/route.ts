import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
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

    if (recoveryWord && password === recoveryWord && recoveryPassword) {
      await updateAdminPassword(recoveryPassword);
      console.log(`[ADMIN] Password reset via recovery keyword at ${new Date().toISOString()}`);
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