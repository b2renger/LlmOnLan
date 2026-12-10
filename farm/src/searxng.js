// SearXNG orchestration — ONE shared metasearch instance on the farm box, so
// every OWUI client on the LAN gets web search with zero client setup (the
// client reads `searxngUrl` from the beacon snapshot). The search FEATURE still
// runs client-side: since web search v2 (2026-10-05) the client's main process
// queries this instance and reads the top pages itself (shell/src/main/webSearch.ts);
// an older client points OWUI's SEARXNG_QUERY_URL at it. This box only hosts
// the metasearch engine.
//
// Design (verified against docs.searxng.org + the searxng repo, then adjusted
// after live testing on Windows):
//   • Run from a source checkout with `python -m searx.webapp` (Flask threaded
//     dev server — fine for workshop scale; granian is container-only upstream).
//     Static frontend assets are pre-built in the repo — no build step.
//   • The repo has NO tags/releases → pin a COMMIT SHA. Source is obtained as a
//     GITHUB TARBALL (not a git checkout): the repo ships uwsgi/nginx templates
//     with ':' in their filenames (utils/templates/etc/…socket), which are
//     invalid on Windows/NTFS and abort ANY git checkout (verified live; sparse
//     checkout didn't dodge it either). Tar extraction with --exclude skips
//     them entirely — and drops the git prerequisite as a bonus.
//   • Own venv under .searxng/ — SearXNG `==`-pins httpx/flask/jinja2/certifi,
//     which would fight LiteLLM's constraints in the shared farm .venv.
//   • settings.yml MUST have search.formats including `json` (else OWUI gets
//     403) and a real secret_key (webapp exits on the default). limiter stays
//     false (trusted LAN; avoids the Valkey dependency entirely).
//   • Port/bind go via env at spawn (SEARXNG_PORT / SEARXNG_BIND_ADDRESS), so a
//     config port change needs no settings rewrite.
// `rm -rf farm/.searxng` is a full uninstall.

const fs = require('fs');
const path = require('path');
const http = require('http');
const crypto = require('crypto');
const { spawn } = require('child_process');
const log = require('./log');
const { serviceHosts } = require('./net');
const { resolvePython } = require('./python');
const { pipInstall } = require('./plugins/progress');

// Master HEAD at integration time (2026-07-01), smoke-tested on the dev box.
// Bump deliberately: change this constant and re-run `lol up` — the next run
// re-fetches + reinstalls the new source automatically (no manual file deletion).
const PINNED_SHA = '0f9e30e3f9229015df8e9df2ea63a338a81b931a';
const REPO_URL = 'https://github.com/searxng/searxng';

const IS_WIN = process.platform === 'win32';
const ROOT = path.join(__dirname, '..', '.searxng');
const SRC = path.join(ROOT, 'src');
const VENV = path.join(ROOT, 'venv');
const SETTINGS = path.join(ROOT, 'settings.yml');
const SHA_FILE = path.join(ROOT, '.installed-sha'); // what's actually pip-installed
const SRC_SHA_FILE = path.join(ROOT, '.src-sha');   // what's actually extracted in src/
// SearXNG's temp folder, the farm's own: SearXNG's caches are in memory (HOOK), and anything a later SearXNG writes to
// its temp folder lands here, where `nothing-kept.real.js` reads it, never in the account's shared %TEMP%.
const TMP = path.join(ROOT, 'tmp');
// On SearXNG's PYTHONPATH only: every cache SearXNG builds is a dictionary in its process, never a file
// (src/pysvc/searxng_hook/sitecustomize.py; people's search words were on disk, 2026-12-07).
const HOOK = path.join(__dirname, 'pysvc', 'searxng_hook');

function venvPython() {
    return IS_WIN ? path.join(VENV, 'Scripts', 'python.exe') : path.join(VENV, 'bin', 'python');
}

