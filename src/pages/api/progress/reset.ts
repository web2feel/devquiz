import type { APIRoute } from 'astro';
import { loginKey, resetModule } from '../../../lib/db';

export const POST: APIRoute = async ({ locals, request }) => {
  const body = (await request.json().catch(() => ({}))) as { moduleId?: unknown };
  const moduleId = Number(body.moduleId);
  if (!Number.isInteger(moduleId)) {
    return new Response(JSON.stringify({ error: 'Invalid moduleId' }), { status: 400, headers: { 'content-type': 'application/json' } });
  }
  try {
    await resetModule(loginKey(locals.user!.login), moduleId);
    return new Response(JSON.stringify({ ok: true }), { headers: { 'content-type': 'application/json' } });
  } catch (e) {
    console.error('reset failed', e);
    return new Response(JSON.stringify({ error: 'Reset failed' }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
};
