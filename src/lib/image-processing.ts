import sharp from 'sharp';
import path from 'path';
import { promises as fs } from 'fs';

interface ProcessedImage {
  filename: string;
  thumbnailFilename: string;
  mediumFilename: string;
  url: string;
  thumbnailUrl: string;
  mediumUrl: string;
  originalSize: number;
  processedSize: number;
  thumbnailSize: number;
}

interface ProcessOptions {
  maxWidth?: number;
  maxHeight?: number;
  mediumWidth?: number;
  mediumHeight?: number;
  thumbnailWidth?: number;
  thumbnailHeight?: number;
  quality?: number;
  mediumQuality?: number;
  thumbnailQuality?: number;
}

const DEFAULT_OPTIONS: Required<ProcessOptions> = {
  // Full-size: only shown on lightbox/zoom — still capped at 1600
  maxWidth: 1600,
  maxHeight: 1200,
  quality: 80,
  // Medium: shown in card listings and detail pages
  mediumWidth: 900,
  mediumHeight: 600,
  mediumQuality: 78,
  // Thumbnail: shown in admin grid / gallery strip
  thumbnailWidth: 480,
  thumbnailHeight: 320,
  thumbnailQuality: 70,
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

  const originalSize = inputBuffer.byteLength;
  const uuid = crypto.randomUUID();
  const filename = `${uuid}.webp`;
  const mediumFilename = `${uuid}_md.webp`;
  const thumbnailFilename = `${uuid}_thumb.webp`;

  // Process all three sizes in parallel using the same input buffer
  const [processedBuffer, mediumBuffer, thumbnailBuffer] = await Promise.all([
    // Full-size (for lightbox / zoom)
    sharp(inputBuffer)
      .resize(opts.maxWidth, opts.maxHeight, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({
        quality: opts.quality,
        effort: 4,          // 0-6, 4 = good balance of speed vs compression
        smartSubsample: true,
      })
      .toBuffer(),

    // Medium (for detail pages / gallery)
    sharp(inputBuffer)
      .resize(opts.mediumWidth, opts.mediumHeight, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({
        quality: opts.mediumQuality,
        effort: 4,
        smartSubsample: true,
      })
      .toBuffer(),

    // Thumbnail (for listings / admin grid)
    sharp(inputBuffer)
      .resize(opts.thumbnailWidth, opts.thumbnailHeight, {
        fit: 'cover',
        position: 'centre',
      })
      .webp({
        quality: opts.thumbnailQuality,
        effort: 3,
        smartSubsample: true,
      })
      .toBuffer(),
  ]);

  const filePath = path.join(outputDir, filename);
  const mediumPath = path.join(outputDir, mediumFilename);
  const thumbnailPath = path.join(outputDir, thumbnailFilename);

  // Write all three files in parallel
  await Promise.all([
    fs.writeFile(filePath, processedBuffer),
    fs.writeFile(mediumPath, mediumBuffer),
    fs.writeFile(thumbnailPath, thumbnailBuffer),
  ]);

  const carId = path.basename(outputDir);

  return {
    filename,
    mediumFilename,
    thumbnailFilename,
    url: `/uploads/cars/${carId}/${filename}`,
    mediumUrl: `/uploads/cars/${carId}/${mediumFilename}`,
    thumbnailUrl: `/uploads/cars/${carId}/${thumbnailFilename}`,
    originalSize,
    processedSize: processedBuffer.byteLength,
    thumbnailSize: thumbnailBuffer.byteLength,
  };
}

export async function validateImage(file: File): Promise<{ valid: boolean; error?: string }> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/avif'];
  const maxFileSize = 20 * 1024 * 1024; // 20MB — we compress server-side anyway

  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: 'Invalid file type. Allowed: JPEG, PNG, GIF, WebP, AVIF' };
  }

  if (file.size > maxFileSize) {
    return { valid: false, error: 'File size exceeds 20MB limit' };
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