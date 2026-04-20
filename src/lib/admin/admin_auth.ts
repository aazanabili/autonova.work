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

async function ensureDataDir() {
  try {
    await fs.access(DATA_DIR);
  } catch (err: unknown) {
    const e = err as { code?: string };
    if (e.code === 'ENOENT') {
      await fs.mkdir(DATA_DIR, { recursive: true });
    }
  }
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = (await scrypt(password, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
  })) as Buffer;
  return `${salt}:${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  try {
    const [salt, hash] = storedHash.split(':');
    if (!salt || !hash) return false;

    const derivedKey = (await scrypt(password, salt, 64, {
      N: 16384,
      r: 8,
      p: 1,
    })) as Buffer;

    const derivedHex = derivedKey.toString('hex');
    const hashBuf = Buffer.from(hash, 'hex');
    const derivedBuf = Buffer.from(derivedHex, 'hex');

    if (hashBuf.length !== derivedBuf.length) return false;
    return crypto.timingSafeEqual(hashBuf, derivedBuf);
  } catch {
    return false;
  }
}

export function validatePasswordStrength(password: string): { valid: boolean; error?: string } {
  if (!password || password.length < 12) {
    return { valid: false, error: 'كلمة المرور يجب أن تكون 12 حرفاً على الأقل' };
  }
  if (!/[A-Z]/.test(password)) {
    return { valid: false, error: 'يجب أن تحتوي كلمة المرور على حرف كبير واحد على الأقل' };
  }
  if (!/[a-z]/.test(password)) {
    return { valid: false, error: 'يجب أن تحتوي كلمة المرور على حرف صغير واحد على الأقل' };
  }
  if (!/[0-9]/.test(password)) {
    return { valid: false, error: 'يجب أن تحتوي كلمة المرور على رقم واحد على الأقل' };
  }
  return { valid: true };
}

export async function getAdminSettings(): Promise<AdminSettings> {
  await ensureDataDir();
  try {
    const data = await fs.readFile(ADMIN_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (err: unknown) {
    const e = err as { code?: string };
    if (e.code === 'ENOENT') {
      const envPassword = process.env.ADMIN_PASSWORD;
      if (!envPassword) {
        throw new Error('ADMIN_PASSWORD environment variable is not set');
      }
      const hash = await hashPassword(envPassword);
      const settings: AdminSettings = {
        passwordHash: hash,
        updatedAt: new Date().toISOString(),
      };
      await fs.writeFile(ADMIN_FILE, JSON.stringify(settings, null, 2), 'utf-8');
      return settings;
    }
    throw err;
  }
}

export async function updateAdminPassword(newPassword: string): Promise<boolean> {
  const hash = await hashPassword(newPassword);
  const settings: AdminSettings = {
    passwordHash: hash,
    updatedAt: new Date().toISOString(),
  };

  try {
    await fs.writeFile(ADMIN_FILE, JSON.stringify(settings, null, 2), 'utf-8');
    return true;
  } catch (err: unknown) {
    console.error('Error updating admin password:', err);
    return false;
  }
}