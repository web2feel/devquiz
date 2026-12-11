// Server-side syntax highlighting (no client JavaScript). Light and dark colours are both emitted as
// CSS variables; global.css picks one with prefers-color-scheme.
import { createHighlighterCoreSync } from 'shiki/core';
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript';
import js from 'shiki/langs/javascript.mjs';
import jsx from 'shiki/langs/jsx.mjs';
import ts from 'shiki/langs/typescript.mjs';
import css from 'shiki/langs/css.mjs';
import html from 'shiki/langs/html.mjs';
import json from 'shiki/langs/json.mjs';
import toml from 'shiki/langs/toml.mjs';
import light from 'shiki/themes/github-light.mjs';
import dark from 'shiki/themes/github-dark.mjs';

const highlighter = createHighlighterCoreSync({
  themes: [light, dark],
  langs: [js, jsx, ts, css, html, json, toml],
  engine: createJavaScriptRegexEngine(),
});

const ALIASES: Record<string, string> = {
  js: 'javascript', javascript: 'javascript', mjs: 'javascript', cjs: 'javascript',
  jsx: 'jsx', ts: 'typescript', typescript: 'typescript', css: 'css', html: 'html',
  json: 'json', toml: 'toml',
};

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Returns highlighted <pre> HTML, or a plain escaped <pre> for unknown or missing languages. */
export function highlightCode(code: string, lang?: string): string {
  const id = ALIASES[(lang ?? '').trim().toLowerCase().split(/\s+/)[0]];
  if (!id) return `<pre><code>${escapeHtml(code)}</code></pre>\n`;
  try {
    return highlighter.codeToHtml(code, { lang: id, themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false });
  } catch {
    return `<pre><code>${escapeHtml(code)}</code></pre>\n`;
  }
}
