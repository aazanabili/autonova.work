import { cookies } from 'next/headers';
import { validateSession } from '@/lib/admin/sessions';

export async function isAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('autonova_session');

  if (!sessionCookie || !sessionCookie.value) {
    return false;
  }

  return validateSession(sessionCookie.value);
}

export async function getSessionToken(): Promise<string | null> {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('autonova_session');
  return sessionCookie?.value ?? null;
}