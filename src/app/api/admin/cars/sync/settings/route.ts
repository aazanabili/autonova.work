import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { isAutoSyncEnabled, setAutoSyncEnabled } from '@/lib/sync-settings';
import { SCHEDULE_HOURS, SCHEDULE_TIME_ZONE } from '@/lib/scheduler';

/**
 * GET /api/admin/cars/sync/settings
 * POST /api/admin/cars/sync/settings   { autoSyncEnabled: boolean }
 *
 * The dealer's KILL SWITCH for the automatic runs (10:00 / 17:00). Turning
 * it off stops only the scheduled runs — the manual button keeps working.
 *
 * Admin-only, like every other sync route: nobody but the dealer may stop,
 * start or reconfigure the mirror.
 */
export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json({
    autoSyncEnabled: isAutoSyncEnabled(),
    schedule: { hours: SCHEDULE_HOURS, timeZone: SCHEDULE_TIME_ZONE },
  });
}

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  let body: { autoSyncEnabled?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  if (typeof body.autoSyncEnabled !== 'boolean') {
    return NextResponse.json({ error: 'autoSyncEnabled must be a boolean' }, { status: 400 });
  }
  setAutoSyncEnabled(body.autoSyncEnabled);
  return NextResponse.json({ autoSyncEnabled: isAutoSyncEnabled() });
}
