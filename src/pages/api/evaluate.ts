import type { APIRoute } from 'astro';
import { getQuestion, renderMarkdown } from '../../lib/content';
import { gradeMcq, gradeWithClaude, GraderError } from '../../lib/grader';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

const MAX_ANSWER = 8000;

export const POST: APIRoute = async ({ request }) => {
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

  const { question } = found;
  const reveal = {
    referenceHtml: renderMarkdown(question.answer),
    explainHtml: question.explain ? renderMarkdown(question.explain) : '',
  };

  if (!answer.trim()) {
    return json({ score: 0, verdict: 'incorrect', feedback: 'No answer given.', gradedBy: 'auto', ...reveal });
  }

  try {
    const result = question.type === 'mcq' ? gradeMcq(question, answer) : await gradeWithClaude(question, answer);
    return json({ ...result, ...reveal });
  } catch (e) {
    const status = e instanceof GraderError ? e.status : 500;
    return json({ error: e instanceof Error ? e.message : 'Grading failed' }, status);
  }
};
