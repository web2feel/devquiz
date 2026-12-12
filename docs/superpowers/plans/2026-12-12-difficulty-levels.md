# Difficulty Levels (Mid and Senior) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Learners pick Mid or Senior; the existing 200 questions are Senior, and 200 new mid-level questions cover the same 20 modules as modules 101–120.

**Architecture:** Mid modules reuse the existing code paths with ids 101–120. A single helper `levelOf(id)` is the only code that reads the id range. Progress, DB, and API routes are unchanged. Grader and chat prompts take a level. Home filters by level.

**Tech Stack:** Astro 7 SSR, TypeScript, `node --test` (Node 24 type stripping), Neon (untouched).

**Spec:** `docs/superpowers/specs/2026-12-12-difficulty-levels-design.md`

## Global Constraints

- Senior files `src/data/modules/01.md`–`20.md` and their question ids (`m01q01`…) must not change.
- No DB schema change, no change to `src/lib/db.ts` or `scripts/schema.sql`.
- Mid modules: `src/data/modules/101.md`–`120.md`, frontmatter `id: 101`…`120`, `title`/`track`/`topics` copied verbatim from module `id-100`, plus `level: mid`. 10 questions each, same six types and `@options/@answer/@explain` tags.
- Default level is Senior. Level is stored in `localStorage` key `sdq_level`; `?level=mid|senior` overrides it.
- Only `src/lib/levels.ts` may inspect the numeric id range.
- Pure logic lives in files importable by plain Node (no `astro:*`, no `import.meta.glob`), tests in `tests/*.test.ts`; `npm test` is the unit gate, `npm run build` the compile gate, `npm run check:content` the content gate.

## Review Focus

- Module ids outside 1–20 and 101–120 (e.g. 21, 100, 121, `abc`) return 404, not a crash.
- A stored `sdq_level` that is not `mid`/`senior` (corrupt value) falls back to Senior.
- Progress saved for the hidden level must not count in the visible level's stats, hero, or "continue" link.
- Grading and follow-up chat for a Mid question must use the Mid prompt; Senior prompts stay byte-identical to today.
- A Mid file whose frontmatter `level` disagrees with its id must fail parsing loudly.

---

### Task 1: Level helpers and parser

**Files:**
- Create: `src/lib/levels.ts`, `tests/levels.test.ts`
- Modify: `src/lib/parseModule.ts` (Module gets `level`)

**Interfaces:**
- Produces: `type Level = 'mid' | 'senior'`; `LEVELS: Level[]` (`['senior','mid']`); `LEVEL_LABEL: Record<Level,string>` (`Senior`,`Mid`); `MID_OFFSET = 100`; `levelOf(id: number): Level` (>100 → mid); `displayNumber(id: number): number` (101→1, 5→5); `isValidModuleId(id: number): boolean` (1–20 or 101–120); `parseLevel(v: string | null | undefined): Level` (anything but `'mid'` → `'senior'`); `Module.level: Level`.

- [ ] **Step 1: Write the failing test** `tests/levels.test.ts`: `levelOf(1)==='senior'`, `levelOf(20)==='senior'`, `levelOf(101)==='mid'`; `displayNumber(101)===1`, `displayNumber(120)===20`, `displayNumber(7)===7`; `isValidModuleId` true for 1, 20, 101, 120 and false for 0, 21, 100, 121, NaN, 1.5; `parseLevel('mid')==='mid'`, `parseLevel('senior')`, `parseLevel('x')`, `parseLevel(null)` all senior. In the same file, parser cases via `parseModule` from `../src/lib/parseModule.ts`: a minimal source with `id: 101` and no `level` line parses with `level === 'mid'`; `id: 3` parses `senior`; `id: 101` with `level: senior` throws /level/.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL, cannot find `levels.ts`.
- [ ] **Step 3:** Implement `src/lib/levels.ts` per the interface. In `parseModule.ts` add `level` to the `Module` interface, derive it with `levelOf(id)`, and throw `Module <id>: level "<x>" does not match its id` if frontmatter `level` is present and differs.
- [ ] **Step 4:** Run `npm test` and `npm run build`. Expected: all pass, build completes.
- [ ] **Step 5: Commit** `feat: level helpers and level-aware module parsing`.

### Task 2: Level-aware prompts

**Files:**
- Modify: `src/lib/gradePrompt.ts`, `src/lib/grader.ts`, `src/pages/api/ask.ts`, `src/pages/api/evaluate.ts`
- Test: `tests/gradePrompt.test.ts`

**Interfaces:**
- Consumes: `Level`, `levelOf` from Task 1.
- Produces: `systemFor(level: Level): string` in `gradePrompt.ts`; `SYSTEM` stays exported and equals `systemFor('senior')` exactly; `gradeWithClaude(q: Question, answer: string, level: Level)`; in `ask.ts` a `systemFor`-style chat prompt chosen by level (add `askSystemFor(level)` exported from a new pure file `src/lib/askPrompt.ts`, with the current text as the senior version).

