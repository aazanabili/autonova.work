import { NextResponse } from 'next/server';
import { isAuthenticated } from '@/lib/auth';
import { promises as fs } from 'fs';
import path from 'path';

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    
    if (!file) {
      return NextResponse.json({ error: 'No file uploaded' }, { status: 400 });
    }

    // Prepare upload directory
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'cars');
    try {
      await fs.access(uploadDir);
    } catch {
      await fs.mkdir(uploadDir, { recursive: true });
    }

    const ext = path.extname(file.name) || '.jpg';
    const filename = `${crypto.randomUUID()}${ext}`;
    const filePath = path.join(uploadDir, filename);

    // Write file
    const buffer = await file.arrayBuffer();
    await fs.writeFile(filePath, Buffer.from(buffer));

    // Return the public URL
    const url = `/uploads/cars/${filename}`;
    return NextResponse.json({ success: true, url });
    
  } catch (err: any) {
    console.error('Upload Error:', err);
    return NextResponse.json({ error: 'Failed to upload file' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { url } = await request.json();
    if (!url || !url.startsWith('/uploads/cars/')) {
      return NextResponse.json({ success: false, error: 'Invalid URL' }, { status: 400 });
    }

    const filename = url.replace('/uploads/cars/', '');
    const filePath = path.join(process.cwd(), 'public', 'uploads', 'cars', filename);

    try {
      await fs.unlink(filePath);
    } catch (e: any) {
      if (e.code !== 'ENOENT') {
        throw e;
      }
      // If file didn't exist, we can ignore because it's already "deleted"
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Delete File Error:', err);
    return NextResponse.json({ error: 'Failed to delete file' }, { status: 500 });
  }
}
