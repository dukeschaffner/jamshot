#!/usr/bin/env node
/**
 * build-in-worktree control script. Run from the main checkout:
 *
 *   npm run wt -- <command> <feature> [flags]
 *
 * Commands (in workflow order):
 *   create <feature> [--base <ref>] [--snapshot] [--skip-install]
 *                                    git worktree + branch wt/<feature>, env overlay, ports, npm install
 *   provision <feature> [--reset]    per-worktree Postgres DB from the branch schema + empty storage mock
 *   start <feature> [--only a,b]     storage mock, API/auth, audio worker, project-ws, UI (detached, logged)
 *   seed <feature> [--force]         live-session demo users/tracks through the real API + audio worker
 *   check <feature>                  isolation checks (config, ports, live probes)
 *   schema <feature>                 clean-DB schema apply, branch migrations, drift report
 *   verify <feature> [--skip a,b]    lint, typecheck, unit, schema, isolation, Playwright + evidence report
 *   evidence <feature>               validate screenshots/videos and write manifest + README skeleton
 *   status <feature>                 service health
 *   stop <feature>                   stop services
 *   cleanup <feature>                stop services, drop DBs, delete storage/tmp, preserve evidence, keep worktree
 *   list                             all worktrees managed by this script
 *
 * See .cursor/skills/build-in-worktree/SKILL.md.
 */
import { parseArgs } from './lib/common.mjs';

const COMMANDS = {
  create: () => import('./commands/create.mjs').then((m) => m.default),
  provision: () => import('./commands/provision.mjs').then((m) => m.default),
  start: () => import('./commands/services.mjs').then((m) => m.start),
  stop: () => import('./commands/services.mjs').then((m) => m.stop),
  status: () => import('./commands/services.mjs').then((m) => m.status),
  seed: () => import('./commands/seed.mjs').then((m) => m.default),
  check: () => import('./commands/check.mjs').then((m) => m.default),
  schema: () => import('./commands/schema.mjs').then((m) => m.default),
  verify: () => import('./commands/verify.mjs').then((m) => m.default),
  evidence: () => import('./commands/evidence.mjs').then((m) => m.default),
  cleanup: () => import('./commands/cleanup.mjs').then((m) => m.default),
  list: () => import('./commands/list.mjs').then((m) => m.default),
};

const [name, ...rest] = process.argv.slice(2);
if (!COMMANDS[name]) {
  console.error(`Usage: npm run wt -- <${Object.keys(COMMANDS).join('|')}> <feature> [flags]`);
  process.exit(1);
}

try {
  const command = await COMMANDS[name]();
  await command(parseArgs(rest));
} catch (err) {
  console.error(`[wt] ${name} failed: ${err.message}`);
  process.exit(1);
}
