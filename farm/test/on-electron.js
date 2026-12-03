// ELECTRON_NODE_TESTS_PLAN (the owner, 2026-12-02): the farm suite on the Node the Farm app runs the farm on, its
// Electron's (ELECTRON_RUN_AS_NODE), when the Farm app's modules are beside it (this repository); else on this machine's
// node, said in one line so that a pass there is not read as a pass on the Farm app's (a Spark checkout).
// Exits with the suite's status; a suite killed by a signal fails.
//   node test/on-electron.js [args…]   (npm test)
'use strict';
const path = require('path');
const { spawnSync } = require('child_process');

let bin = null;
try { bin = require(require.resolve('electron', { paths: [path.join(__dirname, '..', '..', 'farm-app')] })); } catch { /* no Farm app modules */ }
const env = { ...process.env, ...(bin ? { ELECTRON_RUN_AS_NODE: '1' } : {}) };
if (bin) {
    const v = spawnSync(bin, ['-p', '`Node ${process.versions.node} on Electron ${process.versions.electron}`'], { env, encoding: 'utf8' });
    console.log(`[on-electron] the Farm app's ${String(v.stdout || '').trim() || 'Electron did not answer'} (this machine's node: ${process.versions.node})`);
} else {
    console.log(`[on-electron] no farm-app/node_modules here: on this machine's node ${process.versions.node}, NOT the Farm app's`);
}
const r = spawnSync(bin || process.execPath, [path.join(__dirname, 'run.js'), ...process.argv.slice(2)], { env, stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
