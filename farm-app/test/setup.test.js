// The first setup's model (docs/plans/FIRST_SETUP_PLAN.md), against the COMPILED output (build/main/*.js): what the first
// screen says for a computer, and that Install downloads the model shown and writes it as the farm's. The computer (its
// graphics card, its memory, its free disk) is a stand-in, and so is Ollama (farm/test/fake-ollama.js, on a port of its
// own): no model is downloaded, no farm is started, and the Ollama this computer may run is never asked.
//
//   cd farm-app && npm run build && node test/setup.test.js
const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { EventEmitter } = require('events');
const childProcess = require('child_process');
const { startFakeOllama } = require('../../farm/test/fake-ollama');

const BUILD = path.join(__dirname, '..', 'build', 'main');
const FARM = path.join(__dirname, '..', '..', 'farm');
const stub = (f, exports) => { require.cache[f] = { id: f, filename: f, loaded: true, exports }; };
const inBuild = (name) => path.join(BUILD, `${name}.js`);

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-setup-test-'));
const farmDir = path.join(root, 'farm');
const cfgFile = path.join(farmDir, 'lol.config.json');
const settings = {};
stub(inBuild('paths'), {
    farmRoot: () => farmDir, lolEntry: () => path.join(farmDir, 'bin', 'lol.js'), farmConfigFile: () => cfgFile, bundledFarmSource: () => FARM,
    farmModule: (name) => require(path.join(FARM, 'src', `${name}.js`)),
    bundledPython: () => 'python', bundledOllamaBin: () => 'ollama', pythonDir: () => root, ollamaDir: () => root, runtimeInstalled: () => false,
});
stub(inBuild('store'), { loadSettings: () => settings, updateSettings: (p) => Object.assign(settings, p) });
const ran = [];
stub(inBuild('runtimeManager'), { ensureRuntime: async () => { ran.push('runtime'); return { ok: true }; } });
stub(inBuild('copyTree'), { copyTree: () => { fs.mkdirSync(path.join(farmDir, 'bin'), { recursive: true }); fs.writeFileSync(path.join(farmDir, 'bin', 'lol.js'), ''); return []; } });
stub(inBuild('farmLog'), { appendFarmLog: () => {} });
// `lol install` is said to succeed; nothing else is started.
childProcess.spawn = (cmd, args) => {
    ran.push(`spawn ${args.slice(1).join(' ')}`);
    const c = new EventEmitter(); c.stdout = new EventEmitter(); c.stderr = new EventEmitter(); c.pid = 0;
    setTimeout(() => c.emit('exit', 0), 5);
    return c;
};
// The computer.
const systemInfo = require(path.join(FARM, 'src', 'systemInfo.js'));
const storage = require(path.join(FARM, 'src', 'storage.js'));
let freeGb = 200;
storage.freeBytes = async () => freeGb * 1e9;
const store = path.join(root, 'ollama-models');   // an empty Ollama folder: never this computer's own
storage.ollamaDefaultStore = () => store;
// 32 GB of memory: too little for Strata, whatever system runs this test.
const card = (vramGb, gpu = 'NVIDIA GeForce RTX 4070', more = {}) => { systemInfo.detectHardware = async () => ({ gpu, vramGb, ramGb: 32, unified: false, computeCap: '8.9', driver: '595.10', ...more }); };

const { scanSetup, runSetup, measureDownload, minutesText, farmConfigFor, ollamaBase } = require(inBuild('installer'));
const readCfg = () => JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
let port;
const clean = () => {
    for (const k of Object.keys(settings)) delete settings[k];
    Object.assign(settings, { adminToken: 'tok', shareWithNetwork: false, contextLength: 'auto', setupModel: null });
    fs.rmSync(farmDir, { recursive: true, force: true }); fs.rmSync(store, { recursive: true, force: true });
    fs.mkdirSync(farmDir, { recursive: true });
    fs.writeFileSync(cfgFile, JSON.stringify({ ollama: { hosts: [`http://127.0.0.1:${port}`] } }));
    ran.length = 0; freeGb = 200; card(12);
};

let passed = 0;
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

test('the first screen: the computer, the model that suits it with its size, the others after it', async () => {
    const s = await scanSetup();
    assert.equal(s.computer, 'NVIDIA GeForce RTX 4070, 12 GB of graphics memory, 32 GB of memory, 200 GB free on disk.');
    assert.deepEqual([s.kept, s.small, s.chosen, s.choices.map((c) => c.id)], [false, false, 'gemma4:12b', ['gemma4:12b', 'qwen4:35b-a3b', 'gemma4:26b', 'gemma4:e4b']]);
    const programs = process.platform === 'darwin' ? '1.9' : '3.4';
    assert.equal(s.choices[0].download, `11 GB to download in all: 8 GB for the model and ${programs} GB for the farm's programs.`);
    assert.match(s.choices[1].download, /in all: 37 GB for the model, 8 GB for a second one that reads scanned pages \(Gemma 4 12B\) and /);
    assert.ok(s.choices.every((c) => c.short === null));
    // What is already in Ollama's folder is not downloaded twice.
    fs.mkdirSync(path.join(store, 'manifests', 'registry.ollama.ai', 'library', 'gemma4'), { recursive: true });
    fs.writeFileSync(path.join(store, 'manifests', 'registry.ollama.ai', 'library', 'gemma4', '12b'), '{}');
    const again = await scanSetup();
    assert.equal(again.choices[0].download, `${programs} GB to download.`);
    assert.ok(!/scanned/.test(again.choices[1].download), 'the reader is there too');
});