// Async (a spawned shell, awaited), as classify.js: Enable in the Plugins card and a preset's Apply run the install
// inside `lol up`, so it must never freeze the seat gate, the beacon and the panel (review 2026-11-05).
function sh(cmd, opts = {}) {
    return new Promise((resolve, reject) => {
        const child = spawn(cmd, { shell: true, stdio: 'inherit', windowsHide: true, ...opts });
        child.on('error', reject);
        child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd.split(' ')[0]} exited with ${code}`))));
    });
}

// Find a usable Python (same ladder as `lol install`'s LiteLLM venv). Honors
// $LOL_PYTHON (the desktop Farm app's bundled interpreter) via the shared resolver.
function findPython() {
    const candidates = IS_WIN
        ? ['py -3.12', 'py -3.11', 'py -3', 'python', 'python3']
        : ['python3.12', 'python3.11', 'python3', 'python'];
    return resolvePython(candidates, (v) => /Python 3\.(10|11|12|13)\b/.test(v));
}

// Bump when buildSettingsYaml changes in a way existing installs should adopt —
// writeSettingsIfMissing regenerates OUR generated file (never a hand-edited
// one) when its marker is older than this.
const SETTINGS_VERSION = 4;

// The minimal settings.yml body. Exported for tests. Port/bind deliberately
// absent — they ride in as env at spawn time.
// v3 (web search v2, 2026-10-05). Engine diversity is what keeps search ALIVE on a busy single-IP box
// (live 2026-09-02: DDG CAPTCHA + Startpage CAPTCHA + Brave "too many requests" all at once left ONE
// Wikipedia hit). The engines were probed from one box (3 queries each, one query every 4 s): only what
// answers there, plus two with their own index that fail fast where they are refused. keep_only also
// skips loading ~250 engine modules (a faster boot, less memory) — the onion (Tor) engines that errored
// at boot among them. Yandex answered too and is left out (owner, 2026-10-05). News engines are left
// out: nothing asks for categories=news, and the general ones found pages published the same day.
// v4 (owner, 2026-10-05): + Swisscows (Swiss, no account, no key). Re-check on 18 fresh questions: the answer
// in what the model reads 17/18 with it, 13/18 without (French questions 9/9 against 7/9). The stock settings
// mark it inactive, so it is switched on below as well as kept.
function buildSettingsYaml(secretKey) {
    return [
        `# Generated by \`lol up\` (lol-settings v${SETTINGS_VERSION}) — delete this file to regenerate (new secret).`,
        'use_default_settings:',
        '  engines:',
        '    keep_only:',
        '      - duckduckgo web     # 3/3 (~1 s: two requests). NOT "duckduckgo" (the html one): CAPTCHA 3/3',
        '      - bing               # 3/3 (~0.25 s); weak ranking alone',
        '      - seznam             # 3/3 (~1.4 s), its own (Czech) index: an independent source',
        '      - mojeek             # its own index; access denied from the probe box, fails fast',
        '      - qwant              # French; access denied from the probe box, fails fast',
        '      - swisscows          # Swiss, no account; strongest on French questions (re-check 2026-10-05)',
        '      - wikipedia          # title lookups only; cheap',
        'general:',
        '  debug: false',
        '  instance_name: "LlmOnLan Search"',
        'server:',
        `  secret_key: "${secretKey}"`,
        '  limiter: false          # trusted LAN; avoids the Valkey requirement',
        '  public_instance: false',
        '  image_proxy: false',
        'search:',
        '  safe_search: 1          # moderate: a school default',
        '  default_lang: auto      # the question\'s own language (a French one gets French results)',
        '  formats:                # json is REQUIRED for Open WebUI and the client (else 403)',
        '    - html',
        '    - json',
        '  suspended_times:        # one school IP: back off longer before knocking again',
        '    SearxEngineAccessDenied: 600',
        '    SearxEngineTooManyRequests: 600',
        '    SearxEngineCaptcha: 3600',
        'outgoing:',
        '  request_timeout: 3.0    # SearXNG answers when its slowest engine does: a search\'s worst case',
        '  max_request_timeout: 5.0',
        '  retries: 0',
        // An engine named here but not kept above would be ADDED as a new (broken) engine.
        'engines:                  # all but wikipedia are off in the stock set',
        '  - name: duckduckgo web',
        '    disabled: false',
        '    timeout: 4.0          # two requests per query',
        '  - name: bing',
        '    disabled: false',
        '  - name: seznam',
        '    disabled: false',
        '  - name: mojeek',
        '    disabled: false',
        '  - name: qwant',
        '    disabled: false',
        '  - name: swisscows',
        '    disabled: false',
        '    inactive: false       # the stock settings mark it inactive: kept alone, it would not load',
        '  - name: wikipedia',
        '    disabled: false',
        '',
    ].join('\n');
}

