import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { promises as fs } from 'fs';
import path from 'path';
import crypto from 'crypto';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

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

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: 'File size exceeds maximum allowed (5MB)' },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.includes(file.type)) {
      return NextResponse.json(
        { error: 'File type not allowed. Allowed types: JPEG, PNG, GIF, WebP, AVIF' },
        { status: 400 }
      );
    }

    const carDir = path.join(process.cwd(), 'public', 'uploads', 'cars', carId);
    try {
      await fs.access(carDir);
    } catch {
      await fs.mkdir(carDir, { recursive: true });
    }

    const mimeToExt: Record<string, string> = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/gif': '.gif',
      'image/webp': '.webp',
      'image/avif': '.avif',
    };
    const ext = mimeToExt[file.type] || '.jpg';
    const filename = `${crypto.randomUUID()}${ext}`;
    const filePath = path.join(carDir, filename);

    const resolvedPath = path.resolve(filePath);
    const resolvedDir = path.resolve(carDir);
    if (!resolvedPath.startsWith(resolvedDir + path.sep) && resolvedPath !== resolvedDir) {
      return NextResponse.json({ error: 'Invalid file path' }, { status: 400 });
    }

    const buffer = await file.arrayBuffer();
    await fs.writeFile(filePath, Buffer.from(buffer));

    const url = `/uploads/cars/${carId}/${filename}`;
    return NextResponse.json({ success: true, url });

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
    const { carId, filename } = await request.json();

    if (!carId || !filename) {
      return NextResponse.json({ success: false, error: 'Car ID and filename are required' }, { status: 400 });
    }

    if (carId.includes('..') || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      return NextResponse.json({ success: false, error: 'Invalid car ID or filename' }, { status: 400 });
    }

    const filePath = path.join(process.cwd(), 'public', 'uploads', 'cars', carId, filename);

    const resolvedPath = path.resolve(filePath);
    const carDir = path.resolve(path.join(process.cwd(), 'public', 'uploads', 'cars', carId));
    if (!resolvedPath.startsWith(carDir + path.sep) && resolvedPath !== carDir) {
      return NextResponse.json({ success: false, error: 'Invalid file path' }, { status: 400 });
    }

    try {
      await fs.unlink(filePath);
    } catch (err: unknown) {
      const e = err as { code?: string };
      if (e.code !== 'ENOENT') {
        throw err;
      }
    }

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