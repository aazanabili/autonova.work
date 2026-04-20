import crypto from 'crypto';
import { db } from '@/lib/db';

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

// ─── HMAC Token Signing ───────────────────────────────────────────────────────
// Signs the raw UUID token with ADMIN_SECRET so that a leaked sessions.json
// file cannot be used to forge valid session cookies.
function signToken(rawToken: string): string {
  const secret = process.env.ADMIN_SECRET;
  if (!secret) {
    throw new Error('ADMIN_SECRET environment variable is not set');
  }
  return crypto.createHmac('sha256', secret).update(rawToken).digest('hex');
}

function verifyTokenSignature(signed: string): string | null {
  const dotIndex = signed.lastIndexOf('.');
  if (dotIndex === -1) return null;

  const rawToken = signed.slice(0, dotIndex);
  const providedSig = signed.slice(dotIndex + 1);

  const expectedSig = signToken(rawToken);

  // Constant-time comparison to prevent timing attacks
  if (
    providedSig.length !== expectedSig.length ||
    !crypto.timingSafeEqual(Buffer.from(providedSig, 'hex'), Buffer.from(expectedSig, 'hex'))
  ) {
    return null;
  }

  return rawToken;
}

// ─── Session CRUD ─────────────────────────────────────────────────────────────

export async function createSession(): Promise<string> {
  const rawToken = crypto.randomUUID();
  const now = Date.now();

  db.sessions.create(rawToken, now, now + SESSION_TTL_MS);

  // Return the signed token — this is what goes in the cookie
  const sig = signToken(rawToken);
  return `${rawToken}.${sig}`;
}

export async function validateSession(signedToken: string): Promise<boolean> {
  if (!signedToken) return false;

  const rawToken = verifyTokenSignature(signedToken);
  if (!rawToken) return false; // Signature invalid or tampered

  return db.sessions.validate(rawToken);
}

export async function invalidateSession(signedToken: string): Promise<void> {
  const rawToken = verifyTokenSignature(signedToken);
  if (rawToken) {
    db.sessions.invalidate(rawToken);
  }
}

export async function invalidateAllSessions(): Promise<void> {
  db.sessions.invalidateAll();
}