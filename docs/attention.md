- `ui/next.config.mjs` `images.remotePatterns` still includes `127.0.0.1` `/cdn-cgi/local/r2/public/**` (leftover Wrangler local R2 emulator). Ephemeral mode uses a real R2 public hostname that is not in that list.
- Issues live in `docs/issues/`, but `issues-visualizer/server/index.mjs` and `.cursor/skills/jamshot-issues/SKILL.md` still point at `app documentation/issues` (that directory does not exist).
- After marketing pages moved to static UI: tear down Amplify app `sterio-cms`, DNS for `cms.sterio.fm` / `test-cms.sterio.fm`, CMS Neon DB, and related Amplify/SSM secrets (`/jamshot/cms/*`). Not removed automatically by the UI deploy.


- 2026-12-18: `sterio-prod` MCP tool calls time out ("Timed out waiting for connection") even though the server + Neon DB work when run manually via npx; toggle/restart the MCP in Cursor settings (confirmed fix). `psql` and `timeout` not installed locally.
- 2026-12-18: `sterio-prod` MCP only exposes a read-only `query` tool, so prod writes (e.g. manually creating a team) can't be done through it.
- 2026-12-20: IDE browser screenshots can crop emulated desktops to the pane or return no image after a CDP check; scale the viewport and capture separately.
- 2026-12-21: `.cursor/rules/tests.mdc` says to consult `TESTING.md` / `PLAYWRIGHT.md`; neither exists. No unit test runner was configured (build-in-worktree uses `node:test`; Playwright added at repo root).
- 2026-12-21: `docs/database/schema` lagged the dev DB (marketing_*, waitlist→email_list, plugin_versions, competitions.creation_fee_paid/TIMESTAMPTZ, notification_preferences.marketing_email_enabled, tracks.mix_gains) with no migrations. Schema files synced + `migrations/21-12-26-marketing-email-list-plugin-versions.sql`; drift is now 0 (`npm run wt -- schema <feature>`).
- 2026-12-21: `api/lambda/src/routes/landing.js` still uses `waitlist` / `referrer_waitlist_id` / `referred_waitlist_id`, which were renamed to `email_list` / `*_email_list_id` in the DB, so the waitlist signup/confirm routes fail.
- 2026-12-21: `ui` `npm run lint` was broken (`next lint` removed in Next 16; FlatCompat eslint config crashed). Fixed; `ui/src` still has ~81 pre-existing lint errors.
- 2026-12-21: `api/lambda/dev-server.js` SIGTERM/SIGINT handlers call `server.close` but `server` is undefined.
- 2026-12-21: Track page logs a React hydration error (Next dev "Issues" badge) and a failed WebSocket to `localhost:59327` when the plugin isn't running.
