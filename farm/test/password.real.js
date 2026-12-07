// A farm password and its plugins' keys, on a real farm (HUMAN_TESTS archive D14, and D16's farm half;
// TEST_AUTOMATION_PLAN step 2). Opt-in, a few minutes, about 1 GB of GPU memory (document search):
//
//   LOL_REAL=1 [LOL_SCRATCH=<folder>] node test/password.real.js
//
// A real `lol up` from a scratch folder (its own ports, beacon off, never production's vLLM root), stopped and started
// as an operator does, with test/fake-ollama.js as the engine, the real seat gate and LiteLLM, the real reader
// (farm/.extract) and document search (EmbeddingGemma 2 on the pinned llama-server):
//   D14  an open farm's plugin keys stay the same across a restart; a password set from the panel and a restart:
//        /lol/self carries no key but a keyId, /lol/plugin-keys gives the keys for the password only, the reader
//        refuses the old key (401) and takes the new; the same password keeps its keyId across a restart; another
//        password and a restart: a new keyId, the old key and the old password refused.
//   D16  (the farm's half) while an Apply bounces LiteLLM, the gate answers the right password only 200 or 502-504
//        (what the client reads as "the farm is restarting", farmSelect.ts passwordVerdict, unit-tested in the
//        shell), and a wrong one 401, never anything a client would take for a refused password.
// The unit suite checks how the keys are made (run.js: pluginKey, keyId); this checks the running services take them.
// On the Farm app's Node: ELECTRON_RUN_AS_NODE=1 ../farm-app/node_modules/electron/dist/electron.exe test/password.real.js

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFileSync } = require('child_process');
const { killTree, RUNTIME_FILE, readRuntime } = require('../src/proc');
const { startFakeOllama } = require('./fake-ollama');

if (process.env.LOL_REAL !== '1') { console.log('skipped: set LOL_REAL=1 to run it (a real farm from a scratch folder, a few minutes)'); process.exit(0); }

