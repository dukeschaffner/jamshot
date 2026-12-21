---
name: build-in-worktree
description: Build a feature in an isolated git worktree with its own Postgres database, mock file storage, ports and seeded demo data; verify it (lint, syntax, unit, schema/migrations, startup, isolation, Playwright) and capture screenshot + video evidence in docs/evidence/<feature>/. Use when asked to build/implement a feature "in a worktree", autonomously, or with evidence.
---

# Build in worktree

You build the feature in `../jamshot-worktrees/<feature>` on branch `wt/<feature>`, against a stack nobody else uses, and you are responsible for proving it works. All deterministic work is done by `scripts/worktree/` (config: `scripts/worktree/config.mjs`).

## Ground rules

- Run every `npm run wt -- …` command **from the main checkout**. Edit code **only inside the worktree path**.
- The worktree stack is isolated: DB `sterio-ephemeral-wt-<feature>` (local Postgres), an S3-compatible storage mock on `127.0.0.1` (no Cloudflare R2), its own port block (6000+; never 3000/5001-5003/5099), email/analytics/Stripe webhooks off. Never point anything at `jamshot`, `sterio-dev` or `sterio-ephemeral`. The only access to `jamshot` is the read-only drift/isolation queries the scripts make.
- Commit to `wt/<feature>` as you go. Never push, merge, or delete the worktree or branch.
- Never weaken assertions, add sleeps, or skip tests to get green. Fix the cause or report it.

## Workflow

Copy this checklist and keep it updated:

```
- [ ] 1. Acceptance criteria written down
- [ ] 2. npm run wt -- create <feature>
- [ ] 3. npm run wt -- provision <feature>
- [ ] 4. npm run wt -- start <feature>
- [ ] 5. npm run wt -- seed <feature>
- [ ] 6. npm run wt -- check <feature>   (isolation: all ok)
- [ ] 7. Implement in the worktree; commit
- [ ] 8. Tests that earn their place (unit / integration / Playwright)
- [ ] 9. Evidence: @evidence Playwright workflows + README summary
- [ ] 10. npm run wt -- verify <feature>   (all ok; failures from my changes fixed)
- [ ] 11. npm run wt -- cleanup <feature>
- [ ] 12. Completion report
```

1. **Acceptance criteria.** Turn the request into concrete, observable criteria. They drive the tests and the recordings. If a criterion is ambiguous enough to change correctness, ask.
2. **Create.** `npm run wt -- create <feature>` branches from `HEAD`. Use `--base <ref>` for another base, or `--snapshot` to start from the main checkout's current *uncommitted* working tree (ask the user if unsure which they want). It copies `env/.env.dev`, writes the overlay `env/.env.worktree`, allocates ports and runs `npm install` (~30s).
3. **Provision.** Builds the DB from the branch's `docs/database/schema/*.sql`. `--reset` rebuilds DB + storage from scratch (stop services first).
4. **Start.** Starts storage mock, API (+ Better Auth), audio worker, project-ws, Next UI, each detached and logged to `<worktree>/.wt/logs/<service>.log`. `--only api,ui` starts just those. The UI hot-reloads; after backend changes run `stop` then `start`.
5. **Seed.** Seeds the live-session demo (`docs/todo/plans/live-session`): 8 artists + `wt_listener` (password `WorktreeSeed1!`), a 10-track loop collab tree (Sunset guitar → Pocket drums → … up to layer 3, plus Airwaves), follows and likes. Audio is synthesised from the demo's layers, uploaded through the real API and processed by the real audio worker (~2-3 min). Users/tracks are in `<worktree>/.wt/seed.json`.
6. **Isolation check.** Must be all `ok` before you test anything.
7. **Implement** following the repo rules (`.cursor/rules/*.mdc`, `docs/app-notes.txt`). New functionality goes in new files. Schema changes: edit `docs/database/schema/*.sql` **and** add `docs/database/migrations/dd-mm-yy-<name>.sql`; new schema files must be added (FK-safe) to `SCHEMA_FILES` in `scripts/ephemeral-env/schema.mjs`. Then `provision --reset`, `start`, `seed`.
8. **Tests.** Read `.cursor/rules/tests.mdc`, `unit-tests.mdc`, `playwright-tests.mdc` first. Write only tests that would catch a realistic defect in *this* feature:
   - Unit/integration: `node:test` files named `*.test.mjs` beside the code under `api/lambda`, `functions/lambda`, `packages` or `scripts` (auto-discovered by verify). No new test framework.
   - Playwright: `tests/e2e/*.spec.mjs` importing `{ test, expect, loginThroughUi }` from `./support/fixtures.mjs`. Fixtures: `seed` (seeded data), `createUser()` (fresh verified account per test, so tests are independent and parallel-safe), `evidence.shot(page, name)`. Use the real backend; mock only third parties. See `tests/e2e/track-like.spec.mjs` for the pattern.
   - Run focused while iterating: `cd <worktree> && npx playwright test tests/e2e/<file> --project=desktop`.
