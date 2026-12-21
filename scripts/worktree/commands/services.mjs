import { loadState, log } from '../lib/common.mjs';
import { serviceStatus, startServices, stopServices } from '../lib/services.mjs';

export async function start({ positional, flags }) {
  const state = loadState(positional[0]);
  if (!state.provisionedAt) {
    throw new Error(`Database not provisioned. Run \`npm run wt -- provision ${state.feature}\` first.`);
  }
  await startServices(state, { only: flags.only });
  log(`Stack up. UI http://localhost:${state.ports.ui}  API http://localhost:${state.ports.api}/api  Auth http://localhost:${state.ports.auth}/api/auth`);
}

export async function stop({ positional }) {
  await stopServices(loadState(positional[0]));
}

export async function status({ positional }) {
  const state = loadState(positional[0]);
  console.table(await serviceStatus(state));
  log(`Worktree: ${state.root}  Branch: ${state.branch}  DB: ${state.dbName}  Seeded: ${state.seededAt || 'no'}`);
}
