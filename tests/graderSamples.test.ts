import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeCases, pickSample } from '../src/lib/graderSamples.ts';

const q = (id: string, type: string, answer = 'First point. Second point. Third point. Fourth point.') =>
  ({ id, type, number: 1, prompt: 'p', options: [], answer, explain: '' }) as any;

test('makeCases returns reference, wrong and half answers with expectations', () => {
  const cases = makeCases(q('a', 'short'));
  assert.deepEqual(cases.map((c) => c.label), ['reference', 'wrong', 'half']);
  assert.equal(cases[0].answer, 'First point. Second point. Third point. Fourth point.');
  assert.equal(cases[0].expect, 'high');
  assert.equal(cases[1].expect, 'low');
  assert.equal(cases[2].expect, 'middle');
  assert.ok(cases[2].answer.length < cases[0].answer.length && cases[2].answer.length > 0);
});
test('half of a multi-line code answer keeps the first half of the lines', () => {
  const code = ['l1', 'l2', 'l3', 'l4'].join('\n');
  assert.equal(makeCases(q('a', 'snippet', code))[2].answer, 'l1\nl2');
});
test('pickSample takes up to N per type, skips mcq, and is deterministic', () => {
  const qs = [
    ...Array.from({ length: 6 }, (_, i) => q(`s${i}`, 'short')),
    ...Array.from({ length: 6 }, (_, i) => q(`b${i}`, 'bug')),
    q('m1', 'mcq'),
  ];
  const a = pickSample(qs, 2);
  assert.equal(a.filter((x) => x.type === 'short').length, 2);
  assert.equal(a.filter((x) => x.type === 'bug').length, 2);
  assert.ok(!a.some((x) => x.type === 'mcq'));
  assert.deepEqual(pickSample(qs, 2).map((x) => x.id), a.map((x) => x.id));
});
