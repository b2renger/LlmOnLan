// The SVG tracer (docs/plans/SVG_TRACE_PLAN.md): Baidu's Unlimited-SVG redraws a picture as an editable SVG, for the
// Computer's Trace box. Off by default. One file, as bus.js: the farm's side (install, spawn, health, the reserve) and
// the child it forks with process.execPath, the GATE.
//
// The gate is the plugin's one supervised child (plugins/registry.js). It starts its own vLLM in WSL, an INSTANCE of
// farm/vllm/serve.sh (LOL_VLLM_INSTANCE=svg: its own run/, log and FlashInfer workspace, never the engine's) from the
// engine's root and venv, on the farm's loopback (the relay listens on 127.0.0.1 only), and answers people's boxes where
// the farm's plugins bind, with the plugin key:
//   POST /trace?kind=drawing|photo   body: the picture's bytes (an image type, at most 20 MB)
//   → 200 NDJSON: {"waiting": n} while queued, {"tokens": n} about once a second, then {"svg", "tokens", "seconds"} or
//     {"error", "code"}; 401 / 413 / 415 / 429 (busy) / 503 (not ready) as JSON.
// The model's prompt is fixed ("<image> SVG:"); the farm picks the sampling by the kind of picture (step 0's real
// pictures: a drawing at temperature 0, a photo at 0.5, where 0 looped to the cap on four photos of five). A reply
// whose last 600 characters repeat exactly is stopped as a loop. It logs counts and seconds, never a picture or an SVG.
//
// Unlimited-SVG runs on vLLM's own DeepseekOCRForCausalLM and deepseek_vl_v2 config: no --trust-remote-code, so none of
// the repository's Python runs. farm/vllm/svg_hook/sitecustomize.py sets the picture to 2048 x 2048 without tiles.
//
// ponytail: Windows with WSL on x86-64 only, where it was measured (2026-12-02, an RTX PRO 6000). A DGX Spark (arm64,
// unified memory) and a Linux farm run the same scripts; upgrade path: measure there, then widen supported().

const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { fork } = require('child_process');
const { serviceHosts } = require('./net');

const REPO = 'baidu/Unlimited-SVG';
const REVISION = 'b639846504cd82058351bd2db65da17c4a848b6c';   // 2026-12-01; read the repository's Python at a bump
// Every file vLLM reads, its size and sha256 at REVISION (read 2026-12-02; the weights' hash is Hugging Face's own).
const FILES = {
    'model-00001-of-000001.safetensors': [6672547088, '50b172bc0f6537cb5c941f3fd0e449e0a96758f2dafde79d42799c648f818cdc'],
    'model.safetensors.index.json': [257611, '7176cc8c588a0f1e0bd4736f6dc0f507520adf197f0380d13a2aea3e4fcd2695'],
    'config.json': [2898, '3e2add1fd92fdb163f02be3af1ae9b765f3e1bf3cd018ea0b6fbce9207ca3f7f'],
    'tokenizer.json': [10350376, '1c48b414abc79b697aeda45882188988393557ac349850e684fa1cd5c47304ad'],
    'tokenizer_config.json': [760325, '6c0effa3f079bc97fb363e3813c0d272adde38d6c8645a06e0e1d554fef87f94'],
    'special_tokens_map.json': [801, 'ab4bd57ce17d62e39e0a39e739de1e407484f090f0b2c7e391312bca7a5b061a'],
    'processor_config.json': [460, '0fe7ba9aa6b967a90e4af40d43c8030cbdd3dbcfbb387b8907625d5e54f0dbbe'],
};
const TOTAL_BYTES = Object.values(FILES).reduce((s, [b]) => s + b, 0);
const GIB = 2 ** 30;
// What it holds on the GPU (step 0: 9.8 GiB after two pictures at once), kept out of the engine's Automatic memory.
const RESERVE_GIB = 10;
const AT_ONCE = 2;          // --max-num-seqs: step 0 measured two
const MAX_WAITING = 8;      // beyond: 429, the box waits and asks again
const MAX_BYTES = 20 * 1024 * 1024;
const MAX_TOKENS = 30000;   // the card's; a 32k window less the picture's 1,057 tokens
const SAMPLING = { drawing: { temperature: 0 }, photo: { temperature: 0.5 } };
const TYPES = /^image\/(png|jpeg|webp|gif|bmp)$/;
// The engine's flags for this model (step 0; serve.sh adds --uds). --max-num-batched-tokens 2048: vLLM's default 8192
// sized its start-up warm-up to 11.2 GiB.
const ARGV = [
    '--served-model-name', 'unlimited-svg', '--max-model-len', '32768', '--max-num-seqs', String(AT_ONCE),
    '--max-num-batched-tokens', '2048', '--kv-cache-memory-bytes', String(Math.round(1.9 * GIB)),
    '--no-enable-prefix-caching', '--mm-processor-cache-gb', '0', '--limit-mm-per-prompt', '{"image":1}',
    '--compilation-config', '{"cudagraph_mode":"FULL_DECODE_ONLY","cudagraph_capture_sizes":[1,2,4,8]}',
    '--override-generation-config', JSON.stringify({ max_new_tokens: MAX_TOKENS }),
];
const ENV = { LOL_VLLM_INSTANCE: 'svg', LOL_VLLM_HOOK: 'svg_hook', VLLM_USE_V2_MODEL_RUNNER: '0', TRITON_ALLOW_NON_CONSTEXPR_GLOBALS: '1' };

