// Loads module markdown files (server-only). Reference answers never leave the server
// until the learner has submitted that question for grading.
import { Marked } from 'marked';
import { highlightCode } from './highlight';

export type QType = 'mcq' | 'output' | 'completion' | 'snippet' | 'short' | 'bug';

export interface Question {
  id: string;
  number: number;
  type: QType;
  prompt: string;
  options: string[];
  answer: string;
  explain: string;
}

export interface Module {
  id: number;
  slug: string;
  title: string;
  track: string;
  topics: string[];
  questions: Question[];
}

export interface PublicQuestion {
  id: string;
  number: number;
  type: QType;
  promptHtml: string;
  optionsHtml: string[];
}

export const TYPE_LABEL: Record<QType, string> = {
  mcq: 'Multiple choice',
  output: 'Guess the output',
  completion: 'Code completion',
  snippet: 'Write a snippet',
  short: 'Short answer',
  bug: 'Spot the bug',
};

const TAG = /^@(options|answer|explain)\b:?\s?(.*)$/;
const FENCE = /^\s*(```|~~~)/;

function parseFrontmatter(src: string) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) throw new Error('Module file missing frontmatter');
  const meta: Record<string, string> = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { meta, body: src.slice(m[0].length) };
}

export function parseModule(src: string): Module {
  const { meta, body } = parseFrontmatter(src.replace(/\r\n/g, '\n'));
  const id = Number(meta.id);
  const blocks: { type: QType; lines: string[] }[] = [];
  let inFence = false;
  for (const line of body.split('\n')) {
    if (FENCE.test(line)) inFence = !inFence;
    const head = !inFence && line.match(/^## Q:(\w+)\s*$/);
    if (head) {
      blocks.push({ type: head[1] as QType, lines: [] });
    } else if (blocks.length) {
      blocks[blocks.length - 1].lines.push(line);
    }
  }

  const questions = blocks.map((b, i): Question => {
    const parts: Record<'prompt' | 'options' | 'answer' | 'explain', string[]> = {
      prompt: [], options: [], answer: [], explain: [],
    };
    let section: keyof typeof parts = 'prompt';
    let fence = false;
    for (const line of b.lines) {
      if (FENCE.test(line)) fence = !fence;
      const tag = !fence && line.match(TAG);
      if (tag) {
        section = tag[1] as keyof typeof parts;
        if (tag[2]) parts[section].push(tag[2]);
        continue;
      }
      parts[section].push(line);
    }
    const options = parts.options
      .map((l) => l.match(/^\s*-\s+(.*)$/)?.[1])
      .filter((x): x is string => Boolean(x));
    if (b.type === 'mcq' && options.length < 2) throw new Error(`Module ${id} Q${i + 1}: mcq needs options`);
    return {
      id: `m${String(id).padStart(2, '0')}q${String(i + 1).padStart(2, '0')}`,
      number: i + 1,
      type: b.type,
      prompt: parts.prompt.join('\n').trim(),
      options,
      answer: parts.answer.join('\n').trim(),
      explain: parts.explain.join('\n').trim(),
    };
  });

  return {
    id,
    slug: String(id),
    title: meta.title,
    track: meta.track,
    topics: (meta.topics ?? '').split('|').map((s) => s.trim()).filter(Boolean),
    questions,
  };
}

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
