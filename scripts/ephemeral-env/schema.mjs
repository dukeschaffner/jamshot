/**
 * Shared helpers for building a database from docs/database/schema/*.sql.
 * Used by apply-schema.mjs (sterio-ephemeral) and scripts/worktree (per-worktree DBs).
 */
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPTS_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(path.join(SCRIPTS_ROOT, 'api/lambda/package.json'));
const { Client } = require('pg');

// FK-safe order. tracks.competition_id is deferred until after competitions.sql.
export const SCHEMA_FILES = [
  'users.sql',
  'landing.sql',
  'feature_flags.sql',
  'release_notes.sql',
  'predefined_groups.sql',
  'auth.sql',
  'teams.sql',
  'camps.sql',
  'tracks.sql',
  'competitions.sql',
  'taxonomies.sql',
  'social.sql',
  'payments.sql',
  'user_bans.sql',
  'video_exports.sql',
  'analytics.sql',
  'projects.sql',
  'project_realtime.sql',
  'notifications.sql',
  'outreach.sql',
  'marketing.sql',
  'plugin_versions.sql',
];

const TRACKS_COMPETITION_FK = `
ALTER TABLE tracks
  ADD CONSTRAINT tracks_competition_id_fkey
  FOREIGN KEY (competition_id) REFERENCES competitions(id) ON DELETE SET NULL;
`;

export function quoteIdent(name) {
  return `"${String(name).replace(/"/g, '""')}"`;
}

export function parseConnection(connectionString) {
  const url = new URL(connectionString);
  const dbName = decodeURIComponent(url.pathname.replace(/^\//, ''));
  if (!dbName) {
    throw new Error('DB_CONNECTION_STRING is missing a database name');
  }
  const maintenance = new URL(connectionString);
  maintenance.pathname = '/postgres';
  return { dbName, maintenanceConnectionString: maintenance.toString() };
}

export function withDatabase(connectionString, dbName) {
  const url = new URL(connectionString);
  url.pathname = `/${encodeURIComponent(dbName)}`;
  return url.toString();
}

function prepareSql(filename, sql) {
  let prepared = sql;
  if (filename === 'tracks.sql') {
    prepared = prepared.replace(
      /competition_id INT REFERENCES competitions\(id\) ON DELETE SET NULL/,
      'competition_id INT'
    );
  }
  return prepared.replace(
    /CREATE\s+(UNIQUE\s+)?INDEX\s+(?!IF\s+NOT\s+EXISTS)/gi,
    (_match, unique) => `CREATE ${unique || ''}INDEX IF NOT EXISTS `
  );
}

/** Schema files present in schemaDir that SCHEMA_FILES does not know how to order. */
export function unlistedSchemaFiles(schemaDir) {
  return fs
    .readdirSync(schemaDir)
    .filter((name) => name.endsWith('.sql') && !SCHEMA_FILES.includes(name));
}

export async function ensureDatabase(connectionString) {
  const { dbName, maintenanceConnectionString } = parseConnection(connectionString);
  const client = new Client({ connectionString: maintenanceConnectionString });
  await client.connect();
  try {
    const existing = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (existing.rowCount > 0) {
      return false;
    }
    await client.query(`CREATE DATABASE ${quoteIdent(dbName)}`);
    return true;
  } finally {
    await client.end();
  }
}

export async function dropDatabase(connectionString) {
  const { dbName, maintenanceConnectionString } = parseConnection(connectionString);
  const client = new Client({ connectionString: maintenanceConnectionString });
  await client.connect();
  try {
    const existing = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (existing.rowCount === 0) {
      return false;
    }
    await client.query(
      'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()',
      [dbName]
    );
    await client.query(`DROP DATABASE ${quoteIdent(dbName)}`);
    return true;
  } finally {
    await client.end();
  }
}

/**
 * Apply every file in SCHEMA_FILES from schemaDir inside one transaction.
 * `skipMissing` is for applying an older commit's schema, which may predate files added since.
 * @param {string} connectionString
 * @param {{ schemaDir: string, skipMissing?: boolean, log?: (line: string) => void }} options
 */
export async function applySchemaFiles(connectionString, { schemaDir, skipMissing = false, log = () => {} }) {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query('CREATE EXTENSION IF NOT EXISTS pgcrypto');

    for (const filename of SCHEMA_FILES) {
      const filePath = path.join(schemaDir, filename);
      if (!fs.existsSync(filePath)) {
        if (skipMissing) continue;
        throw new Error(`Schema file not found: ${filePath}`);
      }
      const sql = prepareSql(filename, fs.readFileSync(filePath, 'utf8'));
      try {
        await client.query(sql);
      } catch (err) {
        throw new Error(`${filename}: ${err.message}`);
      }
      if (filename === 'competitions.sql') {
        await client.query(TRACKS_COMPETITION_FK);
      }
      log(`  ${filename} ok`);
    }

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}

/** Run arbitrary SQL files (e.g. migrations) in order, each in its own transaction. */
export async function applySqlFiles(connectionString, files, { log = () => {} } = {}) {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    for (const filePath of files) {
      await client.query('BEGIN');
      try {
        await client.query(fs.readFileSync(filePath, 'utf8'));
        await client.query('COMMIT');
        log(`  ${path.basename(filePath)} ok`);
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw new Error(`${path.basename(filePath)}: ${err.message}`);
      }
    }
  } finally {
    await client.end();
  }
}

/** Map of "table.column" -> "data_type (nullable)" for the public schema. */
export async function describeColumns(connectionString) {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    const { rows } = await client.query(`
      SELECT c.table_name, c.column_name, c.data_type, c.is_nullable
      FROM information_schema.columns c
      JOIN information_schema.tables t
        ON t.table_schema = c.table_schema AND t.table_name = c.table_name
      WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
    `);
    return new Map(
      rows.map((row) => [
        `${row.table_name}.${row.column_name}`,
        `${row.data_type}${row.is_nullable === 'NO' ? ' not null' : ''}`,
      ])
    );
  } finally {
    await client.end();
  }
}

/** Differences between two describeColumns() maps. */
export function diffColumns(expected, actual) {
  return {
    missing: [...expected.keys()].filter((key) => !actual.has(key)).sort(),
    extra: [...actual.keys()].filter((key) => !expected.has(key)).sort(),
    changed: [...expected]
      .filter(([key, type]) => actual.has(key) && actual.get(key) !== type)
      .map(([key, type]) => `${key}: ${type} -> ${actual.get(key)}`)
      .sort(),
  };
}

export async function withClient(connectionString, fn) {
  const client = new Client({ connectionString });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}
