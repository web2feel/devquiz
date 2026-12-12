// Pure module-file parser (no Astro/Vite APIs), so scripts and tests can import it.
import { levelOf, type Level } from './levels.ts';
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
  level: Level;
  questions: Question[];
}

export interface PublicQuestion {
  id: string;
  number: number;
  type: QType;
  promptHtml: string;
  optionsHtml: string[];
}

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

  const level = levelOf(id);
  if (meta.level && meta.level !== level) throw new Error(`Module ${id}: level "${meta.level}" does not match its id`);

  return {
    id,
    level,
    slug: String(id),
    title: meta.title,
    track: meta.track,
    topics: (meta.topics ?? '').split('|').map((s) => s.trim()).filter(Boolean),
    questions,
  };
}
