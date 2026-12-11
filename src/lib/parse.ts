// Pure helpers with no Astro imports so they can be unit-tested with `node --test`.

export interface ParsedGrade {
  score: number;
  feedback: string;
}

/** Extracts {score, feedback} from a model reply. Throws if the reply is unusable. */
export function parseGrade(text: string): ParsedGrade {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Grader returned no JSON');
  const obj = JSON.parse(text.slice(start, end + 1)) as { score?: unknown; feedback?: unknown };
  const raw = typeof obj.score === 'number' ? obj.score : Number.NaN;
  if (!Number.isFinite(raw)) throw new Error('Grader returned no numeric score');
  const feedback = typeof obj.feedback === 'string' ? obj.feedback.trim() : '';
  if (!feedback) throw new Error('Grader returned empty feedback');
  const score = Math.max(0, Math.min(1, Math.round(raw * 4) / 4));
  return { score, feedback: feedback.slice(0, 2000) };
}
