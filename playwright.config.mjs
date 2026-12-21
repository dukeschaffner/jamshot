import { defineConfig, devices } from '@playwright/test';
import { worktreeContext } from './tests/e2e/support/worktree.mjs';

/**
 * E2E tests run against a build-in-worktree stack (.wt/state.json in the cwd) or, outside a
 * worktree, against PLAYWRIGHT_BASE_URL (default: the interactive stack on :3000).
 * Tests tagged @evidence run only in the *-evidence projects, which record video at full viewport size
 * (saved to docs/evidence/<feature>/videos by tests/e2e/support/fixtures.mjs); other tests never record.
 * @mobile opts a test into the mobile viewport as well.
 */
const wt = worktreeContext();
const reportsDir = wt ? `${wt.stateDir}/reports` : 'test-results';
const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } };
const mobile = { ...devices['Pixel 7'] };

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: wt ? `${wt.stateDir}/test-results` : 'test-results',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  reporter: [
    ['list'],
    ['json', { outputFile: `${reportsDir}/playwright.json` }],
    ['html', { outputFolder: wt ? `${wt.stateDir}/playwright-report` : 'playwright-report', open: 'never' }],
  ],
  use: {
    baseURL: wt ? wt.uiUrl : process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    { name: 'desktop', grepInvert: /@evidence/, use: desktop },
    { name: 'mobile', grep: /@mobile/, grepInvert: /@evidence/, use: mobile },
    { name: 'desktop-evidence', grep: /@evidence/, use: { ...desktop, video: { mode: 'on', size: desktop.viewport } } },
    {
      name: 'mobile-evidence',
      grep: /^(?=.*@evidence)(?=.*@mobile)/,
      use: { ...mobile, video: { mode: 'on', size: mobile.viewport } },
    },
  ],
});
