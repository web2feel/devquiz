import { env } from './env';
import { DEFAULT_MODEL } from './models';

export class GraderError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

export interface ClaudeMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * One Claude Messages call. Retries rate limits / overload / server errors only while
 * time remains in `budgetMs`, so a request always finishes inside the function time limit.
 */
export async function callClaude(opts: {
  system: string;
  messages: ClaudeMessage[];
  maxTokens: number;
  budgetMs: number;
  /** Overrides ANTHROPIC_MODEL for this call. */
  model?: string;
}): Promise<string> {
  const apiKey = env('ANTHROPIC_API_KEY');
  if (!apiKey) throw new GraderError('ANTHROPIC_API_KEY is not configured on the server', 500);
  const model = opts.model || env('ANTHROPIC_MODEL') || DEFAULT_MODEL;
  const base = env('ANTHROPIC_BASE_URL') || 'https://api.anthropic.com';
  const deadline = Date.now() + opts.budgetMs;
  const body = JSON.stringify({
    model,
    max_tokens: opts.maxTokens,
    system: opts.system,
    messages: opts.messages,
  });

  let lastErr = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining < 1000) break;
    const res = await fetch(`${base}/v1/messages`, {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body,
      signal: AbortSignal.timeout(remaining),
    }).catch((e: Error) => {
      lastErr = e.name === 'TimeoutError' ? 'Claude took too long to reply' : e.message;
      return null;
    });

    if (res && res.ok) {
      const data = (await res.json()) as { content?: { type: string; text?: string }[] };
      return (data.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('');
    }
    if (res) {
      lastErr = `Claude API ${res.status}: ${(await res.text()).slice(0, 300)}`;
      if (![429, 500, 502, 503, 529].includes(res.status)) break;
    }
    const wait = 500 * 2 ** attempt;
    if (deadline - Date.now() < wait + 1000) break;
    await new Promise((r) => setTimeout(r, wait));
  }
  throw new GraderError(lastErr || 'Claude request failed');
}
