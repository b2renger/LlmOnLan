'use strict';
// STRATA_ENGINE_PLAN (approved by the owner 2026-12-30): Strata (github.com/Niko1221/Strata, MIT), one Qwen4 35B on a
// small NVIDIA card, what the card cannot hold staying in the computer's ordinary memory. For A FEW PEOPLE, never a class
// (the owner, 2026-12-31): they share its speed (RESULTS 2026-12-31). Like Basalt it runs in the
// `external` engine slot, so routing, the seat gate, the snapshot and the switch are the external engine's; this file sets
// it up, builds its command, and starts, waits for, stops and removes it.
//
// Privacy (docs/context/privacy.md): it listens on 127.0.0.1 only; it has no telemetry (its "API monitor", its saved slots and its
// debug lines are off unless asked for: serve/server.py of 0.1.98 and 0.1.100, read), and it writes no conversation on the disk
// because NO_DISK_MIB stops it: `start` reads that in its engine's log, or stops it. `strataEnv` is the farm's own seal on top: no variable of ours reaches it, its updater is off, the proxy
// it would leave by leads nowhere, and everything it writes is under the farm's own folder. A picture is
// deleted once read, but what the model made of it (a .sve file, 64 at most) stays until Strata stops: both are in `tmpOf`,
// emptied at each start and stop.

const fs = require('fs');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { killTree } = require('./proc');

const VERSION = '0.1.100';
const RELEASE = 'https://github.com/Niko1221/Strata/releases/download';
// The two programs, from the project's signed feed (strata-feed.json of v0.2.48, 2026-12-31); each file downloaded and its
// sum computed here on 2027-01-01. `control`: its launcher and server, with its own Python. `engine`: the build made for
// Qwen4 35B ("q4_lite"; the main engine does not run it), CUDA 13, for cards from the RTX 20 series to Blackwell. Its
// CUDA 12 build is not used: nine times slower on Blackwell, by the project's own word.
// BEFORE MOVING THIS PIN: run docs/spike/runs/closed-farm/strata-disk.mjs on the new version (control, refuse, proof). From 0.2.47 on
// it writes conversations on the disk unless NO_DISK_MIB below stops it, and only a run says whether it still does (STRATA_ENGINE_PLAN, Moving its pin).
const CONTROL = { file: 'strata-control-0.1.100-windows-x86_64.zip', url: `${RELEASE}/v0.2.48/strata-control-0.1.100-windows-x86_64.zip`, bytes: 64521326, sha256: '88fe52816d5f88399b0f6284516d57ca2cbd69f98b9beac4f87d1d81e05424e2' };
const ENGINE = { file: `strata-q4-lite-${VERSION}-windows-x86_64-cuda-cuda13.tar.gz`, url: `${RELEASE}/v0.2.48/strata-q4-lite-${VERSION}-windows-x86_64-cuda-cuda13.tar.gz`, bytes: 708275236, sha256: '473d5869142f2a1f3d2d94a0b88c518bf5fb0d094e4cd7e31ad59c8def3bb87d' };
// Balanced, the one worth Ollama's Qwen4 (RESULTS: 27 of 28, its French as good; Compact's is five times worse), with the
// files it needs beside it. Apache-2.0. Sums from the repository's own SHA256SUMS at this revision.
const HUB = { repo: 'strata-engine/Qwen4-35B-A3B-Strata', rev: '7075570aadec5c33168c9295521d032bc2b83c48' };
const MODEL = 'Qwen4-35B-A3B-Balanced.strata';
const LABEL = 'Qwen4 35B-A3B · Strata';
const FILES = [
    { file: MODEL, bytes: 22636199936, sha256: '8f2ee55fe78b42653909e2d21caa8a120e7e9cf055b4af30506b2beca1340be7' },
    { file: 'Qwen4-35B-A3B-PLE-Q4.gguf', bytes: 11520226288, sha256: '2d98fe1c307fa80497dfc5e10ac47afddee0154a210f420431fe51831cda2c60' },
    { file: 'Qwen4-35B-A3B-Vision.strata', bytes: 893190144, sha256: '950cf1924f70cc7022d77a8608e2530441c877c4668095571392ded39f2005b0' },
    { file: 'Qwen4-35B-A3B-MTP.strata', bytes: 375226368, sha256: 'a88c15d27b271bb379ff03755c49bea761d5c17ec55ddb0b3ef36e1a3eebcbc2' },
    { file: 'tokenizer/tokenizer.json', bytes: 13305274, sha256: 'acfb8b5f1aefe5b6705cb33f4bd82e0525efcd6c26658f26a15397696983262e' },
    { file: 'tokenizer/tiktoken.model', bytes: 4827458, sha256: '0962a705e31bbe4a227efd28017240ad97378a5aeb16ea0fa0b818048dda7315' },
    { file: 'tokenizer/chat_template.jinja', bytes: 11897, sha256: '33d8fe1cbc49b3320af4afe54b00b9cb14dbf26745e2284fa601bbf46eb958e0' },
    { file: 'tokenizer/tokenizer_config.json', bytes: 8645, sha256: '316eca8075beddb07a7b31357de252d0a208b9e550d44ec723459e46c8dafda9' },
    { file: 'tokenizer/generation_config.json', bytes: 201, sha256: 'fd7aeda4b1c5c23c80381ab32a06bde66a1da9a0266a3ae75eff7395c83a09fc' },
].map((f) => ({ ...f, ...HUB }));
const DOWNLOAD_BYTES = CONTROL.bytes + ENGINE.bytes + FILES.reduce((n, f) => n + f.bytes, 0);
// What it writes on the disk beside the downloads: the two programs unpacked (0.4 and 1.2 GB) and what it prepares from
// the model at its first start (6.4 GB, measured).
const UNPACKED_BYTES = 8e9;