const STATE_DIR = path.join(__dirname, '..', '.svg');   // farm/.svg: the install's marker (the weights are in WSL)
const MARKER = path.join(STATE_DIR, 'installed.json');

const supported = (platform = process.platform, arch = process.arch) => platform === 'win32' && arch === 'x64';
const weightsDir = (root) => `${root}/plugins/svg/Unlimited-SVG`;   // never <root>/hf/: status.sh lists that as models
function readMarker() { try { return JSON.parse(fs.readFileSync(MARKER, 'utf8')); } catch { return null; } }
// Installed = the weights checked at this revision, at the root they were checked in.
function installed(config) {
    const m = readMarker();
    return !!(m && m.revision === REVISION && m.root && (!config.vllm.root || m.root === config.vllm.root));
}
const reserveGib = (config) => (config.svg && config.svg.enabled ? RESERVE_GIB : 0);

// ---- the install: the weights into WSL, checked ----------------------------------------------------------------

// sha256sum's lines → {file: hash}.
function parseSums(text) {
    const out = {};
    for (const l of String(text || '').split(/\r?\n/)) { const m = /^([0-9a-f]{64})\s+\*?(.+)$/.exec(l.trim()); if (m) out[path.posix.basename(m[2])] = m[1]; }
    return out;
}
// What is wrong with a folder's sizes and hashes, or null. `sizes` = {file: bytes}, `sums` = {file: sha256}.
function checkFiles(sizes, sums) {
    for (const [f, [bytes, sha]] of Object.entries(FILES)) {
        if (sizes[f] !== bytes) return `${f}: ${sizes[f] == null ? 'missing' : `${sizes[f]} bytes, not ${bytes}`}`;
        if (sums[f] !== sha) return `${f}: its checksum does not match revision ${REVISION.slice(0, 7)}`;
    }
    return null;
}

