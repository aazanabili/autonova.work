import { Car } from '@/types';
import path from 'path';
import fs from 'fs';
import { cars as initialCars } from './cars';
import { verbatimTitle } from '@/lib/ml-contract';

const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads', 'cars');
const SEED_MARKER = path.join(UPLOADS_DIR, '.seeded');

/** Car ids are slugs — nothing else may ever reach the file system. */
export const CAR_ID_REGEX = /^[a-z0-9]+(-[a-z0-9]+)*$/i;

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

/** Every car on disk. The public site and the admin panel see the same set. */
export function getCars(): Car[] {
  return readAllCarsFromDisk();
}

/**
 * Every car on disk.
 *
 * Kept as an alias of `getCars()`: the inventory has exactly one state now —
 * a car is either on the site or it is gone. There is no archived state
 * (see `deleteCar`), so there is nothing to filter out any more.
 */
export function getAllCars(): Car[] {
  const cars = readAllCarsFromDisk();
  // Seed only on the very first boot — and only when a seed fleet actually
  // exists. The fleet is empty today (the inventory is mirrored from
  // kleinanzeigen), so an emptied disk can never resurrect demo cars.
  if (cars.length === 0 && !fs.existsSync(SEED_MARKER) && initialCars.length > 0) {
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

  // Preserve createdAt AND the sync metadata from the existing record;
  // always refresh updatedAt. The admin form replaces the whole car
  // object, so externalId / sync state must survive a manual save —
  // otherwise the next sync would treat the car as a stranger.
  let createdAt = car.createdAt;
  let externalId = car.externalId;
  // `sourceHash` is deliberately tri-state:
  //   • key absent  → keep whatever the record already had
  //   • key present → take the caller's value, even when it is `undefined`
  //     (an explicit `undefined` clears the hash, which is how a manual
  //     edit invalidates the "unchanged" fast path)
  let sourceHash = 'sourceHash' in car ? car.sourceHash : undefined;
  const keepSourceHash = !('sourceHash' in car);
  if (fs.existsSync(filePath)) {
    try {
      const existing = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Car;
      createdAt = createdAt || existing.createdAt;
      externalId = externalId ?? existing.externalId;
      if (keepSourceHash) sourceHash = existing.sourceHash;
    } catch { /* ignore corrupt record */ }
  }
  const now = new Date().toISOString();
  const carToSave: Car = {
    ...car,
    createdAt: createdAt || now,
    updatedAt: now,
    ...(externalId ? { externalId } : {}),
    ...(sourceHash ? { sourceHash } : {}),
  };
  // An explicit `undefined` must not survive as a stale value.
  if (!sourceHash) delete carToSave.sourceHash;

  // The TITLE is `verbatim` by decree (2026-11-02): identical in every
  // language, never translated, never badged. `saveCar` is the single choke
  // point every write path goes through (sync apply, import, admin form), so
  // the invariant is enforced HERE — any en/ar title a caller passes in is
  // replaced by the German string. Plain-string titles are already identical
  // across languages and are left untouched.
  if (carToSave.title && typeof carToSave.title === 'object') {
    carToSave.title = verbatimTitle(carToSave.title.de);
  }
  // A title can never carry a translation gap — drop stale `title.*` markers.
  if (Array.isArray(carToSave.untranslated)) {
    carToSave.untranslated = carToSave.untranslated.filter(k => !k.startsWith('title.'));
  }

  fs.writeFileSync(filePath, JSON.stringify(carToSave, null, 2));
  return true;
}

/**
 * Delete a car PERMANENTLY: the record and its images leave the disk.
 *
 * There is no archived state and no tombstone — the dealer's kleinanzeigen
 * link is the single source of truth, and a car that is not in the link is
 * gone. The only audit trail is the sync job itself, which the engine prunes.
 *
 * The id is validated and the resolved path is forced to stay inside
 * `UPLOADS_DIR` — without that, `?id=../../..` would resolve to the project
 * root and `rm -rf` would wipe the source tree.
 */
export function deleteCar(id: string): boolean {
  if (!id || !CAR_ID_REGEX.test(id)) return false;
  const carDir = path.resolve(path.join(UPLOADS_DIR, id));
  const root = path.resolve(UPLOADS_DIR);
  if (!carDir.startsWith(root + path.sep)) return false;
  if (!fs.existsSync(carDir)) return false;
  fs.rmSync(carDir, { recursive: true, force: true });
  return true;
}

/** Find a car by its kleinanzeigen ad id — the natural key of a sync. */
export function findCarByExternalId(externalId: string): Car | undefined {
  if (!externalId) return undefined;
  return getAllCars().find(c => c.externalId === externalId);
}

export function saveCars(cars: Car[]): boolean {
  for (const car of cars) {
    saveCar(car);
  }
  return true;
}

/**
 * Rename a car directory from `from` to `to`. Used when a draft car (with a
 * UUID as id) is saved and the directory needs to be moved to the slug-based
 * id. No-op if the source directory does not exist or the destination
 * already exists. Returns true when a directory was actually moved.
 */
export function renameCarDirectory(from: string, to: string): boolean {
  if (from === to) return false;
  if (!CAR_ID_REGEX.test(from) || !CAR_ID_REGEX.test(to)) return false;
  const fromDir = path.resolve(path.join(UPLOADS_DIR, from));
  const toDir = path.resolve(path.join(UPLOADS_DIR, to));
  const root = path.resolve(UPLOADS_DIR);
  if (!fromDir.startsWith(root + path.sep) || !toDir.startsWith(root + path.sep)) return false;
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
  if (!id || !CAR_ID_REGEX.test(id)) return false;
  const carDir = path.resolve(path.join(UPLOADS_DIR, id));
  const root = path.resolve(UPLOADS_DIR);
  if (!carDir.startsWith(root + path.sep)) return false;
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