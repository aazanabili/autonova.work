import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { isAuthenticated } from '@/lib/auth';
import { getCars, saveCar, deleteCar } from '@/lib/cars-db';
import { Car } from '@/types';
import { getCarSlug } from '@/lib/cars';
import { promises as fs } from 'fs';
import path from 'path';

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
  const cars = getCars();
  return NextResponse.json(cars);
}

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const car: Car = await request.json();

    if (!car.id || !car.title || !car.price) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const success = saveCar(car);
    if (success) {
      revalidatePath('/cars');
      revalidatePath(`/cars/${getCarSlug(car)}`);
      // Also invalidate the old id-based URL in case the slug changed
      if (car.slug && car.id !== car.slug) {
        revalidatePath(`/cars/${car.id}`);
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
    const updatedCar: Car = await request.json();

    if (!updatedCar.id) {
      return NextResponse.json({ error: 'Missing car ID' }, { status: 400 });
    }

    const success = saveCar(updatedCar);
    if (success) {
      revalidatePath('/cars');
      revalidatePath(`/cars/${getCarSlug(updatedCar)}`);
      if (updatedCar.slug && updatedCar.id !== updatedCar.slug) {
        revalidatePath(`/cars/${updatedCar.id}`);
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
      revalidatePath(`/cars/${getCarSlug(carToDelete || { id, slug: id })}`);
      revalidatePath('/sitemap.xml');

      return NextResponse.json({ success: true });
    } else {
      return NextResponse.json({ error: 'Failed to delete car or car not found' }, { status: 404 });
    }
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}