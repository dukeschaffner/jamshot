import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { hashPassword } from 'better-auth/crypto';
import { withClient } from '../../ephemeral-env/schema.mjs';
import { config, loadState, log, saveState, sleep, statePaths } from '../lib/common.mjs';
import { worktreeConnectionString } from '../lib/database.mjs';
import { encodeWav, LOOP_BPM, synthLayer } from '../lib/demo-audio.mjs';

/**
 * Seed the worktree stack with the live-session demo: users go straight into the DB (with real
 * Better Auth credentials), tracks go through the real upload API and the real audio worker,
 * follows/likes go through the API. Writes .wt/seed.json for tests.
 */
function seedId() {
  return crypto.randomBytes(16).toString('base64url').slice(0, 32);
}

async function insertUsers(connectionString, users) {
  const password = await hashPassword(config.seed.password);
  const expires = new Date(Date.now() + 365 * 24 * 3600 * 1000);
  return withClient(connectionString, async (client) => {
    const created = {};
    for (const user of users) {
      const id = seedId();
      const email = user.email || `${user.username}@example.test`;
      await client.query(
        `INSERT INTO users (id, name, username, email, email_verified, terms_accepted, privacy_policy_accepted,
           policy_accepted_at, date_of_birth, subscription_tier, subscription_expires_at)
         VALUES ($1, $2, $3, $4, true, true, true, NOW(), '1995-06-15', $5, $6)`,
        [id, user.name, user.username, email, user.tier || 'free', user.tier === 'free' ? null : expires]
      );
      await client.query(
        `INSERT INTO account (id, "accountId", "providerId", "userId", password, "updatedAt")
         VALUES ($1, $2, 'credential', $2, $3, NOW())`,
        [seedId(), id, password]
      );
      created[user.key] = { id, username: user.username, name: user.name, email, password: config.seed.password, tier: user.tier || 'free' };
    }
    return created;
  });
}

function apiClient(state) {
  const base = `http://127.0.0.1:${state.ports.api}/api`;
  return async function api(user, method, route, body, clientIndex) {
    const response = await fetch(`${base}${route}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'x-dev-user-id': user.id,
        // trust proxy is on: give each seeded artist its own client IP, as separate people would have.
        'X-Forwarded-For': `10.77.0.${clientIndex + 1}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    if (!response.ok) {
      throw new Error(`${method} ${route} as ${user.username} -> ${response.status}: ${text.slice(0, 300)}`);
    }
    return text ? JSON.parse(text) : null;
  };
}

async function waitForProcessing(connectionString, trackId, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const row = await withClient(connectionString, (client) =>
      client.query('SELECT processing_status, processing_error FROM tracks WHERE id = $1', [trackId]).then((r) => r.rows[0])
    );
    if (row?.processing_status === 'completed') return;
    if (row?.processing_status === 'failed') {
      throw new Error(`Audio worker failed on track ${trackId}: ${row.processing_error}`);
    }
    await sleep(1000);
  }
  throw new Error(`Track ${trackId} not processed within ${timeoutMs / 1000}s. Is the audio service running? See .wt/logs/audio.log`);
}

export default async function seed({ positional, flags }) {
  const state = loadState(positional[0]);
  if (state.seededAt && !flags.force) {
    log(`Already seeded at ${state.seededAt}. For a clean re-seed: wt stop, wt provision --reset, wt start, wt seed.`);
    return;
  }
  for (const required of ['api', 'audio', 'storage']) {
    if (!state.services?.[required]) {
      throw new Error(`Service "${required}" is not running. Run \`npm run wt -- start ${state.feature}\` first.`);
    }
  }

  const connectionString = worktreeConnectionString(state);
  const users = await insertUsers(connectionString, config.seed.users);
  log(`Seeded ${Object.keys(users).length} users (password: ${config.seed.password})`);

  const api = apiClient(state);
  const clientIndex = Object.fromEntries(Object.keys(users).map((key, i) => [key, i]));
  const tracks = {};

  for (const track of config.seed.tracks) {
    const artist = users[track.artist];
    const wav = encodeWav(synthLayer(track.kind, track.variant || 0));
    const init = await api(artist, 'POST', '/tracks/upload/init', { filename: `${track.id}.wav`, fileSize: wav.length }, clientIndex[track.artist]);

    const put = await fetch(init.uploadUrl, { method: 'PUT', body: wav, headers: { 'Content-Type': 'audio/wav' } });
    if (!put.ok) throw new Error(`Storage upload failed for ${track.id}: HTTP ${put.status}`);

    const ancestors = [];
    for (let id = track.parent; id; id = config.seed.tracks.find((t) => t.id === id).parent) {
      ancestors.unshift(tracks[id].id);
    }
    const created = await api(
      artist,
      'POST',
      '/tracks/upload',
      {
        title: track.title,
        s3Key: init.key,
        parent_track_id: track.parent ? tracks[track.parent].id : undefined,
        metronome_bpm: LOOP_BPM,
        time_signature: '4/4',
        stems: [...ancestors.map((id) => ({ track_id: id, gain: 1 })), { track_id: 'recording', gain: 1 }],
      },
      clientIndex[track.artist]
    );

    if (!track.parent) {
      // Loop status has no upload field; the demo tree is all loops (collabs inherit it from the root).
      await withClient(connectionString, (client) => client.query('UPDATE tracks SET is_loop = true WHERE id = $1', [created.id]));
    }
    await waitForProcessing(connectionString, created.id, config.seed.processingTimeoutMs);
    tracks[track.id] = {
      id: created.id,
      guid: created.guid,
      title: track.title,
      kind: track.kind,
      artist: track.artist,
      parent: track.parent || null,
      layer: created.layer,
    };
    log(`  ${track.title} (${track.kind}) by ${artist.name} -> track ${created.id}, layer ${created.layer}, processed`);
  }

  for (const [follower, followed] of config.seed.follows) {
    await api(users[follower], 'POST', `/users/follow/username/${users[followed].username}`, null, clientIndex[follower]);
  }
  for (const [user, trackKey] of config.seed.likes) {
    await api(users[user], 'POST', `/tracks/${tracks[trackKey].id}/like`, null, clientIndex[user]);
  }
  log(`Applied ${config.seed.follows.length} follows and ${config.seed.likes.length} likes`);

  const manifest = { seededAt: new Date().toISOString(), password: config.seed.password, users, tracks };
  const file = path.join(statePaths(state.root).stateDir, 'seed.json');
  fs.writeFileSync(file, `${JSON.stringify(manifest, null, 2)}\n`);
  state.seededAt = manifest.seededAt;
  saveState(state);
  log(`Seed manifest: ${file}`);
}