const MAX_SEATS = 8;           // the owner's plan: eight requests at once at most (its own ceiling is 16)
const WINDOW = 32768;          // each person's context after the setup
// What the panel offers: up to what the model reads (its max_position_embeddings). The size is the operator's choice (the owner, 2026-12-31: *"we can
// only warn"*): nothing here refuses one for the memory it takes.
const WINDOWS = [8192, 16384, 32768, 65536, 131072, 262144, 524288, 1048576];
const sizeText = (n) => (n % 1048576 === 0 ? `${n / 1048576}M` : n % 1024 === 0 ? `${n / 1024}k` : String(n));
const PORT = 8782;             // 127.0.0.1 only; Basalt's is 8781
const NEEDS = { vramGb: 8, ramGb: 60, driver: '580.65', computeCap: 7.5 };   // 60: a computer sold with 64 GB says 63 or 64

const FOR_WHOM = 'For a few people, not for a class: they share its speed.';

/** PURE: a >= b for "580.65"-like versions. */
function atLeast(a, b) {
    const x = String(a).split('.').map(Number); const y = String(b).split('.').map(Number);
    for (let i = 0; i < y.length; i++) if ((x[i] || 0) !== y[i]) return (x[i] || 0) > y[i];
    return true;
}

/**
 * PURE: whether this computer can run it: null, or the sentence that says why not. `hw` = detectHardware() with `driver`.
 * Only what was tried or measured is offered: Windows, NVIDIA, 8 GB of graphics memory (a big card held to it), and the 33
 * to 42 GB of ordinary memory it held.
 */
function whyNot(hw, platform = process.platform, arch = process.arch) {
    if (platform !== 'win32' || arch !== 'x64') return 'Strata was tried on Windows only.';
    if (!hw || !hw.gpu || /^unknown gpu$/i.test(hw.gpu)) return 'Strata needs an NVIDIA graphics card, and none was found on this computer.';
    if (hw.unified || Number(hw.vramGb) < NEEDS.vramGb) return `Strata needs a graphics card of ${NEEDS.vramGb} GB or more: this computer's ${hw.gpu} has ${hw.vramGb} GB.`;
    if (hw.computeCap && !atLeast(hw.computeCap, NEEDS.computeCap)) return `Strata needs an RTX card: this computer's ${hw.gpu} is too old for it.`;
    if (Number(hw.ramGb) < NEEDS.ramGb) return `Strata needs a computer with 64 GB of memory: it keeps the model there (33 to 42 GB in our tests), and this one has ${hw.ramGb} GB.`;
    if (hw.driver && !atLeast(hw.driver, NEEDS.driver)) return `Strata needs NVIDIA's driver ${NEEDS.driver} or newer: this computer has ${hw.driver}. Update it with the NVIDIA app, then restart the farm.`;
    return null;
}

