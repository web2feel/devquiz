import type { APIRoute } from 'astro';
import {
  cookieOptions,
  createSessionToken,
  isAllowed,
  SESSION_COOKIE,
  STATE_COOKIE,
} from '../../../lib/auth';
import { env } from '../../../lib/env';

function fail(redirect: (p: string) => Response, reason: string) {
  return redirect(`/login?error=${encodeURIComponent(reason)}`);
}

export const GET: APIRoute = async ({ url, cookies, redirect }) => {
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const expectedState = cookies.get(STATE_COOKIE)?.value;
  cookies.delete(STATE_COOKIE, { path: '/' });

  if (!code || !state || !expectedState || state !== expectedState) {
    return fail(redirect, 'state');
  }

  const clientId = env('GITHUB_CLIENT_ID');
  const clientSecret = env('GITHUB_CLIENT_SECRET');
  if (!clientId || !clientSecret) return fail(redirect, 'config');

  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: `${url.origin}/api/auth/callback`,
    }),
  });
  const tokenJson = (await tokenRes.json().catch(() => ({}))) as { access_token?: string };
  if (!tokenJson.access_token) return fail(redirect, 'token');

  const userRes = await fetch('https://api.github.com/user', {
    headers: {
      Authorization: `Bearer ${tokenJson.access_token}`,
      Accept: 'application/vnd.github+json',
      'User-Agent': 'senior-dev-quiz',
    },
  });
  if (!userRes.ok) return fail(redirect, 'user');
  const gh = (await userRes.json()) as { login: string; id: number; avatar_url?: string };

  if (!isAllowed(gh.login)) return fail(redirect, 'denied');

  const { token, maxAge } = createSessionToken({ login: gh.login, id: gh.id, avatar: gh.avatar_url });
  cookies.set(SESSION_COOKIE, token, cookieOptions(url, maxAge));
  return redirect('/');
};
