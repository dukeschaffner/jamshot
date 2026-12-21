import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { capture, config, evidencePath, loadState, log, runLogged, saveState, statePaths, worktreeEnv } from '../lib/common.mjs';
import { serviceStatus, startServices } from '../lib/services.mjs';
import { runIsolationChecks } from './check.mjs';
import { buildEvidence } from './evidence.mjs';
import { runSchemaChecks } from './schema.mjs';

const STEPS = ['lint', 'typecheck', 'unit', 'schema', 'startup', 'isolation', 'e2e', 'evidence'];

/** Files changed on the branch vs its base commit, including uncommitted and untracked files. */
function changedFiles(state) {
  const tracked = capture('git', ['diff', '--name-only', '--diff-filter=ACMR', state.baseSha], { cwd: state.root });
  const untracked = capture('git', ['ls-files', '--others', '--exclude-standard'], { cwd: state.root });
  return [...new Set([...tracked.split('\n'), ...untracked.split('\n')])].filter(Boolean).sort();
}

function existedAtBase(state, file) {
  return spawnSync('git', ['cat-file', '-e', `${state.baseSha}:${file}`], { cwd: state.root }).status === 0;
}

/** ESLint problem keys (rule + message) for one source text. */
function eslintProblems(cwd, filename, source) {
  const result = spawnSync('npx', ['eslint', '--format', 'json', '--stdin', '--stdin-filename', filename], {
    cwd,
    input: source,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  let parsed = null;
  try {
    parsed = JSON.parse(result.stdout);
  } catch {
    // handled below
  }
  if (result.status === 2 || !Array.isArray(parsed)) {
    const reason = (result.stderr || result.stdout || '').trim().split('\n').slice(0, 6).join('\n');
    throw new Error(`ESLint could not run in ${cwd} (exit ${result.status}): ${reason}`);
  }
  const report = parsed[0] || { messages: [] };
  return report.messages.map((m) => ({ key: `${m.ruleId || 'parse'}|${m.message}`, severity: m.severity, line: m.line, text: `${m.line}:${m.column} ${m.ruleId || ''} ${m.message}` }));
}

/** New lint errors: problems in the branch version that the base version of the same file did not have. */
function lintCheck(state, check, files) {
  const cwd = path.join(state.root, check.cwd || '.');
  const newErrors = [];
  const preexisting = [];
  for (const file of files) {
    const rel = path.relative(cwd, path.join(state.root, file));
    const head = eslintProblems(cwd, rel, fs.readFileSync(path.join(state.root, file), 'utf8'));
    const baseCounts = new Map();
    if (existedAtBase(state, file)) {
      const baseSource = capture('git', ['show', `${state.baseSha}:${file}`], { cwd: state.root, maxBuffer: 32 * 1024 * 1024 });
      for (const p of eslintProblems(cwd, rel, baseSource)) baseCounts.set(p.key, (baseCounts.get(p.key) || 0) + 1);
    }
    for (const problem of head.filter((p) => p.severity === 2)) {
      const remaining = baseCounts.get(problem.key) || 0;
      if (remaining > 0) {
        baseCounts.set(problem.key, remaining - 1);
        preexisting.push(`${file}:${problem.text}`);
      } else {
        newErrors.push(`${file}:${problem.text}`);
      }
    }
  }
  return {
    ok: newErrors.length === 0,
    detail: `${files.length} file(s); ${newErrors.length} new error(s), ${preexisting.length} pre-existing`,
    newErrors,
    preexisting,
  };
}

function commandCheck(state, check, files) {
  const cwd = path.join(state.root, check.cwd || '.');
  const targets = files.map((file) => path.relative(cwd, path.join(state.root, file)));
  const runs = check.perFile ? targets.map((t) => [t]) : [targets];
  const failures = [];
  for (const args of runs) {
    const result = spawnSync(check.command, [...check.args, ...args], { cwd, encoding: 'utf8', env: worktreeEnv(state) });
    if (result.status !== 0) failures.push(`${args.join(' ')}: ${(result.stderr || result.stdout).trim().split('\n').slice(0, 8).join('\n')}`);
  }
  return { ok: failures.length === 0, detail: `${targets.length} file(s)`, failures };
}

function summarize(results) {
  return results.map((r) => `${r.name}: ${r.skipped ? `skipped (${r.detail})` : r.detail}`).join('; ');
}

function skipped(detail) {
  return { ok: true, skipped: true, detail };
}

async function runStep(name, state, ctx, flags) {
  const changed = ctx.changed;
  switch (name) {
    case 'lint':
    case 'typecheck': {
      const results = config.checks[name].map((check) => {
        const files = changed.filter((file) => check.match.test(file) && fs.existsSync(path.join(state.root, file)));
        if (!files.length) return { name: check.name, ...skipped('no matching changed files') };
        return { name: check.name, ...(name === 'lint' ? lintCheck(state, check, files) : commandCheck(state, check, files)) };
      });
      return { ok: results.every((r) => r.ok), detail: summarize(results), results };
    }
    case 'unit': {
      const results = config.checks.unit.map((check) => {
        const files = capture('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: state.root })
          .split('\n')
          .filter((file) => check.discover.test(file));
        if (!files.length) return { name: check.name, ...skipped('no unit test files in the repo') };
        return { name: check.name, ...commandCheck(state, { ...check, perFile: false }, files) };
      });
      return { ok: results.every((r) => r.ok), detail: summarize(results), results };
    }
    case 'schema': {
      const report = await runSchemaChecks(state);
      const parts = [
        `clean apply ${report.cleanApply?.ok ? 'ok' : 'FAILED'}`,
        `migrations ${report.migrations ? (report.migrations.ok ? `ok (${report.migrations.files.length})` : 'FAILED') : 'n/a'}`,
        report.drift?.missingFromSchemaFiles ? `drift vs ${report.drift.reference}: ${report.drift.missingFromSchemaFiles.length} missing column(s)` : null,
      ];
      return { ...report, detail: parts.filter(Boolean).join('; ') };
    }
    case 'startup': {
      if (!state.provisionedAt) return { ok: false, detail: 'database not provisioned' };
      if (!Object.keys(state.services || {}).length) await startServices(state);
      const rows = await serviceStatus(state);
      const down = rows.filter((row) => !row.alive || /^(down|E)/.test(row.health));
      return { ok: down.length === 0, detail: down.length ? `not healthy: ${down.map((r) => r.service).join(', ')}` : 'all services healthy', services: rows };
    }
    case 'isolation': {
      const results = await runIsolationChecks(state);
      return { ok: results.every((r) => r.ok), failed: results.filter((r) => !r.ok) };
    }
    case 'e2e': {
      if (!state.seededAt) return { ok: false, detail: 'stack is not seeded (npm run wt -- seed <feature>)' };
      const extra = flags['e2e-args'] ? String(flags['e2e-args']).split(' ').filter(Boolean) : [];
      if (!extra.length) {
        const dir = evidencePath(state.root, state.feature);
        for (const sub of ['.records', 'videos', 'screenshots']) fs.rmSync(path.join(dir, sub), { recursive: true, force: true });
      }
      const logFile = path.join(statePaths(state.root).logsDir, 'playwright.log');
      const { code, durationMs } = await runLogged(config.checks.e2e.command, [...config.checks.e2e.args, ...extra], {
        cwd: state.root,
        env: worktreeEnv(state, { FORCE_COLOR: '0' }),
        logFile,
      });
      const summary = fs.readFileSync(logFile, 'utf8').split('\n').filter((l) => /\d+ (passed|failed|flaky|skipped)|✘|^\s+\d+\) /.test(l));
      return { ok: code === 0, detail: `exit ${code} in ${Math.round(durationMs / 1000)}s; log ${path.relative(state.root, logFile)}`, summary: summary.slice(0, 30) };
    }
    case 'evidence': {
      const manifest = buildEvidence(state);
      return { ok: manifest.issues.length === 0, detail: `${manifest.evidenceDir}/manifest.json`, issues: manifest.issues };
    }
    default:
      throw new Error(`Unknown step ${name}`);
  }
}

export default async function verify({ positional, flags }) {
  const state = loadState(positional[0]);
  const skip = new Set(String(flags.skip || '').split(',').filter(Boolean));
  const only = flags.only ? new Set(String(flags.only).split(',')) : null;
  const ctx = { changed: changedFiles(state) };
  log(`${ctx.changed.length} changed file(s) vs base ${state.baseSha.slice(0, 8)}`);

  const report = { feature: state.feature, startedAt: new Date().toISOString(), changedFiles: ctx.changed, steps: {} };
  for (const step of STEPS) {
    if (skip.has(step) || (only && !only.has(step))) {
      report.steps[step] = skipped('skipped by flag');
      continue;
    }
    log(`→ ${step}`);
    try {
      report.steps[step] = await runStep(step, state, ctx, flags);
    } catch (err) {
      report.steps[step] = { ok: false, detail: err.message };
    }
    const result = report.steps[step];
    log(`  ${result.ok ? (result.skipped ? 'skipped' : 'ok') : 'FAILED'}${result.detail ? ` — ${result.detail}` : ''}`);
  }

  report.ok = Object.values(report.steps).every((s) => s.ok);
  report.skippedByFlag = STEPS.filter((step) => skip.has(step) || (only && !only.has(step)));
  report.finishedAt = new Date().toISOString();
  const file = path.join(statePaths(state.root).stateDir, 'reports', 'verify.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(report, null, 2)}\n`);
  state.lastVerify = {
    at: report.finishedAt,
    ok: report.ok,
    skippedSteps: report.skippedByFlag,
    report: path.relative(state.root, file),
  };
  saveState(state);

  console.table(Object.entries(report.steps).map(([step, r]) => ({ step, result: r.skipped ? 'skipped' : r.ok ? 'ok' : 'FAILED', detail: r.detail || '' })));
  log(report.ok ? `Verify passed. Report: ${file}` : `Verify FAILED. Details: ${file}`);
  if (!report.ok) process.exitCode = 1;
}