/** PURE: places at the start: two for a card under 24 GB (one person's chat and what the chat asks beside it), else four. */
const seatsFor = (hw) => (Number(hw && hw.vramGb) >= 24 ? 4 : 2);

/** PURE: the most people at once on this card. With eight on one of 8 or 10 GB, too little is left for Strata to read a question in: it
 *  takes 1.5 GB more, past the card's end, and the last person waited 50 s for a word; 14 s on 12 GB, which holds them (2026-12-31). */
const maxSeatsFor = (hw) => (Number(hw && hw.vramGb) < 12 ? 4 : MAX_SEATS);

/**
 * PURE: the panel's Apply → {patch} (contextLength, parallel, vision) | {same: true} | {error}. `ex` = config.external. A size nobody offers but the
 * file holds is kept.
 */
function settingsPatch(body, ex, hw) {
    const b = body && typeof body === 'object' ? body : {};
    const ctx = b.contextLength === undefined ? ex.contextLength : b.contextLength;
    if (!WINDOWS.includes(ctx) && ctx !== ex.contextLength) return { error: `Context per person: ${WINDOWS.map(sizeText).join(', ')} tokens. The model reads no more.` };
    if (!Number.isInteger(b.parallel) || b.parallel < 1 || b.parallel > maxSeatsFor(hw)) return { error: `People at once: 1 to ${maxSeatsFor(hw)} on this computer.` };
    if (typeof b.vision !== 'boolean') return { error: 'Pictures: on or off.' };
    if (ctx === ex.contextLength && b.parallel === ex.parallel && b.vision === !!ex.vision) return { same: true };
    return { patch: { contextLength: ctx, parallel: b.parallel, vision: b.vision } };
}

/** PURE: the `external` block the setup saves, switched off. */
const blockFor = (hw, root) => ({
    enabled: false, contextLength: WINDOW, parallel: seatsFor(hw), vision: true, presencePenalty: null, model: null, label: null,
    strata: { root, port: PORT },
});

/** Where the setup puts it: `<storage>/strata`, else the farm's own `.strata` (kept by a Farm app update). */
const setupDir = (storageDir, farmDir) => (storageDir ? path.join(storageDir, 'strata') : path.join(farmDir, '.strata'));

const python = (root) => path.join(root, 'app', 'python', 'python.exe');
const modelOf = (root) => path.join(root, 'models', MODEL);
const baseUrlOf = (s) => `http://127.0.0.1:${s.port}/v1`;

/**
 * PURE: where it writes a picture while it reads it. Strata cannot use a folder with a space in its path for that (its
 * issue 480) and would take the root of the drive instead, where a crash leaves the pictures: so a farm folder with a
 * space (the Farm app's own, by default) uses one under ProgramData.
 */
const tmpOf = (root, env = process.env) => (/\s/.test(root) ? path.join(env.ProgramData || 'C:\\ProgramData', 'LlmOnLan-strata-tmp') : path.join(root, 'tmp'));

/** PURE: the environment every Strata command gets (the file's header says why). */
function strataEnv(root, env = process.env) {
    const set = {
        PYTHONUTF8: '1', PYTHONUNBUFFERED: '1', PYTHONNOUSERSITE: '1',
        STRATA_HOME: path.join(root, 'home'), LOCALAPPDATA: path.join(root, 'local'), APPDATA: path.join(root, 'roaming'),
        TEMP: tmpOf(root, env), TMP: tmpOf(root, env),
        STRATA_UPDATE_CHECK: '0', STRATA_NO_AUTO_UPDATE: '1',
        HTTP_PROXY: 'http://127.0.0.1:9', HTTPS_PROXY: 'http://127.0.0.1:9', ALL_PROXY: 'http://127.0.0.1:9', NO_PROXY: '127.0.0.1,localhost',
    };
    const out = {};
    for (const [k, v] of Object.entries(env)) if (!(k.toUpperCase() in set) && !/^(STRATA|PYTHON|HF|HUGGINGFACE|MODELSCOPE)_?/i.test(k)) out[k] = v;
    return { ...out, ...set };
}

