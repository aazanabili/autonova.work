import { NextResponse } from 'next/server';
import { runScheduledSync, verifyScheduleSignature, SCHEDULE_HOURS, SCHEDULE_TIME_ZONE } from '@/lib/scheduler';

/**
 * POST /api/admin/cars/sync/scheduled
 *
 * The entry point for an EXTERNAL cron — for deployments where the Node
 * process is not resident and the in-process clock cannot run. Same engine,
 * same guards as the automatic runs (kill switch, single-flight lock).
 *
 * Authentication is NOT the admin session (a cron has no browser) but an
 * HMAC-SHA256 signature over the timestamp, keyed with `ADMIN_SECRET`:
 *
 *   x-sync-timestamp: <unix millis>
 *   x-sync-signature: HMAC-SHA256("v1.<timestamp>") as hex
 *
 * Verified in constant time, with a 5-minute replay window. Example crontab
 * entry (Europe/Berlin local time on the cron host):
 *
 *   0 10,17 * * *  curl -sS -X POST https://<host>/api/admin/cars/sync/scheduled \
 *     -H "x-sync-timestamp: $(date +%s000)" \
 *     -H "x-sync-signature: $(printf '%s' "v1.$(date +%s000)" | openssl dgst -sha256 -hmac "$ADMIN_SECRET" -hex | sed 's/^.*= //')"
 */
export async function POST(request: Request) {
  if (!process.env.ADMIN_SECRET?.trim()) {
    return NextResponse.json(
      { error: 'ADMIN_SECRET is not configured on the server — the scheduled endpoint is disabled.' },
      { status: 503 },
    );
  }

  const timestamp = request.headers.get('x-sync-timestamp') ?? '';
  const signature = request.headers.get('x-sync-signature') ?? '';
  if (!verifyScheduleSignature(timestamp, signature)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const result = await runScheduledSync();
  return NextResponse.json(result, { status: result.started ? 202 : 200 });
}

/** GET — the schedule itself (no secrets). Useful for cron setup checks. */
export async function GET() {
  return NextResponse.json({
    schedule: { hours: SCHEDULE_HOURS, timeZone: SCHEDULE_TIME_ZONE },
    signature: 'HMAC-SHA256("v1.<x-sync-timestamp>") keyed with ADMIN_SECRET',
  });
}
