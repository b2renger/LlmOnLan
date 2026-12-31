// The Farm app's supervisor and its stops, against the COMPILED output (build/main/*.js, `npm run build` first), with
// stubs: no process is started or killed, no port is touched (docs/archive/plans/VLLM_MANAGED_PLAN.md §3.12, §3.13, §11.1-19).
//   - stop() runs `lol down` before the tree-kill (it stops the vLLM the farm runs);
//   - stop({keepEngine}) (the share toggle) runs no `lol down` and kills only `lol up`'s own pid;
//   - a crash restart reaps the dead run's processes before the new `lol up`;
//   - reapStaleFarm kills what the runtime file records and never runs `lol down` (vLLM is not a pid there);
//   - the Linux autostart entry quotes the AppImage's path;
//   - a dev box's models, venvs and config backups stay out of the farm copy and the installer (electron-builder's
//     own matcher on electron-builder.yml's filter, beside installer.ts's farmCopyKeeps).
//
//   cd farm-app && npm run build && node test/supervisor.test.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { EventEmitter } = require('events');
const childProcess = require('child_process');

const BUILD = path.join(__dirname, '..', 'build', 'main');
const calls = [];
const stub = (name, exports) => {
    const f = name === 'electron' ? require.resolve('electron', { paths: [BUILD] }) : path.join(BUILD, `${name}.js`);
    require.cache[f] = { id: f, filename: f, loaded: true, exports };
};
const fresh = (name) => { const f = path.join(BUILD, `${name}.js`); delete require.cache[f]; return require(f); };

const farmDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-farmapp-test-'));
stub('electron', { app: { getVersion: () => '0.0.0-test', getPath: () => farmDir } });
stub('paths', {
    farmRoot: () => farmDir, lolEntry: () => path.join(farmDir, 'bin', 'lol.js'),
    bundledPython: () => 'python', pythonDir: () => farmDir, ollamaDir: () => farmDir,
});
const logged = [];   // what the supervisor writes to farm.log
const FARM_LOG_STUB = { appendFarmLog: (t) => { logged.push(String(t)); } };
stub('farmLog', FARM_LOG_STUB);
const UTIL_STUB = {
    killTree: async (pid) => { calls.push(['killTree', pid]); },
    killOne: async (pid) => { calls.push(['killOne', pid]); },
    waitForHttp: async () => true,
    httpGetJson: async () => ({ ips: [], proxyPort: 4000 }),
};
stub('util', UTIL_STUB);
let lolDownGate = null;   // a promise `lol down` waits for (a slow vLLM stop), when a test sets one
const FARM_PROCESS_STUB = {
    reapStaleFarm: async () => { calls.push(['reap']); },
    lolDown: async (env) => { calls.push(['lolDown', env.ELECTRON_RUN_AS_NODE]); if (lolDownGate) await lolDownGate; },
    runtimeFile: () => path.join(farmDir, '.lol-runtime.json'),
};
stub('farmProcess', FARM_PROCESS_STUB);
// `lol up` itself: a fake child.
let nextPid = 1000; const spawned = [];
childProcess.spawn = (cmd, args) => {
    const c = new EventEmitter();
    c.pid = ++nextPid; c.stdout = new EventEmitter(); c.stderr = new EventEmitter();
    spawned.push(c); calls.push(['spawn', c.pid, args.slice(-2).join(' ')]);
    return c;
};

let passed = 0;
const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const settle = () => new Promise((r) => setTimeout(r, 20));

test('stop() (Quit, the Stop button) runs `lol down` first, then the tree-kill as a backstop, then the reap', async () => {
    const { FarmSupervisor } = fresh('farmSupervisor');
    const sup = new FarmSupervisor();
    await sup.start();
    assert.equal(sup.getState().status, 'ready');
    const pid = spawned[spawned.length - 1].pid;
    calls.length = 0;
    await sup.stop();
    assert.deepEqual(calls, [['lolDown', '1'], ['killTree', pid], ['reap']]);
    assert.equal(sup.getState().status, 'stopped');
    // No farm ran and none is recorded: nothing to stop, so no `lol down` (it could boot WSL for nothing).
    calls.length = 0;
    await sup.stop();
    assert.deepEqual(calls, [['reap']]);
    fs.writeFileSync(path.join(farmDir, '.lol-runtime.json'), '{}');
    calls.length = 0;
    await sup.stop();
    assert.deepEqual(calls, [['lolDown', '1'], ['reap']], 'a run recorded by a farm this app no longer holds: stopped too');
    fs.unlinkSync(path.join(farmDir, '.lol-runtime.json'));
});

