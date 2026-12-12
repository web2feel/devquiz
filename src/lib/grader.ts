import type { Question } from './parseModule';
import { callClaude, GraderError } from './claude';
import { parseGrade } from './parse';
import { modelFor } from './models';
import { systemFor, LETTERS, buildUserMessage } from './gradePrompt';
import { env } from './env';
import type { Level } from './levels';

export { GraderError };

export interface GradeResult {
  score: number; // 0, 0.25, 0.5, 0.75 or 1
  verdict: 'correct' | 'partial' | 'incorrect';
  feedback: string;
  gradedBy: 'claude' | 'auto';
}

function verdictFor(score: number): GradeResult['verdict'] {
  return score >= 0.9 ? 'correct' : score > 0 ? 'partial' : 'incorrect';
}

/** Multiple choice is graded exactly, with no API call. */
export function gradeMcq(q: Question, answer: string): GradeResult {
  const picked = answer.trim().toUpperCase().slice(0, 1);
  const right = q.answer.trim().toUpperCase().slice(0, 1);
  const ok = picked === right;
  const idx = LETTERS.indexOf(right);
  return {
    score: ok ? 1 : 0,
    verdict: ok ? 'correct' : 'incorrect',
    feedback: ok
      ? 'Correct.'
      : `${picked ? `You picked ${picked}. ` : 'No option selected. '}The answer is ${right}${idx >= 0 && q.options[idx] ? `: ${q.options[idx]}` : ''}.`,
    gradedBy: 'auto',
  };
}

export async function gradeWithClaude(q: Question, answer: string, level: Level = 'senior'): Promise<GradeResult> {
  const started = Date.now();
  const BUDGET = 9000;
  let lastErr: unknown;
  // A reply that is not valid grade JSON is retried once if time remains.
  for (let attempt = 0; attempt < 2; attempt++) {
    const left = BUDGET - (Date.now() - started);
    if (left < 1500) break;
    const text = await callClaude({
      system: systemFor(level),
      messages: [{ role: 'user', content: buildUserMessage(q, answer) }],
      maxTokens: 700,
      model: modelFor(q.type, { main: env('ANTHROPIC_MODEL'), light: env('ANTHROPIC_MODEL_LIGHT') }),
      budgetMs: left,
    });
    try {
      const { score, feedback } = parseGrade(text);
      return { score, verdict: verdictFor(score), feedback, gradedBy: 'claude' };
    } catch (e) {
      lastErr = e;
    }
  }
  throw new GraderError(
    lastErr instanceof Error ? `Grader returned an unreadable reply (${lastErr.message})` : 'Grading timed out',
    502,
  );
}
