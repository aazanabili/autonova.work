import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const { path: pathSegments } = await params;
    
    // Join segments and prevent path traversal
    const relativePath = path.join(...pathSegments);
    
    // Security: Ensure we are only serving from the uploads directory
    // Note: On Windows, path.join might use backslashes, but we want to be platform agnostic
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
    const filePath = path.join(uploadsDir, relativePath);
    
    // Resolve paths to handle '..' etc.
    const resolvedPath = path.resolve(filePath);
    const resolvedUploadsDir = path.resolve(uploadsDir);

    if (!resolvedPath.startsWith(resolvedUploadsDir + path.sep) && resolvedPath !== resolvedUploadsDir) {
      return new NextResponse('Forbidden', { status: 403 });
    }

    // Only serve image files — block JSON and all other types
    const ALLOWED_CONTENT_TYPES: Record<string, string> = {
      '.jpg':  'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png':  'image/png',
      '.gif':  'image/gif',
      '.webp': 'image/webp',
      '.avif': 'image/avif',
    };

    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = ALLOWED_CONTENT_TYPES[ext];

    if (!contentType) {
      return new NextResponse('Forbidden', { status: 403 });
    }

    try {
      const fileBuffer = await fs.readFile(resolvedPath);
      
      return new NextResponse(fileBuffer, {
        headers: {
          'Content-Type': contentType,
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    } catch (err) {
      if (err instanceof Error && (err as NodeJS.ErrnoException).code === 'ENOENT') {
        return new NextResponse('Not Found', { status: 404 });
      }
      throw err;
    }
  } catch (error) {
    console.error('Error serving upload:', error);
    return new NextResponse('Internal Server Error', { status: 500 });
  }
}