test('stop({keepEngine}) (the share toggle) runs no `lol down` and kills only `lol up`, never its tree', async () => {
    const { FarmSupervisor } = fresh('farmSupervisor');
    const sup = new FarmSupervisor();
    await sup.start();
    const pid = spawned[spawned.length - 1].pid;
    calls.length = 0;
    await sup.stop({ keepState: true, keepEngine: true });
    assert.deepEqual(calls, [['killOne', pid], ['reap']]);
    assert.equal(sup.getState().status, 'ready', 'keepState: the screen does not flash "stopped"');
});

test('a crash of `lol up` is restarted only after the dead run\'s processes are reaped', async () => {
    const { FarmSupervisor } = fresh('farmSupervisor');
    const sup = new FarmSupervisor();
    await sup.start();
    const dead = spawned[spawned.length - 1];
    calls.length = 0;
    logged.length = 0;
    dead.emit('exit', 1);
    await settle();
    assert.deepEqual(calls.map((c) => c[0]), ['reap', 'spawn'], JSON.stringify(calls));
    assert.ok(logged.some((l) => /The farm's process exited \(code 1\)\. The Farm app starts it again \(1 of 5\)\.\n$/.test(l)),
        `the exit and the restart are in the log people are sent to (review 2026-12-21 L10): ${JSON.stringify(logged)}`);
    assert.ok(!calls.some((c) => c[0] === 'lolDown' || c[0] === 'killTree'), 'a crash stops nothing: the next `lol up` keeps vLLM');
    await settle();
    assert.equal(sup.getState().status, 'ready');
    // A stop() while the reap runs: no restart after it.
    const again = spawned[spawned.length - 1];
    calls.length = 0;
    again.emit('exit', 1);
    await sup.stop({ keepState: true });
    await settle();
    assert.ok(!calls.some((c) => c[0] === 'spawn'), JSON.stringify(calls));
});

test('Quit after the farm kept crashing still runs `lol down`: a `lol up` that kept vLLM may have left no runtime file', async () => {
    const { FarmSupervisor } = fresh('farmSupervisor');
    const sup = new FarmSupervisor();
    await sup.start();
    sup.crashRestarts = 5;   // the restarts used up (each reaped the dead run's runtime file)
    logged.length = 0;
    spawned[spawned.length - 1].emit('exit', 1);
    assert.ok(logged.some((l) => /exited \(code 1\) and is not started again: 5 restarts are used up/.test(l)), JSON.stringify(logged));
    await settle();
    assert.equal(sup.getState().status, 'error', 'it gave up after 5 restarts');
    assert.ok(!fs.existsSync(path.join(farmDir, '.lol-runtime.json')), 'no runtime file, no child');
    calls.length = 0;
    await sup.stop();
    assert.deepEqual(calls, [['lolDown', '1'], ['reap']], JSON.stringify(calls));
});

test('a stop says "stopping" while `lol down` runs, and a Start meanwhile waits for it to end', async () => {
    const { FarmSupervisor } = fresh('farmSupervisor');
    const sup = new FarmSupervisor();
    await sup.start();
    let release; lolDownGate = new Promise((r) => { release = r; });
    const states = []; sup.on('state', (s) => states.push(s.status));
    calls.length = 0;
    const stopped = sup.stop();
    await settle();
    assert.equal(sup.getState().status, 'stopping');
    assert.match(sup.getState().message, /^Stopping the farm… With vLLM this can take a minute, while it frees the GPU\.$/);
    const started = sup.start();
    await settle();
    assert.ok(!calls.some((c) => c[0] === 'spawn'), 'no `lol up` while `lol down` stops vLLM: it would keep the vLLM being stopped');
    lolDownGate = null; release();
    await stopped; await started;
    assert.deepEqual(calls.map((c) => c[0]), ['lolDown', 'killTree', 'reap', 'spawn'], JSON.stringify(calls));
    assert.deepEqual(states.slice(0, 2), ['stopping', 'stopped']);
    assert.equal(sup.getState().status, 'ready');
    calls.length = 0;
    await sup.stop({ keepState: true, keepEngine: true });
    assert.ok(!states.slice(-1).includes('stopping') && sup.getState().status === 'ready', 'the share toggle\'s restart shows no stop');
});

test('the share toggle in index.ts keeps the engine; Quit and Stop do not; Quit keeps the window up while the farm stops', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'index.ts'), 'utf8');
    assert.ok(/set-share-network[\s\S]*?supervisor\.stop\(\{ keepState: true, keepEngine: true \}\)/.test(src));
    assert.ok(/before-quit[\s\S]*?supervisor\.stop\(\)\.finally\(\(\) => app\.exit\(0\)\)/.test(src) && /farm-stop', async \(\) => \{ await supervisor\.stop\(\);/.test(src));
    assert.ok(/before-quit[\s\S]*?quitting = true;[\s\S]*?appendFarmLog\('The Farm app is closing/.test(src), 'a Quit leaves its line in the log: a closed Farm app is told from a killed one');
    assert.ok(/win\.on\('close', \(e\) => \{ if \(process\.platform !== 'darwin'\) \{ e\.preventDefault\(\); app\.quit\(\); \} \}\)/.test(src), 'closing the window goes through Quit, the window kept');
    assert.ok(/win\.on\('closed', \(\) => \{ win = null; \}\)/.test(src) && /second-instance', \(\) => \{ if \(win && !win\.isDestroyed\(\)\)/.test(src), 'a second launch during a stop never touches a destroyed window');
    const ui = fs.readFileSync(path.join(__dirname, '..', 'renderer', 'app.js'), 'utf8');
    assert.ok(/stopping: 'Stopping…'/.test(ui) && /toggle\.disabled = transient\(s\.status\)/.test(ui) && /status === 'stopping'/.test(ui), 'the window says it and Start/Stop waits');
});

test('reapStaleFarm kills what the runtime file records, only while it is still the farm\'s program, and never runs `lol down`', async () => {
    delete require.cache[path.join(BUILD, 'farmProcess.js')];
    const realExecFile = childProcess.execFile;
    let execs = 0;
    childProcess.execFile = (...a) => { execs++; return realExecFile(...a); };
    try {
        const { reapStaleFarm, commandLines } = require(path.join(BUILD, 'farmProcess.js'));
        const rt = path.join(farmDir, '.lol-runtime.json');
        // Review n° 30 (2026-12-08): a restart or a logout runs no quit handler, the record outlives it, and Windows gives
        // its numbers to other programs; the reap tree-killed whatever held them. Each number's command line now decides.
        const farm = farmDir.toUpperCase();   // as a command line may spell it: another case, backslashes
        const own = (exe) => `"${farm}\\${exe}" --port 1`;
        const lines = new Map([
            [501, own('.venv\\Scripts\\litellm.exe')],            // LiteLLM, from the farm's venv: killed
            [502, '"C:\\Program Files\\Editor\\editor.exe" notes.txt'],   // a person's program holding a recorded number: left
            [503, null],                                          // a number whose program cannot be read: left
            [504, own('.searxng\\venv\\Scripts\\python.exe -m searx.webapp')],   // SearXNG: killed
            [505, `${farm}-old\\.venv\\python.exe`],              // a folder whose name only begins like the farm's: left
            [601, 'C:\\WINDOWS\\system32\\cmd.exe /d /s /c "ollama serve"'],   // the farm's Ollama, through cmd.exe: killed
            [602, '"C:\\Users\\me\\AppData\\Local\\Programs\\Ollama\\ollama app.exe"'],   // the Ollama app's tray: left
        ]);
        fs.writeFileSync(rt, JSON.stringify({
            litellmPid: 501, searxngPid: 502, kokoroPid: null, extractPid: 503, classifyPid: 504, sttPid: 505, busPid: 777,
            embedPid: null, llamacppPid: null, ollamaPids: [601, 602],
            vllm: { platform: 'win32', distro: 'Ubuntu', root: '/home/me/lol-vllm', port: 8100 },
        }));
        calls.length = 0;
        await reapStaleFarm(farmDir, { linesOf: async () => lines, alive: (p) => p !== 777 });
        assert.deepEqual(calls.filter((c) => c[0] === 'killTree').map((c) => c[1]).sort(), [501, 504, 601], 'the farm\'s own programs, and only them');
        assert.ok(!calls.some((c) => c[0] === 'lolDown' || c[0] === 'spawn') && execs === 0, 'no `lol down`, nothing spawned');
        assert.ok(!fs.existsSync(rt), 'the stale record is dropped');
        // The reader: PowerShell's lines on Windows (a number with no command line is unreadable), /proc on Linux.
        const ps = await commandLines([11, 12, 13], 'win32', (cmd, args, opts, cb) => { cb(null, `11\t"C:\\farm\\x.exe" -a\r\n12\t\r\n`); });
        assert.deepEqual([...ps], [[11, '"C:\\farm\\x.exe" -a'], [12, null], [13, null]]);
        // Asked to write UTF-8 into the pipe: a farm under C:\Users\Élève keeps its own programs (night n° 49: the line
        // undone, no test failed; farm/src/proc.js's twin has the same check in the farm suite).
        let seen = null;
        const enc = await commandLines([31], 'win32', (cmd, args, opts, cb) => { seen = { args, opts }; cb(null, '31\t"C:\\Users\\Élève\\LlmOnLan\\farm\\.venv\\Scripts\\litellm.exe"\r\n'); });
        assert.match(seen.args[seen.args.length - 1], /^\[Console\]::OutputEncoding = \[Text\.Encoding\]::UTF8; /, 'PowerShell writes UTF-8');
        assert.equal(seen.opts.encoding, 'utf8');
        assert.match(enc.get(31), /Élève/);
        const lx = await commandLines([21], 'linux', undefined, () => '/home/a/farm/.venv/bin/python\0-m\0searx.webapp\0');
        assert.equal(lx.get(21), '/home/a/farm/.venv/bin/python -m searx.webapp');
    } finally {
        childProcess.execFile = realExecFile;
        // The stub back (review 2026-11-19): left real, every later supervisor ran the real `lol down` and reap, and
        // the last test hung in it.
        stub('farmProcess', FARM_PROCESS_STUB);
    }
});

test('the Linux autostart entry runs the AppImage, its path quoted as the Desktop Entry spec asks', () => {
    const { autostartEntry } = fresh('util');
    // The stub back at once (review 2026-11-19): left real, every later supervisor polled 127.0.0.1:41997 for real, so
    // the suite passed only while the farm people use was up on this box, and hung 5 minutes otherwise.
    stub('util', UTIL_STUB);
    assert.equal(autostartEntry('/home/me/Apps/LlmOnLan Farm-0.0.43-arm64.AppImage'),
        '[Desktop Entry]\nType=Application\nName=LlmOnLan Farm\nExec="/home/me/Apps/LlmOnLan Farm-0.0.43-arm64.AppImage"\nX-GNOME-Autostart-enabled=true\n');
    assert.equal(/^Exec=(.*)$/m.exec(autostartEntry('/a/50%$x"y`z\\w.AppImage'))[1], '"/a/50%%\\$x\\"y\\`z\\\\\\\\w.AppImage"');
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'index.ts'), 'utf8');
    assert.ok(/'autostart', 'llmonlan-farm\.desktop'/.test(src) && /process\.env\.APPIMAGE/.test(src));
});

