import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env, requireEnv } from './env';

export const SESSION_COOKIE = 'sdq_session';
export const STATE_COOKIE = 'sdq_oauth_state';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 days

export interface SessionUser {
  login: string;
  id: number;
  avatar?: string;
}

interface SessionPayload extends SessionUser {
  exp: number;
}

function b64url(buf: Buffer | string) {
  return Buffer.from(buf).toString('base64url');
}

function sign(data: string) {
  const secret = requireEnv('SESSION_SECRET');
  if (secret.length < 32) throw new Error('SESSION_SECRET must be at least 32 characters');
  return createHmac('sha256', secret).update(data).digest('base64url');
}

export function createSessionToken(user: SessionUser): { token: string; maxAge: number } {
  const payload: SessionPayload = { ...user, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS };
  const body = b64url(JSON.stringify(payload));
  return { token: `${body}.${sign(body)}`, maxAge: SESSION_TTL_SECONDS };
}

export function readSessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  let expected: string;
  try {
    expected = sign(body);
  } catch {
    return null;
  }
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (typeof payload.exp !== 'number' || payload.exp < Date.now() / 1000) return null;
    if (!isAllowed(payload.login)) return null; // revoke instantly when removed from the allowlist
    return { login: payload.login, id: payload.id, avatar: payload.avatar };
  } catch {
    return null;
  }
}

export function allowedUsers(): string[] {
  return (env('ALLOWED_GITHUB_USERS') ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export function isAllowed(login: string): boolean {
  return allowedUsers().includes(login.toLowerCase());
}

export function randomState() {
  return randomBytes(24).toString('base64url');
}

export function cookieOptions(url: URL, maxAge: number) {
  return {
    path: '/',
    httpOnly: true,
    secure: url.protocol === 'https:',
    sameSite: 'lax' as const,
    maxAge,
  };
}
