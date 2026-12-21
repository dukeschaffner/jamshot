#!/usr/bin/env node
/**
 * Apply docs/database/schema/*.sql to the database from the loaded env overlay.
 *
 *   npm run ephemeral:setup
 *   JAMSHOT_ENV=ephemeral node scripts/ephemeral-env/apply-schema.mjs
 */
import path from 'node:path';
import { loadDevEnv, REPO_ROOT } from '@sterio/dev-env';
import { applySchemaFiles, ensureDatabase, parseConnection } from './schema.mjs';

const SCHEMA_DIR = path.join(REPO_ROOT, 'docs/database/schema');

async function main() {
  if (!process.env.JAMSHOT_ENV) {
    process.env.JAMSHOT_ENV = 'ephemeral';
  }

  const loaded = loadDevEnv({ required: true });
  const connectionString = process.env.DB_CONNECTION_STRING;
  if (!connectionString) {
    throw new Error('DB_CONNECTION_STRING is not set after loading env');
  }

  const { dbName } = parseConnection(connectionString);
  const names = loaded.files.map((filePath) => path.relative(REPO_ROOT, filePath));
  console.log(`Applying schema to ${dbName}`);
  console.log(`Env: ${loaded.profile} (${names.join(' → ')})`);

  if (await ensureDatabase(connectionString)) {
    console.log(`Created database ${dbName}`);
  }
  await applySchemaFiles(connectionString, { schemaDir: SCHEMA_DIR, log: console.log });

  console.log(`Schema applied to ${dbName}`);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