test('the wizard run again keeps the farm\'s config (its model folder above all); Ollama never starts on a folder gone missing (review m2, M4, M5)', () => {
    const cfg = path.join(farmDir, 'lol.config.json');
    stub('paths', {
        farmRoot: () => farmDir, lolEntry: () => path.join(farmDir, 'bin', 'lol.js'), farmConfigFile: () => cfg, bundledFarmSource: () => farmDir,
        bundledPython: () => 'python', bundledOllamaBin: () => 'ollama', pythonDir: () => farmDir, ollamaDir: () => farmDir,
    });
    stub('store', { loadSettings: () => ({}), updateSettings: () => {} });
    stub('runtimeManager', { ensureRuntime: async () => {} });
    stub('copyTree', { copyTree: () => [] });
    const { farmConfigFor, ollamaModelsEnv } = fresh('installer');
    const before = JSON.stringify({ name: 'Studio', storage: { dir: 'F:\\LLM' }, models: [{ id: 'qwen3:8b', default: true }], proxy: { host: '0.0.0.0', port: 4100 }, admin: { token: 'old' } });
    const c = farmConfigFor(before, 'tok', false, 'auto', { id: 'qwen3:8b', reader: null });
    assert.deepEqual(c.storage, { dir: 'F:\\LLM' }, 'the model folder stays');
    assert.deepEqual([c.name, c.models[0].id, c.proxy.port, c.proxy.host, c.admin.token, c.beacon.enabled], ['Studio', 'qwen3:8b', 4100, '127.0.0.1', 'tok', false], 'the panel\'s settings stay; only what the wizard sets changes');
    assert.equal(farmConfigFor(null, 'tok', true, 8192, { id: 'gemma4:26b', reader: null }).ollama.contextLength, 8192, 'a first run as before');
    // Ollama's folder: the farm's (with its marker), one lent (never pruned), one gone missing (refused, said).
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-farmapp-store-'));
    try {
        assert.throws(() => ollamaModelsEnv(JSON.stringify({ storage: { dir } })), /is missing \(is its drive plugged in\?\)/);
        fs.writeFileSync(path.join(dir, '.lol-storage'), '{}');
        assert.deepEqual(ollamaModelsEnv(JSON.stringify({ storage: { dir } })), { OLLAMA_MODELS: path.join(dir, 'ollama') });
        assert.deepEqual(ollamaModelsEnv(JSON.stringify({ storage: { dir, ollama: 'E:\\ollama' } })), { OLLAMA_MODELS: 'E:\\ollama', OLLAMA_NOPRUNE: '1' });
        assert.deepEqual(ollamaModelsEnv(JSON.stringify({})), {});
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// Review 2026-12-21 L10: a log over 5 MB was emptied at an app start, and with it the record of why a farm that had
// served for a day stopped. It is kept beside the new one, once.
test('farm.log past its size is kept as farm.log.1 at a start, not emptied; a small one is appended to', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-farmlog-test-'));
    const f = path.join(dir, 'farm.log');
    stub('electron', { app: { getVersion: () => '0.0.0-test', getPath: () => dir } });
    const realFarmLog = () => { const p = path.join(BUILD, 'farmLog.js'); delete require.cache[p]; return require(p); };
    try {
        // A small log: appended to, nothing set aside.
        fs.writeFileSync(f, 'yesterday: the farm stopped because of X\n');
        realFarmLog().appendFarmLog('a new start');
        assert.match(fs.readFileSync(f, 'utf8'), /^yesterday: the farm stopped because of X\n\S+ a new start\n$/);
        assert.ok(!fs.existsSync(`${f}.1`));
        // Past the cap: the old file is beside the new one, whole; the new one holds only this start.
        const old = `the last lines before the farm stopped\n${'x'.repeat(6 * 1024 * 1024)}\n`;
        fs.writeFileSync(f, old);
        const L = realFarmLog();
        L.appendFarmLog('a start after trouble');
        assert.equal(fs.readFileSync(`${f}.1`, 'utf8'), old, 'what the farm wrote before it stopped can still be read');
        assert.match(fs.readFileSync(f, 'utf8'), /^\S+ a start after trouble\n$/);
        // Once per app run: a second line is appended, nothing moves again.
        L.appendFarmLog('and it goes on');
        assert.equal(fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).length, 2);
        // An older farm.log.1 is replaced by the newer one, never piled up.
        fs.writeFileSync(f, `newer${'y'.repeat(6 * 1024 * 1024)}`);
        realFarmLog().appendFarmLog('again');
        assert.ok(fs.readFileSync(`${f}.1`, 'utf8').startsWith('newer'));
        assert.deepEqual(fs.readdirSync(dir).sort(), ['farm.log', 'farm.log.1']);
    } finally {
        stub('electron', { app: { getVersion: () => '0.0.0-test', getPath: () => farmDir } });
        stub('farmLog', FARM_LOG_STUB);
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test('the update check reads the releases feed, and the GitHub API only when the feed holds no farm release (2026-11-10: a 403)', async () => {
    const { checkFarmUpdate } = fresh('updater');
    const REL = 'https://github.com/b2renger/LlmOnLan/releases/tag/';
    // As github.com writes it: each entry's own link, and a release note's links escaped inside its content.
    const feed = (...tags) => tags.map((t) => `<entry><link rel="alternate" type="text/html" href="${REL}${t}"/>`
        + `<content type="html">&lt;a href=&quot;${REL}farm-v9.9.9&quot;&gt;notes&lt;/a&gt;</content></entry>`).join('');
    const answers = (map) => { const seen = []; return { seen, get: async (url) => { seen.push(url); return map[url] || { status: 0, body: '' }; } }; };
    const FEED = 'https://github.com/b2renger/LlmOnLan/releases.atom';
    const API = 'https://api.github.com/repos/b2renger/LlmOnLan/releases?per_page=30';

    let a = answers({ [FEED]: { status: 200, body: feed('v0.2.16', 'farm-v0.0.52', 'farm-v0.0.51') } });
    assert.deepEqual(await checkFarmUpdate(a.get), { current: '0.0.0-test', latest: '0.0.52', updateAvailable: true, url: `${REL}farm-v0.0.52` });
    assert.deepEqual(a.seen, [FEED], 'no API request, and a link inside a release note is not a release');

    a = answers({ [FEED]: { status: 200, body: feed('v0.2.20', 'v0.2.19') }, [API]: { status: 200, body: JSON.stringify([{ tag_name: 'v0.2.20' }, { tag_name: 'farm-v0.0.40' }]) } });
    assert.equal((await checkFarmUpdate(a.get)).latest, '0.0.40', 'the feed has no farm release: the API');
    assert.deepEqual(a.seen, [FEED, API]);

    a = answers({ [API]: { status: 403, body: '{"message":"API rate limit exceeded"}' } });
    assert.equal((await checkFarmUpdate(a.get)).error, 'GitHub API 403', 'both closed: said, not a silent "up to date"');
});

test('a dev box\'s models, venvs, config backups and move journal stay out of the app\'s farm copy and out of the installer (review PKG-1)', () => {
    const { farmCopyKeeps } = fresh('installer');   // the app's copy (an update, a dev run from ../farm)
    // The installer's copy: electron-builder.yml's ../farm filter, run by electron-builder's own matcher.
    const yml = fs.readFileSync(path.join(__dirname, '..', 'electron-builder.yml'), 'utf8');
    const patterns = [.../- from: \.\.\/farm\r?\n([\s\S]*?)\n\s*- from:/.exec(yml)[1].matchAll(/^\s*- "([^"]+)"\s*$/gm)].map((m) => m[1]);
    const { FileMatcher } = require(require.resolve('app-builder-lib/out/fileMatcher', { paths: [path.join(__dirname, '..')] }));
    const root = path.resolve('/farm');
    const ships = new FileMatcher(root, 'farm', (s) => s, patterns).createFilter();
    const both = (rel) => { const r = path.join(...rel.split('/')); return [farmCopyKeeps(r), ships(path.join(root, r), { isDirectory: () => false })]; };
    for (const rel of ['.venv/pyvenv.cfg', '.searxng/venv/x', '.extract/venv/x', '.kokoro/x', '.classify/venv/pyvenv.cfg',
        '.stt/venv/pyvenv.cfg', '.svg/installed.json', '.models/x.gguf', '.llamacpp/b11836/llama-server.exe', '.strata/app/strata.py', 'src/pysvc/__pycache__/x.pyc',
        '.lol-runtime.json', '.lol-id', '.lol-secret', '.lol-storage-move.json', 'lol.config.json',
        'lol.config.json.before-managed-vllm', 'litellm/config.generated.yaml']) assert.deepEqual(both(rel), [false, false], rel);
    for (const rel of ['src/commands/up.js', 'vllm/serve.sh', 'vllm/svg_hook/sitecustomize.py', 'bin/lol.js', 'lol.config.example.json', 'contract/snapshot.schema.json'])
        assert.deepEqual(both(rel), [true, true], rel);
});

test('the LiteLLM update after an app update shows as a start (Starting…, a spinner, the toggle greyed out), never over a running farm (review 2026-11-15, H4)', async () => {
    const { FarmSupervisor } = fresh('farmSupervisor');
    const sup = new FarmSupervisor();
    const seen = [];
    sup.on('state', (s) => seen.push(`${s.status}|${s.message || ''}`));
    sup.announce('Updating the farm after the app update (LiteLLM): a minute or two…');
    assert.equal(sup.getState().status, 'starting', 'from rest, the wait is a start: the renderer\'s transient state');
    assert.equal(seen[0], 'starting|Updating the farm after the app update (LiteLLM): a minute or two…', 'and the window is told');
    await sup.start();
    assert.equal(sup.getState().status, 'ready');
    assert.equal(sup.getState().message, undefined, 'the update\'s words do not outlive it');
    sup.announce('Updating…');
    assert.equal(sup.getState().status, 'ready', 'a running farm is never relabelled');
    await sup.stop();
    sup.announce('Updating again…');
    assert.equal(sup.getState().status, 'starting', 'a stopped farm can show it');
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'installer.ts'), 'utf8');
    assert.ok(src.includes("'--retries', '1', '--timeout', '10'"), 'pip gives up quickly offline: the farm starts on the LiteLLM it has');
    assert.ok(fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'index.ts'), 'utf8')
        .includes('await refreshFarmCodeIfUpdated(app.getVersion(), (message) => supervisor.announce(message));'), 'the start announces it');
});

