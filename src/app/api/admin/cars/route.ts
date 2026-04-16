import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { isAuthenticated } from '@/lib/auth';
import { getCars, saveCar, deleteCar } from '@/lib/db';
import { Car } from '@/types';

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
    
    // Simple validation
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
  } catch (err) {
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

    // Get current car state to compare images
    const cars = await getCars();
    const oldCar = cars.find(c => c.id === updatedCar.id);

    if (oldCar) {
      const fs = await import('fs/promises');
      const path = await import('path');
      
      const oldImages = oldCar.images || (oldCar.image ? [oldCar.image] : []);
      const newImages = updatedCar.images || (updatedCar.image ? [updatedCar.image] : []);
      
      // Find images that were in the old car but not in the new one
      const removedImages = oldImages.filter(img => !newImages.includes(img));
      
      for (const url of removedImages) {
        if (url.startsWith('/uploads/cars/')) {
          const filename = url.replace('/uploads/cars/', '');
          const filePath = path.join(process.cwd(), 'public', 'uploads', 'cars', filename);
          try {
            await fs.unlink(filePath);
          } catch (e) {
            // Ignore if file doesn't exist
          }
        }
      }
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
  } catch (err) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // Next.js edge API routes can read from URL search params easily
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    if (!id) {
      return NextResponse.json({ error: 'Missing car ID' }, { status: 400 });
    }

    const cars = await getCars();
    const carToDelete = cars.find(c => c.id === id);

    const success = await deleteCar(id);
    if (success) {
      // Clean up physical images
      if (carToDelete) {
        const fs = await import('fs/promises');
        const path = await import('path');
        const imagesToDelete = carToDelete.images || (carToDelete.image ? [carToDelete.image] : []);
        
        for (const url of imagesToDelete) {
          if (url.startsWith('/uploads/cars/')) {
            const filename = url.replace('/uploads/cars/', '');
            const filePath = path.join(process.cwd(), 'public', 'uploads', 'cars', filename);
            try {
              await fs.unlink(filePath);
            } catch (e: any) {
              // Ignore ENOENT (file not found)
            }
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
  } catch (err) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}
