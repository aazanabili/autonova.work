/**
 * src/lib/scheduler.ts
 *
 * The clock behind the automatic kleinanzeigen sync: TWO runs a day, at
 * 10:00 and 17:00 Europe/Berlin (the dealer's local time; the zone is
 * explicit so the DST shifts in March/October never skip or double a run).
 *
 * Two ways in, one engine:
 *   • the in-process clock below (works whenever the Node server is
 *     long-lived — `next start`, PM2, a container with a resident process);
 *   • POST /api/admin/cars/sync/scheduled with an HMAC-SHA256 signature
 *     (`x-sync-timestamp` / `x-sync-signature`, secret = `ADMIN_SECRET`) for
 *     deployments where the process is not resident (serverless) and an
 *     external cron must poke it.
 *
 * Both funnel into `runScheduledSync()`, which is where every safety check
 * lives: the kill switch, the single-flight lock, and the seller id.
 */
import crypto from 'crypto';
import { db } from '@/lib/db';
import { createSyncJob, isSyncRunning, startSyncJob } from '@/lib/sync-engine';
import { isAutoSyncEnabled } from '@/lib/sync-settings';

/** The dealer's schedule. Europe/Berlin — never UTC. */
export const SCHEDULE_HOURS = [10, 17];
export const SCHEDULE_TIME_ZONE = 'Europe/Berlin';

const TICK_MS = 60_000;
/** A timestamp older than this cannot authenticate a scheduled call. */
const SIGNATURE_MAX_SKEW_MS = 5 * 60 * 1000;

function berlinNow(): { date: string; hour: number; minute: number; slot: string } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: SCHEDULE_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? '0';
  const date = `${get('year')}-${get('month')}-${get('day')}`;
  const hour = parseInt(get('hour'), 10) % 24;
  const minute = parseInt(get('minute'), 10);
  return { date, hour, minute, slot: `${date}T${String(hour).padStart(2, '0')}` };
}

export interface ScheduledRunResult {
  started: boolean;
  reason?: string;
  jobId?: string;
}

/**
 * Runs one scheduled sync — or explains exactly why it did not start.
 * Never throws: an automatic run must fail loudly in the log, not crash the
 * timer that keeps the schedule alive.
 */
export async function runScheduledSync(): Promise<ScheduledRunResult> {
  if (!isAutoSyncEnabled()) {
    return { started: false, reason: 'Automatic sync is switched off (kill switch).' };
  }
  if (await isSyncRunning()) {
    return { started: false, reason: 'A sync is already running — this run is skipped.' };
  }
  const userId = process.env.KLEINANZEIGEN_USER_ID?.trim() || '';
  if (!userId) {
    return { started: false, reason: 'KLEINANZEIGEN_USER_ID is not configured on the server.' };
  }
  try {
    const job = await createSyncJob(userId, 'scheduled');
    startSyncJob(job.id);
    return { started: true, jobId: job.id };
  } catch (err) {
    return { started: false, reason: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * One clock tick: fires the run when a scheduled hour begins in Berlin.
 *
 * The slot (`YYYY-MM-DDTHH`) is claimed BEFORE the run starts and stored in
 * the admin settings — a restart mid-hour must never fire the same slot
 * twice. A run missed while the server was down stays missed; the next slot
 * reconciles anyway (the link is the authority, not the calendar).
 */
function tick(): void {
  try {
    const { hour, minute, slot } = berlinNow();
    if (!SCHEDULE_HOURS.includes(hour)) return;
    if (minute > 55) return;
    const last = db.admin.get('lastScheduledSlot');
    if (last === slot) return;
    db.admin.set('lastScheduledSlot', slot);
    void runScheduledSync()
      .then(result => {
        console.log(`[scheduler ${slot}] ${result.started ? `started job ${result.jobId}` : `skipped: ${result.reason}`}`);
      })
      .catch(err => {
        console.error(`[scheduler ${slot}] crashed:`, err);
      });
  } catch (err) {
    console.error('[scheduler] tick failed:', err);
  }
}

/** Starts the in-process clock. Idempotent — HMR must not stack timers. */
export function startScheduler(): void {
  const globalRef = globalThis as { __autoSyncSchedulerStarted?: boolean };
  if (globalRef.__autoSyncSchedulerStarted) return;
  globalRef.__autoSyncSchedulerStarted = true;
  setInterval(tick, TICK_MS);
  tick();
  console.log(
    `[scheduler] automatic sync armed for ${SCHEDULE_HOURS.map(h => `${h}:00`).join(' & ')} ${SCHEDULE_TIME_ZONE}`,
  );
}

/**
 * Constant-time check of the external-cron signature:
 *   signature = HMAC-SHA256(`v1.<timestamp>`, ADMIN_SECRET) as hex.
 * A stale timestamp is rejected even with a valid signature.
 */
export function verifyScheduleSignature(timestamp: string, signature: string): boolean {
  const secret = process.env.ADMIN_SECRET?.trim() || '';
  if (!secret) return false;
  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > SIGNATURE_MAX_SKEW_MS) return false;
  const expected = crypto.createHmac('sha256', secret).update(`v1.${timestamp}`).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const givenBuf = Buffer.from(String(signature ?? ''), 'utf8');
  if (givenBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(givenBuf, expectedBuf);
}