test('after an app update the bundled Python is swapped only for a newer pin of the same CPython, and every farm venv is checked (RUNTIME_UPDATE_PLAN)', () => {
    const { pythonSwap } = fresh('runtimeManager');
    assert.equal(pythonSwap(undefined, '20261124', '3.12.16', '3.12.16'), 'swap', 'no record: installed before the record, so older');
    assert.equal(pythonSwap('20261110', '20261124', '3.12.16', '3.12.16'), 'swap');
    assert.equal(pythonSwap('20261124', '20261124', '3.12.16', '3.12.16'), 'current');
    assert.equal(pythonSwap('20261201', '20261124', '3.12.16', '3.12.16'), 'current', 'never back to an older pin');
    assert.equal(pythonSwap('20261110', '20261124', '3.12.15', '3.12.16'), 'other-cpython', 'another CPython: its venvs would need rebuilding');
    assert.equal(pythonSwap(undefined, '20261124', null, '3.12.16'), 'other-cpython', 'a Python that does not answer is left alone');
    const { farmVenvPythons } = fresh('installer');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-venvs-'));
    for (const v of ['.venv', '.searxng/venv', 'node_modules/x/venv', 'src']) fs.mkdirSync(path.join(root, v), { recursive: true });
    for (const v of ['.venv', '.searxng/venv', 'node_modules/x/venv']) fs.writeFileSync(path.join(root, v, 'pyvenv.cfg'), 'home = x\n');
    const bin = process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python'];
    assert.deepEqual(farmVenvPythons(root).sort(), [path.join(root, '.searxng', 'venv', ...bin), path.join(root, '.venv', ...bin)].sort(),
        'the LiteLLM and SearXNG venvs, never one inside node_modules');
    const { builtOn } = fresh('runtimeManager');
    const base = path.join(root, 'farm-runtime', 'python');
    fs.writeFileSync(path.join(root, '.venv', 'pyvenv.cfg'), `home = ${base.toUpperCase()}\nversion = 3.12.14\n`);
    fs.writeFileSync(path.join(root, '.searxng', 'venv', 'pyvenv.cfg'), 'home = C:\\Python312\n');
    assert.deepEqual(farmVenvPythons(root).filter(builtOn(process.platform === 'win32' ? base : base.toUpperCase())), [path.join(root, '.venv', ...bin)],
        'only a venv built on the bundled Python is checked: one made with another Python never blocks the swap');
    fs.rmSync(root, { recursive: true, force: true });
    assert.ok(fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'installer.ts'), 'utf8')
        .indexOf('await updateBundledPython(') < fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'installer.ts'), 'utf8').indexOf('await repairLitellmVenv()'),
        'the Python is swapped before pip runs on it');
});

