import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { discardCarDraft } from '@/lib/cars-db';

const CAR_ID_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/i;

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { carId } = await request.json();
    if (!carId || !CAR_ID_REGEX.test(carId)) {
      return NextResponse.json({ error: 'Invalid car ID' }, { status: 400 });
    }

    const discarded = discardCarDraft(carId);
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
