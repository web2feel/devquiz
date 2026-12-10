import type { APIRoute } from 'astro';

// Progress is stored per GitHub user in Netlify Blobs so it follows you across devices.
// Outside Netlify (plain `astro dev`) Blobs is unavailable and the client falls back to localStorage.

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

const MAX_BYTES = 1_000_000;

async function store() {
  try {
    const { getStore } = await import('@netlify/blobs');
    return getStore({ name: 'quiz-progress', consistency: 'strong' });
  } catch {
    return null;
  }
}

function keyFor(login: string) {
  return `user-${login.toLowerCase().replace(/[^a-z0-9-]/g, '')}`;
}

export const GET: APIRoute = async ({ locals }) => {
  const s = await store();
  if (!s) return json({ available: false });
  try {
    const data = await s.get(keyFor(locals.user!.login), { type: 'json' });
    return json({ available: true, progress: data ?? null });
  } catch {
    return json({ available: false });
  }
};

export const PUT: APIRoute = async ({ locals, request }) => {
  const text = await request.text();
  if (text.length > MAX_BYTES) return json({ error: 'Progress too large' }, 413);
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return json({ error: 'Invalid progress' }, 400);
  const s = await store();
  if (!s) return json({ available: false });
  try {
    await s.setJSON(keyFor(locals.user!.login), data);
    return json({ available: true, saved: true });
  } catch {
    return json({ available: false });
  }
};
