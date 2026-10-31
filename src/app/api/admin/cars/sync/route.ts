import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { createSyncJob, isSyncRunning, listSyncJobs, startSyncJob } from '@/lib/sync-engine';
import { isValidHttpUrl } from '@/lib/import-pipeline';

/**
 * POST /api/admin/cars/sync
 *
 * Starts a seller-inventory sync.
 *
 * The seller may be given as a pasted Bestandsliste link (the dealer asked
 * for "the link is the authority"), but the link is never fetched as-is:
 * the host has to be kleinanzeigen.de, the path has to be the Bestandsliste
 * and the seller id has to be a number. The server then rebuilds the URL
 * itself — so a pasted link can never point the sync at an internal address
 * or at another account.
 *
 * Without a link the seller comes from KLEINANZEIGEN_USER_ID.
 *
 * The request returns immediately with a job id; the (multi-minute) work runs
 * in the background and the client polls GET /api/admin/cars/sync/{jobId}.
 */
export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  let userId = process.env.KLEINANZEIGEN_USER_ID?.trim() || '';
  let source: 'env' | 'link' = 'env';

  try {
    const body = await request.json().catch(() => ({}));
    const rawUrl = typeof body?.url === 'string' ? body.url.trim() : '';
    if (rawUrl) {
      const parsed = isValidHttpUrl(rawUrl);
      if (!parsed) {
        return NextResponse.json(
          { error: 'The link must be a kleinanzeigen.de seller page.' },
          { status: 400 },
        );
      }
      if (parsed.pathname !== '/s-bestandsliste.html') {
        return NextResponse.json(
          { error: 'The link must be the seller inventory list (s-bestandsliste.html).' },
          { status: 400 },
        );
      }
      const linkedId = parsed.searchParams.get('userId') || '';
      if (!/^\d{1,20}$/.test(linkedId)) {
        return NextResponse.json(
          { error: 'The link does not contain a valid seller id.' },
          { status: 400 },
        );
      }
      userId = linkedId;
      source = 'link';
    }
  } catch {
    // No body — fall back to the environment.
  }

  if (!userId) {
    return NextResponse.json(
      { error: 'KLEINANZEIGEN_USER_ID is not configured on the server.' },
      { status: 500 },
    );
  }

  if (await isSyncRunning()) {
    return NextResponse.json(
      { error: 'A sync is already running. Wait for it to finish.' },
      { status: 409 },
    );
  }

  try {
    const job = await createSyncJob(userId);
    // The engine owns the abort controller — cancelling the job really
    // stops the work (fetching, photo downloads, AI translation).
    startSyncJob(job.id);
    return NextResponse.json({ jobId: job.id, userId, source }, { status: 202 });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (/already running/i.test(message)) {
      return NextResponse.json({ error: message }, { status: 409 });
    }
    console.error('[sync] could not start job:', err);
    return NextResponse.json({ error: 'Could not start the sync' }, { status: 500 });
  }
}

/** GET /api/admin/cars/sync — the most recent jobs. */
export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const jobs = await listSyncJobs(10);
  return NextResponse.json({ jobs });
}
