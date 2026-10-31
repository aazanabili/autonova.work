import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import { isAuthenticated } from '@/lib/auth';
import { discardCarDraft } from '@/lib/cars-db';

const CAR_ID_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/i;
const UUID_REGEX = /^[0-9a-f-]{36}$/i;
const TMP_ROOT = path.join(process.cwd(), 'data', 'import-tmp');

/**
 * POST /api/admin/cars/discard
 *
 * Throws away a draft that the dealer did not save: the uploaded images and
 * the import temp dir (source.html, extracted.json, images.json, result.json).
 * The temp dir is the scraper's workspace — it must not survive a cancelled
 * import.
 */
export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { carId, importId } = await request.json();

    if (!carId || !CAR_ID_REGEX.test(carId)) {
      return NextResponse.json({ error: 'Invalid car ID' }, { status: 400 });
    }

    const discarded = discardCarDraft(carId);

    // The import temp dir belongs to this draft — remove it as well.
    if (typeof importId === 'string' && UUID_REGEX.test(importId)) {
      await fs.rm(path.join(TMP_ROOT, importId), { recursive: true, force: true }).catch(() => {});
    }

    if (!discarded) {
      return NextResponse.json(
        { error: 'No draft to discard for this car ID' },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}
