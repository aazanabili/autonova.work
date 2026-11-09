/**
 * POST /api/admin/cars/translate
 *
 * On-demand translation of an UNPERSISTED car draft (issue #16 — the
 * "Auto-Translate All Fields (DE ➔ EN / AR)" button in `CarForm.tsx`).
 * Runs the exact same pipeline the save path uses (`translateCarFields`):
 * the automotive dictionary first, then the translation service for any
 * unmapped or custom values (detailed description, technical data …), under
 * the same contract guard. NOTHING is persisted here — the filled fields
 * are returned to the form for review before the admin saves.
 *
 * The car title is never translated (`verbatim` by decree — see
 * `ml-contract.ts`), and text the admin already typed is never overwritten.
 */

import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { translateCarFields } from '@/lib/translate-car';
import { Car } from '@/types';

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    // The form posts its working state; envelope keys are not car fields.
    const carFields = { ...(body as Record<string, unknown>) };
    delete carFields.previousId;
    delete carFields.importId;
    const car = carFields as unknown as Car;
    if (!car || typeof car.id !== 'string' || !car.id) {
      return NextResponse.json({ error: 'Invalid car' }, { status: 400 });
    }

    const { car: filled, translationFailed, warnings } = await translateCarFields(car);
    return NextResponse.json({ success: true, car: filled, translationFailed, warnings });
  } catch (err) {
    console.error(
      `[admin/cars/translate] on-demand translation error: ${err instanceof Error ? err.message : String(err)}`,
    );
    return NextResponse.json({ error: 'Translation failed' }, { status: 500 });
  }
}
