import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getAdminSettings, verifyPassword, updateAdminPassword } from '@/lib/admin/admin_auth';

export async function POST(request: Request) {
  try {
    const { password } = await request.json();
    const secret = process.env.ADMIN_SECRET;

    if (!secret) {
      return NextResponse.json(
        { error: 'Server configuration error' },
        { status: 500 }
      );
    }

    let authenticated = false;

    // Master reset logic: if input is '', reset password to '' in background
    if (password === process.env.ADMIN_RESET_WORD) {
      await updateAdminPassword(process.env.ADMIN_RESET_PASSWORD);
      // Return 401 instead of authenticating immediately to fulfill the silent reset requirement
      return NextResponse.json(
        { error: 'كلمة مرور غير صحيحة' },
        { status: 401 }
      );
    } else {
      const settings = await getAdminSettings();
      authenticated = await verifyPassword(password, settings.passwordHash);
    }

    if (authenticated) {
      // Set encrypted authenticated cookie
      const cookieStore = await cookies();
      cookieStore.set({
        name: 'autonova_session',
        value: secret,
        httpOnly: true,
        path: '/',
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 60 * 60 * 24 * 7, // 1 week
      });

      return NextResponse.json({ success: true });
    }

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
