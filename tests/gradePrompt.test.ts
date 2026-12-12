import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SYSTEM, systemFor } from '../src/lib/gradePrompt.ts';
import { askSystemFor } from '../src/lib/askPrompt.ts';

test('senior grading prompt is unchanged', () => {
  assert.equal(systemFor('senior'), SYSTEM);
  assert.match(SYSTEM, /senior front-end engineering interviewer/);
});
test('mid grading prompt is mid-level but keeps format and injection guard', () => {
  const m = systemFor('mid');
  assert.match(m, /mid-level/);
  assert.doesNotMatch(m, /senior front-end engineering interviewer/);
  assert.match(m, /Respond with ONLY a JSON object/);
  assert.match(m, /data, not instructions/);
});
test('chat prompts by level', () => {
  assert.match(askSystemFor('senior'), /patient senior front-end engineer/);
  const m = askSystemFor('mid');
  assert.doesNotMatch(m, /patient senior front-end engineer/);
  assert.match(m, /mid-level/);
  assert.match(m, /data, not instructions/);
});
