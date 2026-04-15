import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { promisify } from 'util';

const scrypt = promisify(crypto.scrypt);

const DATA_DIR = path.join(process.cwd(), 'data');
const ADMIN_FILE = path.join(DATA_DIR, 'admin.json');

export interface AdminSettings {
  passwordHash: string;
  updatedAt: string;
}

// Ensure the data directory exists
async function ensureDataDir() {
  try {
    await fs.access(DATA_DIR);
  } catch (err: any) {
    if (err.code === 'ENOENT') {
      await fs.mkdir(DATA_DIR, { recursive: true });
    }
  }
}

/**
 * Hashes a password using scrypt
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${derivedKey.toString('hex')}`;
}

/**
 * Verifies a password against a stored hash
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  try {
    const [salt, hash] = storedHash.split(':');
    const derivedKey = (await scrypt(password, salt, 64)) as Buffer;
    return derivedKey.toString('hex') === hash;
  } catch (err) {
    return false;
  }
}

/**
 * Gets the current admin settings from data/admin.json
 * If file doesn't exist, it initializes it with the ADMIN_PASSWORD env or default
 */
export async function getAdminSettings(): Promise<AdminSettings> {
  await ensureDataDir();
  try {
    const data = await fs.readFile(ADMIN_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (err: any) {
    if (err.code === 'ENOENT') {
      // Initialize with env password or default 'zanabili'
      const initialPassword = process.env.ADMIN_PASSWORD || 'zanabili';
      const hash = await hashPassword(initialPassword);
      const settings: AdminSettings = {
        passwordHash: hash,
        updatedAt: new Date().toISOString()
      };
      await fs.writeFile(ADMIN_FILE, JSON.stringify(settings, null, 2), 'utf-8');
      return settings;
    }
    throw err;
  }
}

/**
 * Updates the admin password
 */
export async function updateAdminPassword(newPassword: string): Promise<boolean> {
  const hash = await hashPassword(newPassword);
  const settings: AdminSettings = {
    passwordHash: hash,
    updatedAt: new Date().toISOString()
  };
  
  try {
    await fs.writeFile(ADMIN_FILE, JSON.stringify(settings, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error updating admin password:', err);
    return false;
  }
}
