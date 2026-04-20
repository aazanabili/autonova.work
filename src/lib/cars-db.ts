import { Car } from '@/types';
import path from 'path';
import fs from 'fs';
import { cars as initialCars } from './cars';

const CARS_DIR = path.join(process.cwd(), 'data', 'cars');

function ensureCarsDir(): void {
  if (!fs.existsSync(CARS_DIR)) {
    fs.mkdirSync(CARS_DIR, { recursive: true });
  }
}

function getCarFilePath(carId: string): string {
  return path.join(CARS_DIR, carId, 'car.json');
}

function readAllCarsFromDisk(): Car[] {
  ensureCarsDir();
  if (!fs.existsSync(CARS_DIR)) return [];

  const dirs = fs.readdirSync(CARS_DIR).filter(d => {
    const carDir = path.join(CARS_DIR, d);
    return fs.statSync(carDir).isDirectory();
  });

  const cars: Car[] = [];
  for (const dir of dirs) {
    const filePath = path.join(CARS_DIR, dir, 'car.json');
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
  const carDir = path.join(CARS_DIR, car.id);
  if (!fs.existsSync(carDir)) {
    fs.mkdirSync(carDir, { recursive: true });
  }
  const filePath = getCarFilePath(car.id);
  fs.writeFileSync(filePath, JSON.stringify(car, null, 2));
  return true;
}

export function saveCars(cars: Car[]): boolean {
  for (const car of cars) {
    saveCar(car);
  }
  return true;
}

export function deleteCar(id: string): boolean {
  const carDir = path.join(CARS_DIR, id);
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