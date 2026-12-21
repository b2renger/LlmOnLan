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

const VERSION = 'v0.8.0';
// Basalt's minisign public key: its docs/release-manifest.md, the same in the v0.8.0 archive and in the repository at
// the v0.8.0 tag (read both 2026-12-17).
const PUBLIC_KEY = 'RWRhA2IaIZdjqpYwsI09d0kn79OedZqql6BE0BIpxuM49IRvLdET+a65';
// v0.8.0's release.json (its minisign signature checked against PUBLIC_KEY, 2026-12-17; the test checks it again from
// test/fixtures/basalt). `folder`: the archive's top directory. Windows on Arm is not a Farm app platform.
const ASSETS = {
    'linux-arm64': { file: 'basalt-v0.8.0-linux-arm64.tar.gz', bytes: 93423347, sha256: 'c6397456f127008ee101e6bbbccc48f1cf8dfe7c15a2bfc8912432e214801927' },
    'linux-x64': { file: 'basalt-v0.8.0-linux-x64.tar.gz', bytes: 95759592, sha256: 'f398fc998b1d54136c400684607c6e0ee2bb2c4169f179c700976c7da0da85bd' },
    'win32-x64': { file: 'basalt-v0.8.0-windows-x64.zip', bytes: 91517185, sha256: '2fdcc6b2a0644152b075539fbabb11671398afb20a45163283024eed8b5a26bd' },
};
const assetUrl = (a) => `https://github.com/jesdga95/basalt/releases/download/${VERSION}/${a.file}`;
const folderOf = (a) => a.file.replace(/\.(tar\.gz|zip)$/, '');

// Qwen4 35B-A3B as Basalt packs, from the Hub at one revision (sizes and sha256 from its file list, 2026-12-17; the
// 8-bit one is the file RESULTS measured on the PRO 6000, its sha256 checked then).
const PACK_REPO = 'jesdga/Qwen4-35B-A3B-Basalt';
const PACK_REV = 'e986e975935d96b01f491dd9f9bf4ca9dce112d5';
const PACKS = {
    nvfp4: { file: 'Qwen4-35B-A3B-NVFP4.basalt', bytes: 34384266513, sha256: '09bc931b1a7b8e2544fcc2b9d8c567f72e778fd4b4cbad0d7c21f7a74e3d07c0', label: 'Qwen4 35B-A3B, 4-bit' },
    mxfp8: { file: 'Qwen4-35B-A3B-MXFP8.basalt', bytes: 61871688510, sha256: '70435cdeaa6df633b8244d4b0ae115926338e8c713f7007f22d8def74e6b73c6', label: 'Qwen4 35B-A3B, 8-bit' },
};
const packUrl = (p) => `https://huggingface.co/${PACK_REPO}/resolve/${PACK_REV}/${p.file}`;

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

/**
 * PURE: the `external` block the setup writes, switched off. 524,288 tokens a person and pictures on (DECISIONS
 * 2026-12-16/17); `presencePenalty` 1.5 (Qwen's non-thinking setting, RESULTS). Seats: 48 on an 80 GB card (measured,
 * RESULTS n° 36-37); 16 on a shared-memory GPU (measured 2026-12-21 through spark-59f9's own farm at 524,288: 16 people
 * pass once under way, 8 from a cold start; RESULTS ▸ Basalt's 16 seats on a DGX Spark); 16 otherwise. On shared memory the n-gram table is read from the disk (`direct`): `ram` locks ~11 GB of
 * the one pool.
 */
