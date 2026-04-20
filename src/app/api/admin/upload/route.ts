import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { promises as fs } from 'fs';
import path from 'path';
import { processImage, validateImage } from '@/lib/image-processing';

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

    if (!carId) {
      return NextResponse.json({ error: 'Car ID is required' }, { status: 400 });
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

    if (carId.includes('..') || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return NextResponse.json({ success: false, error: 'Invalid car ID or filename' }, { status: 400 });
    }

    const carDir = path.join(process.cwd(), 'public', 'uploads', 'cars', carId);
    const filePath = path.join(carDir, filename);

    const resolvedPath = path.resolve(filePath);
    const resolvedCarDir = path.resolve(carDir);
    if (!resolvedPath.startsWith(resolvedCarDir + path.sep) && resolvedPath !== resolvedCarDir) {
      return NextResponse.json({ success: false, error: 'Invalid file path' }, { status: 400 });
    }

    await Promise.all([
      fs.unlink(filePath).catch((err: unknown) => {
        const e = err as { code?: string };
        if (e.code !== 'ENOENT') throw err;
      }),
      thumbnailFilename
        ? fs.unlink(path.join(carDir, thumbnailFilename)).catch((err: unknown) => {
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

export async function DELETE_FOLDER(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { carId } = await request.json();

    if (!carId || carId.includes('..') || carId.includes('/') || carId.includes('\\')) {
      return NextResponse.json({ success: false, error: 'Invalid car ID' }, { status: 400 });
    }

    const carDir = path.join(process.cwd(), 'public', 'uploads', 'cars', carId);
    const resolvedPath = path.resolve(carDir);
    const carsDir = path.resolve(path.join(process.cwd(), 'public', 'uploads', 'cars'));
    if (!resolvedPath.startsWith(carsDir + path.sep) && resolvedPath !== carsDir) {
      return NextResponse.json({ success: false, error: 'Invalid car ID' }, { status: 400 });
    }

    try {
      await fs.rm(carDir, { recursive: true, force: true });
    } catch (err: unknown) {
      const e = err as { code?: string };
      if (e.code !== 'ENOENT') {
        throw err;
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('Delete Folder Error:', err);
    return NextResponse.json({ error: 'Failed to delete folder' }, { status: 500 });
  }
}