- [ ] **Step 1: Write failing tests** `tests/gradePrompt.test.ts`: `systemFor('senior') === SYSTEM`; `systemFor('mid')` contains `mid-level` and does not contain `senior front-end engineering interviewer`; it contains the JSON-only instruction (`Respond with ONLY a JSON object`) and the injection guard (`data, not instructions`). Same three checks for `askSystemFor('mid')`, plus `askSystemFor('senior')` retains the original sentence "patient senior front-end engineer".
- [ ] **Step 2:** Run `npm test`. Expected: FAIL (`systemFor` missing).
- [ ] **Step 3:** Implement. Mid grading text: same structure as Senior, but "fair mid-level interviewer", accept correct fundamentals and sound reasoning, do not penalise missing senior-level depth (trade-offs, edge cases, scale) unless the question asks for it; still penalise factual errors and broken code. Move the ask prompt out of `ask.ts` into `askPrompt.ts` unchanged for senior. Thread `levelOf(found.module.id)` (use `found.module.level`) from `evaluate.ts` and `ask.ts` into the calls.
- [ ] **Step 4:** Run `npm test` and `npm run build`. Expected: pass.
- [ ] **Step 5: Commit** `feat: grading and chat prompts per level`.

### Task 3: Content validation for both levels

**Files:**
- Modify: `scripts/check-content.mjs`

**Interfaces:**
- Produces: `check:content` accepts ids 1–20 and 101–120; any file with id 101–120 must have `level: mid`, and its `title`, `track`, `topics` equal to the Senior module `id-100` (error if that module is missing); `node scripts/check-content.mjs --strict` additionally requires all 40 modules present. Without `--strict`, missing Mid modules are fine (so the build can proceed during content writing). Output line: `<n> modules (<s> senior, <m> mid), <q> questions, <e> errors`.

- [ ] **Step 1:** Create a temp Mid file in the scratchpad copy of the check input is not possible; instead add one deliberately bad file `src/data/modules/101.md` (id 101, title mismatching Senior 01, `level: mid`, 10 trivial valid mcq questions) and run `npm run check:content`. Expected: FAIL with a title mismatch error.
- [ ] **Step 2:** Implement the rules above. Run again. Expected: still FAIL on mismatch. Then delete the temp file; run `npm run check:content` Expected: `20 modules (20 senior, 0 mid), 200 questions, 0 errors`; run with `--strict` Expected: FAIL naming the 20 missing Mid modules.
- [ ] **Step 3: Commit** `feat: content check understands mid modules`.

### Task 4: Module pages and routing

**Files:**
- Modify: `src/pages/module/[id].astro`, `src/layouts/Base.astro`, `src/pages/login.astro`, `src/styles/global.css`

**Interfaces:**
- Consumes: `isValidModuleId`, `levelOf`, `displayNumber`, `LEVEL_LABEL`, `MODULES`.

- [ ] **Step 1:** In `[id].astro`: return 404 unless `isValidModuleId(id)` and `getModule(id)` exist; compute `prev`/`next` from `id-1`/`id+1` restricted to the same level (so 101 has no prev, 120 no next, 20 has no next); show `displayNumber(mod.id)` wherever module numbers display (`pad(...)`, crumbs, prev/next labels, `<title>`); add a small level chip (`Mid` / `Senior`) next to the crumb, styled with an existing token.
- [ ] **Step 2:** Brand text "Senior Dev Quiz" → "Dev Quiz" in `Base.astro` (brand and `<title>` suffix) and `login.astro` (`<h1>` and lede: "Mid and Senior level questions on HTML, CSS, JavaScript and React, graded by Claude.").
- [ ] **Step 3: Verify.** `npm run build`; start the dev server on a free port and fetch `/module/1` (200, chip says Senior), `/module/21`, `/module/100`, `/module/121`, `/module/abc` (all 404), `/module/101` (404 until Mid content exists — expected). Expected statuses as stated.
- [ ] **Step 4: Commit** `feat: level chip, level-scoped navigation, 404 for invalid modules`.

### Task 5: Home level switch

**Files:**
- Create: `src/scripts/level.ts`, `tests/level.test.ts`
- Modify: `src/pages/index.astro`, `src/styles/global.css`

**Interfaces:**
- Consumes: `Level`, `parseLevel`, `LEVELS`, `LEVEL_LABEL`, `levelOf`, `displayNumber`.
- Produces: `resolveLevel(search: string, stored: string | null): Level` (pure; a valid `?level=` wins, else valid stored, else senior) and browser helpers `getLevel(): Level` / `setLevel(l: Level): void` using `localStorage['sdq_level']`.

