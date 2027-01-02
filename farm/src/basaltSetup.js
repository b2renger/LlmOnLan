'use strict';
// BASALT_SPARK_PLAN (approved by the owner 2026-12-17 16:05): Basalt set up from the panel on a Blackwell farm, the DGX
// Spark first. One job: Basalt's release for this computer, its Python side, a Qwen4 pack chosen for the card, each
// checked; then the farm's `external.basalt` block, switched off, so the panel's Serve with Basalt works as on the PRO
// 6000. Nothing is downloaded without the operator's click (privacy.md: GitHub for the release, PyPI for its nine
// Python packages, Hugging Face for the pack; no user content).

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const VERSION = 'v0.10.0';
// Basalt's minisign public key: its docs/release-manifest.md, the same in the v0.8.0 archive and in the repository at
// the v0.8.0 tag (read both 2026-12-17); v0.10.0's release.json is signed with it (checked 2026-12-21).
const PUBLIC_KEY = 'RWRhA2IaIZdjqpYwsI09d0kn79OedZqql6BE0BIpxuM49IRvLdET+a65';
// v0.10.0's release.json (its minisign signature checked against PUBLIC_KEY, 2026-12-21; the test checks it again from
// test/fixtures/basalt; its min_driver is 580). The first release that runs Muse Glimmer 1.5 (Mistral 5 Nano: 0.9.0).
// Its flags the farm passes were read in v0.10.0's own help (2026-12-21) and its Python pins are v0.8.0's.
// `folder`: the archive's top directory. Windows on Arm is not a Farm app platform.
const ASSETS = {
    'linux-arm64': { file: 'basalt-v0.10.0-linux-arm64.tar.gz', bytes: 100219145, sha256: '990e5b1fca0d971cc3c59ab9aca50104a191e9641bcc100cc43fb10123e541f7' },
    'linux-x64': { file: 'basalt-v0.10.0-linux-x64.tar.gz', bytes: 102612356, sha256: '9770620da927d1cb6e6d3e0a5235f04f3cd12d49457ae837060ded0833251392' },
    'win32-x64': { file: 'basalt-v0.10.0-windows-x64.zip', bytes: 98286673, sha256: '4b73a23ae413702caa71bf60c27fcbc089a5cdb1756b135b4dc9d1ab848a19b6' },
};
const assetUrl = (a) => `https://github.com/jesdga95/basalt/releases/download/${VERSION}/${a.file}`;
const folderOf = (a) => a.file.replace(/\.(tar\.gz|zip)$/, '');

// The models Basalt serves for the farm, each pack pinned by Hub revision and sha256 (capacity/basalt.json `models`, read
// from the Hub's file lists on 2026-12-17 and 2026-12-21; the one data the panel's list, the presets and the capacity
// page share). Qwen4 is the farm's default; its 8-bit pack is the file RESULTS measured on the PRO 6000.
const LIBRARY = require('./capacity/basalt.json').models;
const QWEN4 = LIBRARY.find((m) => m.id === 'qwen4-35b-a3b');
const packOf = (model, id) => model.packs.find((p) => p.id === id);
// The setup's own pick, as before the library (kept: the tests and the panel's Set up line read these).
const PACKS = {
    nvfp4: { ...packOf(QWEN4, 'qwen4-35b-a3b-nvfp4'), label: 'Qwen4 35B-A3B, 4-bit' },
    mxfp8: { ...packOf(QWEN4, 'qwen4-35b-a3b-mxfp8'), label: 'Qwen4 35B-A3B, 8-bit' },
};
const PACK_REPO = QWEN4.packs[0].repo;
const PACK_REV = QWEN4.packs[0].rev;
const packUrl = (p) => `https://huggingface.co/${p.repo || PACK_REPO}/resolve/${p.rev || PACK_REV}/${p.file}`;

/** PURE: the release for this computer, or null (Basalt has no build the Farm app runs on here). */
function assetFor(platform = process.platform, arch = process.arch) {
    return ASSETS[`${platform}-${arch}`] || null;
}

/**
 * PURE: the pack for this card. A shared-memory GPU (the DGX Spark) or a card under 80 GB: the 4-bit pack (the owner's
 * choice for the Spark, 2026-12-17: faster on its 273 GB/s memory); 80 GB and more: the 8-bit one (closer to the full
 * model; measured on the PRO 6000).
 */
function packFor(hw) {
    return hw && !hw.unified && Number(hw.vramGb) >= 80 ? PACKS.mxfp8 : PACKS.nvfp4;
}

