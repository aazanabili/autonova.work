import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { isAuthenticated } from '@/lib/auth';
import { getAllCars, saveCar, deleteCar, finalizeCarDirectory } from '@/lib/cars-db';
import { translateCarFields } from '@/lib/translate-car';
import { Car, MultiLingualString } from '@/types';
import { promises as fs } from 'fs';
import path from 'path';

const TMP_ROOT = path.join(process.cwd(), 'data', 'import-tmp');

async function rmImportTmp(importId: string): Promise<void> {
  await fs.rm(path.join(TMP_ROOT, importId), { recursive: true, force: true });
}

const CAR_ID_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/i;

function resolveCarTitle(car: Car): string {
  if (typeof car.title === 'string') return car.title.trim();
  const ml = car.title as MultiLingualString | undefined;
  return (ml?.en || ml?.de || ml?.ar || '').trim();
}

/**
 * Automatic translation of the fields the admin left empty (the `en` / `ar`
 * slots of the description and specifications) — the same service and
 * contract guard the sync and link-import paths use. Best-effort by design:
 * a failing translation service is logged and recorded on the car
 * (`translationFailed` / `untranslated`) but never blocks the save.
 */
async function translateBeforeSave(car: Car): Promise<{ car: Car; warnings: string[] }> {
  try {
    const { car: translated, warnings } = await translateCarFields(car);
    return { car: translated, warnings };
  } catch (err) {
    // translateCarFields is best-effort itself; this only catches programmer
    // errors — a translation bug must never reject a save.
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[admin/cars] automatic translation error for "${car.id}": ${message}`);
    return { car, warnings: [`translation failed: ${message} — German kept`] };
  }
}

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  // The inventory has one state: a car is on the site or it is gone.
  const cars = getAllCars();
  return NextResponse.json(cars);
}

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { previousId, importId, ...carFields } = body as { previousId?: string; importId?: string } & Car;
    const car: Car = carFields;

    if (!car.id || !CAR_ID_REGEX.test(car.id)) {
      return NextResponse.json({ error: 'Invalid car ID' }, { status: 400 });
    }
    if (!resolveCarTitle(car)) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }
    if (!car.price) {
      return NextResponse.json({ error: 'Price is required' }, { status: 400 });
    }

    if (previousId && previousId !== car.id && CAR_ID_REGEX.test(previousId)) {
      finalizeCarDirectory(car, previousId);
    }

    // The manual save path triggers the automatic translation (issue #14):
    // missing en/ar description + specification text is generated before the
    // record is written. The title and universal values stay untranslated.
    const { car: translatedCar, warnings } = await translateBeforeSave(car);
    const success = saveCar(translatedCar);
    if (success) {
      // Best-effort: clean up the import temp dir if one was passed in.
      if (importId && /^[0-9a-f-]{36}$/i.test(importId)) {
        rmImportTmp(importId).catch(() => {});
      }
      revalidatePath('/cars');
      revalidatePath(`/cars/${car.id}`);
      if (previousId && previousId !== car.id) {
        revalidatePath(`/cars/${previousId}`);
      }
      revalidatePath('/sitemap.xml');
      return NextResponse.json({
        success: true,
        car: translatedCar,
        // The save succeeded but the automatic translation may not have —
        // surface the reason (e.g. a rejected API key) to the form instead
        // of failing silently with empty en/ar fields.
        translation: { failed: Boolean(translatedCar.translationFailed), warnings },
      });
    } else {
      return NextResponse.json({ error: 'Failed to save car' }, { status: 500 });
    }
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}

export async function PUT(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { previousId, ...carFields } = body as { previousId?: string } & Car;
    const updatedCar: Car = carFields;
    // A manual edit invalidates the sync hash — see the POST handler.
    updatedCar.sourceHash = undefined;

    if (!updatedCar.id || !CAR_ID_REGEX.test(updatedCar.id)) {
      return NextResponse.json({ error: 'Invalid car ID' }, { status: 400 });
    }
    if (!resolveCarTitle(updatedCar)) {
      return NextResponse.json({ error: 'Title is required' }, { status: 400 });
    }
    if (previousId && !CAR_ID_REGEX.test(previousId)) {
      return NextResponse.json({ error: 'Invalid previous ID' }, { status: 400 });
    }

    if (previousId) {
      finalizeCarDirectory(updatedCar, previousId);
    }

    // Editing triggers the same automatic translation as creating (issue
    // #14): empty en/ar description + specification slots are filled, admin
    // text is never overwritten.
    const { car: translatedCar, warnings } = await translateBeforeSave(updatedCar);
    const success = saveCar(translatedCar);
    if (success) {
      revalidatePath('/cars');
      revalidatePath(`/cars/${updatedCar.id}`);
      if (previousId && previousId !== updatedCar.id) {
        revalidatePath(`/cars/${previousId}`);
      }
      revalidatePath('/sitemap.xml');
      return NextResponse.json({
        success: true,
        car: translatedCar,
        // See the POST handler — the translation failure reason travels to
        // the form with the success response.
        translation: { failed: Boolean(translatedCar.translationFailed), warnings },
      });
    } else {
      return NextResponse.json({ error: 'Failed to update car' }, { status: 500 });
    }
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Missing car ID' }, { status: 400 });
    }
    // The id reaches the file system — it must be a slug, never a path.
    if (!CAR_ID_REGEX.test(id)) {
      return NextResponse.json({ error: 'Invalid car ID' }, { status: 400 });
    }

    const success = deleteCar(id);
    if (success) {
      revalidatePath('/cars');
      revalidatePath(`/cars/${id}`);
      revalidatePath('/sitemap.xml');

      return NextResponse.json({ success: true });
    } else {
      return NextResponse.json({ error: 'Failed to delete car or car not found' }, { status: 404 });
    }
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}