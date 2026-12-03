// ELECTRON_NODE_TESTS_PLAN (the owner, 2026-12-02): run a test script on the Node the client runs, its Electron's
// (ELECTRON_RUN_AS_NODE), not on whatever `node` this machine has: two Node versions already gave two answers.
// LOL_TEST_NODE hands this launcher's own Node to what the app runs on a Node of its own (the coding agent's runtime,
// in the studio tests). Exits with the child's status; a child killed by a signal fails.
//   node test/on-electron.js <script> [args…]
'use strict';
const { spawnSync } = require('child_process');

const bin = require('electron');   // the electron package's index is the path to its binary
const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1', LOL_TEST_NODE: process.execPath };
const v = spawnSync(bin, ['-p', '`Node ${process.versions.node} on Electron ${process.versions.electron}`'], { env, encoding: 'utf8' });
console.log(`[on-electron] ${String(v.stdout || '').trim() || 'Electron did not answer'} (this machine's node: ${process.versions.node})`);
const r = spawnSync(bin, process.argv.slice(2), { env, stdio: 'inherit' });
process.exit(r.status === null ? 1 : r.status);
