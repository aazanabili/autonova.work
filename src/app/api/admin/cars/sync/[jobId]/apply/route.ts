import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { isAuthenticated } from '@/lib/auth';
import { applySyncPlan, getSyncJob } from '@/lib/sync-engine';

/**
 * POST /api/admin/cars/sync/{jobId}/apply
 *
 * Applies the plan. The body carries the ids of the cars the dealer
 * confirmed for DELETION — nothing is deleted that was not explicitly
 * confirmed, and the safety gates are re-evaluated on the server: the
 * client can say "yes" but it can never open a gate.
 *
 * When the plan contains no removal at all the sync applies itself — the
 * dealer clicked one button and the website mirrors the link.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ jobId: string }> },
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { jobId } = await params;

  let body: { confirmRemovalCarIds?: unknown; acknowledgeCollapse?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  const rawIds = Array.isArray(body.confirmRemovalCarIds) ? body.confirmRemovalCarIds : [];
  const confirmed = rawIds.filter((v): v is string => typeof v === 'string');
  const acknowledgeCollapse = body.acknowledgeCollapse === true;

  try {
    const job = await getSyncJob(jobId);
    if (!job) {
      return NextResponse.json({ error: 'Sync job not found' }, { status: 404 });
    }
    if (!job.plan) {
      return NextResponse.json({ error: 'Sync job has no plan' }, { status: 400 });
    }

    const applied = await applySyncPlan(jobId, { confirmRemovalCarIds: confirmed, acknowledgeCollapse });

    revalidatePath('/cars');
    revalidatePath('/sitemap.xml');
    for (const c of applied.plan?.changedCars ?? []) {
      revalidatePath(`/cars/${c.carId}`);
    }
    for (const c of applied.plan?.newCars ?? []) {
      revalidatePath(`/cars/${c.car.id}`);
    }
    // A removed car must leave the cache too — otherwise its page keeps
    // serving for up to 15 minutes after the deletion.
    for (const c of applied.plan?.removedCars ?? []) {
      revalidatePath(`/cars/${c.carId}`);
    }

    return NextResponse.json({ success: true, job: applied });
  } catch (err) {
    console.error('[sync] apply failed:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Could not apply the sync' },
      { status: 500 },
    );
  }
}
