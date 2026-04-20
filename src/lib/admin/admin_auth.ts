import crypto from 'crypto';
import { promisify } from 'util';
import { db } from '@/lib/db';

const scrypt = promisify(crypto.scrypt);

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  try {
    const [salt, hash] = storedHash.split(':');
    if (!salt || !hash) return false;

    const derivedKey = (await scrypt(password, salt, 64)) as Buffer;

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

export interface AdminSettings {
  passwordHash: string;
  updatedAt: string;
}

export async function getAdminSettings(): Promise<AdminSettings> {
  const hash = db.admin.get('passwordHash');
  const updatedAt = db.admin.get('passwordUpdatedAt');

  if (hash) {
    return { passwordHash: hash, updatedAt: updatedAt || new Date().toISOString() };
  }

  const envPassword = process.env.ADMIN_PASSWORD;
  if (!envPassword) {
    throw new Error('ADMIN_PASSWORD environment variable is not set');
  }

  const newHash = await hashPassword(envPassword);
  db.admin.set('passwordHash', newHash);
  const now = new Date().toISOString();
  db.admin.set('passwordUpdatedAt', now);

  return { passwordHash: newHash, updatedAt: now };
}

export async function updateAdminPassword(newPassword: string): Promise<boolean> {
  const hash = await hashPassword(newPassword);
  const now = new Date().toISOString();

  db.admin.set('passwordHash', hash);
  db.admin.set('passwordUpdatedAt', now);

  return true;
}