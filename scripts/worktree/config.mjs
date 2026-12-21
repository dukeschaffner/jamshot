/**
 * Project-specific settings for the build-in-worktree workflow
 * (.cursor/skills/build-in-worktree/SKILL.md).
 *
 * Every path below is relative to the worktree root unless noted.
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Main checkout that owns these scripts (the "control plane"). */
export const CONTROL_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export default {
  /** Absolute directory that holds one folder per feature worktree. */
  worktreeRoot: path.resolve(CONTROL_ROOT, '..', 'jamshot-worktrees'),
  branchPrefix: 'wt/',
  defaultBaseRef: 'HEAD',

  /** Per-worktree runtime state (gitignored): state.json, logs, storage mock data, tmp. */
  stateDir: '.wt',
  /** Evidence lives at <evidenceDir>/<feature>/ (gitignored). Copied back to the main checkout on cleanup. */
  evidenceDir: 'docs/evidence',

  /**
   * Each worktree gets a block of `slotSize` consecutive ports starting at base + slot * slotSize.
   * Slot 0 is never used so worktrees cannot collide with the interactive stack (3000/5001-5003/5099).
   */
  ports: {
    base: 6000,
    slotSize: 10,
    maxSlots: 40,
    offsets: { ui: 0, api: 1, auth: 2, projectWs: 3, storage: 4 },
  },

  database: {
    /** Name must contain "ephemeral"; cleanup refuses to drop anything else. */
    namePrefix: 'sterio-ephemeral-wt-',
    /** Read-only reference DB (from env/.env.dev) used only for the schema drift report. */
    driftReferenceEnvFile: 'env/.env.dev',
  },

  storage: {
    bucket: 'sterio-wt',
    /** Matches the 127.0.0.1 remotePattern already allowed in ui/next.config.mjs. */
    publicPath: '/cdn-cgi/local/r2/public',
  },

  /** Gitignored env files copied from the main checkout into each worktree. */
  envFilesToCopy: ['env/.env.dev'],
  /** JAMSHOT_ENV profile written to env/.env.<profile> inside the worktree. */
  envProfile: 'worktree',

  /**
   * Overlay written to env/.env.worktree (applied after env/.env.dev by @sterio/dev-env).
   * Points every service at the worktree DB, storage mock and ports, and switches off
   * anything that would reach shared/real infrastructure (email, analytics, Stripe webhooks).
   */
  envOverlay({ ports, dbConnectionString, dbName, storage }) {
    const ui = `http://localhost:${ports.ui}`;
    const api = `http://localhost:${ports.api}/api`;
    const authApi = `http://localhost:${ports.auth}/api`;
    const publicUrl = `http://127.0.0.1:${ports.storage}${storage.publicPath}`;
    return {
      NODE_ENV: 'dev',
      PORT: ports.api,
      AUTH_PORT: ports.auth,
      PROJECT_WS_PORT: ports.projectWs,
      DB_NAME: dbName,
      DB_CONNECTION_STRING: dbConnectionString,
      DB_SSL: 'false',
      R2_ENDPOINT: `http://127.0.0.1:${ports.storage}`,
      R2_BUCKET: storage.bucket,
      R2_BUCKET_NAME: storage.bucket,
      R2_ACCESS_KEY_ID: 'worktree-mock',
      R2_SECRET_ACCESS_KEY: 'worktree-mock',
      R2_PUBLIC_URL: publicUrl,
      API_URL: api,
      FRONTEND_URL: ui,
      BETTER_AUTH_URL: `http://localhost:${ports.api}`,
      NEXT_PUBLIC_API_URL: api,
      NEXT_PUBLIC_BETTER_AUTH_URL: authApi,
      NEXT_PUBLIC_PROJECT_WS_URL: `ws://localhost:${ports.projectWs}`,
      NEXT_PUBLIC_R2_PUBLIC_URL: publicUrl,
      // Never send real email or analytics from a worktree.
      SMTP_HOST: '',
      EMAIL_PASSWORD: '',
      RESEND_API_KEY: '',
      NEXT_PUBLIC_POSTHOG_TOKEN: '',
      NEXT_PUBLIC_GA_MEASUREMENT_ID: '',
      STRIPE_WEBHOOK_SECRET: '',
    };
  },

  install: {
    command: 'npm',
    args: ['install', '--prefer-offline', '--no-audit', '--no-fund'],
    env: { ELECTRON_SKIP_BINARY_DOWNLOAD: '1', PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD: '1' },
  },

  /**
   * Services started by `wt start`, in order. `health` is polled until it answers (any HTTP status < 500).
   * `controlPlane: true` runs the command from the main checkout instead of the worktree.
   */
  services: [
    {
      name: 'storage',
      controlPlane: true,
      cwd: '.',
      command: 'node',
      args: ({ ports, stateDir, storage }) => [
        'scripts/worktree/storage-mock.mjs',
        '--port', String(ports.storage),
        '--dir', path.join(stateDir, 'storage'),
        '--bucket', storage.bucket,
        '--public-path', storage.publicPath,
      ],
      health: ({ ports }) => `http://127.0.0.1:${ports.storage}/health`,
    },
    {
      name: 'api',
      cwd: 'api/lambda',
      command: 'node',
      args: () => ['dev-server.js'],
      health: ({ ports }) => `http://127.0.0.1:${ports.auth}/api/auth/ok`,
    },
    {
      name: 'audio',
      cwd: 'functions/lambda/audio-processing',
      command: 'node',
      args: () => ['dev-server.js'],
    },
    {
      name: 'project-ws',
      cwd: 'functions/lambda/project-ws',
      command: 'node',
      args: () => ['dev-server.js'],
    },
    {
      name: 'ui',
      cwd: 'ui',
      command: 'npx',
      args: ({ ports }) => ['next', 'dev', '-p', String(ports.ui)],
      health: ({ ports }) => `http://localhost:${ports.ui}/login`,
      healthTimeoutMs: 240_000,
    },
  ],

  /**
   * Checks run by `wt verify`. lint/typecheck only look at files changed on the branch that match `match`
   * (skipped when none do). The codebase has pre-existing lint errors, so ESLint (run in `cwd`) compares each
   * changed file against its base-commit version and fails only on newly introduced errors.
   * The app is JavaScript without type checking, so "typecheck" is a syntax check of changed files.
   */
  checks: {
    lint: [
      {
        name: 'eslint (ui)',
        cwd: 'ui',
        match: /^ui\/src\/.*\.(js|jsx|ts|tsx|mjs)$/,
      },
    ],
    typecheck: [
      {
        name: 'syntax (api, functions, packages, scripts, tests)',
        command: 'node',
        args: ['--check'],
        perFile: true,
        match: /^((api\/lambda|functions\/lambda|packages|scripts|tests)\/.*\.(js|mjs)|[^/]+\.mjs)$/,
      },
    ],
    unit: [
      {
        name: 'node:test',
        command: 'node',
        args: ['--test'],
        /** Runs every matching test file in the repo; skipped when there are none. */
        discover: /(^|\/)(api\/lambda|functions\/lambda|packages|scripts)\/.*\.test\.m?js$/,
      },
    ],
    e2e: {
      command: 'npx',
      args: ['playwright', 'test'],
    },
  },

  seed: {
    /** Password for every seeded account. Local-only; the DB is destroyed on cleanup. */
    password: 'WorktreeSeed1!',
    /** Artists from the live-session demo (docs/todo/plans/live-session) plus a plain listener account. */
    users: [
      { key: 'kai', username: 'kai_rivers', name: 'Kai Rivers', tier: 'premium' },
      { key: 'mal', username: 'malik_west', name: 'Malik West', tier: 'premium' },
      { key: 'noa', username: 'noa_silva', name: 'Noa Silva', tier: 'premium' },
      { key: 'june', username: 'june_park', name: 'June Park', tier: 'premium' },
      { key: 'eli', username: 'eli_cruz', name: 'Eli Cruz', tier: 'premium' },
      { key: 'liv', username: 'liv_chen', name: 'Liv Chen', tier: 'premium' },
      { key: 'sam', username: 'sam_lee', name: 'Sam Lee', tier: 'premium' },
      { key: 'ari', username: 'ari_jones', name: 'Ari Jones', tier: 'premium' },
      { key: 'listener', username: 'wt_listener', name: 'Lee Sener', tier: 'free' },
    ],
    /**
     * Collab tree from the demo: each entry is uploaded through the real API in order and processed
     * by the real audio worker. `parent` refers to an earlier entry's id. Root tracks are marked as loops.
     */
    tracks: [
      { id: 'gtr', title: 'Sunset guitar', artist: 'kai', kind: 'Guitar' },
      { id: 'drum', title: 'Pocket drums', artist: 'mal', kind: 'Drums', parent: 'gtr' },
      { id: 'bass', title: 'Warm bass', artist: 'noa', kind: 'Bass', parent: 'drum' },
      { id: 'keys', title: 'Velvet keys', artist: 'june', kind: 'Keys', parent: 'bass' },
      { id: 'lead', title: 'Slide guitar', artist: 'eli', kind: 'Guitar', parent: 'gtr', variant: 1 },
      { id: 'pad', title: 'Cloud chords', artist: 'liv', kind: 'Keys', parent: 'gtr', variant: 1 },
      { id: 'bounce', title: 'Disco drums', artist: 'sam', kind: 'Drums', parent: 'pad', variant: 1 },
      { id: 'synth', title: 'Neon lead', artist: 'ari', kind: 'Synth', parent: 'drum', variant: 1 },
      { id: 'sub', title: 'Rolling bass', artist: 'mal', kind: 'Bass', parent: 'lead', variant: 1 },
      { id: 'air', title: 'Airwaves', artist: 'june', kind: 'Synth' },
    ],
    /** [follower, followed] pairs and [user, trackId] likes, applied through the API. */
    follows: [['listener', 'kai'], ['listener', 'june'], ['mal', 'kai'], ['ari', 'mal']],
    likes: [['listener', 'gtr'], ['listener', 'keys'], ['kai', 'drum'], ['june', 'bounce']],
    processingTimeoutMs: 180_000,
  },
};
