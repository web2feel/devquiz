// Splits the gotcha sheet Markdown into sections, cards and drills. Pure, so it can be unit-tested.
import { marked } from 'marked';

export interface Card { title: string; md: string }
export interface Drill { q: string; a: string }
export interface Section { id: string; title: string; intro: string; cards: Card[]; drills: Drill[] }
export interface Gotchas { title: string; intro: string; sections: Section[] }

const slug = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Dedent a list item's raw text by the width of its marker, e.g. "1. " or "10. ". */
function dedent(raw: string): string {
  const marker = raw.match(/^\s*(?:\d+[.)]|[-*+])\s+/)?.[0].length ?? 0;
  return raw
    .split('\n')
    .map((line, i) => (i === 0 ? line.slice(marker) : line.replace(new RegExp(`^ {0,${marker}}`), '')))
    .join('\n')
    .trim();
}

function parseDrills(listRaw: string): Drill[] {
  const list = marked.lexer(listRaw).find((t) => t.type === 'list');
  if (!list || list.type !== 'list') return [];
  return list.items.map((item) => {
    const quote = item.tokens.find((t) => t.type === 'blockquote');
    const a = quote ? quote.raw.replace(/^ {0,3}>\s?/gm, '').trim() : '';
    const q = dedent(item.raw).replace(quote ? dedent(quote.raw) : '\u0000', '').trim();
    return { q, a };
  });
}

export function parseGotchas(src: string): Gotchas {
  const out: Gotchas = { title: '', intro: '', sections: [] };
  let section: Section | undefined;
  let card: Card | undefined;
  for (const t of marked.lexer(src)) {
    if (t.type === 'heading' && t.depth === 1) out.title = t.text;
    else if (t.type === 'heading' && t.depth === 2) {
      section = { id: slug(t.text), title: t.text, intro: '', cards: [], drills: [] };
      out.sections.push(section);
      card = undefined;
    } else if (t.type === 'heading' && t.depth === 3 && section) {
      card = { title: t.text, md: '' };
      section.cards.push(card);
    } else if (t.type === 'space' || t.type === 'hr') continue;
    else if (!section) out.intro += t.raw.trimEnd() + '\n\n';
    else if (card) card.md += t.raw.trimEnd() + '\n\n';
    else if (t.type === 'list' && t.ordered) section.drills = parseDrills(t.raw);
    else section.intro += t.raw.trimEnd() + '\n\n';
  }
  out.intro = out.intro.trim();
  for (const s of out.sections) s.intro = s.intro.trim();
  return out;
}
