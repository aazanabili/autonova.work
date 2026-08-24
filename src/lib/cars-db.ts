import { Car } from '@/types';
import path from 'path';
import fs from 'fs';
import { cars as initialCars } from './cars';

const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads', 'cars');
const SEED_MARKER = path.join(UPLOADS_DIR, '.seeded');

function ensureCarsDir(): void {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function getCarFilePath(carId: string): string {
  return path.join(UPLOADS_DIR, carId, 'car.json');
}

function readAllCarsFromDisk(): Car[] {
  ensureCarsDir();
  if (!fs.existsSync(UPLOADS_DIR)) return [];

  const dirs = fs.readdirSync(UPLOADS_DIR).filter(d => {
    const carDir = path.join(UPLOADS_DIR, d);
    return fs.statSync(carDir).isDirectory();
  });

  const cars: Car[] = [];
  for (const dir of dirs) {
    const filePath = path.join(UPLOADS_DIR, dir, 'car.json');
    if (fs.existsSync(filePath)) {
      try {
        const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
        if (data && data.id) cars.push(data);
      } catch {
        // skip corrupt files
      }
    }
  }
  return cars;
}

export function getCars(): Car[] {
  const cars = readAllCarsFromDisk();
  // Seed only on the very first boot. Once the `.seeded` marker exists,
  // an empty disk means the user has intentionally emptied their
  // inventory — never re-add the seed cars or they will appear to
  // resurrect after every refresh / delete-all.
  if (cars.length === 0 && !fs.existsSync(SEED_MARKER)) {
    seedCars();
    try {
      fs.writeFileSync(SEED_MARKER, new Date().toISOString());
    } catch {
      // Marker write failure is non-fatal — worst case we re-seed once.
    }
    return initialCars as Car[];
  }
  return cars;
}

export function getCarById(id: string): Car | undefined {
  const filePath = getCarFilePath(id);
  if (!fs.existsSync(filePath)) return undefined;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return undefined;
  }
}

export function saveCar(car: Car): boolean {
  ensureCarsDir();
  const carDir = path.join(UPLOADS_DIR, car.id);
  if (!fs.existsSync(carDir)) {
    fs.mkdirSync(carDir, { recursive: true });
  }
  const filePath = getCarFilePath(car.id);

  // Preserve createdAt from existing record; always refresh updatedAt
  let createdAt = car.createdAt;
  if (!createdAt && fs.existsSync(filePath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
      createdAt = existing.createdAt;
    } catch { /* ignore */ }
  }
  const now = new Date().toISOString();
  const carToSave: Car = {
    ...car,
    createdAt: createdAt || now,
    updatedAt: now,
  };

  fs.writeFileSync(filePath, JSON.stringify(carToSave, null, 2));
  return true;
}

export function saveCars(cars: Car[]): boolean {
  for (const car of cars) {
    saveCar(car);
  }
  return true;
}

export function deleteCar(id: string): boolean {
  const carDir = path.join(UPLOADS_DIR, id);
  if (fs.existsSync(carDir)) {
    fs.rmSync(carDir, { recursive: true, force: true });
    return true;
  }
  return false;
}

/**
 * Rename a car directory from `from` to `to`. Used when a draft car (with a
 * UUID as id) is saved and the directory needs to be moved to the slug-based
 * id. No-op if the source directory does not exist or the destination
 * already exists. Returns true when a directory was actually moved.
 */
export function renameCarDirectory(from: string, to: string): boolean {
  if (from === to) return false;
  const fromDir = path.join(UPLOADS_DIR, from);
  const toDir = path.join(UPLOADS_DIR, to);
  if (!fs.existsSync(fromDir)) return false;
  if (fs.existsSync(toDir)) return false;
  fs.mkdirSync(path.dirname(toDir), { recursive: true });
  fs.renameSync(fromDir, toDir);
  return true;
}

/**
 * Rewrite the image URLs on a car so they point at the new car directory.
 * Upload returns URLs like `/uploads/cars/{draftUuid}/...`; after the draft
 * directory is renamed to the slug-based id those URLs are stale and would
 * 404 in the browser. Only URLs that live under `/uploads/cars/{fromId}/` are
 * rewritten — anything else (e.g. seed data under `/cars/auto2/...`) is left
 * alone. Mutates the car in place.
 */
export function rewriteCarImageUrls(car: Car, fromId: string, toId: string): void {
  if (fromId === toId) return;
  const fromPrefix = `/uploads/cars/${fromId}/`;
  const toPrefix = `/uploads/cars/${toId}/`;
  const rewrite = (url: string): string =>
    url.startsWith(fromPrefix) ? toPrefix + url.slice(fromPrefix.length) : url;
  if (typeof car.image === 'string' && car.image.startsWith(fromPrefix)) {
    car.image = rewrite(car.image);
  }
  if (Array.isArray(car.images)) {
    car.images = car.images.map((url) => (typeof url === 'string' ? rewrite(url) : url));
  }
}

/**
 * Move a car's on-disk directory from `previousId` to the car's current
 * `car.id`, then update any draft-UUID image URLs in the car object to point
 * at the new path. Used for both the create flow (draft UUID → slug) and
 * the edit flow (old slug → new slug after a title change). Returns true
 * when a directory was actually moved. Skips the URL rewrite when no
 * directory was moved so externally-sourced URLs (e.g. seed data) are not
 * touched.
 */
export function finalizeCarDirectory(car: Car, previousId: string | undefined): boolean {
  if (!previousId || previousId === car.id) return false;
  if (!renameCarDirectory(previousId, car.id)) return false;
  rewriteCarImageUrls(car, previousId, car.id);
  return true;
}

/**
 * Delete a draft car directory (one without a saved car.json). Returns true
 * when a draft was discarded, false if the id is a saved car or doesn't
 * exist. Used to clean up uploaded images when the admin cancels a new
 * car.
 */
export function discardCarDraft(id: string): boolean {
  const carDir = path.join(UPLOADS_DIR, id);
  if (!fs.existsSync(carDir)) return false;
  if (fs.existsSync(path.join(carDir, 'car.json'))) return false;
  fs.rmSync(carDir, { recursive: true, force: true });
  return true;
}

function seedCars(): void {
  ensureCarsDir();
  for (const car of initialCars as Car[]) {
    saveCar(car);
  }
}