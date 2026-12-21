import fs from 'node:fs';
import path from 'node:path';
import { capture, config, CONTROL_ROOT, evidencePath, loadState, log, run, saveState, statePaths } from '../lib/common.mjs';
import { assertEphemeralDbName, schemaModule, scratchConnectionString, worktreeConnectionString } from '../lib/database.mjs';
import { stopServices } from '../lib/services.mjs';

/**
 * Tear down everything the worktree started, keep what a reviewer needs:
 * stops services, drops the worktree DB (+ scratch DBs), deletes storage-mock data and temp files,
 * copies evidence into the main checkout, and leaves the worktree and branch in place for review.
 * --remove additionally deletes the worktree directory (never the branch); only do this after review.
 */
export default async function cleanup({ positional, flags }) {
  const state = loadState(positional[0]);
  const paths = statePaths(state.root);

  await stopServices(state);

  assertEphemeralDbName(state.dbName);
  const schema = await schemaModule(state.root);
  for (const connectionString of [
    worktreeConnectionString(state),
    scratchConnectionString(state, 'schema-check'),
    scratchConnectionString(state, 'migrate-check'),
  ]) {
    if (await schema.dropDatabase(connectionString)) log(`Dropped ${new URL(connectionString).pathname.slice(1)}`);
  }

  for (const dir of [paths.storageDir, paths.tmpDir, path.join(paths.stateDir, 'test-results')]) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
  log('Removed storage-mock data, temp files and Playwright test-results (logs and reports kept in .wt/)');

  const evidence = evidencePath(state.root, state.feature);
  const preserved = path.join(CONTROL_ROOT, config.evidenceDir, state.feature);
  if (fs.existsSync(evidence) && fs.readdirSync(evidence).length) {
    fs.rmSync(preserved, { recursive: true, force: true });
    fs.mkdirSync(path.dirname(preserved), { recursive: true });
    fs.cpSync(evidence, preserved, { recursive: true });
    log(`Evidence preserved at ${preserved} (and still in the worktree)`);
  } else {
    log('No evidence to preserve');
  }

  const dirty = capture('git', ['status', '--porcelain'], { cwd: state.root }).split('\n').filter(Boolean);
  const commits = capture('git', ['log', '--oneline', `${state.baseSha}..HEAD`], { cwd: state.root }).split('\n').filter(Boolean);

  state.provisionedAt = null;
  state.seededAt = null;
  state.cleanedUpAt = new Date().toISOString();
  saveState(state);

  const completion = {
    feature: state.feature,
    worktree: state.root,
    branch: state.branch,
    baseSha: state.baseSha,
    commitsOnBranch: commits,
    uncommittedChanges: dirty,
    lastVerify: state.lastVerify || null,
    evidence: { worktree: path.relative(state.root, evidence), preserved },
    cleanedUpAt: state.cleanedUpAt,
  };
  fs.mkdirSync(path.join(paths.stateDir, 'reports'), { recursive: true });
  fs.writeFileSync(path.join(paths.stateDir, 'reports', 'completion.json'), `${JSON.stringify(completion, null, 2)}\n`);

  if (flags.remove) {
    run('git', ['worktree', 'remove', ...(flags.force ? ['--force'] : []), state.root], { cwd: CONTROL_ROOT });
    log(`Removed worktree ${state.root} (branch ${state.branch} kept)`);
    return;
  }

  log(`Worktree kept for review: ${state.root}`);
  log(`Branch ${state.branch}: ${commits.length} commit(s) on top of ${state.baseSha.slice(0, 8)}, ${dirty.length} uncommitted change(s)`);
  const v = state.lastVerify;
  const partial = v?.skippedSteps?.length ? ` (PARTIAL: skipped ${v.skippedSteps.join(', ')})` : '';
  log(`Last verify: ${v ? `${v.ok ? 'passed' : 'FAILED'}${partial} at ${v.at}` : 'never run'}`);
  log(`Restart later with: npm run wt -- provision ${state.feature} && npm run wt -- start ${state.feature}`);
}