/** PURE: this card's kind for the library: 'big' (80 GB and more of its own), 'unified' (a DGX Spark) or 'other'. */
const kindOf = (hw) => (hw && hw.unified ? 'unified' : Number(hw && hw.vramGb) >= 80 ? 'big' : 'other');

/** PURE: a model's pack for this card: its 'big' or 'small' one by the card, else its only one. */
function modelPack(model, hw) {
    const k = kindOf(hw);
    return model.packs.find((p) => p.for === (k === 'big' ? 'big' : 'small')) || model.packs.find((p) => p.for === 'any') || model.packs[0];
}

/** PURE: the library model a pack file belongs to (by its file name), or null. */
const modelOfPack = (packPath) => {
    const f = String(packPath || '').split(/[\\/]/).pop();
    return LIBRARY.find((m) => m.packs.some((p) => p.file === f)) || null;
};

/**
 * PURE: what the seat gate adds to a request that asks for no thinking and names no sampling (seats.js `withSampling`),
 * for the external engine `ex`, or null. Only a model it was measured on has one (`engine.noThink`): Qwen4 on Basalt,
 * whose French slips it halves (RESULTS 2026-12-30, 108 texts a side). Not the config's: an installed farm gets it too.
 */
const noThinkSampling = (ex) => ((ex && ex.basalt && modelOfPack(ex.basalt.pack)) || { engine: {} }).engine.noThink || null;

/** PURE: "0.10.0" from "v0.10.0", "basalt-v0.10.0-windows-x64" or a root path; null when none. */
function versionOf(s) {
    const m = /v?(\d+)\.(\d+)\.(\d+)/.exec(String(s || '').split(/[\\/]/).pop());
    return m ? `${m[1]}.${m[2]}.${m[3]}` : null;
}
/** PURE: a <= b for "x.y.z" versions (a null `a` is the oldest). */
function versionAtMost(a, b) {
    if (!a) return true;
    const x = a.split('.').map(Number); const y = b.split('.').map(Number);
    for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] < y[i];
    return true;
}
/** PURE: whether the seat gate says a forced JSON form in words (seats.js `formToWords`) for the external engine `ex`: a model's
 *  `engine.formsInWords` is the last Basalt version that holds its reply before it has thought. */
function formsInWords(ex) {
    const m = ex && ex.basalt && modelOfPack(ex.basalt.pack);
    return !!(m && m.engine.formsInWords && versionAtMost(versionOf(ex.basalt.root), m.engine.formsInWords));
}
/** PURE: whether the release at `root` runs this model (its minVersion). */
const runsModel = (root, model) => versionAtMost(model.minVersion, versionOf(root) || '0.0.0');

/**
 * PURE: the `external` settings that serve `model` on this card with the release at `root` and the pack at `packPath`:
 * the model's own window, its seats for this kind of card, Qwen's presence penalty only for Qwen4, the n-gram table's
 * reading (`pleIo`) only for a pack that has one (from RAM on a card, from the disk on a Spark), its KV format (null:
 * Basalt's own). `model` and `label` are cleared: what an operator wrote there names the server that was routed to before, and clients would go on
 * reading its name (spark-2cb5, 2026-12-31: Glimmer served as "Mistral 5 Nano"). Pictures on: the library lists only models whose pictures were confirmed (DECISIONS 2026-12-18).
 */
function modelBlock(model, hw, root, packPath, port = 8781) {
    const e = model.engine; const k = kindOf(hw);
    return {
        parallel: e.seats[k],
        contextLength: e.window,
        presencePenalty: e.presencePenalty,
        vision: !!e.vision,
        model: null, label: null,
        basalt: { root, pack: packPath, port, kv: e.kv, pleIo: e.ple ? (k === 'unified' ? 'direct' : 'ram') : null, cudaBin: null },
    };
}

/**
 * PURE: the `external` block the setup writes, switched off. 524,288 tokens a person and pictures on (DECISIONS
 * 2026-12-16/17); `presencePenalty` 1.5 (Qwen's non-thinking setting, RESULTS). Seats: 48 on an 80 GB card (measured,
 * RESULTS n° 36-37); 16 on a shared-memory GPU (measured 2026-12-21 through spark-59f9's own farm at 524,288: 16 people
 * pass once under way, 8 from a cold start; RESULTS ▸ Basalt's 16 seats on a DGX Spark); 16 otherwise. On shared memory the n-gram table is read from the disk (`direct`): `ram` locks ~11 GB of
 * the one pool.
 */
