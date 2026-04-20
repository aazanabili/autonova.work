import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { isAuthenticated } from '@/lib/auth';
import { getCars, saveCar, deleteCar } from '@/lib/db';
import { Car } from '@/types';
import { promises as fs } from 'fs';
import path from 'path';

export async function GET() {
  const cars = await getCars();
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

    const success = await saveCar(car);
    if (success) {
      revalidatePath('/cars');
      revalidatePath(`/cars/${car.id}`);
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

    const success = await saveCar(updatedCar);
    if (success) {
      revalidatePath('/cars');
      revalidatePath(`/cars/${updatedCar.id}`);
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

    const carToDelete = (await getCars()).find(c => c.id === id);

    const success = await deleteCar(id);
    if (success) {
      if (carToDelete) {
        const carDir = path.join(process.cwd(), 'public', 'cars', id);
        const resolvedPath = path.resolve(carDir);
        const carsDir = path.resolve(path.join(process.cwd(), 'public', 'cars'));

        if (resolvedPath.startsWith(carsDir + path.sep) || resolvedPath === carsDir) {
          try {
            await fs.rm(carDir, { recursive: true, force: true });
          } catch {
            // Ignore if folder doesn't exist
          }
        }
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