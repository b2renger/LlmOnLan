// The Ollama swap after an app update (OLLAMA_UPDATE_PLAN), on real binaries: TEST_AUTOMATION_PLAN step 4. Opt-in, like
// the farm's cancel test (it needs files a checkout does not hold), after `npm run build`:
//
//   LOL_SWAP_OLD=<a folder with an older ollama.exe and its lib/>
//   LOL_SWAP_ZIP=<the pinned release's ollama-windows-amd64.zip>
//   LOL_SWAP_MODELS=<an Ollama models folder holding one small model>   node test/ollama-swap.real.js
//
// Without them it says so and passes. Everything happens in a temp folder: a userData whose farm-runtime holds a COPY of
// the old Ollama and a runtime.json naming that copy (never the installed app's: the test refuses unless the bundled
// binary is inside its temp folder), a copy of the models folder; the compiled runtimeManager with `electron` stubbed;
// the zip served from 127.0.0.1 in place of GitHub's download. Run on 2026-12-04 by hand on the PRO 6000's own copies
// (0.33.0 → v0.40.21, the session's scripts); this is that run kept.
'use strict';
const Module = require('module');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const https = require('https');
const { execFileSync } = require('child_process');

const OLD = process.env.LOL_SWAP_OLD, ZIP = process.env.LOL_SWAP_ZIP, MODELS = process.env.LOL_SWAP_MODELS;
if (!OLD || !ZIP || !MODELS) {
    console.log('skip ollama-swap.real: set LOL_SWAP_OLD, LOL_SWAP_ZIP and LOL_SWAP_MODELS to run it');
    process.exit(0);
}
if (process.platform !== 'win32') { console.log('skip ollama-swap.real: written for the Windows build'); process.exit(0); }

// The swap unpacks the zip with the `tar` on the PATH, Windows' own (System32\tar.exe reads a zip) for the Farm app
// started from Windows; a Git Bash puts GNU tar first, which does not (seen 2026-12-05). The test runs as Windows does.
process.env.PATH = `${path.join(process.env.SystemRoot || 'C:\\Windows', 'System32')};${process.env.PATH}`;

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-ollama-swap-'));
// Whatever happens (a path that does not exist, a failed copy): the temp folder goes with the process.
process.on('exit', () => { try { fs.rmSync(root, { recursive: true, force: true }); } catch { /* an ollama.exe still held */ } });
const userData = path.join(root, 'userData');
const rt = path.join(userData, 'farm-runtime');
const models = path.join(root, 'models');
fs.mkdirSync(rt, { recursive: true });
fs.cpSync(OLD, path.join(rt, 'ollama'), { recursive: true });
fs.cpSync(MODELS, models, { recursive: true });
fs.writeFileSync(path.join(rt, 'runtime.json'), JSON.stringify({ ollama: path.join(rt, 'ollama', 'ollama.exe') }));

const load = Module._load;
Module._load = function (req, ...rest) {
    if (req === 'electron') return { app: { getPath: () => userData, getVersion: () => '0.0.0-test', isPackaged: false } };
    return load.call(this, req, ...rest);
};
// GitHub's download, answered from the local zip.
const srv = http.createServer((q, s) => { s.writeHead(200, { 'content-length': fs.statSync(ZIP).size }); fs.createReadStream(ZIP).pipe(s); });
const get = https.get;
let served = 0;
https.get = function (url, opts, cb) {
    if (String(url).startsWith('https://github.com/ollama/ollama/releases/download/')) {
        served++;
        return http.get(`http://127.0.0.1:${srv.address().port}/x.zip`, opts, cb);
    }
    return get.apply(this, arguments);
};

const APP = path.join(__dirname, '..', 'build', 'main');
const version = (bin) => {
    const out = execFileSync(bin, ['--version'], { env: { ...process.env, OLLAMA_HOST: '127.0.0.1:1' } }).toString();
    return (out.match(/version is ([\d.]+)/) || [null, out.trim()])[1];
};

(async () => {
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const rm = require(path.join(APP, 'runtimeManager.js'));
    const paths = require(path.join(APP, 'paths.js'));
    const bin = paths.bundledOllamaBin();
    assert.ok(path.resolve(bin).startsWith(path.resolve(root)), `the bundled Ollama must be the test's copy, not ${bin}`);
    const before = version(bin);
    const pin = (rm.RUNTIME_PINS && rm.RUNTIME_PINS['ollama/ollama']) || null;

    const due = await rm.ollamaUpdateDue();
    assert.ok(due, `a swap is due over ${before}`);
    const t0 = Date.now();
    const r = await rm.updateBundledOllama({ OLLAMA_MODELS: models });
    assert.equal(r.ok, true, `the swap: ${JSON.stringify(r)}`);
    assert.equal(served, 1, 'the pinned zip was fetched once');
    const after = version(paths.bundledOllamaBin());
    assert.ok(after.includes(due), `the bundled Ollama is now ${due}: ${after}`);
    assert.ok(!fs.existsSync(path.join(rt, 'ollama.next')), 'no ollama.next left');
    assert.equal(await rm.ollamaUpdateDue(), null, 'nothing is due any more');
    const again = await rm.updateBundledOllama({ OLLAMA_MODELS: models });
    assert.equal(again.ok, true, 'a second start does nothing and succeeds');
    assert.equal(served, 1, 'and fetches nothing');
    console.log(`ok   ollama-swap.real: ${before} -> ${after} (pin ${pin || due}) in ${((Date.now() - t0) / 1000).toFixed(1)} s; ${r.message || ''}`.trim());
})().catch((e) => { console.error(`FAIL ollama-swap.real: ${e.message}`); process.exitCode = 1; }).finally(() => {
    srv.close();
    try { fs.rmSync(root, { recursive: true, force: true }); } catch { /* an ollama.exe still held: the temp folder stays */ }
});
