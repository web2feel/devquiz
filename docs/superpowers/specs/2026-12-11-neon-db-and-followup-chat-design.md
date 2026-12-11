# Neon database and follow-up chat: design

Status: awaiting approval.

## Intent and why

After a module is graded, the learner wants to ask Claude follow-up questions about an individual question (mainly "explain more", sometimes "why was this partial"). Production also lost one grade: after grading finished, the question showed nothing at all. Both problems are addressed here, and all progress moves from Netlify Blobs into Neon Postgres so grades, answers and chat threads live in one queryable store.

## Goals

- Per-question follow-up chat, available once that question is graded, saved and restored across devices.
- All progress (answers, grades, submitted state) and chat threads stored in a new Neon Postgres project.
- A failed grade can never silently disappear: it shows "Not graded" with a per-question Retry until it succeeds.
- Grading and chat survive Netlify's function time limit and occasional non-JSON replies from Claude.

## Non-goals

- Regrading or disputing a grade through chat (explanations only; chat cannot change a score).
- Streaming replies, voice, sharing threads, analytics dashboards.
- Any change to sign-in (GitHub OAuth + allowlist) or to how modules are authored.
- Offline-first guarantees beyond today's localStorage cache.

## Anti-goals

- Anthropic key, Neon connection string or reference answers reaching the browser early.
- Chat becoming an unbounded cost on the owner's API key.
- A grade the browser could forge or lose.

## Constraints

- Astro 7 server output on Netlify, one SSR function; env secrets via `astro:env/server` ([env.ts](../../../src/lib/env.ts)).
- Netlify's secrets scanner fails builds if a secret's value appears in repo files, so never commit a real `DATABASE_URL`.
- Netlify function time limit is shorter than the grader's current worst case (25s per attempt, 3 attempts).

## Approaches considered

1. **Chat under each result (chosen).** Free-typed follow-ups, full context, saved. Most useful, costs one API call per message.
2. "Explain more" button. Cheaper, but cannot answer a specific question.
3. Chat not saved. Simpler, but loses explanations the learner wants to revisit.

Storage: everything in Postgres (chosen) versus Postgres only for chat plus Blobs for progress. One store is simpler to reason about and removes the 1 MB cap.

## Design

### Neon

- New project `senior-dev-quiz`, with a `main` branch for production and a `dev` branch for local work. Each gets its own `DATABASE_URL`.
- Access through `@neondatabase/serverless` (HTTP), in a new `src/lib/db.ts`. `DATABASE_URL` is added as a server secret in [astro.config.mjs](../../../astro.config.mjs) and [env.ts](../../../src/lib/env.ts). Remove `@netlify/blobs` once nothing uses it.

### Schema

- `module_state(login, module_id, submitted_at, updated_at, PRIMARY KEY (login, module_id))`
- `answers(login, question_id, module_id, answer, score, verdict, feedback, graded_by, graded_at, PRIMARY KEY (login, question_id))`. Score, verdict, feedback and graded_by are null until graded.
- `messages(id bigserial PRIMARY KEY, login, question_id, role ('user'|'assistant'), content, created_at)`, indexed on (login, question_id, id).
- `login` is the lower-cased GitHub login, as in the current Blobs key.

### Server

- **`/api/evaluate`** writes the grade to `answers` itself, so a grade is stored even if the browser closes. The browser can no longer supply scores.
- **`/api/progress`** keeps its current GET shape so the client changes little. `referenceHtml` and `explainHtml` are no longer stored; the server regenerates them from the module files for graded questions. PUT saves answers, `submitted_at` and retake resets only; it ignores any grades in the payload.
- **`/api/ask`** (new). POST `{questionId, message}`: refuse unless that question is graded for this user; build context from the question, the learner's answer, the reference answer and notes, the stored grade, and the last N messages; call Claude; store both messages; return the reply. GET `?questionId=` returns the thread (or fold it into the progress GET).
- Limits (my starting values, tunable): message ≤ 2,000 chars, a thread holds at most 10 user messages, and each user gets at most 30 asks per hour (counted from `messages`). Learner text is passed as data, as the grader does.
- Claude calls for grading and chat share one helper. A reply that is not valid JSON, or has empty feedback, counts as a retryable failure. Total server time per request stays under the function limit; further retries are driven by the client's per-question Retry rather than long server-side loops.

### Client

- [id].astro: `renderAll()` must stop wiping failed questions. Failed questions keep their error and a Retry button; "Retry grading" still retries only the failed ones.
- Each graded result gets an "Ask a follow-up" panel: message box, thread, plain-text input, replies rendered with the existing `safeMd`. Disabled while a request is in flight.
- localStorage stays as the instant cache, with the server as source of truth on load.
- Retaking a module deletes that module's `answers` and `messages` rows.

### Migration

No automatic migration from Blobs. The app has one real user; existing progress can be retaken, or imported by a one-off script if wanted.

## Left to the builder

- Exact function time limit for the account, and the grader timeout/retry numbers that fit under it.
- Whether chat context includes the full module or only the one question (start with the single question).
- Table indexes, migration tooling (plain SQL file in `scripts/` is fine), error copy, styling of the chat panel.
- Neon region: defaults to `aws-ap-southeast-1` like the existing projects; confirm against the Netlify function region.

## Calls made without the learner's input (flag for review)

- Chat is explanations-only; no regrade.
- Thread cap of 10 and 30 asks per hour.
- Separate `dev` Neon branch for local work.
- Delete threads on module retake.
- No Blobs migration.
