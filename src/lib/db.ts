import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { Car } from '@/types';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'database.sqlite');

let _db: Database.Database | null = null;

function getDb(): Database.Database {
  if (_db) return _db;

  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  _db = new Database(DB_PATH);
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');

  _db.exec(`
    CREATE TABLE IF NOT EXISTS cars (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  return _db;
}

export const db = {
  getInstance: getDb,
  cars: {
    getAll(): Car[] {
      const rows = getDb().prepare('SELECT data FROM cars').all() as { data: string }[];
      return rows.map(row => JSON.parse(row.data));
    },
    getById(id: string): Car | undefined {
      const row = getDb().prepare('SELECT data FROM cars WHERE id = ?').get(id) as { data: string } | undefined;
      return row ? JSON.parse(row.data) : undefined;
    },
    save(car: Car): boolean {
      const stmt = getDb().prepare(
        'INSERT INTO cars (id, data) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data'
      );
      stmt.run(car.id, JSON.stringify(car));
      return true;
    },
    saveAll(cars: Car[]): boolean {
      const dbInstance = getDb();
      const stmt = dbInstance.prepare(
        'INSERT INTO cars (id, data) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data'
      );
      const transaction = dbInstance.transaction((cars: Car[]) => {
        for (const car of cars) {
          stmt.run(car.id, JSON.stringify(car));
        }
      });
      transaction(cars);
      return true;
    },
    delete(id: string): boolean {
      const result = getDb().prepare('DELETE FROM cars WHERE id = ?').run(id);
      return result.changes > 0;
    },
  },
  sessions: {
    create(token: string, createdAt: number, expiresAt: number): void {
      const now = Date.now();
      getDb().prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);
      getDb().prepare(
        'INSERT INTO sessions (token, created_at, expires_at) VALUES (?, ?, ?) ON CONFLICT(token) DO UPDATE SET created_at = excluded.created_at, expires_at = excluded.expires_at'
      ).run(token, createdAt, expiresAt);
    },
    validate(token: string): boolean {
      const row = getDb().prepare('SELECT expires_at FROM sessions WHERE token = ?').get(token) as { expires_at: number } | undefined;
      if (!row) return false;
      if (row.expires_at < Date.now()) {
        getDb().prepare('DELETE FROM sessions WHERE token = ?').run(token);
        return false;
      }
      return true;
    },
    invalidate(token: string): void {
      getDb().prepare('DELETE FROM sessions WHERE token = ?').run(token);
    },
    invalidateAll(): void {
      getDb().prepare('DELETE FROM sessions').run();
    },
  },
  admin: {
    get(key: string): string | undefined {
      const row = getDb().prepare('SELECT value FROM admin_settings WHERE key = ?').get(key) as { value: string } | undefined;
      return row?.value;
    },
    set(key: string, value: string): void {
      getDb().prepare(
        'INSERT INTO admin_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
      ).run(key, value);
    },
  },
};