import { allStates, isAlive } from '../lib/common.mjs';

export default async function list() {
  const rows = allStates().map((state) => ({
    feature: state.feature,
    branch: state.branch,
    ui: `http://localhost:${state.ports.ui}`,
    db: state.dbName,
    running: Object.values(state.services || {}).filter((s) => isAlive(s.pid)).length,
    seeded: Boolean(state.seededAt),
    cleanedUp: Boolean(state.cleanedUpAt),
    path: state.root,
  }));
  if (!rows.length) {
    console.log('No worktrees yet. Create one with `npm run wt -- create <feature>`.');
    return;
  }
  console.table(rows);
}
