import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test as base, expect } from '@playwright/test';
import { hashPassword } from 'better-auth/crypto';
import dotenv from 'dotenv';
import pg from 'pg';
import { worktreeContext } from './worktree.mjs';

const PASSWORD = 'E2eUser1!pass';

function slug(value, max = 90) {
  const full = String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (full.length <= max) return full;
  const cut = full.slice(0, max);
  return cut.slice(0, cut.lastIndexOf('-') > 0 ? cut.lastIndexOf('-') : max);
}

/**
 * Fixtures:
 *  - worktree: URLs and seed manifest for the worktree stack (tests needing it skip outside a worktree)
 *  - seed: the seeded live-session demo (users/tracks) from .wt/seed.json
 *  - createUser(): a brand-new verified account inserted into the worktree DB, so each test owns its data
 *  - evidence: shot(page, name) screenshots into docs/evidence/<feature>/screenshots/<scenario>/;
 *    tests tagged @evidence run in the *-evidence projects (video on) and their video is saved to
 *    docs/evidence/<feature>/videos/
 */
export const test = base.extend({
  worktree: async ({}, use) => {
    const wt = worktreeContext();
    base.skip(!wt, 'Requires a build-in-worktree stack (.wt/state.json)');
    await use(wt);
  },

  seed: async ({ worktree }, use) => {
    base.skip(!worktree.seed, 'Worktree is not seeded (npm run wt -- seed <feature>)');
    await use(worktree.seed);
  },

  createUser: async ({ worktree }, use, testInfo) => {
    const { DB_CONNECTION_STRING } = dotenv.parse(fs.readFileSync(worktree.overlayFile));
    const client = new pg.Client({ connectionString: DB_CONNECTION_STRING });
    await client.connect();
    const passwordHash = await hashPassword(PASSWORD);
    await use(async ({ name = 'E2E Listener', tier = 'free' } = {}) => {
      const id = crypto.randomBytes(16).toString('base64url').slice(0, 32);
      const username = `e2e_${crypto.randomBytes(5).toString('hex')}`;
      const email = `${username}@example.test`;
      await client.query(
        `INSERT INTO users (id, name, username, email, email_verified, terms_accepted, privacy_policy_accepted,
           policy_accepted_at, date_of_birth, subscription_tier)
         VALUES ($1, $2, $3, $4, true, true, true, NOW(), '1995-06-15', $5)`,
        [id, name, username, email, tier]
      );
      await client.query(
        `INSERT INTO account (id, "accountId", "providerId", "userId", password, "updatedAt")
         VALUES ($1, $2, 'credential', $2, $3, NOW())`,
        [crypto.randomUUID(), id, passwordHash]
      );
      testInfo.annotations.push({ type: 'user', description: username });
      return { id, username, email, name, password: PASSWORD };
    });
    await client.end();
  },

  evidence: async ({ page, viewport }, use, testInfo) => {
    const wt = worktreeContext();
    const scenario = slug(testInfo.titlePath.slice(1).join(' '));
    const project = testInfo.project.name.replace(/-evidence$/, '');
    const shots = [];
    const consoleErrors = [];
    let counter = 0;
    page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`.slice(0, 300)));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 300));
    });

    await use({
      async shot(targetPage, name, options = {}) {
        if (!wt) return null;
        counter += 1;
        const file = path.join(wt.evidenceDir, 'screenshots', scenario, `${project}-${String(counter).padStart(2, '0')}-${slug(name)}.png`);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        await targetPage.screenshot({ path: file, ...options });
        shots.push({ name, file: path.relative(wt.evidenceDir, file) });
        return file;
      },
    });

    if (!wt) return;
    const video = page.video();
    let videoFile = null;
    if (video && testInfo.tags.includes('@evidence')) {
      await page.context().close();
      videoFile = path.join(wt.evidenceDir, 'videos', `${scenario}--${project}.webm`);
      fs.mkdirSync(path.dirname(videoFile), { recursive: true });
      await video.saveAs(videoFile);
    }
    if (!shots.length && !videoFile) return;

    const record = {
      scenario,
      title: testInfo.titlePath.slice(1).join(' › '),
      file: path.relative(process.cwd(), testInfo.file),
      project,
      viewport,
      status: testInfo.status,
      workflow: testInfo.annotations.filter((a) => a.type === 'workflow').map((a) => a.description),
      video: videoFile ? path.relative(wt.evidenceDir, videoFile) : null,
      screenshots: shots,
      consoleErrors: [...new Set(consoleErrors)].slice(0, 20),
      recordedAt: new Date().toISOString(),
    };
    const recordFile = path.join(wt.evidenceDir, '.records', `${scenario}--${project}.json`);
    fs.mkdirSync(path.dirname(recordFile), { recursive: true });
    fs.writeFileSync(recordFile, `${JSON.stringify(record, null, 2)}\n`);
  },
});

export { expect };

/** Log in through the real login form, as a user would. */
export async function loginThroughUi(page, user) {
  await page.goto('/login');
  await page.locator('#email').fill(user.email);
  await page.locator('#password').fill(user.password);
  await page.getByRole('button', { name: /^login$/i }).click();
  await page.waitForURL('**/feed');
}