function blockFor(hw, root, packPath) {
    const unified = !!(hw && hw.unified);
    const big = !unified && Number(hw && hw.vramGb) >= 80;
    return {
        enabled: false,
        parallel: big ? 48 : 16,
        contextLength: 524288,
        presencePenalty: 1.5,
        vision: true,
        basalt: { root, pack: packPath, port: 8781, kv: 'int8', pleIo: unified ? 'direct' : 'ram', cudaBin: null },
    };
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
 * sha256File and freeBytes (storage.js), resolvePython (python.js), basalt (basalt.js), say(progress text, pct).
 * Returns the `external` block to save, or throws with the sentence the panel shows.
 * ponytail: a dropped download starts over (downloadGguf does not resume): 34 GB at ~6 MB/s is about 95 minutes.
 * Upgrade path: an HTTP Range resume in downloadGguf, for every farm download.
 */
async function setup({ hw, storageDir, farmDir, platform = process.platform, arch = process.arch }, deps) {
    const { download, extract, sha256File, freeBytes, resolvePython, basalt, say = () => {} } = deps;
    const asset = assetFor(platform, arch);
    if (!asset) throw new Error(`Basalt has no build for this computer (${platform} ${arch}).`);
    if (!basalt.isBlackwell(hw && hw.computeCap)) throw new Error(basalt.blackwellNote(hw && hw.gpu, hw && hw.computeCap));
    const pack = packFor(hw);
    const dir = setupDir(storageDir, farmDir);
    const root = path.join(dir, folderOf(asset));
    const packPath = path.join(dir, 'models', pack.file);
    const have = (p, bytes) => { try { return fs.statSync(p).size === bytes; } catch { return false; } };

    // Room first: the pack, the archive, the unpacked release and its Python packages (~0.6 GB).
    const need = (have(packPath, pack.bytes) ? 0 : pack.bytes) + (fs.existsSync(root) ? 0 : asset.bytes * 3 + 0.6e9);
    fs.mkdirSync(path.join(dir, 'models'), { recursive: true });
    const free = await freeBytes(dir);
    if (free != null && free < need + 2e9) {
        throw new Error(`Basalt needs about ${Math.ceil(need / 1e9)} GB free in ${dir}; ${Math.floor(free / 1e9)} GB are. Free some room (or choose another folder in Model storage), then set it up again.`);
    }

    // 1. The release, its sha256 the one Basalt signed.
    if (!fs.existsSync(basalt.basaltBin(root))) {
        say(`downloading Basalt ${VERSION}`, 0);
        const got = await download(assetUrl(asset), (pct) => say(`downloading Basalt ${VERSION}`, pct));
        if ((await sha256File(got.path)) !== asset.sha256) {
            fs.rmSync(got.path, { force: true });
            throw new Error(`Basalt's download is not the file Basalt ${VERSION} signed (its checksum differs). It was deleted; set it up again.`);
        }
        say('unpacking Basalt', null);
        await extract(got.path, dir);
        if (!fs.existsSync(basalt.basaltBin(root))) throw new Error(`Basalt's archive did not hold ${path.relative(dir, basalt.basaltBin(root))}.`);
        if (platform !== 'win32') { try { for (const f of fs.readdirSync(path.join(root, 'bin'))) fs.chmodSync(path.join(root, 'bin', f), 0o755); } catch { /* tar kept the modes */ } }
    }

    // 2. Its Python side: a .venv at the release's top, where `basalt serve` looks, with pyproject.toml's nine pinned
    // packages. The Farm app's bundled Python 3.12 ($LOL_PYTHON) and pip, as every farm venv; Basalt's README uses uv for
    // the same pins, and the farm adds no tool download for it.
    const venvPy = path.join(root, '.venv', platform === 'win32' ? 'Scripts' : 'bin', platform === 'win32' ? 'python.exe' : 'python');
    const pins = pyDeps(fs.readFileSync(path.join(root, 'pyproject.toml'), 'utf8'));
    if (!pins.length) throw new Error('Basalt\'s pyproject.toml lists no packages: this release is not the one the farm knows.');
    const venvOk = fs.existsSync(venvPy) && (await runCapture(venvPy, ['-c', 'import numpy, jinja2, regex, yaml, PIL, pypdf, psutil'])).code === 0;
    if (!venvOk) {
        const py = resolvePython(platform === 'win32' ? ['py -3.12', 'python'] : ['python3.12', 'python3'], (v) => /Python 3\.(1[2-9])\b/.test(v));
        if (!py) throw new Error('No Python 3.12 or newer on this computer for Basalt\'s server (the Farm app brings its own: update it).');
        say('making Basalt\'s Python environment', null);
        fs.rmSync(path.join(root, '.venv'), { recursive: true, force: true });
        // resolvePython gives a shell command ("py -3.12", "python3.12", or a quoted path): run it as one.
        const mk = await runCapture(`${py.cmd} -m venv "${path.join(root, '.venv')}"`, [], { shell: true });
        if (mk.code !== 0) throw new Error(`Basalt's Python environment could not be made: ${mk.out.trim().split('\n').pop()}`);
        say('installing Basalt\'s Python packages', null);
        const pip = await runCapture(venvPy, ['-m', 'pip', 'install', '--disable-pip-version-check', '--no-input', ...pins]);
        if (pip.code !== 0) throw new Error(`Basalt's Python packages did not install: ${pip.out.trim().split('\n').slice(-3).join(' ')}`);
    }

    // 3. The pack, checked whole (a few minutes for 34-62 GB). A file already there with the right size is checked, not
    // downloaded again (the PRO 6000's, copied by hand on 2026-12-16).
    if (!have(packPath, pack.bytes)) {
        say(`downloading ${pack.label} (${Math.round(pack.bytes / 1e9)} GB)`, 0);
        const got = await download(packUrl(pack), (pct) => say(`downloading ${pack.label} (${Math.round(pack.bytes / 1e9)} GB)`, pct));
        try { fs.renameSync(got.path, packPath); } catch { fs.copyFileSync(got.path, packPath); fs.rmSync(got.path, { force: true }); }
    }
    say(`checking ${pack.label} (a few minutes)`, null);
    if ((await sha256File(packPath)) !== pack.sha256) {
        fs.rmSync(packPath, { force: true });
        throw new Error(`${pack.file} is not the file the Hub lists (its checksum differs). It was deleted; set it up again.`);
    }

    // 4. Basalt's own check of this computer: the driver, the GPU, cuBLAS 13 and the Python packages. Its lines are the
    // job's error when something is missing: on a Spark, they are what the operator can act on.
    const block = blockFor(hw, root, packPath);
    say('Basalt checks this computer', null);
    const doc = await runCapture(basalt.basaltBin(root), ['doctor'], { cwd: root, env: basalt.basaltEnv(block.basalt, process.env, fs.existsSync, platform) });
    if (doc.code !== 0) {
        const lines = doc.out.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(-8).join(' · ');
        throw new Error(`Basalt is downloaded, but its check of this computer failed: ${lines}`);
    }
    return block;
}

module.exports = {
    VERSION, PUBLIC_KEY, ASSETS, PACKS, PACK_REPO, PACK_REV,
    assetFor, assetUrl, folderOf, packFor, packUrl, blockFor, setupDir, pyDeps, verifyMinisign, runCapture, setup,
};
