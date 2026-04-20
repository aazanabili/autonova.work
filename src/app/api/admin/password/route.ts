import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { getAdminSettings, verifyPassword, updateAdminPassword, validatePasswordStrength } from '@/lib/admin/admin_auth';
import { invalidateAllSessions } from '@/lib/admin/sessions';

export async function PATCH(request: Request) {
  try {
    if (!(await isAuthenticated())) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { currentPassword, newPassword } = await request.json();

    const validation = validatePasswordStrength(newPassword);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const settings = await getAdminSettings();
    const canUpdate = await verifyPassword(currentPassword, settings.passwordHash);

    if (!canUpdate) {
      return NextResponse.json(
        { error: 'كلمة المرور الحالية غير صحيحة' },
        { status: 401 }
      );
    }

    const success = await updateAdminPassword(newPassword);
    if (success) {
      await invalidateAllSessions();
      return NextResponse.json({ success: true, message: 'Password updated successfully' });
    } else {
      return NextResponse.json({ error: 'Failed to update password' }, { status: 500 });
    }
  } catch (err) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}