function blockFor(hw, root, packPath, model = QWEN4) {
    return { enabled: false, ...modelBlock(model, hw, root, packPath) };
}

/** Where the setup puts Basalt: `<storage>/basalt`, else the farm's own `.basalt` (kept by a Farm app update). */
function setupDir(storageDir, farmDir) {
    return storageDir ? path.join(storageDir, 'basalt') : path.join(farmDir, '.basalt');
}

/** PURE: the `dependencies = [...]` of Basalt's pyproject.toml, each pinned ("numpy==2.5.3"). */
function pyDeps(text) {
    const m = /^dependencies\s*=\s*\[([\s\S]*?)^\]/m.exec(String(text || ''));
    if (!m) return [];
    return [...m[1].matchAll(/^\s*"([^"]+)"/gm)].map((x) => x[1]);
}

/**
 * When a pin moves, and in the test: the farm checks no signature at run time (the pins above are in the code), and the
 * Farm app's Electron Node has no BLAKE2b, which minisign's "ED" signatures need (2026-12-17).
 * PURE: minisign's check of `data` against `sigText` (a .minisig file) and a public key ("RW…"): the file's signature
 * (prehashed with BLAKE2b-512 when it says "ED") and the trusted comment's. Returns the trusted comment, or null.
 */
function verifyMinisign(data, sigText, publicKey = PUBLIC_KEY) {
    try {
        const pk = Buffer.from(publicKey, 'base64');
        const lines = String(sigText).split(/\r?\n/);
        const sig = Buffer.from(lines[1] || '', 'base64');
        const trusted = (lines[2] || '').replace(/^trusted comment: /, '');
        const global = Buffer.from(lines[3] || '', 'base64');
        if (pk.length !== 42 || sig.length !== 74 || !sig.subarray(2, 10).equals(pk.subarray(2, 10))) return null;
        const key = crypto.createPublicKey({ key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), pk.subarray(10)]), format: 'der', type: 'spki' });
        const alg = sig.subarray(0, 2).toString();
        const msg = alg === 'ED' ? crypto.createHash('blake2b512').update(data).digest() : data;
        const s = sig.subarray(10);
        if (!crypto.verify(null, msg, key, s)) return null;
        if (!crypto.verify(null, Buffer.concat([s, Buffer.from(trusted)]), key, global)) return null;
        return trusted;
    } catch { return null; }
}

/** Run a program; resolves { code, out } (stdout and stderr together, the last 6 KB). */
function runCapture(file, args, opts = {}) {
    return new Promise((resolve) => {
        let out = '';
        const add = (d) => { out = (out + d.toString()).slice(-6144); };
        let child;
        try { child = spawn(file, args, { windowsHide: true, ...opts }); } catch (e) { return resolve({ code: -1, out: e.message }); }
        child.stdout && child.stdout.on('data', add);
        child.stderr && child.stderr.on('data', add);
        child.on('error', (e) => resolve({ code: -1, out: `${out}${e.message}` }));
        child.on('exit', (code) => resolve({ code, out }));
    });
}

/**
 * The job. `deps` carries what the farm already has: download (ollama.js downloadGguf), extract (llamacpp.js),
 * sha256File and freeBytes (storage.js), resolvePython (python.js), basalt (basalt.js), say(progress text, pct); `run`
 * (runCapture) starts Python and Basalt's own check, for the tests.
 * Returns the `external` block to save, or throws with the sentence the panel shows.
 * ponytail: a dropped download starts over (downloadGguf does not resume): 34 GB at ~6 MB/s is about 95 minutes.
 * Upgrade path: an HTTP Range resume in downloadGguf, for every farm download.
 */
/**
 * The release and its Python side (the setup's steps 1 and 2), at `dir`: the current VERSION's folder. Returns its root.
 * Also the panel's Update Basalt: a farm on an older release gets this one beside it, and the old folder is kept.
 */
