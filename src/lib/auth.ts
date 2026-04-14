import { cookies } from 'next/headers';

export async function isAuthenticated() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get('autonova_session');
  
  if (!sessionCookie || !sessionCookie.value) {
    return false;
  }

  // Use the admin secret from env for simplicity and security
  // In production, ADMIN_SECRET should be a strong random string
  const secret = process.env.ADMIN_SECRET;
  
  if (!secret) {
    console.warn('ADMIN_SECRET is not set in environment variables');
    return false;
  }

  return sessionCookie.value === secret;
}
