// @ts-check
// "Let the agent run its code" (VIBE_RUN_PLAN step 2), the pure half of src/main/runProgram.ts: which files are handed over,
// what the agent may ask, what it is told, and what the window's answer is taken for; and that each wall of the window is asked
// for. What the walls hold back, and the small part of Node in the window: the harness's k54-run-its-code.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const SHELL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

export default (/** @type {any} */ test) => {
  const built = path.join(SHELL, 'build', 'main', 'runProgram.js');
  test('run-program: build/main/runProgram.js is current', () => {
    assert.ok(fs.existsSync(built) && fs.statSync(built).mtimeMs >= fs.statSync(path.join(SHELL, 'src', 'main', 'runProgram.ts')).mtimeMs, 'older than runProgram.ts: npm --prefix shell run build');
  });
  /** @type {any} */ const P = createRequire(import.meta.url)(built);

  test('run-program: the project\'s text files are handed over; a link, .git, what a command brings never; a picture is only named', () => {
    const top = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-run-')); const dir = path.join(top, 'p'); const out = path.join(top, 'out');
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true }); fs.mkdirSync(path.join(dir, '.git')); fs.mkdirSync(path.join(dir, 'node_modules', 'x'), { recursive: true }); fs.mkdirSync(path.join(dir, '.venv')); fs.mkdirSync(out);
      fs.writeFileSync(path.join(dir, 'a.js'), 'é'); fs.writeFileSync(path.join(dir, 'src', 'b.json'), '{}'); fs.writeFileSync(path.join(dir, '.git', 'config'), 'token'); fs.writeFileSync(path.join(dir, 'node_modules', 'x', 'i.js'), ''); fs.writeFileSync(path.join(dir, '.venv', 'a.py'), '');
      fs.writeFileSync(path.join(dir, 'p.png'), Buffer.from([0x89, 0x50, 0xff, 0x00])); fs.writeFileSync(path.join(dir, 'big.csv'), Buffer.alloc(1024 * 1024 + 1, 65)); fs.writeFileSync(path.join(out, 'secret.txt'), 'secret');
      fs.symlinkSync(out, path.join(dir, 'link'), 'junction');
      const h = P.projectFiles(dir);
      assert.deepEqual({ ...h.files }, { 'a.js': 'é', 'src/b.json': '{}' });
      assert.deepEqual(h.others.sort(), ['big.csv', 'p.png']);
      assert.deepEqual(P.projectFiles(path.join(top, 'none')), { files: Object.create(null), others: [] }, 'a folder that is gone');
    } finally { try { fs.unlinkSync(path.join(dir, 'link')); } catch { /* not made */ } fs.rmSync(top, { recursive: true, force: true }); }
  });

  test('run-program: what the agent asks becomes what follows node, or a sentence', () => {
    const argv = (/** @type {any} */ a) => P.runArgv(a, (/** @type {string} */ p) => p.replace('C:\\proj\\', ''));
    assert.deepEqual(argv({ file: 'src/a.js', args: ['1', 2] }), ['src/a.js', '1', '2']);
    assert.deepEqual(argv({ file: './a.mjs' }), ['a.mjs']);
    assert.deepEqual(argv({ file: 'C:\\proj\\src\\a.js' }), ['src/a.js'], 'a full path of the project');
    assert.deepEqual(argv({ tests: true }), ['--test']);
    assert.deepEqual(argv({ tests: true, file: 'a.test.js' }), ['--test', 'a.test.js']);
    assert.deepEqual(argv({ code: 'console.log(1)', file: '', tests: false }), ['-e', 'console.log(1)'], 'a model often fills in what it does not use');
    for (const f of ['../a.js', 'src/../../a.js', '/etc/a.js', 'D:\\x\\a.js']) assert.match(argv({ file: f }).why, /Only a file of this project/, f);
    assert.match(argv({ file: 'index.html' }).why, /only JavaScript is/);
    assert.match(argv({ file: 'a.py' }).why, /only JavaScript is/);
    for (const x of [undefined, null, 'a', {}, { file: 7 }, { code: ' ' }]) assert.match(argv(x).why, /Nothing to run/);
    assert.match(argv({ code: 'x'.repeat(100001) }).why, /too long/);
  });

  test('run-program: the window\'s answer is words from a program nobody checked: every type and size is made here', () => {
    const good = P.readAnswer(JSON.stringify({ ended: 'done', out: 'a', err: '', end: JSON.stringify({ code: 0, pass: 2, fail: 0, wrote: ['x.txt'], gone: ['y.js'] }) }));
    assert.deepEqual(good, { ended: 'done', code: 0, out: 'a', err: '', wrote: ['x.txt'], gone: ['y.js'], tests: { pass: 2, fail: 0 } });
    const none = { ended: 'broke', code: 1, out: '', err: '', wrote: [], gone: [], tests: { pass: 0, fail: 0 } };
    for (const x of [undefined, null, 4, {}, 'not json', '[]', '"x"', 'null', 'x'.repeat(5_000_000)]) assert.deepEqual(P.readAnswer(x), none);
    const odd = P.readAnswer(JSON.stringify({ ended: 'done', out: { a: 1 }, err: ['x'], end: JSON.stringify({ code: 'no', pass: -1, fail: '3', wrote: [1, 'y'.repeat(999), null], gone: 'all' }) }));
    assert.deepEqual(odd, { ended: 'done', code: 1, out: '', err: '', wrote: ['y'.repeat(200)], gone: [], tests: { pass: 0, fail: 0 } }, 'no exit code is not a good end');
    assert.equal(P.readAnswer(JSON.stringify({ ended: 'done', out: 'x'.repeat(200000), end: '{"code":0}' })).out.length, P.RUN_WORDS);
  });

  test('run-program: what the agent is told, whatever the end', () => {
    const r = { ended: 'done', code: 0, out: '', err: '', wrote: [], gone: [], tests: { pass: 0, fail: 0 } };
    assert.deepEqual(P.runWords({ ...r, out: '4\n' }), { ok: true, text: '4' });
    assert.deepEqual(P.runWords(r), { ok: true, text: '(It ended well and printed nothing.)' });
    assert.match(P.runWords({ ...r, wrote: ['a.txt'] }).text, /It wrote a\.txt\. A run keeps no file/);
    // Qwen4, 2026-12-31: it deleted its own trial file in a run, and believed the project rid of it.
    assert.match(P.runWords({ ...r, gone: ['verify.js'] }).text, /It deleted verify\.js in its own copy only: the project still has it/);
    assert.deepEqual(P.runWords({ ...r, code: 1, out: 'a\n', err: 'Uncaught Error: b\n' }), { ok: false, text: 'The program ended with code 1.\na\nUncaught Error: b' });
    assert.match(P.runWords({ ...r, ended: 'time', code: 1, out: 'half' }).text, /stopped after 10 seconds[\s\S]*half/);
    assert.match(P.runWords({ ...r, ended: 'memory', code: 1 }).text, /more than 600 MB/);
    for (const ended of ['time', 'memory', 'stopped', 'broke']) assert.equal(P.runWords({ ...r, ended, code: 1 }).ok, false, ended);
    const long = P.runWords({ ...r, out: `start${'x'.repeat(50000)}the end` });
    assert.ok(long.text.length < 4200 && long.text.startsWith('start') && long.text.endsWith('the end') && /characters left out/.test(long.text), 'cut in the middle: a test\'s summary is at the end');
  });
  // The walls cover each other (one gone, the attempts of k54 still do not get out), so each is asked for here by itself, with
  // an Electron that only writes down what it is told.
  test('run-program: every wall of the closed window is up before the program is there', async () => {
    /** @type {any[]} */ const told = []; const say = (/** @type {string} */ what) => async (/** @type {any[]} */ ...a) => { told.push([what, ...a]); };
    const on = (/** @type {string} */ what) => (/** @type {any[]} */ ...a) => { told.push([what, ...a]); };
    const ses = {
      protocol: { handle: on('protocol') }, webRequest: { onBeforeRequest: on('request') }, on: on('session'),
      setPermissionRequestHandler: on('ask'), setPermissionCheckHandler: on('check'), setDevicePermissionHandler: on('device'),
      setProxy: say('proxy'), clearStorageData: say('storage'), clearCache: say('cache'),
    };
    const wc = {
      loadURL: say('load'), on: on('page'), debugger: { attach: on('debugger'), sendCommand: say('command') }, setWebRTCIPHandlingPolicy: on('webrtc'), setAudioMuted: on('muted'),
      setWindowOpenHandler: on('popup'), getOSProcessId: () => 0, forcefullyCrashRenderer: on('ended'),
      executeJavaScript: async (/** @type {string} */ code) => { told.push(['program', code]); return JSON.stringify({ ended: 'done', out: '', err: '', end: '{"code":0}' }); },
    };
    /** @type {any} */ let win; class BrowserWindow { constructor(/** @type {any} */ o) { win = o; this.webContents = wc; } destroy() { told.push(['destroyed']); } }
    const electron = { app: { getAppMetrics: () => [] }, BrowserWindow, session: { fromPartition: (/** @type {string} */ name, /** @type {any} */ o) => { told.push(['partition', name, o]); return ses; } } };
    const r = await P.createProgramRunner({ electron, nodeLike: 'function nodeLike() {}' }).run({ files: {}, others: [], argv: ['-e', '1'] });
    assert.equal(r.ended, 'done');
    const names = told.map((x) => x[0]); const one = (/** @type {string} */ what) => { const x = told.filter((y) => y[0] === what); assert.equal(x.length, 1, `${what}: ${x.length}`); return x[0].slice(1); };
    const loaded = names.indexOf('load'); const program = names.indexOf('program');
    const before = (/** @type {string} */ what, /** @type {number} */ n) => assert.ok(names.includes(what) && names.indexOf(what) < n, `${what} comes too late, or never: ${names}`);

    // The window: hidden, sandboxed, a partition of its own that is in memory and empty.
    assert.equal(win.show, false);
    const { session, ...prefs } = win.webPreferences; assert.equal(session, ses);
    assert.deepEqual([prefs.sandbox, prefs.contextIsolation, prefs.nodeIntegration, prefs.disableDialogs, prefs.preload], [true, true, false, true, undefined]);
    assert.deepEqual(one('partition'), ['lol-run', { cache: false }]);
    for (const what of ['storage', 'cache', 'proxy', 'request', 'ask', 'check', 'device', 'session', 'protocol']) before(what, loaded);

    // The network, three times: the policy the page comes with, every request cancelled, a proxy where nobody answers.
    const [scheme, page] = one('protocol'); assert.equal(scheme, 'lolrun');
    const h = page().headers; const policy = Object.fromEntries(h.get('content-security-policy').split(';').map((/** @type {string} */ x) => { const [k, ...v] = x.trim().split(' '); return [k, v.join(' ')]; }));
    assert.deepEqual(policy, { 'default-src': "'none'", 'script-src': "'unsafe-eval' blob:", 'worker-src': 'blob:', 'style-src': "'unsafe-inline'", 'form-action': "'none'", 'base-uri': "'none'" });
    assert.equal(h.get('x-dns-prefetch-control'), 'off');
    const [judge] = one('request'); const cancelled = (/** @type {string} */ url) => { let c; judge({ url }, (/** @type {any} */ a) => { c = a.cancel; }); return c; };
    for (const url of ['https://example.com/', 'http://127.0.0.1:4000/v1', 'ws://127.0.0.1/', 'file:///C:/Windows/win.ini', 'lolrun://program/other', 'lolrun://elsewhere/', 'blob:https://example.com/1', 'data:text/plain,1', 'devtools://devtools/']) assert.equal(cancelled(url), true, url);
    for (const url of ['lolrun://program/', 'about:blank', 'blob:lolrun://program/1']) assert.equal(cancelled(url), false, url);
    assert.deepEqual(one('proxy'), [{ mode: 'fixed_servers', proxyRules: 'http://127.0.0.1:9', proxyBypassRules: '<-loopback>' }]);

    // Nothing may be asked for, opened, downloaded or left.
    let may; one('ask')[0](null, 'media', (/** @type {boolean} */ x) => { may = x; }); assert.equal(may, false); assert.equal(one('check')[0](), false); assert.equal(one('device')[0](), false);
    const stops = (/** @type {any[]} */ [, what, f]) => { let stopped = false; f({ preventDefault: () => { stopped = true; } }); return [what, stopped]; };
    assert.deepEqual(told.filter((x) => x[0] === 'session').map(stops), [['will-download', true]]);
    assert.deepEqual(told.filter((x) => x[0] === 'page' && x[1] !== 'render-process-gone').map(stops), [['will-navigate', true], ['will-frame-navigate', true]]);
    assert.deepEqual(one('popup')[0](), { action: 'deny' });

    // What goes round the three: taken away before the page is there, and again in the worker before the program's first word.
    assert.deepEqual(one('webrtc'), ['disable_non_proxied_udp']);
    const [, , away] = /** @type {any[]} */ (told.find((x) => x[1] === 'Page.addScriptToEvaluateOnNewDocument'));
    const page2 = /** @type {any} */ ({ RTCPeerConnection: 1, webkitRTCPeerConnection: 1, WebTransport: 1, fetch: 1, print: 1 }); page2.window = page2; new Function('window', away.source)(page2);
    assert.deepEqual([Object.keys(page2).sort(), page2.print()], [['fetch', 'print', 'window'], undefined]);
    assert.deepEqual(told.filter((x) => x[0] === 'load').map((x) => x[1]), ['about:blank', 'lolrun://program/']);
    const last = names.lastIndexOf('load'); for (const what of ['command', 'webrtc', 'popup', 'page']) before(what, last);
    const code = one('program')[0]; const gone = /** @type {any} */ ({ WebTransport: 1, BroadcastChannel: 1, indexedDB: 1, caches: 1, postMessage: 1 });
    const source = JSON.parse(/\)\(("(?:[^"\\]|\\.)*"), \d+, \d+\)$/.exec(code)[1]); new Function('globalThis', 'nodeLike', source.replace('function nodeLike() {}', ''))(gone, () => {});
    assert.deepEqual(Object.keys(gone), ['postMessage']);
    assert.ok(source.indexOf('WebTransport') < source.indexOf('nodeLike('), 'before the program');
    assert.ok(last < program && names.indexOf('ended') > program && names.lastIndexOf('destroyed') === names.length - 1, `the renderer ended, then the window: ${names}`);
  });

  // The window gets 20 s a step to open, for a slow computer: a Stop must not wait for them.
  test('run-program: a Stop while the window is opening ends the run at once, and the window with it', async () => {
    let gone = false; const nothing = () => {}; const session = { protocol: { handle: nothing }, webRequest: { onBeforeRequest: nothing }, setPermissionRequestHandler: nothing, setPermissionCheckHandler: nothing, setDevicePermissionHandler: nothing, on: nothing, setProxy: async () => {}, clearStorageData: async () => {}, clearCache: async () => {} };
    const electron = { session: { fromPartition: () => session }, app: { getAppMetrics: () => [] }, BrowserWindow: class { webContents = { on: nothing, getOSProcessId: () => 0, loadURL: () => new Promise(nothing), forcefullyCrashRenderer: nothing }; destroy() { gone = true; } } };
    const stop = new AbortController(); const t0 = Date.now(); setTimeout(() => stop.abort(), 150);
    const r = await P.createProgramRunner({ electron, nodeLike: '' }).run({ files: {}, others: [], argv: ['-e', '1'] }, stop.signal);
    assert.equal(r.ended, 'stopped'); assert.ok(Date.now() - t0 < 2000 && gone, 'at once, and no window left');
  });
};
