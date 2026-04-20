import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { invalidateSession } from '@/lib/admin/sessions';
import { getSessionToken } from '@/lib/auth';

export async function POST() {
  const token = await getSessionToken();
  if (token) {
    await invalidateSession(token);
  }

  const cookieStore = await cookies();
  cookieStore.delete('autonova_session');
  return NextResponse.json({ success: true });
}