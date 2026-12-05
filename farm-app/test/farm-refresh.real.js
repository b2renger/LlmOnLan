// The farm code refresh after an app update (archive K1: an update over the previous release's files), on real trees:
// TEST_AUTOMATION_PLAN step 4. Opt-in, after `npm run build` and an unpacked build (`npx electron-builder --win --dir`):
//
//   LOL_REFRESH_OLD=<an installed farm folder of the previous release, e.g. %APPDATA%\LlmOnLan Farm\farm>
//   node test/farm-refresh.real.js
//
// It only READS the old folder: what the refresh itself copies (farmCopyKeeps) goes into a temp folder, never the old
// config, secrets or venvs (stand-ins are written in their place). The new code is dist/win-unpacked/resources/farm
// (LOL_REFRESH_NEW names another). It runs the app's own copyTree under Electron's Node, as the Farm app does
// (copytree.test.js says why). The rest of a refresh (the Python swap, LiteLLM's pip, Ollama) downloads: not here.
'use strict';
const Module = require('module');
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const OLD = process.env.LOL_REFRESH_OLD;
const NEW = process.env.LOL_REFRESH_NEW || path.join(__dirname, '..', 'dist', 'win-unpacked', 'resources', 'farm');
if (!OLD) { console.log('skip farm-refresh.real: set LOL_REFRESH_OLD to an installed farm folder to run it'); process.exit(0); }
if (!process.versions.electron) {
    const r = spawnSync(require('electron'), [__filename], { stdio: 'inherit', env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' } });
    process.exit(r.status === null ? 1 : r.status);
}
if (!fs.existsSync(path.join(NEW, 'bin', 'lol.js'))) { console.error(`FAIL farm-refresh.real: no unpacked farm at ${NEW}`); process.exit(1); }

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-farm-refresh-'));
process.on('exit', () => { try { fs.rmSync(root, { recursive: true, force: true }); } catch { /* a file still held */ } });
const load = Module._load;
Module._load = function (req, ...rest) {
    if (req === 'electron') return { app: { getPath: () => path.join(root, 'userData'), getVersion: () => '0.0.0-test', isPackaged: false } };
    return load.call(this, req, ...rest);
};
const APP = path.join(__dirname, '..', 'build', 'main');
const { copyTree } = require(path.join(APP, 'copyTree.js'));
const { farmCopyKeeps } = require(path.join(APP, 'installer.js'));

// Every file under dir that keep() lets through, as relative paths.
const files = (dir, keep) => {
    const out = [];
    const walk = (rel) => {
        for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
            const r = rel ? path.join(rel, e.name) : e.name;
            if (!keep(r)) continue;
            if (e.isDirectory()) walk(r);
            else if (e.isFile()) out.push(r);
        }
    };
    walk('');
    return out;
};
const same = (a, b) => fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b));
const put = (dir, rel, from, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    if (from) fs.copyFileSync(from, path.join(dir, rel)); else fs.writeFileSync(path.join(dir, rel), text);
};

// The installed farm: its code as the last refresh left it, and stand-ins for what a refresh must keep.
const dst = path.join(root, 'userData', 'farm');
const oldFiles = files(OLD, farmCopyKeeps);
for (const r of oldFiles) put(dst, r, path.join(OLD, r));
const kept = {
    [path.join('.venv', 'pyvenv.cfg')]: 'home = stand-in\n', 'lol.config.json': '{"name":"stand-in"}\n',
    '.lol-id': 'stand-in-id\n', '.lol-secret': 'stand-in-secret\n', [path.join('litellm', 'config.generated.yaml')]: 'stand-in\n',
};
for (const [r, t] of Object.entries(kept)) put(dst, r, null, t);

const newFiles = files(NEW, farmCopyKeeps);
const changed = newFiles.filter((r) => !same(path.join(NEW, r), path.join(dst, r)));
// K2: one file the new release changes, held open with no sharing by another process (as WSL's bash holds
// vllm/serve.sh while vLLM runs): that file fails, every other file still arrives; released, the next start copies it.
let heldNote = 'no file changed: nothing held';
if (changed.length) {
    const held = changed[0];
    const ready = path.join(root, 'held');
    const holder = spawn('powershell.exe', ['-NoProfile', '-Command',
        `$f = [IO.File]::Open('${path.join(dst, held)}', 'Open', 'Read', 'None'); Set-Content -LiteralPath '${ready}' 'held'; Start-Sleep 120`], { stdio: 'ignore' });
    const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
    for (let n = 0; n < 100 && !fs.existsSync(ready); n++) pause(100);
    assert.ok(fs.existsSync(ready), 'the holder opened the file');
    let failedHeld;
    try { failedHeld = copyTree(NEW, dst, farmCopyKeeps); } finally { spawnSync('taskkill', ['/PID', String(holder.pid), '/T', '/F'], { stdio: 'ignore' }); }
    assert.equal(failedHeld.length, 1, `only the held file fails: ${JSON.stringify(failedHeld)}`);
    assert.ok(failedHeld[0].startsWith(held.replace(/\\/g, '/')), `the held file is named: ${failedHeld[0]}`);
    for (const r of newFiles) if (r !== held) assert.ok(same(path.join(NEW, r), path.join(dst, r)), `${r} arrived beside the held file`);
    for (let n = 0; n < 50; n++) { try { fs.closeSync(fs.openSync(path.join(dst, held), 'r+')); break; } catch { pause(100); } }
    heldNote = `${held.replace(/\\/g, '/')} held: ${failedHeld[0]}, the ${newFiles.length - 1} others copied`;
}
const t0 = Date.now();
assert.deepEqual(copyTree(NEW, dst, farmCopyKeeps), [], 'every file of the new code copied (the held one once released)');
const took = (Date.now() - t0) / 1000;
for (const r of newFiles) assert.ok(same(path.join(NEW, r), path.join(dst, r)), `${r} is the new release's`);
for (const [r, t] of Object.entries(kept)) assert.equal(fs.readFileSync(path.join(dst, r), 'utf8'), t, `${r} kept as it was`);
// A second start of the same version: nothing replaced (copyTree empties .replaced, then sets aside what it replaces).
assert.deepEqual(copyTree(NEW, dst, farmCopyKeeps), []);
const aside = path.join(dst, '.replaced');
assert.equal(fs.existsSync(aside) ? fs.readdirSync(aside).length : 0, 0, 'a second refresh replaces nothing');
// The refreshed farm's CLI loads all it requires, on this Electron's Node.
const help = spawnSync(process.execPath, [path.join(dst, 'bin', 'lol.js'), '--help'], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, encoding: 'utf8' });
assert.equal(help.status, 0, `lol --help: ${help.stderr}`);
// What the new release no longer ships stays (the refresh only adds and replaces): said, not failed.
const stale = oldFiles.filter((r) => !newFiles.includes(r));
console.log(`ok   farm-refresh.real: ${newFiles.length} files, ${changed.length} new or changed, copied in ${took.toFixed(1)} s on Node ${process.versions.node}; `
    + `config, ids and venv kept; a second refresh replaces nothing; lol --help runs. K2: ${heldNote}. Left from the old release: ${stale.length}`
    + `${stale.length ? ` (${stale.slice(0, 5).map((r) => r.replace(/\\/g, '/')).join(', ')}${stale.length > 5 ? ', …' : ''})` : ''}`);