// `file` is for tests.
function writeSettingsIfMissing(file = SETTINGS) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const existing = (() => { try { return fs.readFileSync(file, 'utf8'); } catch { return null; } })();
    if (existing != null) {
        // Upgrade ONLY a file we generated (header intact) that predates the
        // current version — a hand-edited settings.yml is the operator's.
        const ours = existing.startsWith('# Generated by `lol up`');
        const m = existing.match(/lol-settings v(\d+)/);
        const ver = m ? parseInt(m[1], 10) : 1;
        if (!ours || ver >= SETTINGS_VERSION) return;
        // Keep the existing secret — regenerating it invalidates nothing critical,
        // but there is no reason to churn it either.
        const sk = (existing.match(/secret_key:\s*"([0-9a-f]+)"/) || [])[1] || crypto.randomBytes(32).toString('hex');
        fs.writeFileSync(file, buildSettingsYaml(sk), 'utf8');
        log.ok(`SearXNG settings upgraded to v${SETTINGS_VERSION} → ${log.paint.grey(file)}`);
        return;
    }
    fs.writeFileSync(file, buildSettingsYaml(crypto.randomBytes(32).toString('hex')), 'utf8');
    log.ok(`SearXNG settings → ${log.paint.grey(file)}`);
}

function readTrim(p) {
    try { return fs.readFileSync(p, 'utf8').trim(); } catch { return null; }
}

// Installed AND matching the pin: the venv exists, the source is still on disk,
// and what's recorded as installed is exactly PINNED_SHA (a master-fallback stamp
// won't match, so a later run re-attempts the pin).
function installed() {
    return fs.existsSync(venvPython())
        && fs.existsSync(path.join(SRC, 'searx'))
        && readTrim(SHA_FILE) === PINNED_SHA;
}

