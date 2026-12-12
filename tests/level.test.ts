import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveLevel } from '../src/scripts/level.ts';

test('resolveLevel precedence and fallbacks', () => {
  assert.equal(resolveLevel('?level=mid', null), 'mid');
  assert.equal(resolveLevel('?level=mid', 'senior'), 'mid');
  assert.equal(resolveLevel('', 'mid'), 'mid');
  assert.equal(resolveLevel('?level=bogus', 'mid'), 'mid');
  assert.equal(resolveLevel('', 'bogus'), 'senior');
  assert.equal(resolveLevel('', null), 'senior');
});
