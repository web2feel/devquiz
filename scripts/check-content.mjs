// Validates every module file: 10 questions, mcq options and answers, non-empty reference answers.
// Ids 1-20 are Senior, 101-120 are Mid (same title/track/topics as module id-100, `level: mid`).
// --strict also requires all 40 modules to exist.
const strict = process.argv.includes('--strict');
import { readFileSync, readdirSync } from 'node:fs';
const dir = new URL('../src/data/modules/', import.meta.url);
const files = readdirSync(dir).filter((f) => f.endsWith('.md')).sort();
let errors = 0, total = 0;
const metas = new Map();
const ids = new Set();
for (const f of files) {
  const src = readFileSync(new URL(f, dir), 'utf8');
  const fm = src.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fm) { console.error(f, 'no frontmatter'); errors++; continue; }
  const id = Number(fm[1].match(/^id:\s*(\d+)/m)?.[1]);
  if (ids.has(id)) { console.error(f, 'duplicate id', id); errors++; }
  ids.add(id);
  const meta = {};
  for (const l of fm[1].split('\n')) { const i = l.indexOf(':'); if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
  metas.set(id, meta);
  if (!((id >= 1 && id <= 20) || (id >= 101 && id <= 120))) { console.error(f, 'id out of range', id); errors++; }
  if (f !== String(id).padStart(2, '0') + '.md') { console.error(f, 'filename does not match id', id); errors++; }
  if (id > 100 && meta.level !== 'mid') { console.error(f, 'mid module needs `level: mid`'); errors++; }
  if (id <= 100 && meta.level && meta.level !== 'senior') { console.error(f, 'bad level', meta.level); errors++; }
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
for (const [id, meta] of metas) {
  if (id <= 100) continue;
  const base = metas.get(id - 100);
  if (!base) { console.error(`module ${id}: Senior module ${id - 100} is missing`); errors++; continue; }
  for (const k of ['title', 'track', 'topics']) {
    if (meta[k] !== base[k]) { console.error(`module ${id}: ${k} differs from module ${id - 100}`); errors++; }
  }
}
if (strict) {
  for (let i = 1; i <= 20; i++) for (const id of [i, i + 100]) if (!metas.has(id)) { console.error(`missing module ${id}`); errors++; }
}
const mid = [...metas.keys()].filter((i) => i > 100).length;
console.log(`${files.length} modules (${files.length - mid} senior, ${mid} mid), ${total} questions, ${errors} errors`);
process.exit(errors ? 1 : 0);
