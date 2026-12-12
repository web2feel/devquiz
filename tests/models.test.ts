import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modelFor, DEFAULT_MODEL } from '../src/lib/models.ts';

test('uses the main model for every type when no light model is set', () => {
  for (const t of ['output', 'completion', 'short', 'snippet', 'bug']) {
    assert.equal(modelFor(t, { main: 'big' }), 'big');
  }
});
test('uses the light model only for output, completion and short', () => {
  const cfg = { main: 'big', light: 'small' };
  assert.equal(modelFor('output', cfg), 'small');
  assert.equal(modelFor('completion', cfg), 'small');
  assert.equal(modelFor('short', cfg), 'small');
  assert.equal(modelFor('snippet', cfg), 'big');
  assert.equal(modelFor('bug', cfg), 'big');
});
test('falls back to the default model when nothing is configured', () => {
  assert.equal(modelFor('snippet', {}), DEFAULT_MODEL);
  assert.equal(modelFor('short', { light: '' }), DEFAULT_MODEL);
});
