import { test } from 'node:test';
import assert from 'node:assert/strict';
import { levelOf, displayNumber, isValidModuleId, parseLevel } from '../src/lib/levels.ts';
import { parseModule } from '../src/lib/parseModule.ts';

test('levelOf', () => {
  assert.equal(levelOf(1), 'senior');
  assert.equal(levelOf(20), 'senior');
  assert.equal(levelOf(101), 'mid');
});
test('displayNumber', () => {
  assert.equal(displayNumber(101), 1);
  assert.equal(displayNumber(120), 20);
  assert.equal(displayNumber(7), 7);
});
test('isValidModuleId', () => {
  for (const ok of [1, 20, 101, 120]) assert.equal(isValidModuleId(ok), true, String(ok));
  for (const bad of [0, 21, 100, 121, NaN, 1.5]) assert.equal(isValidModuleId(bad), false, String(bad));
});
test('parseLevel falls back to senior', () => {
  assert.equal(parseLevel('mid'), 'mid');
  assert.equal(parseLevel('senior'), 'senior');
  assert.equal(parseLevel('x'), 'senior');
  assert.equal(parseLevel(null), 'senior');
});

const src = (id: number, extra = '') =>
  `---\nid: ${id}\ntitle: T\ntrack: R\ntopics: a | b\n${extra}---\n\n## Q:short\nWhy?\n\n@answer: Because.\n`;
test('parseModule derives level from id', () => {
  assert.equal(parseModule(src(101)).level, 'mid');
  assert.equal(parseModule(src(3)).level, 'senior');
  assert.equal(parseModule(src(101, 'level: mid\n')).level, 'mid');
});
test('parseModule rejects a level that disagrees with the id', () => {
  assert.throws(() => parseModule(src(101, 'level: senior\n')), /level/);
});
