import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {
  config,
  CONTROL_ROOT,
  isAlive,
  killGroup,
  log,
  saveState,
  sleep,
  statePaths,
  tailFile,
  waitForHttp,
  worktreeEnv,
} from './common.mjs';

function serviceContext(state) {
  return { ports: state.ports, stateDir: statePaths(state.root).stateDir, storage: state.storage, root: state.root };
}

function selectServices(only) {
  if (!only) return config.services;
  const names = String(only).split(',').map((name) => name.trim());
  const unknown = names.filter((name) => !config.services.some((service) => service.name === name));
  if (unknown.length) throw new Error(`Unknown service(s): ${unknown.join(', ')}`);
  return config.services.filter((service) => names.includes(service.name));
}

export async function startServices(state, { only } = {}) {
  const ctx = serviceContext(state);
  const { logsDir } = statePaths(state.root);
  fs.mkdirSync(logsDir, { recursive: true });
  state.services ||= {};

  for (const service of selectServices(only)) {
    const existing = state.services[service.name];
    if (existing && isAlive(existing.pid)) {
      log(`${service.name} already running (pid ${existing.pid})`);
      continue;
    }

    const cwd = path.join(service.controlPlane ? CONTROL_ROOT : state.root, service.cwd);
    const logFile = path.join(logsDir, `${service.name}.log`);
    const out = fs.openSync(logFile, 'a');
    fs.appendFileSync(logFile, `\n===== ${new Date().toISOString()} start ${service.name} =====\n`);
    const child = spawn(service.command, service.args(ctx), {
      cwd,
      env: worktreeEnv(state),
      detached: true,
      stdio: ['ignore', out, out],
    });
    fs.closeSync(out);
    child.unref();
    state.services[service.name] = { pid: child.pid, logFile: path.relative(state.root, logFile), startedAt: new Date().toISOString() };
    saveState(state);
    log(`Started ${service.name} (pid ${child.pid}) → ${path.relative(state.root, logFile)}`);

    try {
      if (service.health) {
        const url = service.health(ctx);
        await waitForHttp(url, {
          timeoutMs: service.healthTimeoutMs || 60_000,
          isAliveCheck: () => isAlive(child.pid),
        });
        log(`${service.name} healthy at ${url}`);
      } else {
        await sleep(2000);
        if (!isAlive(child.pid)) throw new Error('exited during startup');
      }
    } catch (err) {
      log(`${service.name} failed to start: ${err.message}\n--- last log lines (${logFile}) ---\n${tailFile(logFile)}`);
      await stopServices(state);
      throw new Error(`Service ${service.name} failed to start`);
    }
  }
}

/** PIDs listening on any of this worktree's ports (catches orphans whose group leader already exited). */
function listenersOnPorts(ports) {
  const pids = new Set();
  for (const port of Object.values(ports)) {
    const result = spawnSync('lsof', ['-ti', `tcp:${port}`, '-sTCP:LISTEN'], { encoding: 'utf8' });
    for (const pid of (result.stdout || '').split('\n').map(Number).filter(Boolean)) pids.add(pid);
  }
  return [...pids];
}

export async function stopServices(state) {
  const entries = Object.entries(state.services || {}).reverse();
  for (const [name, info] of entries) {
    if (await killGroup(info.pid)) log(`Stopped ${name} (pid ${info.pid})`);
  }
  for (const pid of listenersOnPorts(state.ports)) {
    if (pid === process.pid) continue;
    await killGroup(pid);
    log(`Stopped leftover listener pid ${pid} on a worktree port`);
  }
  state.services = {};
  saveState(state);
}

export async function serviceStatus(state) {
  const ctx = serviceContext(state);
  const rows = [];
  for (const service of config.services) {
    const info = state.services?.[service.name];
    let health = 'n/a';
    if (service.health) {
      try {
        const response = await fetch(service.health(ctx), { signal: AbortSignal.timeout(5000) });
        health = `HTTP ${response.status}`;
      } catch (err) {
        health = err.cause?.code || 'down';
      }
    }
    rows.push({ service: service.name, pid: info?.pid ?? null, alive: isAlive(info?.pid), health });
  }
  return rows;
}