test('where Basalt or Strata can run a stronger model, a small one is installed and the panel offers the rest', async () => {
    if (process.platform === 'darwin') return;   // neither runs on a Mac
    card(96, 'NVIDIA RTX PRO 6000 Blackwell Workstation Edition', { ramGb: 191, computeCap: '12.0' });
    const s = await scanSetup();
    assert.deepEqual([s.small, s.chosen, s.choices.map((c) => c.id)], [true, 'gemma4:e4b', ['gemma4:e4b', 'qwen4:35b-a3b', 'gemma4:26b', 'gemma4:12b']]);
    assert.match(s.choices[0].line, /^The smallest of the four, to start quickly\. .* the farm's panel offers it next, under Get started\.$/);
    assert.match(s.choices[0].download, /^10 GB to download in all: 6\.6 GB for the model and 3\.4 GB for the farm's programs\.$/);
    assert.ok(!s.choices.some((c) => /Too big|too big/.test(c.line)), 'the others fit, and say so');
    const r = await runSetup(() => {}, async () => {}, s.chosen);
    assert.equal(r.ok, true, r.error);
    assert.deepEqual([fakeModels, readCfg().preinstall], [['gemma4:e4b'], []], 'nothing else is downloaded');
    // Strata, on Windows only: a gaming card with 64 GB of memory.
    clean(); card(12, 'NVIDIA GeForce RTX 4070', { ramGb: 64 });
    assert.equal((await scanSetup()).small, process.platform === 'win32');
});

test('too little disk is said before anything starts, and a smaller model that fits can be chosen', async () => {
    card(48); freeGb = 40;
    const s = await scanSetup();
    assert.match(s.choices[0].short, /^Not enough room on the disk \(.+\): installing takes 5[012] GB there, 40 GB are free, and the farm leaves 10 GB free\. Free some space, or choose a smaller model\.$/);
    assert.equal(s.choices.find((c) => c.id === 'gemma4:12b').short, null, '8 GB and the programs fit in 40');
    const told = [];
    const r = await runSetup((p) => told.push(p), async () => { throw new Error('launched'); }, 'qwen4:35b-a3b');
    assert.equal(r.ok, false);
    assert.equal(told[told.length - 1].error, s.choices[0].short, 'Install says the same');
    assert.deepEqual([ran, fake.requests, settings.setupModel], [[], [], null], 'nothing downloaded, nothing started, nothing written');
    // A model name that is not one of the screen's is refused as well.
    assert.match((await runSetup(() => {}, async () => {}, 'evil/model:latest')).error, /is not one of the models this setup offers/);
    assert.deepEqual(fake.requests, []);
});

test('one click: the model shown is the model downloaded and the farm\'s default, and a small computer downloads nothing else', async () => {
    const shown = (await scanSetup()).choices[0];
    const seen = [];
    let during = null;
    const r = await runSetup((p) => seen.push(p), async () => { during = settings.setupModel; }, shown.id);
    assert.equal(r.ok, true, r.error);
    assert.deepEqual(fakeModels, ['gemma4:12b'], 'what Ollama was asked for');
    const cfg = readCfg();
    assert.deepEqual(cfg.models, [{ id: 'gemma4:12b', default: true }]);
    assert.deepEqual(cfg.preinstall, [], '`lol install` downloads no second model');
    assert.deepEqual(cfg.ollama.hosts, [`http://127.0.0.1:${port}`], 'the file\'s own settings stay');
    assert.deepEqual(ran, ['runtime', 'spawn install']);
    assert.equal(during, 'gemma4:12b');
    // The farm takes it: the config the setup wrote is one `lol up` reads, its default the model shown.
    const parsed = require(path.join(FARM, 'src', 'config.js')).ConfigSchema.parse(cfg);
    assert.deepEqual([parsed.models[0].id, parsed.preinstall.length], ['gemma4:12b', 0]);
    // The checklist names it, and its bar runs over the whole model, not over each of its files.
    const model = seen.map((p) => p.phases.find((x) => x.id === 'model')).filter((x) => x && x.percent !== undefined);
    assert.equal(model[0].label, 'AI model — Gemma 4 12B');
    assert.ok(model.length && model.every((x) => x.percent <= 13 && /^\d\.\d of 8\.0 GB/.test(x.detail)), JSON.stringify(model.slice(-1)));
    assert.ok(!/scanned/.test(seen[0].phases.find((x) => x.id === 'deps').label));
});

test('a bigger computer keeps the farm\'s own reader; a setup that did not finish can take another model; a farm\'s own model stays', async () => {
    const cfgOf = (text, model) => JSON.parse(JSON.stringify(farmConfigFor(text, 'tok', false, 'auto', model)));
    const big = { id: 'gemma4:26b', reader: { id: 'gemma4:12b' } }; const small = { id: 'gemma4:e4b', reader: null };
    assert.equal(cfgOf(null, big).preinstall, undefined, 'the farm\'s default, not frozen in its file');
    const half = JSON.stringify(cfgOf(null, big));
    const other = cfgOf(half, small);
    assert.deepEqual([other.models, other.preinstall], [[{ id: 'gemma4:e4b', default: true }], []], 'the first choice is not downloaded any more');
    assert.deepEqual(cfgOf(JSON.stringify(other), big).preinstall, undefined, 'and back');
    // The screen after a setup that stopped: the table's pick first, the model it was installing chosen; its half-filled
    // disk is not held against it.
    fs.writeFileSync(cfgFile, JSON.stringify({ ...other, ollama: { hosts: [`http://127.0.0.1:${port}`] } }));
    settings.setupModel = 'gemma4:e4b'; freeGb = 12;
    let s = await scanSetup();
    assert.deepEqual([s.kept, s.choices[0].id, s.chosen], [false, 'gemma4:12b', 'gemma4:e4b']);
    assert.deepEqual(s.choices.map((c) => !!c.short), [true, true, true, false]);
    // A farm set up before, whose programs are gone: its own model first, every setting of its file kept.
    const own = { name: 'Studio', models: [{ id: 'qwen3:8b', default: true, alias: 'tutor' }], preinstall: [], ollama: { hosts: [`http://127.0.0.1:${port}`], contextLength: 32768 } };
    fs.writeFileSync(cfgFile, JSON.stringify(own)); settings.setupModel = null; freeGb = 200;
    s = await scanSetup();
    assert.deepEqual([s.kept, s.chosen, s.choices.length, s.choices[0].line], [true, 'qwen3:8b', 5, 'The model this farm already has. Its settings stay as they are.']);
    const kept = cfgOf(JSON.stringify(own), s.choices[0]);
    assert.deepEqual([kept.name, kept.models, kept.preinstall, kept.ollama], [own.name, own.models, own.preinstall, own.ollama]);
});

test('the download time is measured on a few seconds of one of the model\'s own files; no answer, no figure', async () => {
    const asked = [];
    const srv = http.createServer((req, res) => {
        asked.push(`${req.url} ${req.headers.range || ''}`.trim());
        if (/manifests/.test(req.url)) return res.end(JSON.stringify({ layers: [{ digest: 'sha256:small', size: 10 }, { digest: 'sha256:big', size: 8e9 }] }));
        // 1 MB every 50 ms: about 20 MB a second, for ever.
        const t = setInterval(() => res.write(Buffer.alloc(1e6)), 50);
        res.on('close', () => clearInterval(t));
        return undefined;
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const at = `http://127.0.0.1:${srv.address().port}`;
    try {
        const t0 = Date.now();
        const rate = await measureDownload('gemma4:12b', at);
        assert.ok(rate > 8e6 && rate < 25e6, `${rate} bytes a second`);
        assert.ok(Date.now() - t0 < 6000, 'a few seconds, then it lets go');
        assert.deepEqual(asked, ['/v2/library/gemma4/manifests/12b', '/v2/library/gemma4/blobs/sha256:big bytes=0-67108863']);
        assert.equal(await measureDownload('../../etc:passwd', at), null);
        assert.equal(asked.length, 2, 'a name that is not a model\'s is not asked for');
    } finally { srv.closeAllConnections(); srv.close(); }
    assert.equal(await measureDownload('gemma4:12b', at), null, 'offline');
    assert.deepEqual([20, 90, 1320, 3300, 3590, 4300, 7200].map(minutesText), ['about 1 minute', 'about 2 minutes', 'about 22 minutes', 'about 55 minutes',
        'about 1 hour', 'about 1 hour 10 minutes', 'about 2 hours']);
});

let fake; let fakeModels;
(async () => {
    try {
        for (const { name, fn } of tests) {
            fakeModels = [];
            fake = await startFakeOllama(0, { models: fakeModels });
            fake.knobs.pullMs = 1200;
            port = fake.server.address().port;
            clean();
            assert.equal(ollamaBase(), `http://127.0.0.1:${port}`, 'the stand-in, before anything is asked');
            try { await fn(); console.log(`  ok  ${name}`); passed++; }
            catch (e) { console.error(`  FAIL ${name}\n       ${e.stack}`); process.exitCode = 1; }
            await fake.close();
        }
    } finally { fs.rmSync(root, { recursive: true, force: true }); }
    console.log(`\n${passed} passed`);
})();
