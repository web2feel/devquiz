// Builds test answers from a question's reference answer, for scripts/compare-graders.mjs.
import type { Question } from './parseModule';

export interface SampleCase {
  label: 'reference' | 'wrong' | 'half';
  answer: string;
  expect: 'high' | 'low' | 'middle';
}

const WRONG = 'I am not sure. I think it just works automatically because the browser takes care of it.';

function half(text: string): string {
  const lines = text.split('\n').filter((l) => l.trim());
  if (lines.length > 1) return lines.slice(0, Math.ceil(lines.length / 2)).join('\n');
  const sentences = text.match(/[^.!?]+[.!?]+\s*/g);
  if (sentences && sentences.length > 1) {
    return sentences.slice(0, Math.ceil(sentences.length / 2)).join('').trim();
  }
  const words = text.split(/\s+/);
  return words.slice(0, Math.max(1, Math.ceil(words.length / 2))).join(' ');
}

export function makeCases(q: Question): SampleCase[] {
  return [
    { label: 'reference', answer: q.answer, expect: 'high' },
    { label: 'wrong', answer: WRONG, expect: 'low' },
    { label: 'half', answer: half(q.answer), expect: 'middle' },
  ];
}

/** Up to `perType` questions of each non-MCQ type, in a stable order. */
export function pickSample(questions: Question[], perType: number): Question[] {
  const counts: Record<string, number> = {};
  const out: Question[] = [];
  for (const q of questions) {
    if (q.type === 'mcq') continue;
    counts[q.type] = (counts[q.type] ?? 0) + 1;
    if (counts[q.type] <= perType) out.push(q);
  }
  return out;
}
