// @ts-check
// VIBE_PAGE_ERRORS_PLAN, the pure halves: what main's page check keeps from what a run saw (build/main/pageCheck.js
// summarise, sourceOf), and what goes under the reply from it (projects/agent.mjs pageNote): the note, and the message
// "Try to fix the errors" sends — none when there is nothing to fix. The run itself (a hidden window, the network
// cancelled) is checked for real in the client's Electron: docs/spike/ide/pictures/page-check.js; here, over a window that is
// not one, only its clocks: when a page is said to have stopped answering.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { pageNote } from '../../../renderer/chat/projects/agent.mjs';

const require = createRequire(import.meta.url);
const { summarise, sourceOf, refusedHost, checkPage } = require(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'build', 'main', 'pageCheck.js'));
const ORIGIN = 'http://127.0.0.1:41234';
const seen = (/** @type {any} */ o) => ({ consoleErrors: [], notFound: [], failures: [], outsideCode: null, reached: false, stalled: false, ...o });

/** checkPage over a stand-in for Electron: a page that loads after `loads` ms and answers after `answers` ms (null: never). */
const run = async (/** @type {{ loads: number|null, answers: number|null, settleMs?: number, capMs?: number }} */ { loads, answers, ...o }) => {
  const nothing = () => {};
  const ended = { crashed: 0, destroyed: 0 };
  class Window {
    constructor() {
      this.webContents = Object.assign(new EventEmitter(), {
        debugger: { attach: nothing, sendCommand: async () => ({}) },
        setWebRTCIPHandlingPolicy: nothing, setAudioMuted: nothing, setWindowOpenHandler: nothing,
        loadURL: async (/** @type {string} */ url) => { if (url !== 'about:blank' && loads !== null) setTimeout(() => this.webContents.emit('did-finish-load'), loads); },
        executeJavaScript: () => new Promise((r) => { if (answers !== null) setTimeout(r, answers); }),
        forcefullyCrashRenderer: () => { ended.crashed++; },
      });
    }
    destroy() { ended.destroyed++; }
  }
  const session = Object.assign(new EventEmitter(), { clearStorageData: async () => {}, clearCache: async () => {}, webRequest: { onBeforeRequest: nothing, onHeadersReceived: nothing, onCompleted: nothing },
    setPermissionRequestHandler: nothing, setPermissionCheckHandler: nothing, setDevicePermissionHandler: nothing });
  const found = await checkPage(`${ORIGIN}/`, { electron: /** @type {any} */ ({ BrowserWindow: Window, session: { fromPartition: () => session } }), settleMs: 20, ...o });
  return { stalled: found && found.stalled, ...ended };
};

