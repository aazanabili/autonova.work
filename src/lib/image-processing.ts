import sharp from 'sharp';
import path from 'path';
import { promises as fs } from 'fs';

interface ProcessedImage {
  filename: string;
  thumbnailFilename: string;
  url: string;
  thumbnailUrl: string;
}

interface ProcessOptions {
  maxWidth?: number;
  maxHeight?: number;
  thumbnailWidth?: number;
  thumbnailHeight?: number;
  quality?: number;
  thumbnailQuality?: number;
}

const DEFAULT_OPTIONS: Required<ProcessOptions> = {
  maxWidth: 1920,
  maxHeight: 1920,
  thumbnailWidth: 400,
  thumbnailHeight: 400,
  quality: 85,
  thumbnailQuality: 80,
};

export async function processImage(
  inputBuffer: Buffer,
  outputDir: string,
  options: ProcessOptions = {}
): Promise<ProcessedImage> {
  const opts = { ...DEFAULT_OPTIONS, ...options };

  try {
    await fs.access(outputDir);
  } catch {
    await fs.mkdir(outputDir, { recursive: true });
  }

  const uuid = crypto.randomUUID();
  const filename = `${uuid}.webp`;
  const thumbnailFilename = `${uuid}_thumb.webp`;

  const image = sharp(inputBuffer);
  const metadata = await image.metadata();

  if (metadata.width && metadata.width > opts.maxWidth) {
    image.resize(opts.maxWidth, opts.maxHeight, {
      fit: 'inside',
      withoutEnlargement: true,
    });
  }

  const processedBuffer = await image
    .webp({ quality: opts.quality })
    .toBuffer();

  const thumbnailBuffer = await sharp(inputBuffer)
    .resize(opts.thumbnailWidth, opts.thumbnailHeight, {
      fit: 'cover',
      position: 'center',
    })
    .webp({ quality: opts.thumbnailQuality })
    .toBuffer();

  const filePath = path.join(outputDir, filename);
  const thumbnailPath = path.join(outputDir, thumbnailFilename);

  await Promise.all([
    fs.writeFile(filePath, processedBuffer),
    fs.writeFile(thumbnailPath, thumbnailBuffer),
  ]);

  return {
    filename,
    thumbnailFilename,
    url: `/uploads/cars/${path.basename(outputDir)}/${filename}`,
    thumbnailUrl: `/uploads/cars/${path.basename(outputDir)}/${thumbnailFilename}`,
  };
}

export async function validateImage(file: File): Promise<{ valid: boolean; error?: string }> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif'];
  const maxFileSize = 10 * 1024 * 1024;

  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: 'Invalid file type. Allowed: JPEG, PNG, GIF, WebP, AVIF' };
  }

  if (file.size > maxFileSize) {
    return { valid: false, error: 'File size exceeds 10MB limit' };
  }

  return { valid: true };
}

export async function getImageMetadata(buffer: Buffer): Promise<{ width: number; height: number; format: string } | null> {
  try {
    const metadata = await sharp(buffer).metadata();
    if (!metadata.width || !metadata.height) return null;
    return {
      width: metadata.width,
      height: metadata.height,
      format: metadata.format || 'unknown',
    };
  } catch {
    return null;
  }
}