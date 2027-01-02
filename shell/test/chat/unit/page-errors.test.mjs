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
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { pageNote } from '../../../renderer/chat/projects/agent.mjs';

const require = createRequire(import.meta.url);
const { summarise, sourceOf, refusedHost, checkPage, watchDrawings, lineOf } = require(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'build', 'main', 'pageCheck.js'));
const ORIGIN = 'http://127.0.0.1:41234';
const seen = (/** @type {any} */ o) => ({ consoleErrors: [], notFound: [], failures: [], outsideCode: null, reached: false, stalled: false, ...o });

/** checkPage over a stand-in for Electron: a page that loads after `loads` ms and answers after `answers` ms (null: never). */
const run = async (/** @type {{ loads: number|null, answers: number|null, film?: number, clears?: boolean, settleMs?: number, capMs?: number, stepMs?: number }} */ { loads, answers, film, clears = true, ...o }) => {
  const nothing = () => {};
  const ended = { crashed: 0, destroyed: 0 };
  class Window {
    constructor() {
      this.webContents = Object.assign(new EventEmitter(), {
        debugger: { attach: nothing, sendCommand: async () => ({}) },
        setWebRTCIPHandlingPolicy: nothing, setAudioMuted: nothing, setWindowOpenHandler: nothing,
        loadURL: async (/** @type {string} */ url) => { if (url !== 'about:blank' && loads !== null) setTimeout(() => this.webContents.emit('did-finish-load'), loads); },
        executeJavaScript: (/** @type {string} */ code) => new Promise((r) => {
          if (answers === null) return;
          if (film && code === '!!window.lolFilm') return void setTimeout(r, answers, true);
          if (film && code.includes('lolFilm.checked')) return void setTimeout(() => { this.webContents.emit('console-message', { level: 'error', message: 'Shot “Last” never moves', sourceId: '', lineNumber: 0 }); r(0); }, film);
          setTimeout(r, answers);
        }),
        forcefullyCrashRenderer: () => { ended.crashed++; },
      });
    }
    destroy() { ended.destroyed++; }
  }
  const session = Object.assign(new EventEmitter(), { clearStorageData: () => new Promise((r) => { if (clears) r(undefined); }), clearCache: async () => {}, webRequest: { onBeforeRequest: nothing, onHeadersReceived: nothing, onCompleted: nothing },
    setPermissionRequestHandler: nothing, setPermissionCheckHandler: nothing, setDevicePermissionHandler: nothing });
  const found = await checkPage(`${ORIGIN}/`, { electron: /** @type {any} */ ({ BrowserWindow: Window, session: { fromPartition: () => session } }), settleMs: 20, ...o });
  return { stalled: found && found.stalled, ...ended, ...(film ? { errors: found && found.errors } : {}) };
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

  test('a browser that never says its memory is cleared does not hold the check for ever', async () => {
    const late = new Promise((r) => setTimeout(r, 3000, 'held'));
    assert.deepEqual(await Promise.race([run({ loads: 1, answers: 1, clears: false, stepMs: 50 }), late]), { stalled: false, crashed: 0, destroyed: 1 });
  });

  test('a film still looking at itself when the page has run its time is waited for: the fault of its last shot is said', async () => {
    assert.deepEqual(await run({ loads: 1, answers: 1, film: 400 }), { stalled: false, crashed: 0, destroyed: 1, errors: ['Shot “Last” never moves'] });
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

  // VIBE_P5_PLAN step 2: what the check's window looks at, on stand-ins for the browser's classes and its clock.
  const canvas = () => {
    /** @type {any} */ const page = vm.createContext({ Error, console }); let beat = () => {};
    page.window = page; page.setInterval = (/** @type {() => void} */ f) => { beat = f; }; page.innerWidth = 640; page.innerHeight = 400;
    page.document = { dispatchEvent: (/** @type {any} */ e) => { page.heard.push(e.type); page.mouse?.(e); } }; page.heard = []; page.PointerEvent = page.MouseEvent = class { constructor(/** @type {string} */ type, /** @type {any} */ o) { this.type = type; Object.assign(this, o); } };
    vm.runInContext('class CanvasRenderingContext2D {} ; class OffscreenCanvasRenderingContext2D {} ; class Path2D {}; const did = [];'
      + 'for (const C of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D, Path2D]) for (const n of ["arc", "fillRect", "fillText", "drawImage", "translate", "setTransform", "lineTo", "clearRect"]) C.prototype[n] = function (...a) { did.push([n, ...a]); return n; };'
      + `(${watchDrawings})(); const g = new CanvasRenderingContext2D();`, page);
    return { page, run: (/** @type {string} */ code) => vm.runInContext(code, page), lost: () => vm.runInContext('__lolLost()', page), wait: (/** @type {number} */ quarters) => { for (let i = 0; i < quarters; i += 1) beat(); } };
  };

  test('a canvas given a value that is not a number: seen, and the drawing goes on as it was asked', () => {
    const c = canvas();
    assert.equal(c.run('g.arc(1, 2, 3, 0, 6.28); g.arc(1, 2, 3, 0, 6.28, undefined); g.fillText("a", "12", null); g.fillText("no number", 1, 2, undefined); g.drawImage({}, 1, 2); g.setTransform({}); g.clearRect(NaN, 0, 1, 1)'), 'clearRect');
    assert.equal(c.lost(), null, 'what the browser takes as a number, what it lets out, and what draws nothing anyway');
    for (const [code, moved] of [['g.arc(NaN, 2, 3, 0, 6)', false], ['g.fillRect(0, undefined, 1, 1)', false], ['g.fillText("a", 1, {})', false], ['g.drawImage({}, 1, NaN)', false], ['g.translate(0, "a")', true], ['new Path2D().lineTo(NaN, 1)', false], ['new OffscreenCanvasRenderingContext2D().arc(1, 2, NaN, 0, 6)', false]]) {
      const p = canvas(); assert.ok(p.run(String(code)), 'its own answer comes back'); assert.equal(p.lost()?.moved, moved, String(code)); assert.equal(p.run('did.length'), 1);
    }
  });

  test('said when it lasts, or when the canvas draws once; not when the first pictures alone had no value yet', () => {
    const once = canvas(); once.run('g.arc(NaN, 0, 1, 0, 6)'); once.wait(16); assert.ok(once.lost(), 'a page that draws once');
    const first = canvas(); first.run('g.arc(NaN, 0, 1, 0, 6)'); for (let i = 0; i < 16; i += 1) { first.wait(1); first.run('g.arc(1, 0, 1, 0, 6)'); } assert.equal(first.lost(), null, 'right since');
    const always = canvas(); for (let i = 0; i < 16; i += 1) { always.run('g.arc(5, 5, 1, 0, 6); g.arc(NaN, 0, 1, 0, 6)'); always.wait(1); } assert.ok(always.lost());
    const other = canvas(); other.run('const h = new CanvasRenderingContext2D(); h.arc(NaN, 0, 1, 0, 6)'); for (let i = 0; i < 16; i += 1) { other.wait(1); other.run('g.arc(1, 0, 1, 0, 6)'); } assert.ok(other.lost(), 'a still canvas beside one that moves');
  });

  test('a drawing that waits for the mouse: the mouse is said to have moved once, only when something is missing; then nothing is said', () => {
    const c = canvas(); c.run('let x;'); c.page.mouse = (/** @type {any} */ e) => { c.run(`x = ${e.clientX}`); };
    for (let i = 0; i < 16; i += 1) { c.run('g.arc(x, 5, 1, 0, 6)'); c.wait(1); }
    assert.deepEqual([...c.page.heard], ['pointermove', 'mousemove']); assert.equal(c.lost(), null);
    const fine = canvas(); for (let i = 0; i < 16; i += 1) { fine.run('g.arc(1, 5, 1, 0, 6)'); fine.wait(1); } assert.deepEqual([...fine.page.heard], [], 'a page with nothing missing hears nothing');
  });

  test('a value that is not a number is not said of a page that was not checked, nor of one whose data was not loaded here', () => {
    const lost = { at: 'sketch.js:24', moved: false };
    assert.deepEqual(summarise(seen({ lost })).lost, lost);
    for (const o of [{ reached: true }, { outsideCode: 'cdn.jsdelivr.net' }, { consoleErrors: ['Web page caused context loss and was blocked'] }]) assert.equal('lost' in summarise(seen({ lost, ...o })), false, JSON.stringify(o));
  });

  test('the line named is the project\'s own, not its library\'s', () => {
    const stack = (/** @type {string[]} */ ...at) => `Error\n    at Object.fn (<anonymous>:9:9)\n${at.map((a) => `    at draw (${ORIGIN}/${a}:7)`).join('\n')}`;
    assert.equal(lineOf(stack('vendor/p5/p5.min.js:3', 'sketch.js:24', 'vendor/p5/p5.min.js:3'), ORIGIN), 'sketch.js:24');
    assert.equal(lineOf(stack('p5.js:60000', 'lib/shapes.js:3', 'lol-chart.mjs:4', 'js/ball.js:8'), ORIGIN), 'js/ball.js:8');
    assert.equal(lineOf(stack('vendor/p5/p5.min.js:3'), ORIGIN), 'vendor/p5/p5.min.js:3', 'nothing else to name');
    assert.equal(lineOf(`Error\n    at ${ORIGIN}/:12:3`, ORIGIN), 'index.html:12');
    assert.equal(lineOf('Error\n    at eval (<anonymous>:1:1)', ORIGIN), '');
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
    const gone = pageNote({ errors: [], lost: { at: 'sketch.js:24', moved: false } });
    assert.equal(gone?.note, 'The page shows 1 error when it runs:\n• A drawing was given a position or a size that is not a number, so it does not show (sketch.js, line 24).');
    assert.match(String(gone?.fix), /\n- A drawing was given a position or a size that is not a number, so it does not show \(sketch\.js, line 24\)\.$/);
    assert.match(String(pageNote({ errors: ['a'], lost: { at: '', moved: true } })?.note), /^The page shows 2 errors when it runs:\n• a\n• A drawing was moved, turned or resized by a value that is not a number, so it is not where it should be\.$/);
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
