// Client-side progress: localStorage for instant saves, synced to /api/progress (Netlify Blobs)
// so it follows the signed-in GitHub user across devices. Newer module state wins on merge.

export interface QResult {
  score: number;
  verdict: 'correct' | 'partial' | 'incorrect';
  feedback: string;
  gradedBy: 'claude' | 'auto';
  referenceHtml: string;
  explainHtml: string;
}

export interface ModuleState {
  answers: Record<string, string>;
  results: Record<string, QResult>;
  submittedAt?: number;
  updatedAt: number;
  /** Client-only: grading failures to show until retried. Never sent to the server. */
  errors?: Record<string, string>;
}

export interface Progress {
  version: 1;
  modules: Record<string, ModuleState>;
}

const user = document.body.dataset.user || 'anon';
const KEY = `sdq-progress:${user}`;

export function emptyModule(): ModuleState {
  return { answers: {}, results: {}, updatedAt: 0 };
}

export function loadLocal(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Progress;
      if (p && p.modules) return p;
    }
  } catch {
    /* storage unavailable or corrupt */
  }
  return { version: 1, modules: {} };
}

export function saveLocal(p: Progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* quota or private mode */
  }
}

/**
 * Merge server progress into local. Grades always come from the server (it is the only writer).
 * A module the server has locked as submitted wins outright; otherwise the newer answers win.
 */
export function merge(a: Progress, b: Progress | null | undefined): Progress {
  if (!b?.modules) return a;
  const out: Progress = { version: 1, modules: { ...a.modules } };
  for (const [id, remote] of Object.entries(b.modules)) {
    const mine = out.modules[id];
    if (!mine) {
      out.modules[id] = remote;
    } else if (remote.submittedAt != null) {
      out.modules[id] = { ...remote, errors: undefined };
    } else if ((remote.updatedAt ?? 0) > (mine.updatedAt ?? 0)) {
      out.modules[id] = { ...remote, results: { ...mine.results, ...remote.results } };
    } else {
      out.modules[id] = { ...mine, results: { ...mine.results, ...remote.results } };
    }
  }
  return out;
}

/** What the server accepts: answers and the submitted flag only. Grades are written by /api/evaluate. */
function forServer(p: Progress) {
  const modules: Record<string, { answers: Record<string, string>; submittedAt?: number; updatedAt: number }> = {};
  for (const [id, m] of Object.entries(p.modules)) {
    modules[id] = { answers: m.answers, submittedAt: m.submittedAt, updatedAt: m.updatedAt };
  }
  return { version: 1, modules };
}

let remoteAvailable = true;

/** Pull remote, merge, save locally, push merged result back. Returns merged progress. */
export async function sync(): Promise<Progress> {
  let local = loadLocal();
  if (!remoteAvailable) return local;
  try {
    const res = await fetch('/api/progress', { headers: { accept: 'application/json' } });
    if (res.status === 401) {
      location.href = '/login';
      return local;
    }
    const data = (await res.json()) as { available: boolean; progress?: Progress | null };
    if (!data.available) {
      remoteAvailable = false;
      return local;
    }
    const merged = merge(local, data.progress);
    saveLocal(merged);
    local = merged;
    await fetch('/api/progress', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(forServer(merged)),
      keepalive: true,
    });
  } catch {
    /* offline: local copy is still saved */
  }
  return local;
}

let pushTimer: ReturnType<typeof setTimeout> | undefined;
export function schedulePush(delay = 2500) {
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => void sync(), delay);
}

export function flushPush() {
  if (pushTimer) {
    clearTimeout(pushTimer);
    pushTimer = undefined;
    void sync();
  }
}

export function moduleScore(m: ModuleState | undefined, total: number) {
  if (!m) return { answered: 0, graded: 0, score: 0, total };
  const answered = Object.values(m.answers).filter((v) => v && v.trim()).length;
  const results = Object.values(m.results);
  return {
    answered,
    graded: results.length,
    score: results.reduce((s, r) => s + (r.score || 0), 0),
    total,
  };
}

export function fmtScore(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, '');
}

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Minimal, safe Markdown for model feedback: escapes everything, then allows code and bold. */
export function safeMd(src: string): string {
  const parts = src.split(/```[\w-]*\n?([\s\S]*?)```/g);
  return parts
    .map((part, i) => {
      if (i % 2 === 1) return `<pre><code>${esc(part.replace(/\n$/, ''))}</code></pre>`;
      return esc(part)
        .replace(/`([^`\n]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
        .split(/\n{2,}/)
        .map((p) => (p.trim() ? `<p>${p.replace(/\n/g, '<br>')}</p>` : ''))
        .join('');
    })
    .join('');
}