// Download a URL to a file (redirect-following; GitHub /archive/ redirects to
// codeload). Node's global fetch keeps this dependency-free.
async function download(url, dest) {
    const res = await fetch(url, { redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status} downloading ${url}`);
    fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
}

// Windows shim (verified live): searx/valkeydb.py does a top-level `import pwd`
// (POSIX-only) that crashes the webapp on Windows — yet pwd is only used inside
// a valkey-connection-error log line, and we never configure valkey (limiter is
// false). Make the import conditional. The install is editable (-e), so patching
// the source tree is live; idempotent and a no-op once upstream fixes it.
function patchWindowsCompat() {
    if (!IS_WIN) return;
    const file = path.join(SRC, 'searx', 'valkeydb.py');
    try {
        const src = fs.readFileSync(file, 'utf8');
        if (/^import pwd$/m.test(src) && !src.includes('lol shim')) {
            fs.writeFileSync(file, src.replace(
                /^import pwd$/m,
                'try:\n    import pwd\nexcept ImportError:  # Windows (lol shim): pwd is only used in a valkey-error log line\n    pwd = None'
            ), 'utf8');
            log.ok('Patched searx/valkeydb.py for Windows (POSIX-only `import pwd`).');
        }
    } catch { /* file moved upstream — the boot health-wait will surface it */ }
}

// Windows Python's `zoneinfo` ships no IANA tz database, so SearXNG engines that do
// ZoneInfo("Asia/Shanghai") (bilibili, …) throw `ModuleNotFoundError: tzdata` and dump
// a full traceback at boot. The `tzdata` pip package provides the data. One-time,
// marker-guarded so it doesn't re-pip every `lol up`; non-fatal.
async function ensureTzdata() {
    if (!IS_WIN) return;
    const marker = path.join(ROOT, '.tzdata-ok');
    if (fs.existsSync(marker)) return;
    try {
        await sh(`"${venvPython()}" -m pip install -q tzdata`);
        fs.writeFileSync(marker, 'ok\n', 'utf8');
        log.ok('SearXNG: installed tzdata (fixes the Windows zoneinfo traceback).');
    } catch { /* only affects a couple of tz-dependent engines — non-fatal */ }
}

// buildSettingsYaml leaves the onion (Tor) engines out, but writeSettingsIfMissing
// rewrites only a file it generated — a settings.yml without our header and
// WITHOUT an engines block keeps ahmia/torch erroring at boot. Append the
// disable block to such a file (idempotent: skipped once present, and only if the
// file has no `engines:` key yet so we never create a duplicate mapping key).
function ensureEnginesDisabled() {
    try {
        const src = fs.readFileSync(SETTINGS, 'utf8');
        if (/^engines:/m.test(src) || src.includes('name: ahmia')) return; // already has an engines block
        const block = [
            '',
            'engines:                  # onion (Tor) engines need a Tor proxy we do not run —',
            '  - name: ahmia           # disable them so they stop erroring at boot',
            '    disabled: true',
            '  - name: torch',
            '    disabled: true',
            '',
        ].join('\n');
        fs.writeFileSync(SETTINGS, src.replace(/\s*$/, '\n') + block, 'utf8');
        log.ok('SearXNG: disabled the onion engines in the existing settings.yml (quiets boot errors).');
    } catch { /* no settings file yet (fresh install writes the block itself) — non-fatal */ }
}

// Idempotent setup: source tarball (pinned SHA) + venv + pip install + settings.
// Returns true when SearXNG is ready to spawn; false (with warnings) when the
// farm should come up WITHOUT websearch (missing python/tar, install failure).
async function ensureSearxng(progress = null) {
    writeSettingsIfMissing();
    ensureEnginesDisabled();
    if (installed()) { patchWindowsCompat(); await ensureTzdata(); return true; }
    // PLUGIN_PROGRESS_PLAN: the panel's job, told each step and pip's bytes (no progress: the boot, as before).
    const step = (msg) => { log.step(msg); if (progress) progress(msg, null); };

    const py = findPython();
    if (!py) {
        log.warn('No Python 3.10–3.13 found — cannot install SearXNG (needed for its venv).');
        return false;
    }

    try {
        // What the source on disk currently is (null if none / different).
        let fetchedSha = PINNED_SHA;
        // 1. Fetch the source UNLESS an already-extracted tree matches the pin.
        //    Guard on the recorded src SHA, NOT mere existence — otherwise bumping
        //    PINNED_SHA would silently reuse the old commit's tree. Extracted
        //    WITHOUT utils/ (its colon-named files are invalid on NTFS — see header).
        if (!fs.existsSync(path.join(SRC, 'searx')) || readTrim(SRC_SHA_FILE) !== PINNED_SHA) {
            step(`Downloading SearXNG source @ ${PINNED_SHA.slice(0, 10)} …`);
            fs.rmSync(SRC, { recursive: true, force: true });
            fs.mkdirSync(SRC, { recursive: true });
            const tarball = path.join(ROOT, 'searxng-src.tar.gz');
            try {
                await download(`${REPO_URL}/archive/${PINNED_SHA}.tar.gz`, tarball);
            } catch (e) {
                log.warn(`Pinned-SHA tarball failed (${e.message}) — falling back to master.`);
                await download(`${REPO_URL}/archive/refs/heads/master.tar.gz`, tarball);
                fetchedSha = null; // moving master — must never satisfy the pin
            }
            await sh(`tar -xzf searxng-src.tar.gz -C src --strip-components=1 --exclude "*/utils/*"`, { cwd: ROOT });
            fs.rmSync(tarball, { force: true });
            if (!fs.existsSync(path.join(SRC, 'searx'))) throw new Error('extraction produced no searx/ package');
            // Record what we actually extracted BEFORE pip, so a later pip failure
            // + re-run reuses this tree instead of re-downloading.
            fs.writeFileSync(SRC_SHA_FILE, (fetchedSha || 'master') + '\n', 'utf8');
        }
        patchWindowsCompat();

        // 2. Own venv (never the LiteLLM one — conflicting `==` pins).
        if (!fs.existsSync(venvPython())) {
            step(`Creating SearXNG's Python environment (${py.version}) …`);
            await sh(`${py.cmd} -m venv "${VENV}"`);
        }

        // 3. Install. Runtime deps MUST land first: setup.py imports searx/,
        //    which imports msgspec at build-metadata time — so the editable
        //    install (per docs.searxng.org: PEP 517, no build isolation) only
        //    works against a venv that already has requirements.txt installed.
        const vpy = venvPython();
        step('Installing SearXNG into its venv (a minute or two) …');
        const what = 'Installing SearXNG';
        await pipInstall(vpy, ['-U', 'pip', 'setuptools', 'wheel', 'pyyaml'], { progress, what });
        await pipInstall(vpy, ['-r', path.join(SRC, 'requirements.txt')], { progress, what });
        try {
            await pipInstall(vpy, ['--use-pep517', '--no-build-isolation', '-e', SRC], { progress, what, cwd: SRC });
        } catch {
            // Editable installs can be fragile (paths with spaces) — plain install
            // works too: setup.py package_data ships settings/static/templates.
            log.warn('Editable install failed — retrying as a regular install.');
            await pipInstall(vpy, ['--use-pep517', '--no-build-isolation', SRC], { progress, what, cwd: SRC });
        }

        // Stamp what's ACTUALLY installed — the extracted source's SHA, not the pin
        // unconditionally. A master fallback records 'master', which installed()
        // won't accept, so a later `lol up` re-attempts the pin instead of falsely
        // reporting it satisfied.
        fs.writeFileSync(SHA_FILE, (readTrim(SRC_SHA_FILE) || 'master') + '\n', 'utf8');
        await ensureTzdata();
        log.ok(`SearXNG installed → ${log.paint.grey(ROOT)}`);
        return true;
    } catch (e) {
        log.warn(`SearXNG install failed (${e.message}) — the farm will run WITHOUT web search.`);
        log.info(`  Retry: turn it off and on again in the admin panel's Plugins card (or restart the farm). If it fails again, delete ${ROOT} first.`);
        return false;
    }
}

