// Server-only runtime secrets via astro:env (from .env in dev, from Netlify env vars in production).
import {
  ANTHROPIC_API_KEY,
  ANTHROPIC_MODEL,
  ANTHROPIC_MODEL_LIGHT,
  ANTHROPIC_BASE_URL,
  GITHUB_CLIENT_ID,
  GITHUB_CLIENT_SECRET,
  ALLOWED_GITHUB_USERS,
  SESSION_SECRET,
  DATABASE_URL,
} from 'astro:env/server';

const VARS: Record<string, string | undefined> = {
  ANTHROPIC_API_KEY,
  ANTHROPIC_MODEL,
  ANTHROPIC_MODEL_LIGHT,
  ANTHROPIC_BASE_URL,
  GITHUB_CLIENT_ID,
  GITHUB_CLIENT_SECRET,
  ALLOWED_GITHUB_USERS,
  SESSION_SECRET,
  DATABASE_URL,
};

export function env(name: keyof typeof VARS | string): string | undefined {
  return VARS[name] || undefined;
}

export function requireEnv(name: string): string {
  const v = env(name);
  if (!v) throw new Error(`Missing required environment variable: ${name}`);
  return v;
}
