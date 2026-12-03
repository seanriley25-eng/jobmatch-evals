# CLAUDE.md

Eval harness for the Job Match Lab scorer prompt. Plain Node.js (CommonJS, no dependencies, Node 18+ for global `fetch`). No lint, format, build, or typecheck step.

## Commands

- `npm run eval:dry` — offline self-test of the harness using each case's `mock` output. No API key needed. **Use this to verify changes.**
- `npm run eval` — live eval against the Anthropic API. Needs `ANTHROPIC_API_KEY`. Makes ~8 sequential, non-deterministic, billed calls (6 cases + 2 extra stability runs). Only run when the user asks.
- Cheaper live run: `EVAL_MODEL=claude-haiku-4-5-20251001 node eval/run.js` (default model is `claude-sonnet-4-6`).
- There is no single-case flag; `run.js` only parses `--dry-run`.

## Adding a case

- Required fields: `id`, `note`, `expect_band`, `stability`, `posting`, `mock`.
- `id` is snake_case, fit level then topic, like `mid_sdet_java`.
- Each case pins one behavior, and `note` says which.
- Mock `cover_note` is 90 to 120 words.
- Do not edit existing cases when adding a new one.

## Gotchas

- Dry-run only validates the harness and mocks. It does not test the scorer, and it skips the stability runs.
- The prompt in `buildPrompt()` (`eval/run.js`) is duplicated from the Job Match Lab app and must stay in sync with it. Do not edit it unless asked.
- Assert on score bands and orderings only. Never add exact-score assertions.
- Every case's `mock` in `eval/cases.json` must pass the structural checks, since dry-run runs through them.
- If you rename or remove a case id, update `ORDERINGS` in `eval/run.js`. Orderings fail when a referenced score is null.
- CI (`.github/workflows/eval.yml`) always runs the dry-run and runs the live eval on every push and PR when the `ANTHROPIC_API_KEY` secret is set. Never commit keys; the repo has no `.gitignore`.

## Conventions

- Commit messages are sentence-style with no prefix, e.g. "Scope cover-note length checks to viable matches (score >= 25); ...".
