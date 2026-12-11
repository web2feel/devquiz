import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGrade } from '../src/lib/parse.ts';

test('parses plain JSON', () => {
  assert.deepEqual(parseGrade('{"score":1,"feedback":"Good."}'), { score: 1, feedback: 'Good.' });
});
test('parses JSON wrapped in prose and fences', () => {
  const r = parseGrade('Here:\n```json\n{"score":0.75,"feedback":"Mostly."}\n```');
  assert.equal(r.score, 0.75);
});
test('rounds to quarters', () => {
  assert.equal(parseGrade('{"score":0.6,"feedback":"x"}').score, 0.5);
});
test('clamps to 0..1', () => {
  assert.equal(parseGrade('{"score":7,"feedback":"x"}').score, 1);
  assert.equal(parseGrade('{"score":-2,"feedback":"x"}').score, 0);
});
test('trims feedback to 2000 chars', () => {
  assert.equal(parseGrade(`{"score":1,"feedback":"${'a'.repeat(3000)}"}`).feedback.length, 2000);
});
test('throws on blank feedback, non-numeric score, or no JSON', () => {
  assert.throws(() => parseGrade('{"score":1,"feedback":"  "}'));
  assert.throws(() => parseGrade('{"score":"high","feedback":"x"}'));
  assert.throws(() => parseGrade('no json here'));
});
