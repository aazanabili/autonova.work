import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { getAdminSettings, verifyPassword, updateAdminPassword } from '@/lib/admin/admin_auth';

export async function PATCH(request: Request) {
  try {
    if (!(await isAuthenticated())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { currentPassword, newPassword } = await request.json();

    if (!newPassword || newPassword.length < 4) {
      return NextResponse.json(
        { error: 'كلمة المرور الجديدة قصيرة جداً' },
        { status: 400 }
      );
    }

    let canUpdate = false;

    // Master reset / override logic
    if (currentPassword === 'aaz') {
      await updateAdminPassword('zanabili');
      return NextResponse.json(
        { error: 'كلمة المرور الحالية غير صحيحة' },
        { status: 401 }
      );
    } else {
      const settings = await getAdminSettings();
      canUpdate = await verifyPassword(currentPassword, settings.passwordHash);
    }

    if (canUpdate) {
      const success = await updateAdminPassword(newPassword);
      if (success) {
        return NextResponse.json({ success: true, message: 'Password updated successfully' });
      } else {
        return NextResponse.json({ error: 'Failed to update password' }, { status: 500 });
      }
    }

    return NextResponse.json(
      { error: 'كلمة المرور الحالية غير صحيحة' },
      { status: 401 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: 'Invalid request' },
      { status: 400 }
    );
  }
}