const FARM = path.join(__dirname, '..');
const LOL = path.join(FARM, 'bin', 'lol.js');
// Outside the web's blocked ports, the live farm's, the other tests', and below WSL's reserved block.
const PORTS = { gate: 4340, litellm: 4341, ollama: 4342, panel: 4349, ocr: 8940, embed: 8944, llamacpp: 8945, vllm: 8946 };
const TOKEN = crypto.randomBytes(16).toString('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now();

let pass = 0; let fail = 0;
const check = (name, ok, detail = '') => {
    if (ok) { pass++; console.log(`  PASS ${name}`); } else { fail++; console.log(`  FAIL ${name}${detail ? `\n       ${String(detail).slice(0, 300)}` : ''}`); }
    return ok;
};

const scratch = fs.mkdtempSync(path.join(process.env.LOL_SCRATCH || os.tmpdir(), 'lol-password-'));
const farmLog = path.join(scratch, 'farm.log');
let farm = null;
// `lol` runs on this script's own runtime (ELECTRON_RUN_AS_NODE inherited): run the script on the Farm app's Electron as
// Node and the farm runs as the Farm app runs it.
const lolEnv = () => process.env;
function up() {
    farm = spawn(process.execPath, [LOL, 'up', '--no-pick'], { cwd: scratch, env: lolEnv(), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    const tap = (d) => fs.appendFileSync(farmLog, d);
    farm.stdout.on('data', tap); farm.stderr.on('data', tap);
}
async function down() {
    if (!farm) return;
    try { execFileSync(process.execPath, [LOL, 'down'], { cwd: scratch, env: lolEnv(), timeout: 240000, windowsHide: true, stdio: 'ignore' }); } catch { /* checked below */ }
    const gone = await new Promise((r) => { if (farm.exitCode !== null) return r(true); farm.once('exit', () => r(true)); setTimeout(() => r(false), 60000).unref(); });
    if (!gone) { check('`lol up` exits after `lol down`', false, `pid ${farm.pid}: killed`); await killTree(farm.pid); }
    farm = null;
}
async function waitFor(fn, ms, what) {
    const end = Date.now() + ms;
    for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error(`timed out after ${ms / 1000} s waiting for ${what}`); await sleep(500); }
}
const self = async () => { try { return await (await fetch(`http://127.0.0.1:${PORTS.panel}/lol/self`)).json(); } catch { return null; } };
// Ready: the reader and document search up (with their key in clear, or their keyId behind a password).
const ready = () => waitFor(async () => { const s = await self(); return s && s.extract && s.embed && (s.extract.key || s.extract.keyId) ? s : null; }, 300000, 'the farm with its reader and document search');
async function restart() { await down(); up(); return ready(); }
const admin = async (route, body) => (await fetch(`http://127.0.0.1:${PORTS.panel}/lol/admin/${route}`, {
    method: 'POST', headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }, body: JSON.stringify(body),
})).json();
const state = async () => (await fetch(`http://127.0.0.1:${PORTS.panel}/lol/admin/state`, { headers: { authorization: `Bearer ${TOKEN}` } })).json();
async function apply(body) {
    const r = await admin('apply', body);
    if (!r.ok) return r;
    if (!r.started) return r;
    const s = await waitFor(async () => { const st = await state(); return st.job && st.job.done ? st : null; }, 120000, 'the Apply job');
    return { ok: s.job.ok, message: s.job.message, error: s.job.error };
}
const keyId = (k) => crypto.createHash('sha256').update(String(k)).digest('hex').slice(0, 8);
const read = async (snap, key) => (await fetch(`${snap.extract.url}/process`, {
    method: 'PUT', body: 'a short note', headers: { authorization: `Bearer ${key}`, 'content-type': 'text/plain', 'x-filename': 'note.txt' },
})).status;
const pluginKeys = async (password) => {
    const r = await fetch(`http://127.0.0.1:${PORTS.panel}/lol/plugin-keys`, password ? { headers: { authorization: `Bearer ${password}` } } : {});
    return { status: r.status, keys: r.status === 200 ? await r.json() : null };
};

async function main() {
    console.log(`password: a farm from ${scratch}`);
    if (fs.existsSync(RUNTIME_FILE)) throw new Error(`${RUNTIME_FILE} exists (a farm from this folder runs, or one died): move it aside first`);
    for (const port of [PORTS.gate, PORTS.panel]) {
        if (await fetch(`http://127.0.0.1:${port}/`).then(() => true, () => false)) throw new Error(`something already answers on port ${port}`);
    }
    const ollama = await startFakeOllama(PORTS.ollama);
    fs.writeFileSync(path.join(scratch, 'lol.config.json'), JSON.stringify({
        name: 'Password test farm',
        beacon: { enabled: false, httpPort: PORTS.panel },
        proxy: { host: '127.0.0.1', port: PORTS.gate, internalPort: PORTS.litellm },
        models: [{ id: 'fake-ollama:1b', default: true }],
        preinstall: [],
        ollama: { hosts: [`http://127.0.0.1:${PORTS.ollama}`], contextLength: 8192, numParallel: 2 },
        llamacpp: { enabled: false, port: PORTS.llamacpp },
        vllm: { enabled: false, root: '~/lol-vllm-password-test-none', port: PORTS.vllm },
        websearch: { enabled: false }, tts: { enabled: false }, stt: { enabled: false }, bus: { enabled: false }, classify: { enabled: false },
        ocr: { enabled: true, port: PORTS.ocr, model: 'fake-ollama:1b' },
        embed: { enabled: true, port: PORTS.embed },
        admin: { token: TOKEN },
    }, null, 2));
    try {
        up();
        // D14 step 1: an open farm's keys, the same after a restart.
        const open1 = await ready();
        console.log(`  ready in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
        const k1 = open1.extract.key; const e1 = open1.embed.key;
        check('an open farm: /lol/self carries the plugins\' keys', /^[0-9a-f]{48}$/.test(k1 || '') && /^[0-9a-f]{48}$/.test(e1 || '') && !open1.requiresKey, JSON.stringify({ k1, e1, requiresKey: open1.requiresKey }));
        check('…the reader takes its key', (await read(open1, k1)) === 200);
        check('…and /lol/plugin-keys sends a client to /lol/self (404)', (await pluginKeys(null)).status === 404);
        const open2 = await restart();
        check('a restart: the same keys (no client fetches again)', open2.extract.key === k1 && open2.embed.key === e1);

        // D14 step 2: a password from the panel, then a restart.
        const set = await apply({ password: 'pw-one' });
        check('a password set from the panel (Apply)', set.ok === true, JSON.stringify(set));
        const pw1 = await restart();
        const keys1 = await pluginKeys('pw-one');
        check('with a password: /lol/self carries no key, only a keyId', pw1.requiresKey === true && pw1.extract.key === null && pw1.embed.key === null && /^[0-9a-f]{8}$/.test(pw1.extract.keyId || ''), JSON.stringify({ requiresKey: pw1.requiresKey, extract: pw1.extract.key, keyId: pw1.extract.keyId }));
        check('…/lol/plugin-keys gives the keys for the password', keys1.status === 200 && /^[0-9a-f]{48}$/.test(keys1.keys.extract || '') && keys1.keys.extract !== k1, `${keys1.status}`);
        check('…and refuses no password and a wrong one (401)', (await pluginKeys(null)).status === 401 && (await pluginKeys('pw-wrong')).status === 401);
        const k2 = keys1.keys.extract;
        check('…its keyId names that key', pw1.extract.keyId === keyId(k2) && pw1.embed.keyId === keyId(keys1.keys.embed));
        check('…the reader refuses the open farm\'s key (401)', (await read(pw1, k1)) === 401);
        check('…and takes the new one', (await read(pw1, k2)) === 200);

        // D16, the farm's half: an Apply that bounces LiteLLM while clients check their password.
        const pidBefore = (readRuntime() || {}).litellmPid;
        const seen = { right: [], wrong: [] };
        let polling = true;
        const poll = async (key, into) => {
            while (polling) {
                const s = await fetch(`http://127.0.0.1:${PORTS.gate}/v1/models`, { headers: { authorization: `Bearer ${key}` } }).then((r) => r.status, () => 0);
                into.push(s);
                await sleep(25);
            }
        };
        const pollers = [poll('pw-one', seen.right), poll('pw-wrong', seen.wrong)];
        await sleep(500);
        const people = await apply({ slots: 3 });
        await sleep(1500);
        polling = false;
        await Promise.all(pollers);
        const pidAfter = (readRuntime() || {}).litellmPid;
        const tally = (a) => Object.entries(a.reduce((m, s) => ({ ...m, [s]: (m[s] || 0) + 1 }), {})).map(([s, n]) => `${s}×${n}`).join(' ');
        console.log(`  (during the Apply: the right password ${tally(seen.right)}; a wrong one ${tally(seen.wrong)}; LiteLLM pid ${pidBefore} → ${pidAfter})`);
        check('an Apply of the people served at once: done', people.ok === true, JSON.stringify(people));
        check('…it restarted LiteLLM (a new process)', pidBefore && pidAfter && pidBefore !== pidAfter, `${pidBefore} → ${pidAfter}`);
        check('…the right password got only 200 or 502-504 meanwhile (never a refusal)', seen.right.length > 20 && seen.right.every((s) => s === 200 || (s >= 502 && s <= 504)), tally(seen.right));
        check('…a wrong one only 401', seen.wrong.length > 20 && seen.wrong.every((s) => s === 401), tally(seen.wrong));

        // D14 step 4: the same password across a restart; another password and a restart.
        const pw1b = await restart();
        check('the same password, a restart: the same keyId', pw1b.extract.keyId === pw1.extract.keyId && pw1b.embed.keyId === pw1.embed.keyId);
        const change = await apply({ password: 'pw-two' });
        check('another password from the panel', change.ok === true, JSON.stringify(change));
        const pw2 = await restart();
        const keys2 = await pluginKeys('pw-two');
        check('…after a restart: a new keyId', /^[0-9a-f]{8}$/.test(pw2.extract.keyId || '') && pw2.extract.keyId !== pw1.extract.keyId && keys2.status === 200 && pw2.extract.keyId === keyId(keys2.keys.extract));
        check('…the old password gets no keys (401)', (await pluginKeys('pw-one')).status === 401);
        check('…the reader refuses the old key and takes the new', (await read(pw2, k2)) === 401 && (await read(pw2, keys2.keys.extract)) === 200);
        const gate = async (key) => (await fetch(`http://127.0.0.1:${PORTS.gate}/v1/models`, { headers: { authorization: `Bearer ${key}` } })).status;
        check('…and the gate: the old password 401, the new one 200', (await gate('pw-one')) === 401 && (await gate('pw-two')) === 200);
    } finally {
        await down();
        await ollama.close();
    }
    const left = await Promise.all([PORTS.gate, PORTS.panel, PORTS.ocr, PORTS.embed].map((p) => fetch(`http://127.0.0.1:${p}/`).then(() => p, () => null)));
    check('after `lol down`: nothing answers on the farm\'s ports', left.every((p) => p === null), left.filter(Boolean).join(', '));
}

main().catch((err) => { fail++; console.log(`  FAIL ${err.message}`); }).finally(() => {
    console.log(`\npassword: ${pass} passed, ${fail} failed (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    if (fail === 0) fs.rmSync(scratch, { recursive: true, force: true });
    else console.log(`  kept for a look: ${scratch}`);
    process.exitCode = fail ? 1 : 0;
});
