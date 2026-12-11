import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateMessage, canAsk, MAX_MESSAGE_CHARS, MAX_USER_MESSAGES, MAX_ASKS_PER_HOUR } from '../src/lib/askRules.ts';

test('validateMessage accepts a trimmed string up to 2000 chars', () => {
  assert.deepEqual(validateMessage('  why?  '), { ok: true, text: 'why?' });
  assert.equal(validateMessage('a'.repeat(2000)).ok, true);
});
test('validateMessage rejects empty, whitespace, too long, and non-strings', () => {
  assert.equal(validateMessage('').ok, false);
  assert.equal(validateMessage('   ').ok, false);
  assert.equal(validateMessage('a'.repeat(2001)).ok, false);
  assert.equal(validateMessage(42).ok, false);
  assert.equal(validateMessage(undefined).ok, false);
});
test('limits are 2000 chars, 10 per thread, 30 per hour', () => {
  assert.equal(MAX_MESSAGE_CHARS, 2000);
  assert.equal(MAX_USER_MESSAGES, 10);
  assert.equal(MAX_ASKS_PER_HOUR, 30);
});
test('canAsk allows the 10th thread message and refuses the 11th', () => {
  assert.equal(canAsk({ userMessagesInThread: 9, asksLastHour: 0 }).ok, true);
  const r = canAsk({ userMessagesInThread: 10, asksLastHour: 0 });
  assert.equal(r.ok, false);
});
test('canAsk allows the 30th ask in an hour and refuses the 31st with 429', () => {
  assert.equal(canAsk({ userMessagesInThread: 0, asksLastHour: 29 }).ok, true);
  const r = canAsk({ userMessagesInThread: 0, asksLastHour: 30 });
  assert.equal(r.ok, false);
  if (!r.ok) assert.equal(r.status, 429);
});