test('after an app update the bundled Ollama is swapped for the pinned one when older, never for an older one (OLLAMA_UPDATE_PLAN)', () => {
    const { parseOllamaVersion, cmpVersion, ollamaSwap } = fresh('runtimeManager');
    // What `ollama --version` printed on 2026-12-04, with no server on its OLLAMA_HOST (0.33.0) and the two-line form.
    assert.equal(parseOllamaVersion('Warning: could not connect to a running Ollama instance\nWarning: client version is 0.33.0\n'), '0.33.0');
    assert.equal(parseOllamaVersion('ollama version is 0.40.21\nWarning: client version is 0.33.0\n'), '0.33.0', 'the binary asked about, not the server that answered');
    assert.equal(parseOllamaVersion('ollama version is 0.40.21\n'), '0.40.21');
    assert.equal(parseOllamaVersion('something else'), null);
    assert.ok(cmpVersion('0.40.21', 'v0.40.16') > 0 && cmpVersion('0.33.0', 'v0.40.21') < 0 && cmpVersion('v0.40.21', '0.40.21') === 0);
    assert.ok(cmpVersion('0.40.3', '0.40.21') < 0, 'numbers, not strings');
    assert.equal(ollamaSwap('0.33.0', 'v0.40.21'), 'swap', "the PRO 6000's, 2026-12-04");
    assert.equal(ollamaSwap('0.40.21', 'v0.40.21'), 'current');
    assert.equal(ollamaSwap('0.41.0', 'v0.40.21'), 'current', 'never back to an older one');
    assert.equal(ollamaSwap(null, 'v0.40.21'), 'swap', 'one that does not say its version is replaced');
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'installer.ts'), 'utf8');
    assert.ok(src.indexOf('await repairLitellmVenv()') < src.indexOf('await updateBundledOllama(ollamaModelsEnv())')
        && src.indexOf('await updateBundledOllama(ollamaModelsEnv())') < src.indexOf('updateSettings({ farmCodeVersion: appVersion })'),
        "the Ollama is swapped in the refresh, on the farm's own models folder, before the refresh counts as done (a failed one is tried again)");
    const idx = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'index.ts'), 'utf8');
    const refresh = idx.indexOf('await refreshFarmCodeIfUpdated(');
    assert.ok(refresh > 0 && idx.lastIndexOf('await reapStaleFarm();', refresh) > idx.lastIndexOf('if (settings.installed', refresh),
        "the last run's leftovers are reaped before the refresh: a running Ollama holds the folder the swap renames");
    const rm = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'runtimeManager.ts'), 'utf8');
    assert.ok(rm.includes("OLLAMA_HOST: '127.0.0.1:1'"), 'the version is the binary\'s own: no running Ollama answers for it');
    assert.ok(rm.includes("OLLAMA_NOPRUNE: '1'"), 'the check that serves the farm\'s models folder never prunes it');
});

