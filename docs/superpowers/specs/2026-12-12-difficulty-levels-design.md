# Difficulty levels (Mid and Senior) — design

## Intent
Learners can practise at Mid or Senior level. The 200 existing questions become the Senior level; a new batch of 200 mid-level questions covers the same 20 modules. Both levels are always open (no unlock); the learner picks.

## Goals
- Level switch on the home page; choice remembered.
- Mid has its own questions, progress, scores, grading and chat, independent of Senior.
- Existing Senior progress, URLs and saved chats keep working untouched.

## Non-goals / anti-goals
- No unlocking, graduation or cross-level scoring.
- No database migration and no change to existing Senior ids.
- No third level (design should not forbid one later).

## Approaches considered
- **A (chosen): Mid modules use ids 101–120.** Same code paths, no schema change.
- B: real `level` field in URLs and DB keys. Cleaner model, but needs a migration and touches every API route and storage key. Rejected for risk.
- C: separate app copies. Rejected (upkeep).
Cost of A: the id range carries meaning. Mitigation: one helper `levelOf(id)` in `src/lib/levels.ts`; nothing else inspects the number.

## Design
- **Content:** `src/data/modules/101.md`–`120.md`, frontmatter `id: 101`, same `title`/`track`/`topics` as module N, plus `level: mid`. Existing files get no change (missing `level` means senior, derived from id). 10 questions each, same six types and tag format. Question ids come out as `m101q01`.
- **`levels.ts`:** `levelOf(id) -> 'mid'|'senior'`, `displayNumber(id)` (101 -> 1), `LEVELS` with labels.
- **Pages:** `/module/101` works as-is. Module header shows a level chip and "Module N"; prev/next links stay inside the level. 404 for ids outside 1–20 and 101–120.
- **Home:** Mid | Senior segmented switch at the top; filters the module map, overall score and "continue" button to that level. Stored in `localStorage` (`sdq_level`), overridable by `?level=mid`. Default is Senior so existing users see no change.
- **Progress/DB/API:** unchanged; they already key on module id and question id. Per-level totals are computed by filtering module ids on the client.
- **Grading and chat prompts:** the system prompt takes the level. Senior text stays as today. Mid text asks for fundamentals, correct reasoning and working code, and does not penalise missing senior-level depth (trade-offs, edge cases) unless the question asks for it. The follow-up chat prompt gets the same line.
- **Validation:** `check:content` expects ids 1–20 and 101–120, 10 questions each, and that each Mid file's title and topics match its Senior counterpart.
- **Tests:** `levelOf`/`displayNumber`; `parseModule` reads the level; prompt differs by level; content check passes.
- **Mid question content:** written module by module (about 20 files), same difficulty-agnostic topics, mid depth: core concepts, common patterns, typical pitfalls, small snippets. You review each module before it goes live. Optionally run `compare:graders` after, since reference answers drive grades.

## Left to the builder
Exact UI styling of the switch and chip (follow the current design system), wording of the Mid grader prompt.

## Order of work
1. `levels.ts`, loader, routes, validation, tests (works with zero Mid content).
2. Home switch, module header chip, prompts.
3. Mid content, in batches of a few modules, validated as each lands.
