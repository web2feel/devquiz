import { defineMiddleware } from 'astro:middleware';
import { readSessionToken, SESSION_COOKIE } from './lib/auth';

const PUBLIC_PATHS = ['/login', '/api/auth/login', '/api/auth/callback', '/favicon.svg'];

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  const user = readSessionToken(context.cookies.get(SESSION_COOKIE)?.value);
  if (user) context.locals.user = user;

  const isPublic = PUBLIC_PATHS.includes(pathname) || pathname.startsWith('/_astro/');
  if (!user && !isPublic) {
    if (pathname.startsWith('/api/')) {
      return new Response(JSON.stringify({ error: 'Not signed in' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      });
    }
    return context.redirect('/login');
  }

  const response = await next();
  // Never let a CDN cache personalised or authenticated pages.
  if (!pathname.startsWith('/_astro/')) {
    response.headers.set('Cache-Control', 'private, no-store');
  }
  return response;
});