// Spawn the instance: <venv python> -m searx.webapp, bound where config.proxy.host
// says (net.serviceHosts): the LAN on a shared farm, loopback on a private one —
// SearXNG has no auth, so a 0.0.0.0 bind made "private" a lie. `spawnFn` is for tests.
function spawnSearxng(config, spawnFn = spawn) {
    // ponytail: emptied at each start, best-effort (a file a live SearXNG holds stays); it should stay empty anyway.
    try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { /* held open: kept */ }
    fs.mkdirSync(TMP, { recursive: true });
    const child = spawnFn(venvPython(), ['-m', 'searx.webapp'], {
        cwd: SRC,
        windowsHide: true,
        detached: !IS_WIN,
        env: {
            ...process.env,
            SEARXNG_SETTINGS_PATH: SETTINGS,
            SEARXNG_BIND_ADDRESS: serviceHosts(config.proxy && config.proxy.host).bind,
            SEARXNG_PORT: String(config.websearch.port),
            PYTHONPATH: HOOK,
            TMP, TEMP: TMP, TMPDIR: TMP,
            // Same cp1252 crash-guard as the LiteLLM spawn (Windows consoles).
            PYTHONUTF8: '1',
            PYTHONIOENCODING: 'utf-8',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    return child;
}

function get(url, timeoutMs = 3000) {
    return new Promise((resolve) => {
        const req = http.get(url, { timeout: timeoutMs }, (res) => {
            res.resume();
            res.on('end', () => resolve(res.statusCode));
        });
        req.on('timeout', () => req.destroy());
        req.on('error', () => resolve(null));
    });
}

// Wait for /healthz, then prove the JSON format is on (the OWUI 403 gotcha).
// Returns { up, jsonOk }. `host` = where it was bound (serviceHosts().probe).
async function waitForSearxng(port, timeoutMs = 60000, host = '127.0.0.1') {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
        if ((await get(`http://${host}:${port}/healthz`)) === 200) {
            const jsonStatus = await get(`http://${host}:${port}/search?q=searxng&format=json`, 10000);
            return { up: true, jsonOk: jsonStatus === 200 };
        }
        await new Promise((r) => setTimeout(r, 1000));
    }
    return { up: false, jsonOk: false };
}

// Single quick liveness probe (for the farm's health timer) — did /healthz answer?
async function searxngAlive(port, host = '127.0.0.1') {
    return (await get(`http://${host}:${port}/healthz`)) === 200;
}

// The cache files SearXNG wrote to its temp folder. With the hook loaded it writes none (every cache in memory); without
// it (a lost PYTHONPATH, another sitecustomize first) one appears at start: review 2026-12-08 M3, the hook failing open.
function cacheOnDisk(dir = TMP) {
    try { return fs.readdirSync(dir).filter((n) => n.startsWith('sxng_cache_')); } catch { return []; }
}

module.exports = { ensureSearxng, spawnSearxng, waitForSearxng, searxngAlive, cacheOnDisk, buildSettingsYaml, writeSettingsIfMissing, installed, PINNED_SHA, TMP, HOOK };