export default (/** @type {any} */ test) => {
  test('a page slow to answer after its run (a heavy one, on a small computer) is not said to have stopped', async () => {
    assert.deepEqual(await run({ loads: 1, answers: 1500 }), { stalled: false, crashed: 0, destroyed: 1 });
  });

  test('nor is a page that loaded just before the most a load may take: that clock ends with the load', async () => {
    assert.deepEqual(await run({ loads: 150, answers: 150, capMs: 200 }), { stalled: false, crashed: 0, destroyed: 1 });
  });

  test('a page that never answers is said to have stopped, and its renderer is ended; so is one that never loads', async () => {
    assert.deepEqual(await run({ loads: 1, answers: null }), { stalled: true, crashed: 1, destroyed: 1 }, 'a loop after the load');
    assert.deepEqual(await run({ loads: null, answers: 1, capMs: 50 }), { stalled: true, crashed: 1, destroyed: 1 }, 'a loop at the load');
  });

  test('where an error came from, as a path in the project; another origin names no file', () => {
    assert.equal(sourceOf(`${ORIGIN}/sketch.js?r=3`, ORIGIN, 12), 'sketch.js:12');
    assert.equal(sourceOf(`${ORIGIN}/`, ORIGIN, 4), 'index.html:4');
    assert.equal(sourceOf(`${ORIGIN}/my%20page.html`, ORIGIN, 0), 'my page.html');
    assert.equal(sourceOf('http://127.0.0.1:4000/v1/x.js', ORIGIN, 9), '', 'the farm on the same machine is another origin');
    assert.equal(sourceOf('', ORIGIN, 1), '');
  });

  test('a host our own policy refused is read from the console\'s line; a page\'s own policy, or another line, is not ours', () => {
    const line = (to, policy) => `Connecting to '${to}' violates the following Content Security Policy directive: "${policy}". The action has been blocked.`;
    const ours = "connect-src 'self' data: blob:";
    assert.equal(refusedHost(line('https://api.example.com/x?y=1', ours)), 'api.example.com');
    assert.equal(refusedHost(line('wss://live.example.com:8443/', ours)), 'live.example.com:8443');
    assert.equal(refusedHost(line('https://api.example.com/', "connect-src 'none'")), null, 'the page\'s own policy: its author reads that error');
    assert.equal(refusedHost('Uncaught TypeError: x is not a function'), null);
  });

  test('a shader\'s compile log is one error per line, each with the code it points at', () => {
    const log = "ERROR: 0:13: '=' : dimension mismatch\n  at: vec2 col = vec3(1.0);\nERROR: 0:14: 'constructor' : not enough data provided for construction\n  at: fragColor = vec4(col, 1.0);\n";
    assert.deepEqual(summarise(seen({ consoleErrors: [log] })).errors, [
      "ERROR: 0:13: '=' : dimension mismatch — at: vec2 col = vec3(1.0);",
      "ERROR: 0:14: 'constructor' : not enough data provided for construction — at: fragColor = vec4(col, 1.0);",
    ]);
  });

  test('a missing file is named once; "Failed to load resource" lines are not repeated; the same error once', () => {
    const r = summarise(seen({ consoleErrors: ['index.html: Failed to load resource: the server responded with a status of 404 (Not Found)', 'sketch.js:2: boom', 'sketch.js:2: boom'], notFound: ['sketch.js'] }));
    assert.deepEqual(r.errors, ['sketch.js:2: boom', 'sketch.js: not found (404)']);
  });

  test('what the check cancelled is not an error: the network noise goes when a request was cancelled, and only then', () => {
    const noise = ['Uncaught (in promise) TypeError: Failed to fetch', "WebSocket connection to 'ws://127.0.0.1:4000/' failed", 'index.html:3: real bug'];
    assert.deepEqual(summarise(seen({ consoleErrors: noise, reached: true })).errors, ['index.html:3: real bug']);
    // The computer's 3D stopped, and the browser refuses it to every page: nothing to correct in this one, and no button to do it.
    const blocked = summarise(seen({ consoleErrors: ['vendor/three/three.core.js:2053: THREE.WebGLRenderer: A WebGL context could not be created. Reason:  Web page caused context loss and was blocked', 'index.html:9: Uncaught TypeError: null'] }));
    assert.deepEqual([blocked.errors, blocked.no3d], [[], true]);
    assert.equal(pageNote(blocked).fix, null); assert.match(pageNote(blocked).note, /nothing to change in it/);
    assert.equal(summarise(seen({ consoleErrors: ['THREE.WebGLRenderer: A WebGL context could not be created. Reason:  WebGL is disabled'] })).errors.length, 1, 'a computer without 3D is still said');
    assert.equal(summarise(seen({ consoleErrors: noise })).errors.length, 3, 'nothing was cancelled: a failed fetch is the page\'s own');
  });

  test('a page that loads code from the internet is not checked: no errors kept, whatever it threw', () => {
    const r = summarise(seen({ consoleErrors: ['index.html:2: Uncaught ReferenceError: p5 is not defined'], outsideCode: 'cdn.jsdelivr.net', stalled: true }));
    assert.deepEqual(r, { errors: [], outside: 'cdn.jsdelivr.net', reached: false, reachedHosts: [], stalled: false });
  });

  test('the errors are capped at 2,000 characters', () => {
    const r = summarise(seen({ consoleErrors: Array.from({ length: 40 }, (_, i) => `e${i}: ${'x'.repeat(90)}`) }));
    assert.ok(r.errors.join('').length <= 2000 && r.errors.length > 10);
  });

  test('the note under the reply, and the message "Try to fix the errors" sends', () => {
    assert.equal(pageNote(null), null);
    assert.equal(pageNote({ errors: [], outside: null, reached: false, stalled: false }), null, 'a clean page: nothing');
    const one = pageNote({ errors: ['sketch.js:2: boom'] });
    assert.ok(one);
    assert.equal(one.note, 'The page shows 1 error when it runs:\n• sketch.js:2: boom');
    assert.equal(one.fix, 'The page shows these errors when it runs. Fix them, and change nothing else:\n- sketch.js:2: boom');
    const seven = pageNote({ errors: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], reached: true });
    assert.ok(seven);
    assert.match(seven.note, /^The page shows 7 errors when it runs:\n• a\n• b\n• c\n• d\n• e\nand 2 more\nThe check runs the page offline/);
    assert.match(String(seven.fix), /- g$/, 'the message carries every error, not the five shown');
    const loop = pageNote({ errors: [], stalled: true });
    assert.ok(loop);
    assert.match(loop.note, /did not answer in time — the code may be looping/);
    assert.ok(loop.fix, 'a page that loops can be fixed too');
  });

  test('nothing to fix: a page loading code from the internet, a page that only reaches outside', () => {
    assert.deepEqual(pageNote({ errors: [], outside: 'cdn.jsdelivr.net' }), { note: 'This page loads code from the internet (cdn.jsdelivr.net): it was not checked.', fix: null });
    assert.deepEqual(pageNote({ errors: [], reached: true, reachedHosts: ['example.org', '10.0.0.5:4000'] }), { note: 'The check runs the page offline: what it gets from example.org, 10.0.0.5:4000 was not loaded, and the code that uses it did not run.', fix: null });
    assert.deepEqual(pageNote({ errors: [], reached: true }), { note: 'The check runs the page offline: what it gets from outside this computer was not loaded, and the code that uses it did not run.', fix: null }, 'a check without hosts says it in general');
  });

  test('summarise keeps the first three hosts the page reached', () => {
    const r = summarise({ consoleErrors: [], notFound: [], failures: [], outsideCode: null, reached: true, reachedHosts: ['a.org', 'b.org', 'c.org', 'd.org'], stalled: false });
    assert.deepEqual(r.reachedHosts, ['a.org', 'b.org', 'c.org']);
    assert.deepEqual(summarise({ consoleErrors: [], notFound: [], failures: [], outsideCode: null, reached: false, stalled: false }).reachedHosts, [], 'none when nothing reached out');
  });
};
