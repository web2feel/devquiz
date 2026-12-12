import type { APIRoute } from 'astro';
import { getQuestion } from '../../lib/content';
import { callClaude, GraderError } from '../../lib/claude';
import { addMessages, countAsksSince, getAnswer, getThread, loginKey, type ChatMessage } from '../../lib/db';
import { canAsk, validateMessage } from '../../lib/askRules';
import { askSystemFor } from '../../lib/askPrompt';

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

function context(q: NonNullable<ReturnType<typeof getQuestion>>['question'], a: NonNullable<Awaited<ReturnType<typeof getAnswer>>>) {
  return `<question type="${q.type}">
${q.prompt}
${q.options.length ? '\nOptions:\n' + q.options.map((o, i) => `${LETTERS[i]}. ${o}`).join('\n') : ''}
</question>

<reference_answer>
${q.answer}
</reference_answer>

<grading_notes>
${q.explain || 'None.'}
</grading_notes>

<learner_answer>
${a.answer}
</learner_answer>

<grade score="${a.score}" verdict="${a.verdict}">
${a.feedback ?? ''}
</grade>`;
}

/** Build the Claude conversation: context first, then the saved thread, then the new message. */
function toClaudeMessages(ctx: string, thread: ChatMessage[], next: string): ChatMessage[] {
  const first = `Here is the quiz question, the learner's graded answer and the reference material. Reply "Ready." and then answer their follow-up questions.\n\n${ctx}`;
  return [
    { role: 'user', content: first },
    { role: 'assistant', content: 'Ready.' },
    ...thread,
    { role: 'user', content: next },
  ];
}

async function loadGraded(login: string, qid: string) {
  const found = getQuestion(qid);
  if (!found) return { error: json({ error: 'Unknown question' }, 404) };
  const answer = await getAnswer(login, qid);
  if (!answer || answer.verdict == null) return { error: json({ error: 'Grade this question before asking follow-ups' }, 403) };
  return { found, answer };
}

export const GET: APIRoute = async ({ locals, url }) => {
  const qid = url.searchParams.get('questionId') ?? '';
  const login = loginKey(locals.user!.login);
  try {
    const r = await loadGraded(login, qid);
    if ('error' in r) return r.error;
    return json({ messages: await getThread(login, qid) });
  } catch (e) {
    console.error('ask GET failed', e);
    return json({ error: 'Could not load the thread' }, 500);
  }
};

export const POST: APIRoute = async ({ locals, request }) => {
  let payload: { questionId?: unknown; message?: unknown };
  try {
    payload = await request.json();
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  const qid = typeof payload.questionId === 'string' ? payload.questionId : '';
  const msg = validateMessage(payload.message);
  if (!msg.ok) return json({ error: msg.error }, 400);
  const login = loginKey(locals.user!.login);

  try {
    const r = await loadGraded(login, qid);
    if ('error' in r) return r.error;
    const thread = await getThread(login, qid);
    const allowed = canAsk({
      userMessagesInThread: thread.filter((m) => m.role === 'user').length,
      asksLastHour: await countAsksSince(login, Date.now() - 3_600_000),
    });
    if (!allowed.ok) return json({ error: allowed.error }, allowed.status);

    const reply = (
      await callClaude({
        system: askSystemFor(r.found.module.level),
        messages: toClaudeMessages(context(r.found.question, r.answer), thread, msg.text),
        maxTokens: 900,
        budgetMs: 9000,
      })
    ).trim();
    if (!reply) return json({ error: 'Claude returned an empty reply. Try again.' }, 502);

    // Store both sides only after Claude succeeded, so a failed call leaves no half-saved turn.
    await addMessages(login, r.found.module.id, qid, [
      { role: 'user', content: msg.text },
      { role: 'assistant', content: reply },
    ]);
    return json({ reply, messages: await getThread(login, qid) });
  } catch (e) {
    const status = e instanceof GraderError ? e.status : 500;
    console.error('ask POST failed', e);
    return json({ error: e instanceof Error ? e.message : 'Follow-up failed' }, status);
  }
};
