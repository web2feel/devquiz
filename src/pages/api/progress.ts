import type { APIRoute } from 'astro';
import { getQuestion, renderMarkdown } from '../../lib/content';
import { getAnswers, getModuleStates, loginKey, saveAnswer, upsertModuleState } from '../../lib/db';

// Progress lives in Neon Postgres, keyed by GitHub login so it follows you across devices.
// The browser may save answers and the submitted flag; grades are written only by /api/evaluate.

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

const MAX_BYTES = 1_000_000;

interface ModuleOut {
  answers: Record<string, string>;
  results: Record<string, unknown>;
  submittedAt?: number;
  updatedAt: number;
}

export const GET: APIRoute = async ({ locals }) => {
  const login = loginKey(locals.user!.login);
  try {
    const [states, answers] = await Promise.all([getModuleStates(login), getAnswers(login)]);
    const modules: Record<string, ModuleOut> = {};
    const mod = (id: number) => (modules[String(id)] ??= { answers: {}, results: {}, updatedAt: 0 });
    for (const s of states) {
      const m = mod(s.moduleId);
      m.updatedAt = s.updatedAt;
      if (s.submittedAt != null) m.submittedAt = s.submittedAt;
    }
    for (const a of answers) {
      const m = mod(a.moduleId);
      if (a.answer) m.answers[a.questionId] = a.answer;
      if (a.verdict != null && a.score != null) {
        const q = getQuestion(a.questionId)?.question;
        if (!q) continue;
        m.results[a.questionId] = {
          score: a.score,
          verdict: a.verdict,
          feedback: a.feedback ?? '',
          gradedBy: a.gradedBy ?? 'claude',
          referenceHtml: renderMarkdown(q.answer),
          explainHtml: q.explain ? renderMarkdown(q.explain) : '',
        };
      }
    }
    return json({ available: true, progress: { version: 1, modules } });
  } catch (e) {
    console.error('progress GET failed', e);
    return json({ available: false });
  }
};

export const PUT: APIRoute = async ({ locals, request }) => {
  const text = await request.text();
  if (text.length > MAX_BYTES) return json({ error: 'Progress too large' }, 413);
  let data: { modules?: Record<string, { answers?: Record<string, unknown>; submittedAt?: unknown; updatedAt?: unknown }> };
  try {
    data = JSON.parse(text);
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return json({ error: 'Invalid progress' }, 400);

  const login = loginKey(locals.user!.login);
  try {
    const existing = new Map((await getModuleStates(login)).map((s) => [s.moduleId, s]));
    for (const [idStr, m] of Object.entries(data.modules ?? {})) {
      const moduleId = Number(idStr);
      if (!Number.isInteger(moduleId) || !m || typeof m !== 'object') continue;
      // Once a module is submitted on the server, a stale device cannot rewrite its answers.
      if (existing.get(moduleId)?.submittedAt != null) continue;
      const submittedAt = typeof m.submittedAt === 'number' ? m.submittedAt : null;
      const updatedAt = typeof m.updatedAt === 'number' && m.updatedAt > 0 ? m.updatedAt : Date.now();
      await upsertModuleState(login, moduleId, { submittedAt, updatedAt });
      for (const [qid, ans] of Object.entries(m.answers ?? {})) {
        const found = getQuestion(qid);
        if (!found || found.module.id !== moduleId || typeof ans !== 'string') continue;
        await saveAnswer(login, moduleId, qid, ans.slice(0, 8000));
      }
    }
    return json({ available: true, saved: true });
  } catch (e) {
    console.error('progress PUT failed', e);
    return json({ available: false });
  }
};