/**
 * PURE: how Strata shares the card: where its picture reader runs ('off', 'cpu', 'gpu') and what it must leave free, in MiB.
 * The reader: Strata's own rule, said out loud so that we know it: on the card from 23 GB, else on the processor.
 * The room: Strata's own (0.6 to 1.25 GB) is made for one person. Its engine takes more as people ask at once, past what it
 * was told to leave: 870 MiB with two, 1270 with four, 1810 with eight (2026-12-31); and it does not count the reader's
 * 1.5 GB, nor the plugins. A card filled past its end is one Windows pages: it slows to a crawl.
 */
function cardPlan({ vision, parallel }, vramGb, pluginsGib = 0) {
    const reader = !vision ? 'off' : Number(vramGb) >= 23 ? 'gpu' : 'cpu';
    return { reader, reserveMib: Math.round(pluginsGib * 1024) + 1280 + 160 * Math.max(0, parallel - 2) + (reader === 'gpu' ? 1600 : 0) };
}

/** What a full context takes, in GiB for 1,024 tokens (measured 2026-12-31, docs/spike/RESULTS.md): on the card, 14.6 MiB for the first, from the start, and 13 for
 *  each other as it grows (11.4 for the conversation itself, the rest beside it), taken as 14; and 16.6 MiB of ordinary memory, for the copy that spares reading it all
 *  again at the next question. `modelGib`: the least the model leaves itself on a card (set for one person, the engine puts part of a context
 *  that does not fit in ordinary memory, and works). The panel warns with them, and nothing refuses. */
const ROOM = { cardGib: 0.0137, ramGib: 0.0162, modelGib: 6.5 };

/** PURE: Strata serves on a card with no room beside it: it takes 6.5 GB at the least, whatever it is told to leave (6.8 with people on it, 2026-12-31), and
 *  document search 1.2 more. An 8 GB card also shows the screen, so document search then runs on the processor (up.js, embed.js). */
const fillsCard = (config, hw) => !!(config.external && config.external.enabled && config.external.strata) && Number(hw && hw.vramGb) < 10;

/**
 * From 0.2.47 on, Strata gives its engine a folder on the disk for the conversations its memory no longer holds (0.2.47 also keeps them
 * across restarts). The farm keeps nothing. The switch made for it (`conversation-spill-mib`) is dropped by `--set`, with a warning only: the engine's help
 * does not list it. This one is listed, in the engines of 0.2.45 and of 0.2.48: how much of the disk must stay free before the engine writes a
 * conversation there, or saves one. So a petabyte: no disk has it, and the engine writes none (its words: "no SSD tier: the disk is full").
 */
const NO_DISK_MIB = 2 ** 30;

/** PURE: what an engine's log says of that folder: 'off', 'on', or null when it says nothing. Said on once, it is on. */
const diskTier = (log) => (/conversation cache: SSD tier in /.test(log) ? 'on' : /conversation cache: no SSD tier/.test(log) ? 'off' : null);

/** How long its engines' logs are (one for each context length, each added to at every start): path → bytes, or null when that can't be read. */
function engineLogs(root) {
    const dir = path.join(root, 'local', 'Strata', 'launch');
    try { return !fs.existsSync(dir) ? {} : Object.fromEntries(fs.readdirSync(dir).filter((n) => n.endsWith('.engine.log')).map((n) => [path.join(dir, n), fs.statSync(path.join(dir, n)).size])); } catch { return null; }
}

/** What they say since `before` (engineLogs, asked before the start): '' when it can't be read, which the caller takes as a no. */
function newLog(root, before) {
    const now = before && engineLogs(root);
    try {
        return Object.entries(now || {}).map(([p, size]) => {
            const from = before[p] <= size ? before[p] : 0;   // shorter than it was: begun again
            const fd = fs.openSync(p, 'r'); const b = Buffer.alloc(size - from);
            try { fs.readSync(fd, b, 0, b.length, from); } finally { fs.closeSync(fd); }
            return b.toString('utf8');
        }).join('\n');
    } catch { return ''; }
}