9. **Evidence** (`<worktree>/docs/evidence/<feature>/`, gitignored):
   - Tag a test `@evidence` to record video (desktop 1440×900); add `@mobile` to also run/record at Pixel 7 size. Videos land in `videos/<scenario>--<viewport>.webm`, `evidence.shot()` screenshots in `screenshots/<scenario>/`.
   - Record at least one complete happy-path workflow for a significant user-facing feature, plus alternative or error workflows only when they demonstrate meaningful behaviour. Do not tag every test. Real interactions only: navigation, input, state changes and the resulting UI, including the transitions you care about.
   - Every `@evidence` test must push a `workflow` annotation describing what the recording demonstrates (the README is generated from it).
   - Use seeded or `createUser()` accounts only, so no real credentials, personal data or env values appear on screen.
   - Write the `## Summary` section of the evidence `README.md` (criteria → which recording shows it). `npm run wt -- evidence <feature>` regenerates only the marked recordings section, writes `manifest.json`, and fails on unplayable/short/low-res videos, failed runs, missing workflow descriptions, or no video at all.
10. **Verify.** `npm run wt -- verify <feature>` runs, in order: lint (ESLint on changed `ui/src` files, failing only on errors your branch introduced), syntax check of changed backend/scripts/tests files, unit tests, schema (clean-DB apply + branch migrations applied to the base schema must equal the branch schema + drift report), startup health, isolation, the full Playwright suite (clears and re-records evidence), evidence validation. Report: `<worktree>/.wt/reports/verify.json`. Use `--only`/`--skip <steps>` while iterating and `--e2e-args "<playwright args>"` for focused runs (does not clear evidence); finish with a full run. Fix every failure caused by your changes. For pre-existing failures, confirm they also fail on the base, leave them, and report them.
11. **Cleanup.** Stops services, drops the worktree DB and scratch DBs, deletes storage-mock data and temp files, copies evidence to the main checkout's `docs/evidence/<feature>/`, keeps the worktree and branch, and writes `.wt/reports/completion.json`. Only remove a worktree (`cleanup <feature> --remove`) when the user asks after review.
12. **Completion report** to the user:
    - Worktree path, branch, commits (and any uncommitted changes)
    - What was built vs each acceptance criterion
    - Verify results per step; which behaviours tests cover and at which level; what is untested and why
    - Evidence: README path, every video and screenshot path (worktree and preserved copy)
    - Isolation result, pre-existing issues found (e.g. schema drift touching your tables, existing lint errors, console errors in the evidence manifest)

## Commands

| Command | Effect |
|---|---|
| `create <f> [--base ref \| --snapshot]` | worktree + branch, env overlay, ports, npm install |
| `provision <f> [--reset]` | DB from branch schema, empty storage |
| `start <f> [--only a,b]` / `stop <f>` / `status <f>` | stack lifecycle and health |
| `seed <f>` | demo users/tracks via real API + worker |
| `check <f>` | isolation checks |
| `schema <f>` | schema/migration verification + drift report |
| `verify <f> [--only/--skip steps] [--e2e-args "..."]` | full verification + report |
| `evidence <f>` | validate evidence, write manifest + README section |
| `cleanup <f> [--remove]` | teardown, preserve evidence, keep worktree |
| `list` | all worktrees, ports, state |

## Troubleshooting

- Service won't start: `start` prints the log tail. Full logs are in `<worktree>/.wt/logs/`. Stale processes on the worktree ports are killed by `stop`.
- Seed stuck on a track: the audio worker (`audio.log`) needs `ffmpeg` on PATH.
- Logged-in state leaks between worktrees in a normal browser because cookies are per-host, not per-port. Playwright contexts are isolated, so tests are unaffected.
- Schema drift: `docs/database/schema` lags the dev DB (see `.wt/reports/schema.json`). If your feature touches a drifting table, call it out; do not silently "fix" unrelated drift.
- The Next.js dev "Issues" badge and console errors are recorded per scenario in `manifest.json`. Mention new ones your feature causes.
