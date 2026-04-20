import { Car } from '@/types';
import path from 'path';
import fs from 'fs';
import { cars as initialCars } from './cars';

const UPLOADS_DIR = path.join(process.cwd(), 'public', 'uploads', 'cars');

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
  if (cars.length === 0) {
    seedCars();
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

function seedCars(): void {
  ensureCarsDir();
  for (const car of initialCars as Car[]) {
    saveCar(car);
  }
}