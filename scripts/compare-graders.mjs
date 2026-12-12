// Compares two Claude models as graders on synthetic answers built from the reference answers
// (reference = should score high, wrong = low, half = in between). Spends API calls:
//   node --env-file=.env scripts/compare-graders.mjs [--per-type=3] [--a=MODEL] [--b=MODEL] [--yes]
import { readFileSync, readdirSync } from 'node:fs';
import { parseModule } from '../src/lib/parseModule.ts';
import { makeCases, pickSample } from '../src/lib/graderSamples.ts';
import { SYSTEM, buildUserMessage } from '../src/lib/gradePrompt.ts';
import { parseGrade } from '../src/lib/parse.ts';
import { LIGHT_TYPES, DEFAULT_MODEL } from '../src/lib/models.ts';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d;
const perType = Number(arg('per-type', 3));
const A = arg('a', process.env.ANTHROPIC_MODEL || DEFAULT_MODEL);
const B = arg('b', process.env.ANTHROPIC_MODEL_LIGHT || 'claude-haiku-5-5');
const key = process.env.ANTHROPIC_API_KEY;
if (!key) { console.error('ANTHROPIC_API_KEY missing (run with --env-file=.env)'); process.exit(1); }

// Spread the sample across modules so it is not all module 1.
const dir = new URL('../src/data/modules/', import.meta.url);
const mods = readdirSync(dir).filter((f) => f.endsWith('.md')).sort()
  .map((f) => parseModule(readFileSync(new URL(f, dir), 'utf8')));
const interleaved = [];
for (let i = 0; i < 10; i++) for (const m of mods) if (m.questions[i]) interleaved.push(m.questions[i]);
const qs = pickSample(interleaved, perType);
const jobs = qs.flatMap((q) => makeCases(q).map((c) => ({ q, c })));
console.log(`${qs.length} questions x 3 answers x 2 models = ${jobs.length * 2} API calls (${A} vs ${B})`);
if (!process.argv.includes('--yes')) { console.log('Re-run with --yes to spend them.'); process.exit(0); }

async function grade(model, q, answer) {
  for (let t = 0; t < 3; t++) {
    const res = await fetch(`${process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com'}/v1/messages`, {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: 700, system: SYSTEM, messages: [{ role: 'user', content: buildUserMessage(q, answer) }] }),
    });
    if (res.ok) {
      const data = await res.json();
      try { return parseGrade((data.content ?? []).map((c) => c.text ?? '').join('')).score; } catch { return null; }
    }
    if (![429, 500, 502, 503, 529].includes(res.status)) throw new Error(`${model}: ${res.status} ${await res.text()}`);
    await new Promise((r) => setTimeout(r, 1000 * 2 ** t));
  }
  return null;
}

const rows = [];
for (const { q, c } of jobs) {
  const [a, b] = await Promise.all([grade(A, q, c.answer), grade(B, q, c.answer)]);
  rows.push({ id: q.id, type: q.type, label: c.label, expect: c.expect, a, b });
  process.stdout.write('.');
}
console.log('\n');
const f = (n) => (n === null ? ' err' : n.toFixed(2));
console.log('question  type        case       A     B     diff');
for (const r of rows) {
  const d = r.a !== null && r.b !== null ? Math.abs(r.a - r.b) : null;
  console.log(`${r.id.padEnd(9)} ${r.type.padEnd(11)} ${r.label.padEnd(9)} ${f(r.a)}  ${f(r.b)}  ${d === null ? '' : d.toFixed(2)}${d >= 0.5 ? '  <<' : ''}`);
}
const ok = rows.filter((r) => r.a !== null && r.b !== null);
const mean = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN);
console.log('\nBy type (mean |A-B|, agree = same score; light types would use B):');
for (const t of [...new Set(rows.map((r) => r.type))]) {
  const rs = ok.filter((r) => r.type === t);
  console.log(`${t.padEnd(11)} ${LIGHT_TYPES.includes(t) ? 'light ' : 'main  '} diff ${mean(rs.map((r) => Math.abs(r.a - r.b))).toFixed(2)}  agree ${rs.filter((r) => r.a === r.b).length}/${rs.length}`);
}
const sane = (k) => ok.filter((r) => (r.expect === 'high' ? r[k] >= 0.75 : r.expect === 'low' ? r[k] <= 0.25 : r[k] > 0 && r[k] < 1)).length;
console.log(`\nSanity (reference high, wrong low, half in between): A ${sane('a')}/${ok.length}, B ${sane('b')}/${ok.length}; errors: ${rows.length - ok.length}`);
