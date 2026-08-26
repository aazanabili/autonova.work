import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { isAuthenticated } from '@/lib/auth';
import { getCars, saveCar, deleteCar, finalizeCarDirectory } from '@/lib/cars-db';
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

async function rmDir(dirPath: string, baseDir: string): Promise<void> {
  const resolved = path.resolve(dirPath);
  const resolvedBase = path.resolve(baseDir);
  if (!resolved.startsWith(resolvedBase + path.sep) && resolved !== resolvedBase) return;
  try {
    await fs.rm(resolved, { recursive: true, force: true });
  } catch {
    // Ignore if already gone
  }
}

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const cars = getCars();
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

    const success = saveCar(car);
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
      return NextResponse.json({ success: true, car });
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

    const success = saveCar(updatedCar);
    if (success) {
      revalidatePath('/cars');
      revalidatePath(`/cars/${updatedCar.id}`);
      if (previousId && previousId !== updatedCar.id) {
        revalidatePath(`/cars/${previousId}`);
      }
      revalidatePath('/sitemap.xml');
      return NextResponse.json({ success: true, car: updatedCar });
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

    const carToDelete = getCars().find(c => c.id === id);

    const success = deleteCar(id);
    if (success) {
      if (carToDelete) {
        await rmDir(path.join(process.cwd(), 'public', 'uploads', 'cars', id), path.join(process.cwd(), 'public', 'uploads', 'cars'));
      }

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