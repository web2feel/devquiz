import type { APIRoute } from 'astro';
import { cookieOptions, randomState, STATE_COOKIE } from '../../../lib/auth';
import { env } from '../../../lib/env';

export const GET: APIRoute = ({ url, cookies, redirect }) => {
  const clientId = env('GITHUB_CLIENT_ID');
  if (!clientId) return new Response('GITHUB_CLIENT_ID is not configured', { status: 500 });

  const state = randomState();
  cookies.set(STATE_COOKIE, state, cookieOptions(url, 600));

  const authorize = new URL('https://github.com/login/oauth/authorize');
  authorize.searchParams.set('client_id', clientId);
  authorize.searchParams.set('redirect_uri', `${url.origin}/api/auth/callback`);
  authorize.searchParams.set('scope', 'read:user');
  authorize.searchParams.set('state', state);
  authorize.searchParams.set('allow_signup', 'false');
  return redirect(authorize.toString(), 302);
};