async function ensureRelease({ dir, platform = process.platform, arch = process.arch }, deps) {
    const { download, extract, sha256File, resolvePython, basalt, say = () => {}, run = runCapture } = deps;
    const asset = assetFor(platform, arch);
    if (!asset) throw new Error(`Basalt has no build for this computer (${platform} ${arch}).`);
    const root = path.join(dir, folderOf(asset));
    fs.mkdirSync(dir, { recursive: true });
    if (!fs.existsSync(basalt.basaltBin(root))) {
        say(`downloading Basalt ${VERSION}`, 0);
        const got = await download(assetUrl(asset), (pct) => say(`downloading Basalt ${VERSION}`, pct));
        if ((await sha256File(got.path)) !== asset.sha256) {
            fs.rmSync(got.path, { force: true });
            throw new Error(`Basalt's download is not the file Basalt ${VERSION} signed (its checksum differs). It was deleted; try again.`);
        }
        say('unpacking Basalt', null);
        await extract(got.path, dir);
        if (!fs.existsSync(basalt.basaltBin(root))) throw new Error(`Basalt's archive did not hold ${path.relative(dir, basalt.basaltBin(root))}.`);
        if (platform !== 'win32') { try { for (const f of fs.readdirSync(path.join(root, 'bin'))) fs.chmodSync(path.join(root, 'bin', f), 0o755); } catch { /* tar kept the modes */ } }
    }
    const venvPy = path.join(root, '.venv', platform === 'win32' ? 'Scripts' : 'bin', platform === 'win32' ? 'python.exe' : 'python');
    const pins = pyDeps(fs.readFileSync(path.join(root, 'pyproject.toml'), 'utf8'));
    if (!pins.length) throw new Error('Basalt\'s pyproject.toml lists no packages: this release is not the one the farm knows.');
    const venvOk = fs.existsSync(venvPy) && (await run(venvPy, ['-c', 'import numpy, jinja2, regex, yaml, PIL, pypdf, psutil'])).code === 0;
    if (!venvOk) {
        const py = resolvePython(platform === 'win32' ? ['py -3.12', 'python'] : ['python3.12', 'python3'], (v) => /Python 3\.(1[2-9])\b/.test(v));
        if (!py) throw new Error('No Python 3.12 or newer on this computer for Basalt\'s server (the Farm app brings its own: update it).');
        say('making Basalt\'s Python environment', null);
        fs.rmSync(path.join(root, '.venv'), { recursive: true, force: true });
        const mk = await run(`${py.cmd} -m venv "${path.join(root, '.venv')}"`, [], { shell: true });
        if (mk.code !== 0) throw new Error(`Basalt's Python environment could not be made: ${mk.out.trim().split('\n').pop()}`);
        say('installing Basalt\'s Python packages', null);
        const pip = await run(venvPy, ['-m', 'pip', 'install', '--disable-pip-version-check', '--no-input', ...pins]);
        if (pip.code !== 0) throw new Error(`Basalt's Python packages did not install: ${pip.out.trim().split('\n').slice(-3).join(' ')}`);
    }
    return root;
}

// The windows the panel offers (BASALT_SETTINGS_PLAN: 512k recommended, 1M the most a model here reads).
const WINDOWS = [65536, 131072, 262144, 524288, 1048576];
/**
 * PURE: the panel's Apply → {patch} (contextLength, parallel, vision) | {same: true} | {error}. `ex` = config.external,
 * `model` = the library model it serves (null: an unknown pack, whose ceiling is 1M and whose pictures are taken as read).
 * Every value is checked as it comes (a number is a number, nothing is converted from another type).
 */
function settingsPatch(body, ex, model) {
    const maxWindow = model ? model.engine.maxWindow : 1048576;
    const b = body && typeof body === 'object' ? body : {};
    const ctx = b.contextLength; const seats = b.parallel; const vision = b.vision;
    if (typeof ctx !== 'number' || !WINDOWS.includes(ctx) || ctx > maxWindow) return { error: `Each person's window: 64k to ${Math.round(maxWindow / 1024)}k tokens.` };
    if (typeof seats !== 'number' || !Number.isInteger(seats) || seats < 1 || seats > 64) return { error: 'People at once: 1 to 64.' };
    if (typeof vision !== 'boolean') return { error: 'Pictures: on or off.' };
    if (vision && model && !model.engine.vision) return { error: `${model.name} does not read pictures.` };
    if (ex.contextLength === ctx && ex.parallel === seats && !!ex.vision === vision) return { same: true };
    return { patch: { contextLength: ctx, parallel: seats, vision } };
}

