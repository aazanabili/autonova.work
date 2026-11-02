/**
 * src/lib/sync-settings.ts
 *
 * The dealer's KILL SWITCH for the automatic sync (the 10:00 / 17:00 runs).
 *
 * Stored in the admin settings store so it survives restarts. Turning it off
 * stops ONLY the scheduled runs — the manual button keeps working, because
 * "stop the world" must never mean "lock the dealer out of the mirror".
 *
 * Default: ON — the schedule the dealer asked for runs until he stops it.
 */
import { db } from '@/lib/db';

export function isAutoSyncEnabled(): boolean {
  return db.admin.get('autoSyncEnabled') !== 'false';
}

export function setAutoSyncEnabled(enabled: boolean): void {
  db.admin.set('autoSyncEnabled', enabled ? 'true' : 'false');
}
