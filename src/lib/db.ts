import fs from 'fs/promises';
import path from 'path';
import { Car } from '@/types';
import { cars as initialCars } from './cars';

const DATA_DIR = path.join(process.cwd(), 'data');
const CARS_FILE = path.join(DATA_DIR, 'cars.json');

// Ensure the data directory exists
async function ensureDataDir() {
  try {
    await fs.access(DATA_DIR);
  } catch (err: any) {
    if (err.code === 'ENOENT') {
      try {
        await fs.mkdir(DATA_DIR, { recursive: true });
      } catch (mkdirErr) {
        console.error('Error creating data directory:', mkdirErr);
      }
    }
  }
}

// Get all cars either from JSON file or fallback to initial hardcoded list
export async function getCars(): Promise<Car[]> {
  await ensureDataDir();
  try {
    const data = await fs.readFile(CARS_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (err: any) {
    if (err.code === 'ENOENT') {
      // If the file doesn't exist, create it with initial data
      await saveCars(initialCars as Car[]);
      return initialCars as Car[];
    }
    console.error('Error reading cars file:', err);
    return initialCars as Car[];
  }
}

// Save cars to the JSON file
export async function saveCars(cars: Car[]): Promise<boolean> {
  await ensureDataDir();
  try {
    await fs.writeFile(CARS_FILE, JSON.stringify(cars, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error saving cars file:', err);
    return false;
  }
}

// Update a specific car or add if it doesn't exist
export async function saveCar(car: Car): Promise<boolean> {
  const cars = await getCars();
  const index = cars.findIndex(c => c.id === car.id);
  
  if (index >= 0) {
    cars[index] = car;
  } else {
    cars.push(car);
  }
  
  return saveCars(cars);
}

// Delete a car by ID
export async function deleteCar(id: string): Promise<boolean> {
  const cars = await getCars();
  const filteredCars = cars.filter(c => c.id !== id);
  
  if (filteredCars.length !== cars.length) {
    return saveCars(filteredCars);
  }
  
  return false;
}