/** PURE: `strata launch`'s arguments for the external engine `ex` (its `strata` block set), as they were tried. */
function launchArgs(ex, { reserveMib = 0, reader = ex.vision ? 'on' : 'off' } = {}) {
    const { root, port } = ex.strata;
    return [
        path.join(root, 'app', 'strata.py'), 'launch',
        '--model-path', modelOf(root), '--data-dir', path.join(root, 'data'),
        '--no-tui', '--yes', '--restart',
        '--parallel', String(Math.min(MAX_SEATS, Math.max(1, ex.parallel))), '--context', String(ex.contextLength),
        '--vision', reader, '--ple', 'q4', '--drafting', 'mtp', '--tune', 'skip',
        '--access', 'local', '--no-api-key', '--port', String(port),
        ...(reserveMib > 0 ? ['--vram-reserve-mib', String(Math.round(reserveMib))] : []),
        '--set', `session-min-free-mib=${NO_DISK_MIB}`,
        // How long a piece of a question its engine reads at once: the engine's own choice. 0.2.48 fixes it at 4,096 for two chats or more, 1,536 where that does not
        // fit, and eight people on a card of 12 GB waited 38 s for a word instead of 13 (RESULTS 2027-01-01).
        '--set', 'prefill=auto',
    ];
}

/** Run one of its commands. `onLine` gets each line it prints, `onChild` its process. → {code, tail} (its last lines). */
function command(root, args, { onLine = () => {}, onChild = () => {}, timeoutMs = 200000, env = process.env } = {}) {
    return new Promise((resolve) => {
        const tail = [];
        let rest = '';
        const add = (d) => {
            const lines = (rest + d.toString('utf8')).split(/\r?\n|\r/);
            rest = lines.pop();
            for (const l of lines.map((x) => x.trim()).filter(Boolean)) { tail.push(l); if (tail.length > 40) tail.shift(); onLine(l); }
        };
        let child;
        try { child = spawn(python(root), args, { cwd: path.join(root, 'app'), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: strataEnv(root, env) }); } catch (e) { return resolve({ code: -1, tail: [e.message] }); }
        onChild(child);
        let timer = null;
        const done = (code) => { clearTimeout(timer); if (rest.trim()) tail.push(rest.trim()); resolve({ code, tail }); };
        timer = setTimeout(() => { tail.push(`it did not finish in ${Math.round(timeoutMs / 60000)} minutes`); child.kill(); }, timeoutMs);
        child.stdout.on('data', add);
        child.stderr.on('data', add);
        child.on('error', (e) => { tail.push(e.message); done(-1); });
        // Not 'close' alone: the server it leaves running may hold its pipes. What was still in them comes within a moment.
        child.on('close', (code) => done(code == null ? -1 : code));
        child.on('exit', (code) => setTimeout(() => { child.stdout.destroy(); child.stderr.destroy(); done(code == null ? -1 : code); }, 500));
    });
}

function getJson(url, timeoutMs) {
    return new Promise((resolve) => {
        const req = http.get(url, { timeout: timeoutMs }, (res) => {
            let b = '';
            res.on('data', (c) => { b += c; });
            res.on('end', () => { try { resolve(JSON.parse(b)); } catch { resolve(null); } });
            res.on('close', () => resolve(null));
        });
        req.on('timeout', () => req.destroy());
        req.on('error', () => resolve(null));
    });
}

/** Whether Strata answers on its port, its model loaded. */
async function healthy(s, timeoutMs = 3000) {
    const j = await getJson(`http://127.0.0.1:${s.port}/health`, timeoutMs);
    return !!(j && j.service === 'strata' && j.loaded === true);
}

function emptyTmp(root) {
    const dir = tmpOf(root);
    try { removeTree(dir); } catch { /* a file still held: the next stop empties it */ }
    // An engine stuck for a minute writes what its threads hold in memory beside the program, for a report to its maker: pieces of a chat may be in it.
    const app = path.join(root, 'app');
    try { for (const n of fs.readdirSync(app)) if (/^strata-stall-\d+\.dmp$/.test(n)) fs.unlinkSync(path.join(app, n)); } catch { /* not installed, or still held: the next one */ }
    return dir;
}

let starting = null;   // the start command while it runs: a stop meanwhile ends it first, with what it started

