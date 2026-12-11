import { test } from 'node:test';
import assert from 'node:assert/strict';
import { highlightCode } from '../src/lib/highlight.ts';

test('known languages get token spans with light and dark colour variables', () => {
  const h = highlightCode('const a = 1;', 'js');
  assert.match(h, /<pre class="shiki/);
  assert.match(h, /--shiki-light:/);
  assert.match(h, /--shiki-dark:/);
});
test('jsx, css and html are supported', () => {
  for (const lang of ['jsx', 'css', 'html', 'ts', 'json', 'toml']) {
    assert.match(highlightCode('x', lang), /<pre/);
  }
});
test('code is escaped, and unknown languages fall back to a plain pre', () => {
  assert.ok(!highlightCode('<script>alert(1)</script>', 'html').includes('<script>'));
  assert.equal(highlightCode('a < b', 'cobol'), '<pre><code>a &lt; b</code></pre>\n');
  assert.equal(highlightCode('a < b'), '<pre><code>a &lt; b</code></pre>\n');
});