// The plugin's install job: find vLLM's install (the engine's check), download the weights at REVISION with the
// venv's hf, check every file, write the marker. → true, or false with the reason told on the job bar and the log.
const STILL = 'Downloading Unlimited-SVG: still receiving. Hugging Face writes the file in bursts, so the number can stand still for a few minutes';
async function ensureSvg(config, progress = null, deps = {}) {
    const log = deps.log || require('./log');
    const vllm = deps.vllm || require('./vllm');
    const say = (m, pct = null, detail) => { log.step(m); if (progress) progress(m, pct, detail); };
    const fail = (m) => { log.warn(`SVG tracer: ${m}`); if (progress) progress(m, null); return false; };
    if (!supported()) return fail('it runs on a Windows farm with vLLM in WSL only, for now.');
    const pr = await vllm.probe(config);
    const t = vllm.targetOf(config, pr);
    if (!t || !pr.st.installs.some((i) => i.root === t.root)) return fail('it needs vLLM, installed from the panel’s vLLM section first.');
    const dir = weightsDir(t.root);
    const m = readMarker();
    if (m && m.revision === REVISION && m.root === t.root) return true;
    const stat = async () => {
        const r = await vllm.linuxCmd(t, ['bash', '-c', `cd "$1" 2>/dev/null && stat -c '%s %n' ${Object.keys(FILES).map((f) => `'${f}'`).join(' ')} 2>/dev/null; true`, 'svg', dir], 60000);
        const sizes = {};
        for (const l of String(r.out || '').split(/\r?\n/)) { const x = /^(\d+) (.+)$/.exec(l.trim()); if (x) sizes[x[2]] = Number(x[1]); }
        return sizes;
    };
    let sizes = await stat();
    if (Object.entries(FILES).some(([f, [b]]) => sizes[f] !== b)) {
        say(`SVG tracer: downloading Unlimited-SVG (${(TOTAL_BYTES / 1e9).toFixed(1)} GB) …`, 0);
        let done = false;
        const meter = (async () => {
            let before = -1;
            while (!done) {
                await new Promise((r) => setTimeout(r, deps.meterMs || 5000));
                if (done) break;
                const du = await vllm.linuxCmd(t, ['du', '-sb', dir], 30000);
                const bytes = Number(String(du.out || '').split(/\s/)[0]) || 0;
                // Bytes that stand still between two looks (the rate meter's own 5 s) are Hugging Face's Xet writing the
                // file late and in bursts, not a stop: the owner read a 0% bar as a hang (2026-12-03, A36), so it says so.
                const still = bytes === before;
                before = bytes;
                if (progress) progress(still ? STILL : 'Downloading Unlimited-SVG', Math.min(99, (bytes / TOTAL_BYTES) * 100), { bytes, total: TOTAL_BYTES });
            }
        })();
        // The files by name (hf's --include took only part of a list, 2026-12-02), at the pinned revision.
        const r = await vllm.linuxCmd(t, [`${t.root}/.venv/bin/hf`, 'download', REPO, ...Object.keys(FILES), '--revision', REVISION, '--local-dir', dir], 3 * 3600e3);
        done = true; await meter;
        if (r.code !== 0) return fail(`the download stopped (${String(r.err || r.out || r.error || '').trim().split(/\r?\n/).pop() || r.code}).`);
        sizes = await stat();
    }
    say('SVG tracer: checking the weights …', 99);
    const sums = await vllm.linuxCmd(t, ['bash', '-c', `cd "$1" && sha256sum ${Object.keys(FILES).map((f) => `'${f}'`).join(' ')}`, 'svg', dir], 600000);
    const bad = checkFiles(sizes, parseSums(sums.out));
    if (bad) return fail(`the weights did not check out (${bad}). Turn it on again to download them again.`);
    fs.mkdirSync(STATE_DIR, { recursive: true });
    fs.writeFileSync(MARKER, JSON.stringify({ revision: REVISION, root: t.root, distro: t.distro || null, at: new Date().toISOString() }, null, 2));
    return true;
}

// ---- the farm's side: fork the gate, probe it, stop its vLLM ---------------------------------------------------

