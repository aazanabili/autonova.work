import { Car } from '@/types';
import { db } from '@/lib/db';
import { cars as initialCars } from './cars';

export function getCars(): Car[] {
  const rows = db.cars.getAll();
  if (rows.length === 0) {
    db.cars.saveAll(initialCars as Car[]);
    return initialCars as Car[];
  }
  return rows;
}

export function saveCar(car: Car): boolean {
  return db.cars.save(car);
}

export function saveCars(cars: Car[]): boolean {
  return db.cars.saveAll(cars);
}

export function deleteCar(id: string): boolean {
  return db.cars.delete(id);
}