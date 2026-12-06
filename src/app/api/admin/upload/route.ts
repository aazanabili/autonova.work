import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { promises as fs } from 'fs';
import path from 'path';
import { processImage, validateImage } from '@/lib/image-processing';

// Accept UUIDs or kebab-case slugs (e.g. "ford-fiesta-ecoboost") to prevent
// path injection while allowing human-readable car IDs.
const CAR_ID_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/i;

// A deletable name must be a bare `.webp` image filename: no path separators,
// no traversal, no hidden files, and no non-image sidecars such as `car.json`
// that the static `public/` handler would otherwise serve.
const SAFE_FILENAME_REGEX = /^[A-Za-z0-9._-]+$/;

function isSafeWebpFilename(value: string): boolean {
  return (
    SAFE_FILENAME_REGEX.test(value) &&
    !value.startsWith('.') &&
    value.endsWith('.webp')
  );
}

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const carId = formData.get('carId') as string;

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    if (!carId || !CAR_ID_REGEX.test(carId)) {
      return NextResponse.json({ error: 'Invalid car ID' }, { status: 400 });
    }

    const validation = await validateImage(file);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const carDir = path.join(process.cwd(), 'public', 'uploads', 'cars', carId);
    const buffer = await file.arrayBuffer();
    const processed = await processImage(Buffer.from(buffer), carDir);

    const compressionRatio = processed.originalSize > 0
      ? Math.round((1 - processed.processedSize / processed.originalSize) * 100)
      : 0;

    console.log(
      `Image processed: ${(processed.originalSize / 1024).toFixed(0)}KB → ` +
      `full:${(processed.processedSize / 1024).toFixed(0)}KB, ` +
      `thumb:${(processed.thumbnailSize / 1024).toFixed(0)}KB ` +
      `(${compressionRatio}% reduction)`
    );

    return NextResponse.json({
      success: true,
      url: processed.url,
      mediumUrl: processed.mediumUrl,
      thumbnailUrl: processed.thumbnailUrl,
      filename: processed.filename,
      mediumFilename: processed.mediumFilename,
      thumbnailFilename: processed.thumbnailFilename,
      stats: {
        originalKB: Math.round(processed.originalSize / 1024),
        processedKB: Math.round(processed.processedSize / 1024),
        thumbnailKB: Math.round(processed.thumbnailSize / 1024),
        compressionRatio,
      }
    });

  } catch (err) {
    console.error('Upload Error:', err);
    return NextResponse.json({ error: 'Failed to upload file' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { carId, filename, thumbnailFilename } = await request.json();

    if (!carId || !filename) {
      return NextResponse.json({ success: false, error: 'Car ID and filename are required' }, { status: 400 });
    }

    if (typeof carId !== 'string' || !CAR_ID_REGEX.test(carId)) {
      return NextResponse.json({ success: false, error: 'Invalid car ID or filename' }, { status: 400 });
    }

    if (typeof filename !== 'string' || !isSafeWebpFilename(filename)) {
      return NextResponse.json({ success: false, error: 'Invalid car ID or filename' }, { status: 400 });
    }

    // `thumbnailFilename` stays optional, but the unlink below is guarded by
    // exactly this condition — so it is validated exactly when it is used.
    const thumbnailProvided = Boolean(thumbnailFilename);

    if (thumbnailProvided && (typeof thumbnailFilename !== 'string' || !isSafeWebpFilename(thumbnailFilename))) {
      return NextResponse.json({ success: false, error: 'Invalid car ID or filename' }, { status: 400 });
    }

    const carDir = path.join(process.cwd(), 'public', 'uploads', 'cars', carId);
    const filePath = path.join(carDir, filename);
    const thumbnailPath = thumbnailProvided ? path.join(carDir, thumbnailFilename) : null;

    // Both paths must be contained by the car directory BEFORE any unlink is
    // attempted. A 400 that still deleted a file is not a fix.
    const resolvedCarDir = path.resolve(carDir);
    const isInsideCarDir = (candidate: string): boolean =>
      path.resolve(candidate).startsWith(resolvedCarDir + path.sep);

    if (!isInsideCarDir(filePath) || (thumbnailPath !== null && !isInsideCarDir(thumbnailPath))) {
      return NextResponse.json({ success: false, error: 'Invalid file path' }, { status: 400 });
    }

    await Promise.all([
      fs.unlink(filePath).catch((err: unknown) => {
        const e = err as { code?: string };
        if (e.code !== 'ENOENT') throw err;
      }),
      thumbnailPath
        ? fs.unlink(thumbnailPath).catch((err: unknown) => {
          const e = err as { code?: string };
          if (e.code !== 'ENOENT') throw err;
        })
        : Promise.resolve()
    ]);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Delete File Error:', err);
    return NextResponse.json({ error: 'Failed to delete file' }, { status: 500 });
  }
}