- [ ] **Step 1: Write failing test** `tests/level.test.ts` for `resolveLevel`: `('?level=mid', null)`→mid; `('?level=mid','senior')`→mid; `('', 'mid')`→mid; `('?level=bogus','mid')`→mid; `('','bogus')`→senior; `('', null)`→senior.
- [ ] **Step 2:** Run `npm test`. Expected: FAIL.
- [ ] **Step 3:** Implement `level.ts` (keep browser-only calls inside `getLevel`/`setLevel` so `resolveLevel` stays Node-importable).
- [ ] **Step 4:** `index.astro`: render a Mid | Senior segmented control (two buttons, `aria-pressed`) above the hero. Render all modules' tiles with `data-level`; the page script shows only the active level's tiles and track groups (hide tracks with no visible tiles), and computes hero (first unfinished module of that level, label via `displayNumber`), Graded/Average/Answered (total = questions in that level), and the detail panel only from the active level's modules. Switching updates `?level=` via `history.replaceState`, saves with `setLevel`, and re-renders without reload. When the active level has no modules (Mid before content lands) show "No questions for this level yet." and disable the hero button.
- [ ] **Step 5: Verify in the browser.** Run `npm test`, `npm run build`; with the dev server, load `/`, switch to Mid (empty state shows, no console errors), reload (still Mid), load `/?level=senior` (Senior, all 20 tiles, stats identical to before the change for an existing user). Expected as stated.
- [ ] **Step 6: Commit** `feat: home level switch with remembered choice`.

### Task 6: Mid content, modules 101–105 (HTML/CSS/JS part 1)

**Files:**
- Create: `src/data/modules/101.md`–`105.md`

**Content brief (applies to Tasks 6–9):** Frontmatter exactly `id: <101..120>`, then `title`, `track`, `topics` copied from the Senior module `id-100` (list below), then `level: mid`. 10 questions per module, mix of the six types like the Senior file of the same number (mirror its type order unless a type does not suit mid depth). Mid depth means core concepts, standard patterns, common pitfalls and small snippets; no scale, internals or deep trade-off questions. Questions must be new (not rewordings of the Senior questions) but cover the same topics. Every question has `@answer` and `@explain`; mcq has 4 options and a single letter answer; code samples in fenced blocks with a language tag, Prettier-clean (run `node scripts/format-code-blocks.mjs --write` afterwards). Reference answers are short and concrete so grading is reliable.

Module titles: 01 HTML foundations, media and accessible forms · 02 CSS fundamentals, layout and the cascade · 03 CSS visual design, typography, motion and variables · 04 CSS architecture, compatibility and production practice · 05 JavaScript foundations for the browser · 06 Async JavaScript, real-world UI flow and assessment · 07 Scope, template literals, arrow functions and rest/spread · 08 Destructuring, object literals and array iteration · 09 Promises, async/await and working with APIs · 10 Modules, classes and object-oriented patterns · 11 Collections, error handling and ES6 assessment · 12 Core React concepts and hook fundamentals · 13 Custom hooks, styling and accessible UI · 14 Component patterns, rendering and effects · 15 Performance optimisation, forms and validation · 16 Routing, data fetching and error handling · 17 State management and testing strategy · 18 Redux Toolkit, authentication and route guards · 19 Build tools, performance delivery, architecture and security · 20 Deployment, production readiness and capstone. Tracks: 01–06 `HTML, CSS & core JavaScript`; 07–11 `Modern JavaScript (ES6+)`; 12–20 `React`. Copy `topics` lines verbatim from the Senior file.

- [ ] **Step 1:** Write the five files per the brief.
- [ ] **Step 2:** Run `node scripts/format-code-blocks.mjs --write` then `npm run check:content`. Expected: `0 errors`, 5 mid modules counted, all titles/topics matching.
- [ ] **Step 3:** `npm run build`; fetch `/module/101` (200) and `/module/106` (404, not yet written). Expected as stated.
- [ ] **Step 4: Commit** `content: mid-level modules 101-105`. The user skims these before the next batch.

### Task 7: Mid content, modules 106–110

**Files:** Create `src/data/modules/106.md`–`110.md`.

- [ ] **Step 1:** Write per the Task 6 content brief.
- [ ] **Step 2:** `node scripts/format-code-blocks.mjs --write`, `npm run check:content`. Expected: `0 errors`, 10 mid modules.
- [ ] **Step 3:** `npm run build` succeeds.
- [ ] **Step 4: Commit** `content: mid-level modules 106-110`.

### Task 8: Mid content, modules 111–115

**Files:** Create `src/data/modules/111.md`–`115.md`.

- [ ] **Step 1:** Write per the Task 6 content brief.
- [ ] **Step 2:** Format and `npm run check:content`. Expected: `0 errors`, 15 mid modules.
- [ ] **Step 3:** `npm run build` succeeds.
- [ ] **Step 4: Commit** `content: mid-level modules 111-115`.

### Task 9: Mid content, modules 116–120, final verification

**Files:** Create `src/data/modules/116.md`–`120.md`; Modify `README.md`.

- [ ] **Step 1:** Write per the Task 6 content brief.
- [ ] **Step 2:** Format, then `node scripts/check-content.mjs --strict`. Expected: `40 modules (20 senior, 20 mid), 400 questions, 0 errors`.
- [ ] **Step 3:** `npm test`, `npm run build`. Expected: pass.
- [ ] **Step 4:** Browser check on the dev server: switch to Mid on home (20 tiles, stats show 0/200), open `/module/101`, answer one MCQ and submit, confirm grading works, confirm the Senior view is unchanged. Update README (levels, id convention, content check `--strict`).
- [ ] **Step 5: Commit** `content: mid-level modules 116-120, docs`.
