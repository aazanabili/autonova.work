import path from 'path';
import fs from 'fs';

const DATA_DIR = path.join(process.cwd(), 'data');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const ADMIN_FILE = path.join(DATA_DIR, 'admin.json');

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

interface Session {
  token: string;
  createdAt: number;
  expiresAt: number;
}

interface SessionsData {
  sessions: Session[];
}

interface AdminData {
  passwordHash?: string;
  passwordUpdatedAt?: string;
}

function readSessions(): SessionsData {
  ensureDataDir();
  if (!fs.existsSync(SESSIONS_FILE)) {
    return { sessions: [] };
  }
  try {
    return JSON.parse(fs.readFileSync(SESSIONS_FILE, 'utf-8'));
  } catch {
    return { sessions: [] };
  }
}

function writeSessions(data: SessionsData): void {
  ensureDataDir();
  fs.writeFileSync(SESSIONS_FILE, JSON.stringify(data, null, 2));
}

function readAdmin(): AdminData {
  ensureDataDir();
  if (!fs.existsSync(ADMIN_FILE)) {
    return {};
  }
  try {
    return JSON.parse(fs.readFileSync(ADMIN_FILE, 'utf-8'));
  } catch {
    return {};
  }
}

function writeAdmin(data: AdminData): void {
  ensureDataDir();
  fs.writeFileSync(ADMIN_FILE, JSON.stringify(data, null, 2));
}

export const db = {
  sessions: {
    create(token: string, createdAt: number, expiresAt: number): void {
      const data = readSessions();
      const now = Date.now();
      data.sessions = data.sessions.filter(s => s.expiresAt > now);
      data.sessions = data.sessions.filter(s => s.token !== token);
      data.sessions.push({ token, createdAt, expiresAt });
      writeSessions(data);
    },
    validate(token: string): boolean {
      const data = readSessions();
      const now = Date.now();
      const session = data.sessions.find(s => s.token === token);
      if (!session) return false;
      if (session.expiresAt < now) {
        data.sessions = data.sessions.filter(s => s.token !== token);
        writeSessions(data);
        return false;
      }
      return true;
    },
    invalidate(token: string): void {
      const data = readSessions();
      data.sessions = data.sessions.filter(s => s.token !== token);
      writeSessions(data);
    },
    invalidateAll(): void {
      writeSessions({ sessions: [] });
    },
  },
  admin: {
    get(key: string): string | undefined {
      const data = readAdmin();
      return (data as Record<string, string | undefined>)[key];
    },
    set(key: string, value: string): void {
      const data = readAdmin();
      (data as Record<string, string>)[key] = value;
      writeAdmin(data);
    },
  },
};