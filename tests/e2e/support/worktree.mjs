import fs from 'node:fs';
import path from 'node:path';

/**
 * Locate the build-in-worktree state for the current checkout (scripts/worktree).
 * Returns null when not running inside a provisioned worktree.
 */
export function worktreeContext(cwd = process.cwd()) {
  const stateFile = path.join(cwd, '.wt', 'state.json');
  if (!fs.existsSync(stateFile)) return null;
  const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const stateDir = path.join(cwd, '.wt');
  const seedFile = path.join(stateDir, 'seed.json');
  return {
    state,
    stateDir,
    feature: state.feature,
    uiUrl: `http://localhost:${state.ports.ui}`,
    apiUrl: `http://localhost:${state.ports.api}/api`,
    authUrl: `http://localhost:${state.ports.auth}/api/auth`,
    evidenceDir: path.join(cwd, state.evidenceDir),
    overlayFile: path.join(cwd, state.overlayFile),
    seed: fs.existsSync(seedFile) ? JSON.parse(fs.readFileSync(seedFile, 'utf8')) : null,
  };
}
