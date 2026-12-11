import { test } from 'node:test';
import assert from 'node:assert/strict';
import { safeMd } from '../src/lib/safeMd.ts';

test('headings, bullets, numbered lists, bold, italic and code render', () => {
  const h = safeMd('## Why\n\n- **one** and `x`\n- *two*\n\n1. first\n2. second');
  assert.match(h, /<h4>Why<\/h4>/);
  assert.match(h, /<ul><li><strong>one<\/strong> and <code>x<\/code><\/li><li><em>two<\/em><\/li><\/ul>/);
  assert.match(h, /<ol><li>first<\/li><li>second<\/li><\/ol>/);
});
test('html and script tags are escaped, javascript links are not linked', () => {
  const h = safeMd('<script>alert(1)</script> [x](javascript:alert(1)) [ok](https://a.dev)');
  assert.ok(!h.includes('<script>'));
  assert.ok(!h.includes('href="javascript'));
  assert.match(h, /<a href="https:\/\/a\.dev"/);
});
test('code inside backticks is not formatted and fenced code is escaped', () => {
  assert.match(safeMd('`*a*`'), /<code>\*a\*<\/code>/);
  assert.match(safeMd('```js\nif (a < b) {}\n```'), /<pre><code>if \(a &lt; b\) \{\}<\/code><\/pre>/);
});