/** A pack into the folder `modelsDir`, checked whole (a file already there with the right size is checked, not downloaded). → its path. */
async function ensurePack(pack, modelsDir, { download, sha256File, freeBytes, say = () => {} }) {
    const packPath = path.join(modelsDir, pack.file);
    const dir = modelsDir;
    fs.mkdirSync(modelsDir, { recursive: true });
    const there = (() => { try { return fs.statSync(packPath).size === pack.bytes; } catch { return false; } })();
    if (!there) {
        const free = freeBytes ? await freeBytes(dir) : null;
        if (free != null && free < pack.bytes + 2e9) throw new Error(`${pack.file} needs about ${Math.ceil(pack.bytes / 1e9)} GB free in ${dir}; ${Math.floor(free / 1e9)} GB are.`);
        say(`downloading ${pack.file} (${Math.round(pack.bytes / 1e9)} GB)`, 0);
        const got = await download(packUrl(pack), (pct) => say(`downloading ${pack.file} (${Math.round(pack.bytes / 1e9)} GB)`, pct));
        try { fs.renameSync(got.path, packPath); } catch { fs.copyFileSync(got.path, packPath); fs.rmSync(got.path, { force: true }); }
    }
    say(`checking ${pack.file} (a few minutes)`, null);
    const right = async () => (await sha256File(packPath)) === pack.sha256;
    // Twice before it is called wrong: a good file of 37 GB was read wrong once on a computer without error-correcting memory (2027-01-02), and deleting it costs hours of download.
    if (!(await right()) && (say(`checking ${pack.file} a second time: the first reading was wrong`, null), !(await right()))) {
        fs.rmSync(packPath, { force: true });
        throw new Error(`${pack.file} is not the file the Hub lists (its checksum differs). It was deleted; download it again.`);
    }
    return packPath;
}

/** The whole setup, for `model` (Qwen4 unless a start of starts.js brings its own). */
async function setup({ hw, storageDir, farmDir, model = QWEN4, platform = process.platform, arch = process.arch }, deps) {
    const { freeBytes, basalt, say = () => {}, run = runCapture } = deps;
    const asset = assetFor(platform, arch);
    if (!asset) throw new Error(`Basalt has no build for this computer (${platform} ${arch}).`);
    if (!basalt.isBlackwell(hw && hw.computeCap)) throw new Error(basalt.blackwellNote(hw && hw.gpu, hw && hw.computeCap));
    const pack = modelPack(model, hw);
    const dir = setupDir(storageDir, farmDir);
    const root = path.join(dir, folderOf(asset));
    const have = (p, bytes) => { try { return fs.statSync(p).size === bytes; } catch { return false; } };

    // Room first: the pack, the archive, the unpacked release and its Python packages (~0.6 GB).
    const need = (have(path.join(dir, 'models', pack.file), pack.bytes) ? 0 : pack.bytes) + (fs.existsSync(root) ? 0 : asset.bytes * 3 + 0.6e9);
    fs.mkdirSync(path.join(dir, 'models'), { recursive: true });
    const free = await freeBytes(dir);
    if (free != null && free < need + 2e9) {
        throw new Error(`Basalt needs about ${Math.ceil(need / 1e9)} GB free in ${dir}; ${Math.floor(free / 1e9)} GB are. Free some room (or choose another folder in Model storage), then set it up again.`);
    }
    // 1-2. The release, its sha256 the one Basalt signed, and its Python side (ensureRelease).
    await ensureRelease({ dir, platform, arch }, deps);
    // 3. The pack, checked whole (a few minutes for 34-62 GB; ensurePack).
    const packPath = await ensurePack(pack, path.join(dir, 'models'), { ...deps, freeBytes: null });

    // 4. Basalt's own check of this computer: the driver, the GPU, cuBLAS 13 and the Python packages. Its lines are the
    // job's error when something is missing: on a Spark, they are what the operator can act on.
    const block = blockFor(hw, root, packPath, model);
    say('Basalt checks this computer', null);
    const doc = await run(basalt.basaltBin(root), ['doctor'], { cwd: root, env: basalt.basaltEnv(block.basalt, process.env, fs.existsSync, platform) });
    if (doc.code !== 0) {
        const lines = doc.out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(-8).join(' · ');
        throw new Error(`Basalt is downloaded, but its check of this computer failed: ${lines}`);
    }
    return block;
}

module.exports = {
    VERSION, PUBLIC_KEY, ASSETS, PACKS, PACK_REPO, PACK_REV, LIBRARY,
    assetFor, assetUrl, folderOf, packFor, packUrl, blockFor, setupDir, pyDeps, verifyMinisign, runCapture, setup,
    kindOf, modelPack, modelOfPack, noThinkSampling, formsInWords, versionOf, versionAtMost, runsModel, modelBlock, ensureRelease, ensurePack, WINDOWS, settingsPatch,
};