test("a broken manifests-v2 entry is moved aside only when its manifests/ twin is whole and nothing is left to prune (the owner's yes, 2026-12-04 16:57)", () => {
    const { staleV2Entries, moveAsideStaleV2 } = fresh('runtimeManager');
    const store = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-olstore-'));
    try {
        const d = (c) => `sha256:${c.repeat(64)}`;
        const put = (rel, obj) => { const f = path.join(store, ...rel.split('/')); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(obj)); };
        const blob = (c, size) => { fs.mkdirSync(path.join(store, 'blobs'), { recursive: true }); fs.writeFileSync(path.join(store, 'blobs', `sha256-${c.repeat(64)}`), 'x'.repeat(size)); };
        const man = (cfg, ...layers) => ({ schemaVersion: 2, config: { digest: d(cfg), size: 3 }, layers: layers.map((l) => ({ digest: d(l), size: 5 })) });
        blob('1', 3); blob('2', 5); blob('3', 5); blob('4', 5); blob('6', 3);
        // a: the PRO 6000's case. v2 names a config that is gone and the layer its v1 twin names; v1 is whole.
        put('manifests-v2/ollama.com/library/a/latest', man('9', '2'));
        put('manifests/registry.ollama.ai/library/a/latest', man('1', '2'));
        // b: a manifest list (a download), one child never downloaded (mlx): normal, left alone.
        put('manifests-v2/ollama.com/library/b/latest', { schemaVersion: 2, mediaType: 'application/vnd.ollama.manifest.list.v2+json', manifests: [{ digest: d('6') }, { digest: d('8') }] });
        put('manifests/registry.ollama.ai/library/b/latest', man('6', '2'));
        // c: broken, no twin in manifests/ (made on 0.40+): left, the swap's check names it.
        put('manifests-v2/ollama.com/library/c/latest', man('9', '2'));
        // d: broken, its twin misses a layer: left.
        put('manifests-v2/ollama.com/library/d/latest', man('9', '2'));
        put('manifests/registry.ollama.ai/library/d/latest', man('1', '2', '7'));
        // e: broken, but it names a blob that is there and its twin does not (4): moving it would let the prune delete it. Left.
        put('manifests-v2/ollama.com/library/e/latest', man('9', '2', '4'));
        put('manifests/registry.ollama.ai/library/e/latest', man('1', '2'));
        // f: whole, both sides: left.
        put('manifests-v2/ollama.com/library/f/latest', man('1', '3'));
        put('manifests/registry.ollama.ai/library/f/latest', man('1', '3'));
        // g: a twin whose layer is there at another size (cut short): not whole, left.
        put('manifests-v2/ollama.com/library/g/latest', man('9', '2'));
        put('manifests/registry.ollama.ai/library/g/latest', { ...man('1'), layers: [{ digest: d('2'), size: 6 }] });
        // h: another host, the same path on both sides (hf.co): moved like a.
        put('manifests-v2/hf.co/u/m/q4', man('9', '3'));
        put('manifests/hf.co/u/m/q4', man('1', '3'));
        assert.deepEqual(staleV2Entries(store).sort(), ['hf.co/u/m/q4', 'ollama.com/library/a/latest']);
        const r = moveAsideStaleV2(store);
        assert.equal(r.to, `${store}-aside`);
        assert.deepEqual(r.moved.sort(), ['hf.co/u/m/q4', 'ollama.com/library/a/latest']);
        assert.ok(!fs.existsSync(path.join(store, 'manifests-v2', 'ollama.com', 'library', 'a', 'latest')));
        assert.ok(fs.existsSync(path.join(`${store}-aside`, 'manifests-v2', 'ollama.com', 'library', 'a', 'latest')), 'moved, never deleted');
        assert.ok(fs.existsSync(path.join(store, 'manifests', 'registry.ollama.ai', 'library', 'a', 'latest')), 'the twin stays');
        assert.equal(fs.readdirSync(path.join(store, 'blobs')).length, 5, 'no blob touched');
        assert.deepEqual(staleV2Entries(store), [], 'a second run finds nothing');
        assert.deepEqual(staleV2Entries(path.join(store, 'none')), [], 'a folder with no manifests-v2');
        // A second entry of the same name, moved later, is kept beside the first.
        put('manifests-v2/ollama.com/library/a/latest', man('9', '2'));
        assert.deepEqual(moveAsideStaleV2(store).moved, ['ollama.com/library/a/latest']);
        assert.equal(fs.readdirSync(path.join(`${store}-aside`, 'manifests-v2', 'ollama.com', 'library', 'a')).length, 2);
        const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'main', 'runtimeManager.ts'), 'utf8');
        assert.ok(/const own = modelsEnv\.OLLAMA_MODELS && !modelsEnv\.OLLAMA_NOPRUNE/.test(src)
            && src.indexOf('moveAsideStaleV2(own)') < src.indexOf('const before = await ollamaServes('),
            "only in the farm's own folder (storage.dir's: not storage.ollama, not Ollama's own), before the old one's listing");
    } finally {
        fs.rmSync(store, { recursive: true, force: true });
        fs.rmSync(`${store}-aside`, { recursive: true, force: true });
    }
});

(async () => {
    try {
        for (const { name, fn } of tests) {
            try { await fn(); console.log(`  ok  ${name}`); passed++; }
            catch (e) { console.error(`  FAIL ${name}\n       ${e.message}`); process.exitCode = 1; }
        }
    } finally { fs.rmSync(farmDir, { recursive: true, force: true }); }
    console.log(`\n${passed} passed`);
})();