function spawnSvg(config, ctx, forkFn = fork) {
    const m = readMarker() || {};
    return forkFn(__filename, [], {
        execArgv: [],
        windowsHide: true,
        env: {
            ...process.env,
            LOL_SVG_HOST: serviceHosts(config.proxy && config.proxy.host).bind,
            LOL_SVG_PORT: String(config.svg.port),
            LOL_SVG_KEY: (ctx && ctx.key) || '',
            LOL_SVG_VLLM_PORT: String(config.svg.vllmPort),
            LOL_SVG_ROOT: m.root || '',
            LOL_SVG_DISTRO: m.distro || config.vllm.distro || '',
            // Document reading's share stays free beside it (the engine's pool keeps it too).
            LOL_SVG_KEEP_GIB: String(config.ocr && config.ocr.enabled ? config.vllm.ocrReserveGib : 0),
            // And the farm's safety margin (owner, 2026-12-02).
            LOL_SVG_MARGIN_PCT: String(config.vllm.marginPct),
        },
        stdio: ['ignore', 'pipe', 'pipe', 'ipc'],
    });
}

function get(url, timeoutMs = 3000) {
    return new Promise((resolve) => {
        const req = http.get(url, { timeout: timeoutMs }, (res) => {
            let body = ''; res.setEncoding('utf8');
            res.on('data', (d) => { body += d; }); res.on('end', () => resolve({ status: res.statusCode, body }));
        });
        req.on('timeout', () => req.destroy()); req.on('error', () => resolve(null));
    });
}
// /health: 200 = ready; 503 {"loading": true} while vLLM starts; 503 {"error"} once its start failed.
async function waitForSvg(port, timeoutMs = 25 * 60e3, host = '127.0.0.1', isDead = () => false) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
        if (isDead()) return { up: false };
        const r = await get(`http://${host}:${port}/health`);
        if (r && r.status === 200) return { up: true };
        if (r && r.status === 503) { try { const b = JSON.parse(r.body); if (b.error) return { up: false, error: b.error, code: b.code || null }; } catch { /* loading */ } }
        await new Promise((res) => setTimeout(res, 2000));
    }
    return { up: false };
}
async function svgAlive(port, host = '127.0.0.1') { const r = await get(`http://${host}:${port}/health`); return !!(r && r.status === 200); }

// Stop the WSL instance by its own files: a killed gate (taskkill on Windows) cannot, and wsl.exe's end does not stop
// Linux processes. Run after the gate stops, by `lol down`, and by the gate itself before it starts one.
async function stopInstance({ root, distro } = readMarker() || {}, deps = {}) {
    if (!root) return { code: 0 };
    const vllm = deps.vllm || require('./vllm');
    const c = vllm.scriptCommand({ vllm: { distro: distro || null } }, 'stop.sh', { LOL_VLLM_ROOT: root, LOL_VLLM_INSTANCE: 'svg' }, { distro: distro || null });
    return vllm.runCmd(c.cmd, c.args, { cwd: c.cwd, env: c.env, timeoutMs: 90000 });
}

// ---- the gate (the child) --------------------------------------------------------------------------------------

// A reply that repeats itself exactly over its last `span` characters, with a period up to `maxPeriod`: a loop.
function looping(text, span = 600, maxPeriod = 300) {
    if (text.length < span + maxPeriod) return false;
    const tail = text.slice(-span);
    for (let p = 1; p <= maxPeriod; p++) if (text.slice(-span - p, -p) === tail) return true;
    return false;
}
// The SVG in a reply: from its first <svg to its last </svg>, or null (cut short).
function svgOf(text) {
    const a = text.search(/<svg\b/); const b = text.lastIndexOf('</svg>');
    return a >= 0 && b > a ? text.slice(a, b + 6) : null;
}
function sameKey(given, key) {
    const a = Buffer.from(String(given || '')); const b = Buffer.from(String(key || ''));
    return !!key && a.length === b.length && crypto.timingSafeEqual(a, b);
}

