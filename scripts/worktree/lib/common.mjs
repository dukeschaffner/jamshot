import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import dotenv from 'dotenv';
import config, { CONTROL_ROOT } from '../config.mjs';

export { config, CONTROL_ROOT };

export function slugify(feature) {
  const slug = String(feature || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  if (!slug) {
    throw new Error('A feature name is required (letters/numbers), e.g. `npm run wt -- create loop-queue`');
  }
  return slug;
}

export function worktreePath(feature) {
  return path.join(config.worktreeRoot, slugify(feature));
}

export function statePaths(root) {
  const stateDir = path.join(root, config.stateDir);
  return {
    stateDir,
    stateFile: path.join(stateDir, 'state.json'),
    logsDir: path.join(stateDir, 'logs'),
    storageDir: path.join(stateDir, 'storage'),
    tmpDir: path.join(stateDir, 'tmp'),
  };
}

export function evidencePath(root, feature) {
  return path.join(root, config.evidenceDir, slugify(feature));
}

export function loadState(feature) {
  const root = worktreePath(feature);
  const { stateFile } = statePaths(root);
  if (!fs.existsSync(stateFile)) {
    throw new Error(`No worktree state for "${feature}" at ${stateFile}. Run \`npm run wt -- create ${feature}\` first.`);
  }
  return JSON.parse(fs.readFileSync(stateFile, 'utf8'));
}

export function saveState(state) {
  const { stateDir, stateFile } = statePaths(state.root);
  fs.mkdirSync(stateDir, { recursive: true });
  fs.writeFileSync(stateFile, `${JSON.stringify(state, null, 2)}\n`);
}

/** All state files across worktrees (used for port/slot allocation). */
export function allStates() {
  if (!fs.existsSync(config.worktreeRoot)) return [];
  return fs
    .readdirSync(config.worktreeRoot)
    .map((name) => statePaths(path.join(config.worktreeRoot, name)).stateFile)
    .filter((file) => fs.existsSync(file))
    .map((file) => JSON.parse(fs.readFileSync(file, 'utf8')));
}

export function portsForSlot(slot) {
  const base = config.ports.base + slot * config.ports.slotSize;
  return Object.fromEntries(
    Object.entries(config.ports.offsets).map(([name, offset]) => [name, base + offset])
  );
}

export function isPortFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => server.close(() => resolve(true)));
    server.listen(port, '127.0.0.1');
  });
}

export async function allocateSlot() {
  const taken = new Set(allStates().map((state) => state.slot));
  for (let slot = 1; slot < config.ports.maxSlots; slot++) {
    if (taken.has(slot)) continue;
    const free = await Promise.all(Object.values(portsForSlot(slot)).map(isPortFree));
    if (free.every(Boolean)) return slot;
  }
  throw new Error('No free port slot. Clean up old worktrees with `npm run wt -- cleanup <feature>`.');
}

/** Run a command synchronously, streaming output. Throws on non-zero exit. */
export function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} exited with ${result.status ?? result.signal}`);
  }
  return result;
}

/** Run a command synchronously and return trimmed stdout. Throws on non-zero exit. */
export function capture(command, args, options = {}) {
  const result = spawnSync(command, args, { encoding: 'utf8', ...options });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed: ${(result.stderr || result.stdout || '').trim()}`);
  }
  return result.stdout.trim();
}

/** Run a command, capturing combined output into a log file. Resolves with { code, durationMs }. */
export function runLogged(command, args, { cwd, env, logFile }) {
  return new Promise((resolve) => {
    const started = Date.now();
    fs.mkdirSync(path.dirname(logFile), { recursive: true });
    const out = fs.openSync(logFile, 'w');
    const child = spawn(command, args, { cwd, env, stdio: ['ignore', out, out] });
    child.on('close', (code) => {
      fs.closeSync(out);
      resolve({ code, durationMs: Date.now() - started });
    });
    child.on('error', (err) => {
      fs.appendFileSync(logFile, `\n${err.stack || err}\n`);
    });
  });
}

export function isAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/** Kill a detached process group (services are spawned with detached: true). */
export async function killGroup(pid, { timeoutMs = 10_000 } = {}) {
  if (!isAlive(pid)) return false;
  const signalGroup = (signal) => {
    try {
      process.kill(-pid, signal);
    } catch {
      try {
        process.kill(pid, signal);
      } catch {
        // already gone
      }
    }
  };
  signalGroup('SIGTERM');
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!isAlive(pid)) return true;
    await sleep(200);
  }
  signalGroup('SIGKILL');
  return true;
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Poll url until it answers with status < 500. */
export async function waitForHttp(url, { timeoutMs = 60_000, isAliveCheck } = {}) {
  const deadline = Date.now() + timeoutMs;
  let lastError = 'no response';
  while (Date.now() < deadline) {
    if (isAliveCheck && !isAliveCheck()) {
      throw new Error(`process exited before ${url} became healthy`);
    }
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (response.status < 500) return response.status;
      lastError = `HTTP ${response.status}`;
    } catch (err) {
      lastError = err.cause?.code || err.message;
    }
    await sleep(500);
  }
  throw new Error(`${url} not healthy after ${Math.round(timeoutMs / 1000)}s (${lastError})`);
}

export function tailFile(file, lines = 40) {
  if (!fs.existsSync(file)) return '';
  return fs.readFileSync(file, 'utf8').split('\n').slice(-lines).join('\n');
}

/** Environment for any process that should run against the worktree stack. */
export function worktreeEnv(state, extra = {}) {
  const env = { ...process.env, JAMSHOT_ENV: config.envProfile, ...extra };
  delete env.JAMSHOT_ENV_FILE;
  delete env.DOTENV_PATH;
  return env;
}

export function readEnvFile(file) {
  return dotenv.parse(fs.readFileSync(file));
}

export function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const [key, inline] = arg.slice(2).split('=');
      if (inline !== undefined) flags[key] = inline;
      else if (argv[i + 1] && !argv[i + 1].startsWith('--')) flags[key] = argv[++i];
      else flags[key] = true;
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

export function log(message) {
  process.stdout.write(`[wt] ${message}\n`);
}
