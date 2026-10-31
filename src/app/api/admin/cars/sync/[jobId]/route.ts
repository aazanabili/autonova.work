import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { cancelSyncJob, getSyncJob } from '@/lib/sync-engine';

/**
 * GET /api/admin/cars/sync/{jobId}
 *
 * Polled by the admin panel while the sync runs. The job state lives on
 * disk, so it survives a server restart and the poll itself is always a
 * short request (no proxy timeout involved).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ jobId: string }> },
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { jobId } = await params;
  const job = await getSyncJob(jobId);
  if (!job) {
    return NextResponse.json({ error: 'Sync job not found' }, { status: 404 });
  }
  return NextResponse.json({ job });
}

/** DELETE /api/admin/cars/sync/{jobId} — cancel a running job. */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ jobId: string }> },
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { jobId } = await params;
  const job = await cancelSyncJob(jobId);
  if (!job) {
    return NextResponse.json({ error: 'Sync job not found' }, { status: 404 });
  }
  return NextResponse.json({ success: true, job });
}