// The gate's HTTP server. `state` = {up, error} (the start's), `vllmUrl` = http://127.0.0.1:<relay>. Testable alone,
// against a fake vLLM. `log(line)`: counts and seconds only.
function createGate({ key, vllmUrl, state, log = () => {}, fetchFn = fetch, tickMs = 1000 }) {
    // Slots: a request that ends hands its slot straight to the first one waiting (no gap a newcomer could take), and
    // each one still waiting hears its new place (review 2026-12-03: "8 ahead" stayed frozen while the queue moved).
    let running = 0; const waiting = [];   // {go, tell}
    const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
    const moved = () => waiting.forEach((w, i) => w.tell(i + 1));
    const release = () => { const next = waiting.shift(); if (next) { next.go(); moved(); } else running--; };
    const handle = async (req, res) => {
        const url = new URL(req.url, 'http://gate');
        if (req.method === 'GET' && url.pathname === '/health') {
            return state.up ? json(res, 200, { ok: true }) : json(res, 503, state.error ? { error: state.error, ...(state.code ? { code: state.code } : {}) } : { loading: true });
        }
        if (req.method !== 'POST' || url.pathname !== '/trace') return json(res, 404, { error: 'not found' });
        if (!sameKey(String(req.headers.authorization || '').replace(/^Bearer\s+/i, ''), key)) return json(res, 401, { error: 'bad key', code: 'key' });
        if (!state.up) return json(res, 503, { error: state.error || 'starting', code: 'starting' });
        const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
        if (!TYPES.test(type)) return json(res, 415, { error: 'not a picture', code: 'type' });
        const chunks = []; let size = 0; let tooBig = false;
        for await (const c of req) { size += c.length; if (size > MAX_BYTES) { tooBig = true; break; } chunks.push(c); }
        if (tooBig) { json(res, 413, { error: 'too big', code: 'size' }); req.destroy(); return; }
        if (!size) return json(res, 415, { error: 'no picture', code: 'type' });
        if (running >= AT_ONCE && waiting.length >= MAX_WAITING) return json(res, 429, { error: 'busy', code: 'busy' });
        const kind = url.searchParams.get('kind') === 'photo' ? 'photo' : 'drawing';
        res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' });
        const send = (o) => { if (!res.writableEnded) res.write(JSON.stringify(o) + '\n'); };
        const ac = new AbortController();
        let gone = false;
        res.on('close', () => { if (!res.writableFinished) { gone = true; ac.abort(); } });
        if (running >= AT_ONCE) {
            send({ waiting: waiting.length + 1 });
            const turn = await new Promise((resolve) => {
                const w = { go: () => resolve(true), tell: (n) => send({ waiting: n }) };
                waiting.push(w);
                ac.signal.addEventListener('abort', () => { const i = waiting.indexOf(w); if (i >= 0) { waiting.splice(i, 1); moved(); resolve(false); } }, { once: true });
            });
            if (!turn) { log('trace: gone while waiting'); return; }
        } else running++;
        const t0 = Date.now(); let tokens = 0; let text = ''; let finish = null; let outcome = 'error';
        const tick = setInterval(() => send({ tokens }), tickMs);
        try {
            const body = {
                model: 'unlimited-svg',
                messages: [{ role: 'user', content: [
                    { type: 'image_url', image_url: { url: `data:${type};base64,${Buffer.concat(chunks).toString('base64')}` } },
                    { type: 'text', text: '<image> SVG:' },
                ] }],
                ...SAMPLING[kind], top_p: 1, top_k: 0, repetition_penalty: 1, max_tokens: MAX_TOKENS, stream: true,
                stream_options: { include_usage: true },
            };
            chunks.length = 0;
            const r = await fetchFn(`${vllmUrl}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal });
            if (!r.ok) throw Object.assign(new Error(`the engine answered ${r.status}`), { code: 'engine' });
            const dec = new TextDecoder(); let buf = ''; let checked = 0;
            for await (const part of r.body) {
                buf += dec.decode(part, { stream: true });
                let i;
                while ((i = buf.indexOf('\n')) >= 0) {
                    const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
                    if (!line.startsWith('data:') || line === 'data: [DONE]') continue;
                    let ev; try { ev = JSON.parse(line.slice(5)); } catch { continue; }
                    if (ev.usage && ev.usage.completion_tokens) tokens = ev.usage.completion_tokens;
                    for (const ch of ev.choices || []) {
                        if (ch.delta && ch.delta.content) { text += ch.delta.content; tokens++; }
                        if (ch.finish_reason) finish = ch.finish_reason;
                    }
                }
                if (text.length - checked >= 200) {
                    checked = text.length;
                    if (looping(text)) { ac.abort(); throw Object.assign(new Error('the model repeated itself'), { code: 'loop' }); }
                }
            }
            const svg = svgOf(text);
            if (!svg) throw Object.assign(new Error(finish === 'length' ? 'the drawing was too long to finish' : 'no complete SVG came back'), { code: finish === 'length' ? 'long' : 'incomplete' });
            outcome = 'ok';
            send({ svg, tokens, seconds: Math.round((Date.now() - t0) / 100) / 10, kind });
        } catch (e) {
            if (!gone) { outcome = e.code || 'engine'; send({ error: e.code ? e.message : 'the SVG server did not answer', code: e.code || 'engine' }); }
            else outcome = 'gone';
        } finally {
            clearInterval(tick);
            release();
            if (!res.writableEnded) res.end();
            log(`trace ${kind}: ${outcome}, ${tokens} tokens, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
        }
    };
    // A throw would end the gate for everyone (review 2026-12-03 H1: a bad URL with no key, or a client hanging up
    // mid-upload, did): answered when it still can be, else closed. A slot is only held inside the try above.
    return http.createServer((req, res) => handle(req, res).catch(() => {
        if (!res.headersSent) json(res, 400, { error: 'bad request', code: 'request' }); else res.end();
    }));
}

// Why the tracer cannot start on this card now, or null: its share, document reading's and the farm's safety margin
// must all be free (owner, 2026-12-02: the margin too, so a live switch beside an engine sized without the tracer
// needs a farm restart). nvidia-smi's MiB in; GiB out, as poolGib counts them.
function noRoom(usedMiB, totalMiB, keepGib = 0, marginPct = 8) {
    if (!(totalMiB > 0) || !Number.isFinite(usedMiB)) return 'nvidia-smi did not answer: is there an NVIDIA GPU?';
    const freeGib = (totalMiB - usedMiB) / 1024;
    const marginGib = (marginPct / 100) * (totalMiB / 1024);
    if (freeGib >= RESERVE_GIB + keepGib + marginGib) return null;
    const beside = [keepGib ? `document reading's ${keepGib} GB` : '', marginGib ? `the farm's safety margin (${marginGib.toFixed(1)} GB)` : ''].filter(Boolean).join(' and ');
    return `the GPU has ${freeGib.toFixed(1)} GB free; the SVG tracer needs about ${RESERVE_GIB} GB${beside ? `, beside ${beside}` : ''}. `
        + 'Restart the farm to make room (its chat memory is then sized with the tracer’s share), or close what else uses the GPU.';
}

// A 1 x 1 white PNG: the warm-up's picture (the first request after a start compiles for ~20 s).
const WARM_PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4//8/AAX+Av4N70a4AAAAAElFTkSuQmCC';

async function gateMain() {
    const vllm = require('./vllm');
    const { runCmd, scriptCommand } = vllm;
    const env = process.env;
    const say = (l) => process.stdout.write(`${l}\n`);
    const state = { up: false, error: null };
    const vllmUrl = `http://127.0.0.1:${env.LOL_SVG_VLLM_PORT}`;
    const server = createGate({ key: env.LOL_SVG_KEY, vllmUrl, state, log: say });
    server.listen(Number(env.LOL_SVG_PORT), env.LOL_SVG_HOST || '127.0.0.1');
    const target = { root: env.LOL_SVG_ROOT, distro: env.LOL_SVG_DISTRO || null };
    // `code` 'room': the card lacks room, which a farm restart makes (the farm keeps the switch on for it).
    const failStart = (m, code = null) => { state.error = m; state.code = code; say(`not started: ${m}`); };
    if (!target.root) return failStart('it is not installed: turn it on from the panel.');
    await stopInstance(target);   // a server a killed gate left
    const smi = await runCmd('nvidia-smi', ['--query-gpu=memory.used,memory.total', '--format=csv,noheader,nounits'], { timeoutMs: 20000 });
    const [used, total] = String(smi.out || '').split(/\r?\n/)[0].split(',').map((x) => Number(x));
    const pct = env.LOL_SVG_MARGIN_PCT === undefined ? 8 : Number(env.LOL_SVG_MARGIN_PCT);
    const why = noRoom(used, total, Number(env.LOL_SVG_KEEP_GIB) || 0, Number.isFinite(pct) ? pct : 8);
    if (why) return failStart(why, total > 0 && Number.isFinite(used) ? 'room' : null);   // a reading, then too little room
    const c = scriptCommand({ vllm: { distro: target.distro } }, 'serve.sh', {
        ...ENV, LOL_VLLM_ROOT: target.root, LOL_VLLM_PORT: env.LOL_SVG_VLLM_PORT, LOL_VLLM_MODEL: weightsDir(target.root),
        LOL_VLLM_ARGS_B64: Buffer.from(ARGV.join('\0'), 'utf8').toString('base64'),
    }, { distro: target.distro });
    // stdin a pipe: serve.sh's watchdog stops vLLM when it closes (this gate gone, on Linux at least).
    const serve = require('child_process').spawn(c.cmd, c.args, { cwd: c.cwd, env: c.env, stdio: ['pipe', 'ignore', 'ignore'], windowsHide: true });
    let exited = false;
    serve.on('exit', (code) => {
        exited = true;
        if (state.up) { say(`its vLLM stopped (status ${code}): the gate stops too`); process.exit(1); }
        failStart(`its vLLM stopped while starting (status ${code}): see ${target.root}/logs/svg.log.`);
    });
    const t0 = Date.now();
    while (!exited && Date.now() - t0 < 20 * 60e3) {
        const h = await get(`${vllmUrl}/health`, 5000);
        if (h && h.status === 200) break;
        await new Promise((r) => setTimeout(r, 3000));
    }
    if (exited) return;
    try {
        await fetch(`${vllmUrl}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({
            model: 'unlimited-svg', max_tokens: 8, temperature: 0,
            messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: `data:image/png;base64,${WARM_PNG}` } }, { type: 'text', text: '<image> SVG:' }] }],
        }), signal: AbortSignal.timeout(5 * 60e3) });
    } catch { /* a slow first answer is no failure */ }
    state.up = true;
    say(`ready in ${Math.round((Date.now() - t0) / 1000)} s`);
    const bye = async () => { try { serve.stdin.end(); } catch { /* gone */ } await stopInstance(target); process.exit(0); };
    process.on('SIGTERM', bye); process.on('SIGINT', bye); process.on('disconnect', bye);
}

module.exports = {
    REPO, REVISION, FILES, RESERVE_GIB, AT_ONCE, MAX_WAITING, MAX_BYTES, MAX_TOKENS, SAMPLING, ARGV, ENV, MARKER, noRoom,
    supported, weightsDir, installed, reserveGib, parseSums, checkFiles, ensureSvg,
    spawnSvg, waitForSvg, svgAlive, stopInstance, looping, svgOf, sameKey, createGate,
};

// After the exports: the gate requires vllm.js, which requires this file back for reserveGib (2026-12-02: started
// above them, vllm.js got an empty object, "non-existent property inside circular dependency").
if (require.main === module) gateMain().catch((e) => { process.stderr.write(`${e && e.stack || e}\n`); process.exit(1); });
