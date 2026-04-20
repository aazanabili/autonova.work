import { db } from '@/lib/db';

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

export async function createSession(): Promise<string> {
  const token = crypto.randomUUID();
  const now = Date.now();

  db.sessions.create(token, now, now + SESSION_TTL_MS);

  return token;
}

export async function validateSession(token: string): Promise<boolean> {
  if (!token) return false;
  return db.sessions.validate(token);
}

export async function invalidateSession(token: string): Promise<void> {
  db.sessions.invalidate(token);
}

export async function invalidateAllSessions(): Promise<void> {
  db.sessions.invalidateAll();
}