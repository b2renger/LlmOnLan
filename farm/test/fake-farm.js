'use strict';
// A real `lol up` for a test: a copy of this farm in a temporary folder, its own ports, and stand-ins for all it starts.
// The computer is an RTX PRO 6000 on paper, Basalt is fake-basalt.js, LiteLLM is the small server below, Ollama is
// fake-ollama.js, and llama-server, when it is the engine, is a second small server. No graphics card, no LiteLLM
// installed, and never vLLM or WSL. This file is also what `lol up` loads first there (--require), to put the stand-ins in.
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const http = require('http');
const { spawn } = require('child_process');

const HW = { gpu: 'NVIDIA RTX PRO 6000 Blackwell Workstation Edition', vramGb: 96, ramGb: 191, cpuCores: 8, computeCap: '12.0', unified: false, driver: '595.10' };

function standIns(farm) {
    const q = (f) => require(path.join(farm, 'src', f));
    q('systemInfo').detectHardware = async () => ({ ...HW });
    q('vllm').supported = () => ({ ok: false, message: 'not in a test' });
    q('proc').spawnLitellm = (config, yaml, { port } = {}) => spawn(process.execPath, [path.join(farm, 'fake-litellm.js'), String(port)], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true, detached: process.platform !== 'win32' });
    const llama = q('llamacpp'); const js = path.join(farm, '.llamacpp', 'llama-server.js');
    llama.installed = () => true; llama.ensureLlamacpp = async () => ({ ok: true, cached: true }); llama.ensureModel = async () => ({ ok: true, modelPath: js, cached: true });
    llama.spawnLlamacpp = (config) => spawn(process.execPath, [js, String(config.llamacpp.port)], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    // A signal: Windows has none to send, so there the test says it by message, and one nobody listens for ends the process.
    process.on('message', (s) => { if (!process.emit(s, s)) process.kill(process.pid, 'SIGKILL'); });
    process.channel.unref();
}

const freePort = () => new Promise((resolve) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => resolve(port)); }); });
const status = (port, p) => new Promise((resolve) => { const r = http.get({ host: '127.0.0.1', port, path: p, timeout: 2000 }, (x) => { x.resume(); resolve(x.statusCode); }); r.on('timeout', () => r.destroy()); r.on('error', () => resolve(null)); });

/** The farm, ready to start, on Basalt or, with `llamacpp` or `strata` (Windows), on that one. Null: no Node to be Basalt here. */
async function fakeFarm({ llamacpp = false, strata = false } = {}) {
    const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'lol-ends-')));
    const farm = path.join(root, 'farm'); const here = path.join(__dirname, '..');
    for (const d of ['bin', 'src', 'contract', 'package.json']) fs.cpSync(path.join(here, d), path.join(farm, d), { recursive: true });
    const small = "require('http').createServer((q, r) => { r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ status: 'ok', object: 'list', data: [{ id: 'assistant' }] })); }).listen(Number(process.argv[2]), '127.0.0.1');\n";
    fs.writeFileSync(path.join(farm, 'fake-litellm.js'), small);
    fs.mkdirSync(path.join(farm, '.llamacpp')); fs.writeFileSync(path.join(farm, '.llamacpp', 'llama-server.js'), small);
    const basalt = path.join(farm, '.basalt', 'release'); const pack = path.join(farm, '.basalt', 'models', 'Fake.basalt');
    if (!require('./fake-basalt').install(basalt)) return null;
    fs.mkdirSync(path.dirname(pack), { recursive: true }); fs.writeFileSync(pack, 'ok.');
    const [gate, inner, panel, ollama, port] = await Promise.all([1, 2, 3, 4, 5].map(freePort));
    const off = (more = {}) => ({ enabled: false, ...more });
    const config = {
        admin: { token: 'test' }, beacon: { enabled: false, httpPort: panel }, proxy: { port: gate, internalPort: inner, host: '127.0.0.1' },
        models: [{ id: 'fake-ollama:1b', default: true }], preinstall: [], ollama: { hosts: [`http://127.0.0.1:${ollama}`] },
        external: { enabled: !llamacpp, alias: 'assistant', baseUrl: `http://127.0.0.1:${port}/v1`, contextLength: 32768, parallel: 2, basalt: { root: basalt, pack, port } },
        llamacpp: { enabled: llamacpp, port, model: 'https://example.org/fake.gguf', contextLength: 8192 }, vllm: off({ root: '/nowhere/lol-vllm' }), websearch: off(), ocr: off(), tts: off(), classify: off(), stt: off(), svg: off(), bus: off(), embed: off(),
    };
    const sRoot = path.join(farm, '.strata');
    if (strata) { const s = require('../src/strata'); if (!require('./fake-strata').install(sRoot)) return null; delete config.external.basalt; Object.assign(config.external, s.blockFor(HW, sRoot, s.LIBRARY[0], port), { enabled: true }); }
    fs.writeFileSync(path.join(farm, 'lol.config.json'), JSON.stringify(config));
    const engine = await require('./fake-ollama').startFakeOllama(ollama);
    const env = { ...process.env, LOL_FAKE_FARM: farm, NODE_PATH: path.join(here, 'node_modules') };
    const lol = (cmd) => { let out = ''; const c = spawn(process.execPath, ['--require', __filename, path.join(farm, 'bin', 'lol.js'), cmd, ...(cmd === 'up' ? ['--no-pick'] : [])], { cwd: farm, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] }); for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { out += d; }); c.text = () => out; return c; };
    return {
        farm, basalt, ports: { gate, inner, panel, basalt: port }, lol,
        // The release's own switches (fake-basalt.js): how long it loads, how long it takes to end.
        set: (o) => { const d = strata ? path.join(sRoot, 'data') : basalt; fs.mkdirSync(d, { recursive: true }); for (const [k, v] of Object.entries(o)) fs.writeFileSync(path.join(d, k), String(v)); },
        record: () => { try { return JSON.parse(fs.readFileSync(path.join(farm, '.lol-runtime.json'), 'utf8')); } catch { return null; } },
        basaltPid: () => { try { return Number(fs.readFileSync(path.join(basalt, 'pid'), 'utf8')); } catch { return null; } },
        health: () => status(port, '/health'), chats: () => status(gate, '/v1/models'),
        signal: (c, s) => { if (process.platform === 'win32') c.send(s); else c.kill(s); },
        close: async () => { if (strata) await require('../src/strata').stop({ root: sRoot, port }); await engine.close(); try { fs.rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* a file still held: a temporary folder */ } },
    };
}

if (process.env.LOL_FAKE_FARM && process.argv[1] && process.argv[1].startsWith(process.env.LOL_FAKE_FARM) && /lol\.js$/.test(process.argv[1])) standIns(process.env.LOL_FAKE_FARM);
module.exports = { fakeFarm };
