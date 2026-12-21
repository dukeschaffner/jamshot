import fs from 'node:fs';
import path from 'node:path';
import { config, loadState, log, saveState, statePaths } from '../lib/common.mjs';
import { assertEphemeralDbName, schemaModule, worktreeConnectionString } from '../lib/database.mjs';

/**
 * Create the worktree's own Postgres database from the branch's docs/database/schema
 * and give it an empty storage-mock bucket. --reset drops and rebuilds both.
 */
export default async function provision({ positional, flags }) {
  const state = loadState(positional[0]);
  assertEphemeralDbName(state.dbName);
  const schema = await schemaModule(state.root);
  const connectionString = worktreeConnectionString(state);
  const schemaDir = path.join(state.root, 'docs/database/schema');

  const unlisted = schema.unlistedSchemaFiles(schemaDir);
  if (unlisted.length) {
    throw new Error(
      `Schema files not in SCHEMA_FILES (scripts/ephemeral-env/schema.mjs): ${unlisted.join(', ')}. Add them in FK-safe order.`
    );
  }

  if (flags.reset) {
    if (state.services && Object.keys(state.services).length) {
      log('Note: services are running; restart them after a reset (`wt stop` then `wt start`).');
    }
    if (await schema.dropDatabase(connectionString)) log(`Dropped ${state.dbName}`);
    fs.rmSync(statePaths(state.root).storageDir, { recursive: true, force: true });
  }

  const created = await schema.ensureDatabase(connectionString);
  if (!created) {
    if (state.provisionedAt && !flags.reset) {
      log(`${state.dbName} already provisioned at ${state.provisionedAt}. Use --reset for a clean slate.`);
      return;
    }
    throw new Error(`${state.dbName} already exists but was not provisioned by this worktree. Re-run with --reset.`);
  }

  log(`Created ${state.dbName}; applying ${path.relative(state.root, schemaDir)}`);
  try {
    await schema.applySchemaFiles(connectionString, { schemaDir, log: (line) => log(line.trim()) });
  } catch (err) {
    await schema.dropDatabase(connectionString).catch(() => {});
    throw new Error(`Schema failed to apply to a clean database: ${err.message}`);
  }

  fs.mkdirSync(statePaths(state.root).storageDir, { recursive: true });
  state.provisionedAt = new Date().toISOString();
  state.seededAt = null;
  saveState(state);
  log(`Provisioned ${state.dbName} and storage bucket ${config.storage.bucket} (${statePaths(state.root).storageDir})`);
  log(`Next: npm run wt -- start ${state.feature}`);
}
