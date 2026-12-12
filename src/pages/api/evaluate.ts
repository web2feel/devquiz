import type { APIRoute } from 'astro';
import { getQuestion, renderMarkdown } from '../../lib/content';
import { gradeMcq, gradeWithClaude, GraderError } from '../../lib/grader';
import { loginKey, saveGrade } from '../../lib/db';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

const MAX_ANSWER = 8000;

export const POST: APIRoute = async ({ request, locals }) => {
  let payload: { questionId?: unknown; answer?: unknown };
  try {
    payload = await request.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  const qid = typeof payload.questionId === 'string' ? payload.questionId : '';
  const answer = typeof payload.answer === 'string' ? payload.answer : '';
  const found = getQuestion(qid);
  if (!found) return json({ error: 'Unknown question' }, 404);
  if (answer.length > MAX_ANSWER) return json({ error: `Answer is longer than ${MAX_ANSWER} characters` }, 413);

  const { question, module } = found;
  const login = loginKey(locals.user!.login);

  // Grades are stored server-side, so they survive a closed tab and can't be forged by the browser.
  const persist = async (g: { score: number; verdict: string; feedback: string; gradedBy: string }) => {
    try {
      await saveGrade(login, module.id, question.id, answer, g);
    } catch (e) {
      console.error('saveGrade failed', e);
    }
  };
  const reveal = {
    referenceHtml: renderMarkdown(question.answer),
    explainHtml: question.explain ? renderMarkdown(question.explain) : '',
  };

  if (!answer.trim()) {
    const g = { score: 0, verdict: 'incorrect', feedback: 'No answer given.', gradedBy: 'auto' };
    await persist(g);
    return json({ ...g, ...reveal });
  }

  try {
    const result = question.type === 'mcq' ? gradeMcq(question, answer) : await gradeWithClaude(question, answer, found.module.level);
    await persist(result);
    return json({ ...result, ...reveal });
  } catch (e) {
    const status = e instanceof GraderError ? e.status : 500;
    return json({ error: e instanceof Error ? e.message : 'Grading failed' }, status);
  }
};
