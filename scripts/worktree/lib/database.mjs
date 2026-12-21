import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as controlSchema from '../../ephemeral-env/schema.mjs';
import { capture, config, CONTROL_ROOT, readEnvFile } from './common.mjs';

/**
 * Schema helpers from the worktree when the branch has them (so new schema files and ordering
 * changes on the branch are respected), otherwise from the main checkout.
 */
export async function schemaModule(root) {
  const local = path.join(root, 'scripts/ephemeral-env/schema.mjs');
  if (root && fs.existsSync(local)) {
    return import(pathToFileURL(local).href);
  }
  return controlSchema;
}

export function worktreeConnectionString(state) {
  const overlay = readEnvFile(path.join(state.root, state.overlayFile));
  return overlay.DB_CONNECTION_STRING;
}

export function assertEphemeralDbName(dbName) {
  if (!dbName.startsWith(config.database.namePrefix) || !/ephemeral/i.test(dbName)) {
    throw new Error(`Refusing to touch database "${dbName}" (must start with ${config.database.namePrefix})`);
  }
}

export function scratchConnectionString(state, suffix) {
  const dbName = `${state.dbName}-${suffix}`.slice(0, 63);
  assertEphemeralDbName(dbName);
  return controlSchema.withDatabase(worktreeConnectionString(state), dbName);
}

/** New or modified migration files on the branch relative to its base commit (committed or not). */
export function branchMigrations(state) {
  const dir = 'docs/database/migrations';
  const changed = capture('git', ['diff', '--name-only', '--diff-filter=AM', state.baseSha, '--', dir], { cwd: state.root });
  const untracked = capture('git', ['ls-files', '--others', '--exclude-standard', '--', dir], { cwd: state.root });
  const files = [...new Set([...changed.split('\n'), ...untracked.split('\n')])]
    .filter((file) => file.endsWith('.sql') && path.dirname(file) === dir)
    .map((file) => path.join(state.root, file));
  return files.sort(compareMigrationNames);
}

// Migration names are dd-mm-yy-name.sql; sort chronologically, then by name.
function compareMigrationNames(a, b) {
  const key = (file) => {
    const match = path.basename(file).match(/^(\d{2})-(\d{2})-(\d{2})-/);
    return match ? `${match[3]}${match[2]}${match[1]}` : '999999';
  };
  return key(a).localeCompare(key(b)) || path.basename(a).localeCompare(path.basename(b));
}

/** Extract docs/database/schema at a commit into a temp dir. */
export function schemaDirAtCommit(state, sha) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `wt-schema-${state.feature}-`));
  const listing = capture('git', ['ls-tree', '--name-only', sha, 'docs/database/schema/'], { cwd: state.root });
  for (const file of listing.split('\n').filter((name) => name.endsWith('.sql'))) {
    const contents = capture('git', ['show', `${sha}:${file}`], { cwd: state.root, maxBuffer: 32 * 1024 * 1024 });
    fs.writeFileSync(path.join(dir, path.basename(file)), `${contents}\n`);
  }
  return dir;
}

export function driftReferenceConnectionString() {
  const file = path.join(CONTROL_ROOT, config.database.driftReferenceEnvFile);
  return fs.existsSync(file) ? readEnvFile(file).DB_CONNECTION_STRING : null;
}
