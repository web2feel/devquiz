// Loads module markdown files (server-only). Reference answers never leave the server
// until the learner has submitted that question for grading.
import { Marked } from 'marked';
import { highlightCode } from './highlight';
import { parseModule } from './parseModule';
import type { QType, Question, Module, PublicQuestion } from './parseModule';

export { parseModule };
export type { QType, Question, Module, PublicQuestion };

export const TYPE_LABEL: Record<QType, string> = {
  mcq: 'Multiple choice',
  output: 'Guess the output',
  completion: 'Code completion',
  snippet: 'Write a snippet',
  short: 'Short answer',
  bug: 'Spot the bug',
};


const files = import.meta.glob('/src/data/modules/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export const MODULES: Module[] = Object.values(files)
  .map(parseModule)
  .sort((a, b) => a.id - b.id);

export function getModule(id: number) {
  return MODULES.find((m) => m.id === id);
}

export function getQuestion(qid: string) {
  for (const m of MODULES) {
    const q = m.questions.find((x) => x.id === qid);
    if (q) return { module: m, question: q };
  }
  return undefined;
}

// Markdown rendering for our own trusted content; raw HTML is escaped anyway.
const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const md = new Marked({
  gfm: true,
  renderer: {
    html(token: { text: string }) {
      return escapeHtml(token.text);
    },
    code(token: { text: string; lang?: string }) {
      return highlightCode(token.text, token.lang);
    },
  },
});

export function renderMarkdown(src: string): string {
  return md.parse(src, { async: false }) as string;
}

export function toPublic(q: Question): PublicQuestion {
  return {
    id: q.id,
    number: q.number,
    type: q.type,
    promptHtml: renderMarkdown(q.prompt),
    optionsHtml: q.options.map((o) => md.parseInline(o, { async: false }) as string),
  };
}
