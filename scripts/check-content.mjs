// Validates every module file: 10 questions, mcq options and answers, non-empty reference answers.
import { readFileSync, readdirSync } from 'node:fs';
const dir = new URL('../src/data/modules/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
let errors = 0, total = 0;
const ids = new Set();
for (const f of files) {
  const src = readFileSync(new URL(f, dir), 'utf8');
  const fm = src.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fm) { console.error(f, 'no frontmatter'); errors++; continue; }
  const id = Number(fm[1].match(/^id:\s*(\d+)/m)?.[1]);
  if (ids.has(id)) { console.error(f, 'duplicate id', id); errors++; }
  ids.add(id);
  let inFence = false; const blocks = [];
  for (const line of src.slice(fm[0].length).split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
    const h = !inFence && line.match(/^## Q:(\w+)\s*$/);
    if (h) blocks.push({ type: h[1], body: [] }); else if (blocks.length) blocks.at(-1).body.push(line);
  }
  if (inFence) { console.error(f, 'unclosed code fence'); errors++; }
  if (blocks.length !== 10) { console.error(f, `has ${blocks.length} questions`); errors++; }
  blocks.forEach((b, i) => {
    total++;
    const text = b.body.join('\n');
    if (!['mcq','output','completion','snippet','short','bug'].includes(b.type)) { console.error(f, i+1, 'bad type', b.type); errors++; }
    if (!/^@answer/m.test(text)) { console.error(f, i+1, 'missing @answer'); errors++; }
    if (b.type === 'mcq') {
      const opts = (text.split(/^@options/m)[1] || '').split(/^@answer/m)[0].split('\n').filter((l) => /^\s*-\s+/.test(l));
      const ans = text.match(/^@answer:\s*([A-F])\s*$/m)?.[1];
      if (opts.length < 2 || !ans || 'ABCDEF'.indexOf(ans) >= opts.length) { console.error(f, i+1, 'mcq options/answer invalid'); errors++; }
    }
  });
}
console.log(`${files.length} modules, ${total} questions, ${errors} errors`);
process.exit(errors ? 1 : 0);
