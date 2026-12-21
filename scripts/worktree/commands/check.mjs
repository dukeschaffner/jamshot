import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { withClient } from '../../ephemeral-env/schema.mjs';
import { config, CONTROL_ROOT, isAlive, loadState, log, readEnvFile, statePaths } from '../lib/common.mjs';
import { driftReferenceConnectionString } from '../lib/database.mjs';

const INTERACTIVE_PORTS = [3000, 3002, 5001, 5002, 5003, 5099];

function listenerPids(port) {
  const result = spawnSync('lsof', ['-ti', `tcp:${port}`, '-sTCP:LISTEN'], { encoding: 'utf8' });
  return (result.stdout || '').split('\n').map(Number).filter(Boolean);
}

function processGroup(pid) {
  const result = spawnSync('ps', ['-o', 'pgid=', '-p', String(pid)], { encoding: 'utf8' });
  return Number((result.stdout || '').trim()) || null;
}

/**
 * Prove the worktree stack cannot touch shared dev data: config points at worktree-only
 * resources, its processes own only its ports, and live requests are answered from the worktree DB/storage.
 */
export async function runIsolationChecks(state) {
  const results = [];
  const check = (name, ok, detail = '') => {
    results.push({ check: name, ok, detail });
  };

  const overlay = readEnvFile(path.join(state.root, state.overlayFile));
  const dev = readEnvFile(path.join(CONTROL_ROOT, 'env/.env.dev'));
  const dbFromUrl = decodeURIComponent(new URL(overlay.DB_CONNECTION_STRING).pathname.slice(1));

  check('DB is the worktree database', overlay.DB_NAME === state.dbName && dbFromUrl === state.dbName, dbFromUrl);
  check('DB name is ephemeral-prefixed', state.dbName.startsWith(config.database.namePrefix), state.dbName);
  check('DB differs from dev', dbFromUrl !== decodeURIComponent(new URL(dev.DB_CONNECTION_STRING).pathname.slice(1)));
  check('Storage endpoint is the local mock', overlay.R2_ENDPOINT === `http://127.0.0.1:${state.ports.storage}`, overlay.R2_ENDPOINT);
  check('Storage credentials are not real R2 keys', overlay.R2_ACCESS_KEY_ID !== dev.R2_ACCESS_KEY_ID && overlay.R2_SECRET_ACCESS_KEY !== dev.R2_SECRET_ACCESS_KEY);
  check('Public storage URL is local', overlay.R2_PUBLIC_URL.startsWith(`http://127.0.0.1:${state.ports.storage}/`), overlay.R2_PUBLIC_URL);
  check('Outbound email disabled', !overlay.SMTP_HOST && !overlay.RESEND_API_KEY);
  check('Analytics disabled', !overlay.NEXT_PUBLIC_POSTHOG_TOKEN && !overlay.NEXT_PUBLIC_GA_MEASUREMENT_ID);
  check('NODE_ENV=dev (EventBridge emission skipped)', overlay.NODE_ENV === 'dev');

  const groups = new Set(Object.values(state.services || {}).filter((s) => isAlive(s.pid)).map((s) => s.pid));
  for (const [name, port] of Object.entries(state.ports)) {
    const pids = listenerPids(port);
    if (!pids.length) continue;
    const owned = pids.every((pid) => groups.has(processGroup(pid)) || groups.has(pid));
    check(`Port ${port} (${name}) held by this worktree`, owned, pids.join(','));
  }
  const intruders = INTERACTIVE_PORTS.filter((port) => listenerPids(port).some((pid) => groups.has(processGroup(pid))));
  check('No worktree process on interactive dev ports', intruders.length === 0, intruders.join(','));

  const seedFile = path.join(statePaths(state.root).stateDir, 'seed.json');
  if (state.services?.api && fs.existsSync(seedFile)) {
    const seed = JSON.parse(fs.readFileSync(seedFile, 'utf8'));
    const probe = Object.values(seed.users)[0];
    const response = await fetch(`http://127.0.0.1:${state.ports.api}/api/users/by-username/${probe.username}`);
    check('API serves the worktree DB (seeded user found)', response.status === 200, `HTTP ${response.status}`);

    const reference = driftReferenceConnectionString();
    if (reference) {
      const inDev = await withClient(reference, (client) =>
        client.query('SELECT COUNT(*)::int AS n FROM users WHERE id = $1', [probe.id]).then((r) => r.rows[0].n)
      );
      check('Seeded user absent from dev DB (read-only check)', inDev === 0);
    }

    const track = Object.values(seed.tracks)[0];
    const trackResponse = await fetch(`http://127.0.0.1:${state.ports.api}/api/tracks/${track.id}`);
    const json = trackResponse.ok ? await trackResponse.json() : {};
    const body = (Array.isArray(json) ? json[0] : json) || {};
    const audioUrl = body.combined_audio_url || body.audio_url || '';
    const audio = audioUrl ? await fetch(audioUrl, { headers: { Range: 'bytes=0-1023' } }) : null;
    check(
      'Track audio served by the storage mock',
      audioUrl.startsWith(overlay.R2_PUBLIC_URL) && audio?.ok && /audio\//.test(audio.headers.get('content-type') || ''),
      audioUrl ? `${audioUrl} -> ${audio?.status} ${audio?.headers.get('content-type')}` : `no audio url (HTTP ${trackResponse.status})`
    );
  } else {
    check('Live probes', true, 'skipped (stack not running or not seeded)');
  }

  return results;
}

export default async function checkCommand({ positional }) {
  const state = loadState(positional[0]);
  const results = await runIsolationChecks(state);
  console.table(results);
  const failed = results.filter((r) => !r.ok);
  log(failed.length ? `Isolation: ${failed.length} check(s) FAILED` : 'Isolation: all checks passed');
  if (failed.length) process.exitCode = 1;
}
