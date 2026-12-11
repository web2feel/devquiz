// Formats fenced code blocks inside src/data/modules/*.md with Prettier.
// Usage: node scripts/format-code-blocks.mjs          (dry run: report only)
//        node scripts/format-code-blocks.mjs --write  (rewrite the files)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { format } from 'prettier';

const DIR = new URL('../src/data/modules/', import.meta.url).pathname;
const write = process.argv.includes('--write');
const PARSER = { js: 'babel', jsx: 'babel', ts: 'typescript', css: 'css', html: 'html', json: 'json' };
const OPTS = { printWidth: 64, singleQuote: true, semi: true, tabWidth: 2 };

const stats = { total: 0, changed: 0, same: 0, failed: [] };
const FENCE = /^( *)(```|~~~)(\w+)?[ \t]*\n([\s\S]*?)\n\1\2[ \t]*$/gm;

for (const file of readdirSync(DIR).filter((f) => f.endsWith('.md')).sort()) {
  const src = readFileSync(join(DIR, file), 'utf8');
  const parts = [];
  let last = 0;
  for (const m of src.matchAll(FENCE)) {
    const [whole, indent, fence, lang = '', body] = m;
    parts.push(src.slice(last, m.index));
    last = m.index + whole.length;
    const parser = PARSER[lang];
    stats.total++;
    if (!parser) { parts.push(whole); stats.same++; continue; }
    const raw = indent ? body.split('\n').map((l) => l.replace(new RegExp(`^ {0,${indent.length}}`), '')).join('\n') : body;
    try {
      let out = (await format(raw, { ...OPTS, parser })).replace(/\n+$/, '');
      if (parser === 'babel' && lang !== 'jsx') out = out; // keep as is
      if (out === raw) { parts.push(whole); stats.same++; continue; }
      stats.changed++;
      const re = indent ? out.split('\n').map((l) => (l ? indent + l : l)).join('\n') : out;
      parts.push(`${indent}${fence}${lang}\n${re}\n${indent}${fence}`);
    } catch (e) {
      stats.failed.push(`${file} [${lang}] ${String(e.message).split('\n')[0].slice(0, 80)}`);
      parts.push(whole);
    }
  }
  parts.push(src.slice(last));
  const next = parts.join('');
  if (write && next !== src) writeFileSync(join(DIR, file), next);
}
console.log(`blocks: ${stats.total}, reformatted: ${stats.changed}, unchanged/skipped: ${stats.same}, failed to parse: ${stats.failed.length}`);
for (const f of stats.failed) console.log('  skip:', f);
console.log(write ? 'written.' : 'dry run, nothing written (use --write).');