/** Start it (a Strata already there is replaced) and wait until its model answers. → {ok, model} | {ok: false, message}. */
async function start(ex, { reserveMib, reader, onLine = () => {} } = {}) {
    const { root } = ex.strata;
    if (!fs.existsSync(python(root))) return { ok: false, message: `Strata is not installed in ${root}: press Remove Strata, then set it up again.` };
    if (!fs.existsSync(modelOf(root))) return { ok: false, message: `Strata's model is not in ${root}: press Remove Strata, then set it up again.` };
    fs.mkdirSync(emptyTmp(root), { recursive: true });
    const before = engineLogs(root);
    // 20 minutes: the first start checks 35 GB of files and prepares 6 GB from them (141 s on a fast disk; the next ones 36 to 55 s).
    const r = await command(root, launchArgs(ex, { reserveMib, reader }), { onLine, onChild: (c) => { starting = c; }, timeoutMs: 20 * 60000 });
    starting = null;
    let kept = '';
    if (r.code === 0 && await healthy(ex.strata, 10000)) {
        const l = await getJson(`${baseUrlOf(ex.strata)}/models`, 10000);
        const id = l && Array.isArray(l.data) && l.data[0] && l.data[0].id;
        // The farm keeps no conversation: it serves only with an engine that says so itself. Silence is a no.
        if (id && diskTier(newLog(root, before)) === 'off') return { ok: true, model: id };
        if (id) kept = 'Strata was stopped: its engine did not say that it keeps no conversation on the disk, and this farm keeps none.';
    }
    await stop(ex.strata);
    if (kept) return { ok: false, message: kept };
    return { ok: false, message: `Strata did not start${r.tail.length ? `: ${r.tail.slice(-4).join(' · ').replace(/\.$/, '')}` : ''}.` };
}

/** Stop it, by its own command: it answers for the processes it started, and only those of the farm's folder. */
async function stop(s) {
    if (starting) { const c = starting; starting = null; await killTree(c.pid); }
    const r = fs.existsSync(python(s.root)) ? await command(s.root, [path.join(s.root, 'app', 'strata.py'), 'launch', '--stop']) : { code: 0, tail: [] };
    emptyTmp(s.root);
    if (r.code === 0 && !(await healthy(s, 1000))) return { ok: true };
    return { ok: false, error: `Strata did not stop${r.tail.length ? `: ${r.tail.slice(-2).join(' · ').replace(/\.$/, '')}` : ''}.` };
}

