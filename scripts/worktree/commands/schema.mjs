import fs from 'node:fs';
import path from 'node:path';
import { loadState, log, statePaths } from '../lib/common.mjs';
import {
  branchMigrations,
  driftReferenceConnectionString,
  schemaDirAtCommit,
  schemaModule,
  scratchConnectionString,
} from '../lib/database.mjs';

/**
 * Verify database changes against clean databases (never the worktree's working DB):
 *  1. The branch's docs/database/schema applies to an empty database.
 *  2. Migrations added on the branch apply on top of the base commit's schema and produce the same
 *     columns as the branch's schema files (catches schema/migration disagreement).
 *  3. Informational drift report: branch schema vs the dev reference DB (read-only).
 */
export async function runSchemaChecks(state) {
  const schema = await schemaModule(state.root);
  const report = { cleanApply: null, migrations: null, drift: null, ok: true };
  const branchSchemaDir = path.join(state.root, 'docs/database/schema');
  const cleanDb = scratchConnectionString(state, 'schema-check');
  const migrateDb = scratchConnectionString(state, 'migrate-check');

  try {
    await schema.dropDatabase(cleanDb);
    await schema.ensureDatabase(cleanDb);
    try {
      await schema.applySchemaFiles(cleanDb, { schemaDir: branchSchemaDir });
      report.cleanApply = { ok: true };
      log('Schema: branch schema applies to a clean database');
    } catch (err) {
      report.cleanApply = { ok: false, error: err.message };
      report.ok = false;
      log(`Schema: FAILED to apply to a clean database: ${err.message}`);
      return report;
    }
    const branchColumns = await schema.describeColumns(cleanDb);

    const migrations = branchMigrations(state);
    if (migrations.length === 0) {
      report.migrations = { ok: true, files: [], note: 'No migrations added or changed on this branch' };
      log('Schema: no branch migrations to verify');
    } else {
      const baseDir = schemaDirAtCommit(state, state.baseSha);
      try {
        await schema.dropDatabase(migrateDb);
        await schema.ensureDatabase(migrateDb);
        await schema.applySchemaFiles(migrateDb, { schemaDir: baseDir, skipMissing: true });
        await schema.applySqlFiles(migrateDb, migrations);
        const migratedColumns = await schema.describeColumns(migrateDb);
        const diff = schema.diffColumns(branchColumns, migratedColumns);
        const matches = !diff.missing.length && !diff.extra.length && !diff.changed.length;
        report.migrations = { ok: matches, files: migrations.map((f) => path.basename(f)), diff };
        if (!matches) report.ok = false;
        log(
          matches
            ? `Schema: ${migrations.length} migration(s) apply to the base schema and match the branch schema`
            : `Schema: migrations do not reproduce the branch schema: ${JSON.stringify(diff)}`
        );
      } catch (err) {
        report.migrations = { ok: false, files: migrations.map((f) => path.basename(f)), error: err.message };
        report.ok = false;
        log(`Schema: migration failed on the base schema: ${err.message}`);
      } finally {
        fs.rmSync(baseDir, { recursive: true, force: true });
      }
    }

    const reference = driftReferenceConnectionString();
    if (reference) {
      try {
        const referenceColumns = await schema.describeColumns(reference);
        const diff = schema.diffColumns(referenceColumns, branchColumns);
        report.drift = {
          reference: new URL(reference).pathname.slice(1),
          missingFromSchemaFiles: diff.missing,
          notInReference: diff.extra,
          typeDifferences: diff.changed,
        };
        log(
          `Schema drift vs ${report.drift.reference} (informational): ${diff.missing.length} column(s) only in the reference DB, ${diff.extra.length} only in schema files, ${diff.changed.length} type difference(s)`
        );
      } catch (err) {
        report.drift = { error: err.message };
      }
    }
  } finally {
    await schema.dropDatabase(cleanDb).catch(() => {});
    await schema.dropDatabase(migrateDb).catch(() => {});
  }

  return report;
}

export default async function schemaCommand({ positional }) {
  const state = loadState(positional[0]);
  const report = await runSchemaChecks(state);
  const file = path.join(statePaths(state.root).stateDir, 'reports', 'schema.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  log(`Report: ${file}`);
  if (!report.ok) process.exitCode = 1;
}
