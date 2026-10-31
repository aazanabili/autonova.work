/**
 * cars.ts
 *
 * Car inventory data — extracted from constants.ts for clarity.
 *
 * The inventory is no longer seeded from a hard-coded list: it is mirrored
 * from the dealership's own kleinanzeigen.de account through the admin
 * panel's "Sync with kleinanzeigen" button (see src/lib/sync-engine.ts).
 *
 * The seed list is kept as an empty array on purpose — `cars-db.ts` only
 * writes it to disk on the very first boot, and an empty list means a fresh
 * server starts with an empty showroom instead of resurrecting cars the
 * dealer has already sold or forgotten.
 */
import { Car } from '@/types';

export const cars: Car[] = [];