/** Delete a folder without following a link or a junction out of it (Electron's rmSync does). */
function removeTree(p) {
    let folder;
    try { folder = fs.lstatSync(p).isDirectory(); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
    if (folder) for (const n of fs.readdirSync(p)) removeTree(path.join(p, n));
    try { if (folder) fs.rmdirSync(p); else fs.unlinkSync(p); } catch (e) {
        if (e.code === 'ENOENT') return;
        if (!folder) fs.chmodSync(p, 0o666);   // a read-only file (Windows)
        if (folder) fs.rmdirSync(p); else fs.unlinkSync(p);
    }
}

// All the setup and Strata itself make in the farm's folder for it. The mark first: a removal cut short never leaves it
// beside an engine half gone.
const MARK = 'engine-ok';
const MADE = [MARK, 'app', 'app.part', 'data', 'home', 'local', 'roaming', 'tmp', ...FILES.map((f) => path.join('models', f.file))];

/**
 * Remove Strata's files from `root`: only what the setup made there, and only where it did (its mark), for `root` comes
 * from a file a person can write and the folder may hold something of theirs. → the sentence that says what stays, or ''.
 */
function removeFiles(root) {
    if (!fs.existsSync(root)) return '';
    if (!fs.existsSync(path.join(root, MARK))) return ` Its files stay in ${root}: this farm's setup did not put them there.`;
    emptyTmp(root);
    for (const n of MADE) removeTree(path.join(root, n));
    // Its engine makes that folder for conversations even with nothing to put there: beside the nearest folder named `models` above, when there is one (D:/models/strata: D:/conversation-spill).
    for (let d = path.resolve(root); d !== path.dirname(d); d = path.dirname(d)) if (path.basename(d).toLowerCase() === 'models') { try { fs.rmdirSync(path.join(path.dirname(d), 'conversation-spill')); } catch { /* none, or not empty: not ours */ } break; }
    for (const d of [path.join('models', 'tokenizer'), 'models', '']) { try { fs.rmdirSync(path.join(root, d)); } catch { /* it holds something else, or is gone */ } }
    return fs.existsSync(root) ? ` The folder ${root} stays: it holds something Strata did not make.` : '';
}

/**
 * The setup, in the download slot: the two programs and the model, each checked, then Strata's own check that nothing is
 * left to download. `deps`: download (ollama.js downloadGguf), extract (llamacpp.js), sha256File and freeBytes
 * (storage.js), ensurePack (basaltSetup.js), say(text, pct). Uses no graphics memory. Returns the `external` block.
 * ponytail: a dropped download starts that file over, as Basalt's.
 */
async function setup({ hw, root, keepFree, platform, arch }, { download, extract, sha256File, freeBytes, ensurePack, say = () => {} }) {
    const why = whyNot(hw, platform, arch);
    if (why) throw new Error(why);
    const models = path.join(root, 'models');
    const have = (f) => { try { return fs.statSync(path.join(models, f.file)).size === f.bytes; } catch { return false; } };
    const need = FILES.reduce((n, f) => n + (have(f) ? 0 : f.bytes), 0) + CONTROL.bytes + ENGINE.bytes + UNPACKED_BYTES + keepFree;
    const free = await freeBytes(root);
    if (free != null && free < need) throw new Error(`Strata needs ${Math.ceil(need / 1e9)} GB free in ${root}, and ${Math.floor(free / 1e9)} GB are. Free some room (or choose another folder in Model storage), then set it up again.`);
    fs.mkdirSync(path.join(models, 'tokenizer'), { recursive: true });

    const fetch = async (a, what) => {
        say(`downloading ${what} (${Math.round(a.bytes / 1e6)} MB)`, 0);
        const got = await download(a.url, (pct) => say(`downloading ${what} (${Math.round(a.bytes / 1e6)} MB)`, pct));
        if ((await sha256File(got.path)) === a.sha256) return got.path;
        fs.rmSync(got.path, { force: true });
        throw new Error(`${a.file} is not the file the farm knows (its checksum differs). It was deleted; set Strata up again.`);
    };
    if (!fs.existsSync(python(root))) {
        const zip = await fetch(CONTROL, 'Strata');
        say('unpacking Strata', null);
        const part = path.join(root, 'app.part');
        removeTree(part);
        await extract(zip, part);
        removeTree(path.join(root, 'app'));
        fs.renameSync(part, path.join(root, 'app'));
        fs.rmSync(zip, { force: true });
        if (!fs.existsSync(python(root))) throw new Error('Strata\'s archive did not hold its program.');
    }
    const mark = path.join(root, MARK);
    if (!fs.existsSync(mark)) {
        const tgz = await fetch(ENGINE, 'its engine for this card');
        say('installing its engine', null);
        fs.mkdirSync(emptyTmp(root), { recursive: true });
        // Its own installer, from the file just checked: it checks the maker's signature and each file inside again.
        const r = await command(root, [path.join(root, 'app', 'strata.py'), 'components', 'install-file', tgz], { timeoutMs: 10 * 60000 });
        fs.rmSync(tgz, { force: true });
        if (r.code !== 0) throw new Error(`Strata's engine did not install: ${r.tail.slice(-3).join(' · ')}`);
        fs.writeFileSync(mark, `${VERSION}\n`);
    }
    // The small ones without a word each ("0 GB", "a few minutes"): said once.
    for (const f of FILES) {
        const big = f.bytes > 5e8;
        if (!big) say('downloading and checking its small files', null);
        await ensurePack(f, models, { download, sha256File, freeBytes: null, say: big ? say : () => {} });
    }
    return blockFor(hw, root);
}

module.exports = {
    VERSION, CONTROL, ENGINE, HUB, FILES, MODEL, LABEL, DOWNLOAD_BYTES, UNPACKED_BYTES, MAX_SEATS, WINDOW, WINDOWS, ROOM, PORT, NEEDS, FOR_WHOM,
    atLeast, whyNot, seatsFor, maxSeatsFor, blockFor, sizeText, settingsPatch, setupDir, baseUrlOf, tmpOf, strataEnv, cardPlan, fillsCard, launchArgs, diskTier, command, healthy, start, stop, removeTree, removeFiles, setup,
};
