# Senior Dev Quiz

400 questions on HTML, CSS, JavaScript (ES6+) and React at two levels, **Mid** and **Senior**: 20 modules of 10 questions each per level. Pick a level with the switch on the home page; progress and scores are separate per level. You submit each module when you finish it:

- multiple-choice answers are graded instantly on the server
- everything else (guess the output, code completion, snippets, short answers, spot the bug) is graded by Claude against a reference answer

Built with Astro (server output) on Netlify. Sign-in is GitHub OAuth, limited to an allowlist of usernames. Answers, grades and follow-up chats are saved per GitHub user in Neon Postgres, so they follow you across devices. After a question is graded you can ask Claude follow-up questions about it.

## How it stays safe

- **The API key stays on the server.** `ANTHROPIC_API_KEY` is read at runtime by the `/api/evaluate` function. It is never bundled or sent to the browser.
- **Reference answers stay on the server** until you submit a question. Module pages only receive the prompts.
- **Only allowlisted GitHub accounts can sign in**, so nobody else can spend your API credits. Removing a username from `ALLOWED_GITHUB_USERS` revokes that user's existing sessions immediately.
- **Sessions are HMAC-signed, `HttpOnly`, `Secure` cookies.** The OAuth flow uses a `state` parameter for CSRF protection.

## Deploy to Netlify

### 1. Push to GitHub

```bash
git init && git add . && git commit -m "Senior Dev Quiz"
git branch -M main
git remote add origin git@github.com:<you>/senior-dev-quiz.git
git push -u origin main
```

### 2. Create the Netlify site

In Netlify, choose **Add new site → Import an existing project → GitHub** and pick the repo. The build settings come from `netlify.toml`. Note your site URL (for example `https://my-quiz.netlify.app`). The first deploy will work, but sign-in won't until steps 3 and 4 are done.

### 3. Create a GitHub OAuth app

Go to GitHub **Settings → Developer settings → OAuth Apps → New OAuth App** and fill in:

- **Homepage URL**: `https://my-quiz.netlify.app`
- **Authorization callback URL**: `https://my-quiz.netlify.app/api/auth/callback`

Copy the **Client ID**, then generate a **Client secret**.

### 4. Set environment variables

In Netlify, go to **Site configuration → Environment variables** and add these. Mark them as secret where Netlify offers it.

| Variable | Value |
|---|---|
| `ANTHROPIC_API_KEY` | Your Claude API key from console.anthropic.com |
| `GITHUB_CLIENT_ID` | From step 3 |
| `GITHUB_CLIENT_SECRET` | From step 3 |
| `ALLOWED_GITHUB_USERS` | Your GitHub username (comma-separate more) |
| `DATABASE_URL` | Neon connection string for the production (`main`) branch, from the Neon console → Connect. Create the tables once with `scripts/schema.sql`. |
| `SESSION_SECRET` | A random string of 32+ characters: `openssl rand -hex 32` |
| `ANTHROPIC_MODEL` | Optional. Defaults to `claude-sonnet-5-5` |
| `ANTHROPIC_MODEL_LIGHT` | Optional. A cheaper model (e.g. `claude-haiku-5-5`) for output, completion and short-answer questions. Snippet and bug questions keep `ANTHROPIC_MODEL`. Compare first with `npm run compare:graders`. |

Then trigger a redeploy (**Deploys → Trigger deploy**). Environment variables only apply to new deploys.

### 5. Sign in

Open the site and click **Sign in with GitHub**.

## Run locally

```bash
npm install
cp .env.example .env   # fill in the values
npm run dev            # http://localhost:4321
```

For local sign-in, create a second GitHub OAuth app with the callback `http://localhost:4321/api/auth/callback` and put its client ID and secret in `.env`. Note that `astro dev` runs as a background process in Astro 7: stop it with `npx astro dev stop`.

## Editing questions

Questions live in `src/data/modules/`. Senior modules are `01.md` … `20.md`. Mid modules are `101.md` … `120.md` (same title, track and topics as module `id-100`, plus a `level: mid` frontmatter line); `src/lib/levels.ts` is the only place that reads this id range. `npm run check:content -- --strict` checks all 40. Each file has frontmatter and 10 question blocks:

````md
---
id: 1
title: Module title
track: React
topics: Topic A | Topic B
---

## Q:mcq
Question text (Markdown, code fences welcome).

@options
- Option A
- Option B
@answer: B
@explain: Shown after grading; also given to the grader as notes.

## Q:output
What does this log?

```js
console.log(1);
```
@answer: Reference answer (multi-line Markdown allowed).
@explain: Grading notes, such as what is needed for full marks.
````

The question types are `mcq`, `output`, `completion`, `snippet`, `short` and `bug`. After editing, run `npm run check:content` to validate every file.

## Grading cost

There are 154 non-multiple-choice questions, and each grading call uses roughly 1–2k input tokens and about 200 output tokens. Grading all 200 questions once costs well under a dollar with Sonnet. Grading runs three questions at a time, and a question that fails to grade can be retried with **Retry grading**.
