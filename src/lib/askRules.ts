// Pure chat limits and validation (no Astro imports, so they can be unit-tested).

export const MAX_MESSAGE_CHARS = 2000;
export const MAX_USER_MESSAGES = 10; // per question thread
export const MAX_ASKS_PER_HOUR = 30; // per user

export function validateMessage(raw: unknown): { ok: true; text: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') return { ok: false, error: 'Message must be text' };
  const text = raw.trim();
  if (!text) return { ok: false, error: 'Type a question first' };
  if (text.length > MAX_MESSAGE_CHARS) return { ok: false, error: `Keep it under ${MAX_MESSAGE_CHARS} characters` };
  return { ok: true, text };
}

export function canAsk(input: {
  userMessagesInThread: number;
  asksLastHour: number;
}): { ok: true } | { ok: false; status: 429; error: string } {
  if (input.userMessagesInThread >= MAX_USER_MESSAGES) {
    return { ok: false, status: 429, error: `This thread is full (${MAX_USER_MESSAGES} questions). Retake the module to start fresh.` };
  }
  if (input.asksLastHour >= MAX_ASKS_PER_HOUR) {
    return { ok: false, status: 429, error: `You have reached ${MAX_ASKS_PER_HOUR} follow-ups this hour. Try again later.` };
  }
  return { ok: true };
}
