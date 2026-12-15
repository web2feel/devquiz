import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseGotchas } from '../src/lib/gotchas.ts';

test('splits into sections, cards and drills', () => {
  const g = parseGotchas('# T\n\nintro\n\n## A\n\n### One\n\n- x\n- y\n\n### Two\n\n- z\n\n## Drills\n\nsay it\n\n1. `q1`\n\n   > `a1`\n\n2. ```js\n   f()\n   ```\n\n   > `a2`\n');
  assert.equal(g.title, 'T');
  assert.equal(g.intro, 'intro');
  assert.deepEqual(g.sections.map((s) => [s.id, s.cards.map((c) => c.title)]), [['a', ['One', 'Two']], ['drills', []]]);
  assert.match(g.sections[0].cards[0].md, /- x/);
  assert.equal(g.sections[1].intro, 'say it');
  assert.deepEqual(g.sections[1].drills, [
    { q: '`q1`', a: '`a1`' },
    { q: '```js\nf()\n```', a: '`a2`' },
  ]);
});

test('the real sheet: every section has cards or drills, every drill has an answer', () => {
  const g = parseGotchas(readFileSync(new URL('../src/data/gotchas.md', import.meta.url), 'utf8'));
  assert.ok(g.sections.length >= 6);
  for (const s of g.sections) assert.ok(s.cards.length > 0 || s.drills.length > 0, s.title);
  const drills = g.sections.flatMap((s) => s.drills);
  assert.equal(drills.length, 12);
  for (const d of drills) assert.ok(d.q && d.a, JSON.stringify(d));
  for (const s of g.sections) for (const c of s.cards) assert.ok(c.md.trim(), c.title);
});

test('a code fence after a paragraph stays a separate block', () => {
  const g = parseGotchas('## A\n\n### One\n\ntext\n\n```js\nf()\n```\n');
  assert.match(g.sections[0].cards[0].md, /text\n\n```js/);
});
