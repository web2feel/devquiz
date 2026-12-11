// Neon Postgres access (server-only). All queries are parameterised tagged templates.
import { neon } from '@neondatabase/serverless';
import { requireEnv } from './env';

type Sql = ReturnType<typeof neon>;
let client: Sql | undefined;

function sql(): Sql {
  client ??= neon(requireEnv('DATABASE_URL'));
  return client;
}

export type Role = 'user' | 'assistant';
export interface ChatMessage {
  role: Role;
  content: string;
}
export interface AnswerRow {
  moduleId: number;
  questionId: string;
  answer: string;
  score: number | null;
  verdict: string | null;
  feedback: string | null;
  gradedBy: string | null;
}
export interface ModuleStateRow {
  moduleId: number;
  submittedAt: number | null;
  updatedAt: number;
}

/** Lower-cased, sanitised GitHub login used as the row key. */
export function loginKey(login: string) {
  return login.toLowerCase().replace(/[^a-z0-9-]/g, '');
}

export async function getModuleStates(login: string): Promise<ModuleStateRow[]> {
  const rows = (await sql()`
    SELECT module_id, (extract(epoch FROM submitted_at) * 1000)::float8 AS submitted_at,
           (extract(epoch FROM updated_at) * 1000)::float8 AS updated_at
    FROM module_state WHERE login = ${login}`) as Record<string, unknown>[];
  return rows.map((r) => ({
    moduleId: Number(r.module_id),
    submittedAt: r.submitted_at == null ? null : Number(r.submitted_at),
    updatedAt: Number(r.updated_at),
  }));
}

export async function upsertModuleState(
  login: string,
  moduleId: number,
  s: { submittedAt: number | null; updatedAt: number },
): Promise<void> {
  await sql()`
    INSERT INTO module_state (login, module_id, submitted_at, updated_at)
    VALUES (${login}, ${moduleId},
            ${s.submittedAt == null ? null : new Date(s.submittedAt).toISOString()},
            ${new Date(s.updatedAt).toISOString()})
    ON CONFLICT (login, module_id) DO UPDATE
      SET submitted_at = EXCLUDED.submitted_at, updated_at = EXCLUDED.updated_at`;
}

/** Saves the learner's answer. A changed answer clears any stale grade for that question. */
export async function saveAnswer(login: string, moduleId: number, questionId: string, answer: string): Promise<void> {
  await sql()`
    INSERT INTO answers (login, question_id, module_id, answer)
    VALUES (${login}, ${questionId}, ${moduleId}, ${answer})
    ON CONFLICT (login, question_id) DO UPDATE
      SET answer = EXCLUDED.answer,
          score = CASE WHEN answers.answer = EXCLUDED.answer THEN answers.score END,
          verdict = CASE WHEN answers.answer = EXCLUDED.answer THEN answers.verdict END,
          feedback = CASE WHEN answers.answer = EXCLUDED.answer THEN answers.feedback END,
          graded_by = CASE WHEN answers.answer = EXCLUDED.answer THEN answers.graded_by END,
          graded_at = CASE WHEN answers.answer = EXCLUDED.answer THEN answers.graded_at END`;
}

export async function saveGrade(
  login: string,
  moduleId: number,
  questionId: string,
  answer: string,
  g: { score: number; verdict: string; feedback: string; gradedBy: string },
): Promise<void> {
  await sql()`
    INSERT INTO answers (login, question_id, module_id, answer, score, verdict, feedback, graded_by, graded_at)
    VALUES (${login}, ${questionId}, ${moduleId}, ${answer}, ${g.score}, ${g.verdict}, ${g.feedback}, ${g.gradedBy}, now())
    ON CONFLICT (login, question_id) DO UPDATE
      SET answer = EXCLUDED.answer, score = EXCLUDED.score, verdict = EXCLUDED.verdict,
          feedback = EXCLUDED.feedback, graded_by = EXCLUDED.graded_by, graded_at = now()`;
}

export async function getAnswers(login: string): Promise<AnswerRow[]> {
  const rows = (await sql()`
    SELECT module_id, question_id, answer, score, verdict, feedback, graded_by
    FROM answers WHERE login = ${login}`) as Record<string, unknown>[];
  return rows.map((r) => ({
    moduleId: Number(r.module_id),
    questionId: String(r.question_id),
    answer: String(r.answer ?? ''),
    score: r.score == null ? null : Number(r.score),
    verdict: (r.verdict as string | null) ?? null,
    feedback: (r.feedback as string | null) ?? null,
    gradedBy: (r.graded_by as string | null) ?? null,
  }));
}

export async function getAnswer(login: string, questionId: string): Promise<AnswerRow | null> {
  const rows = (await sql()`
    SELECT module_id, question_id, answer, score, verdict, feedback, graded_by
    FROM answers WHERE login = ${login} AND question_id = ${questionId}`) as Record<string, unknown>[];
  const r = rows[0];
  if (!r) return null;
  return {
    moduleId: Number(r.module_id),
    questionId: String(r.question_id),
    answer: String(r.answer ?? ''),
    score: r.score == null ? null : Number(r.score),
    verdict: (r.verdict as string | null) ?? null,
    feedback: (r.feedback as string | null) ?? null,
    gradedBy: (r.graded_by as string | null) ?? null,
  };
}

export async function resetModule(login: string, moduleId: number): Promise<void> {
  const s = sql();
  await s.transaction([
    s`DELETE FROM messages WHERE login = ${login} AND module_id = ${moduleId}`,
    s`DELETE FROM answers WHERE login = ${login} AND module_id = ${moduleId}`,
    s`DELETE FROM module_state WHERE login = ${login} AND module_id = ${moduleId}`,
  ]);
}

export async function getThread(login: string, questionId: string): Promise<ChatMessage[]> {
  const rows = (await sql()`
    SELECT role, content FROM messages
    WHERE login = ${login} AND question_id = ${questionId} ORDER BY id`) as Record<string, unknown>[];
  return rows.map((r) => ({ role: r.role as Role, content: String(r.content) }));
}

export async function addMessages(
  login: string,
  moduleId: number,
  questionId: string,
  msgs: ChatMessage[],
): Promise<void> {
  const s = sql();
  await s.transaction(
    msgs.map((m) => s`INSERT INTO messages (login, question_id, module_id, role, content)
                      VALUES (${login}, ${questionId}, ${moduleId}, ${m.role}, ${m.content})`),
  );
}

/** Number of user messages this login sent since `sinceMs` (epoch ms). Used for the hourly limit. */
export async function countAsksSince(login: string, sinceMs: number): Promise<number> {
  const rows = (await sql()`
    SELECT count(*)::int AS n FROM messages
    WHERE login = ${login} AND role = 'user' AND created_at >= ${new Date(sinceMs).toISOString()}`) as Record<string, unknown>[];
  return Number(rows[0]?.n ?? 0);
}
