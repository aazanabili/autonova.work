import fs from 'fs/promises';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), 'data');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export interface Session {
  token: string;
  createdAt: number;
  expiresAt: number;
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

async function readSessions(): Promise<Map<string, Session>> {
  await ensureDataDir();
  try {
    const data = await fs.readFile(SESSIONS_FILE, 'utf-8');
    const arr: Session[] = JSON.parse(data);
    return new Map(arr.map(s => [s.token, s]));
  } catch (err: unknown) {
    return new Map();
  }
}

async function writeSessions(sessions: Map<string, Session>): Promise<void> {
  await ensureDataDir();
  const arr = Array.from(sessions.values());
  await fs.writeFile(SESSIONS_FILE, JSON.stringify(arr, null, 2), 'utf-8');
}

export async function createSession(): Promise<string> {
  const sessions = await readSessions();

  // Clean up expired sessions
  const now = Date.now();
  for (const [token, session] of sessions) {
    if (session.expiresAt < now) {
      sessions.delete(token);
    }
  }

  // Generate a cryptographically secure random token
  const token = crypto.randomUUID();
  const session: Session = {
    token,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };

  sessions.set(token, session);
  await writeSessions(sessions);

  return token;
}

export async function validateSession(token: string): Promise<boolean> {
  if (!token) return false;

  const sessions = await readSessions();
  const session = sessions.get(token);

  if (!session) return false;
  if (session.expiresAt < Date.now()) {
    sessions.delete(token);
    await writeSessions(sessions);
    return false;
  }

  return true;
}

export async function invalidateSession(token: string): Promise<void> {
  const sessions = await readSessions();
  sessions.delete(token);
  await writeSessions(sessions);
}

export async function invalidateAllSessions(): Promise<void> {
  await writeSessions(new Map());
}