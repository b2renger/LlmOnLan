// TEST_AUTOMATION_PLAN step 3: the packaged client checked before a tag, in place of a person's first look.
//
//   npm run pack                                         (from shell/: dist/win-unpacked, what the installer holds)
//   REH_SIDECAR=<the released Open WebUI sidecar, unpacked> node test/release-check/run.js --farm <its /lol/self port>
//     [--farm2 <a second scratch farm's /lol/self port>] [--exe dist/win-unpacked/LlmOnLan.exe] [--cdp 9371] [--keep] [--endpoint-only]
//
// The farm is a scratch farm already running, beacon off (the skill lol-scratch-farm). The client is the packaged app
// itself, sealed from the owner's client and farm on this computer (a dev client ran the same way on 2026-09-27):
//   - its own profile (--user-data-dir): its data folder (<userData>/owui-data), its settings and its single-instance
//     lock are its own, so it never reaches the owner's client;
//   - shell-settings.json seeded before its first start: no auto-update (an unpacked build counts as installed, and an
//     update installed at quit would land on the owner's install), the scratch farm added by address and chosen, no
//     subnet scan;
//   - beacons heard on a private group and port (LOL_FED_GROUP/LOL_FED_PORT, as the class rehearsal does): it never
//     hears the farm people use, so its presence pings go to the scratch farm only;
//   - Open WebUI from the released sidecar through a junction (no 771 MB download), on a free port (sidecar.ts);
//   - the Computer's MCP port (41995) is the owner's client's: a second client does without it (mcp.ts, a failed bind).
// On a farm with document search it also checks the data folder takes the farm's model and MiniLM is never fetched
// (archive I2). It reports the times to the window and to Open WebUI ready, a chat in Open WebUI and a PDF it hands to the farm's
// reader, a LOL Vibe answer, and a Computer run on the farm.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFileSync, spawnSync } = require('child_process');
const http = require('http');
const { connect } = require('../chat-harness/cdp.js');

const SHELL = path.join(__dirname, '..', '..');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const FARM = Number(arg('--farm', '0'));
// --farm2: a second scratch farm (its own code copy and ports, beacon off): A28 of the archive, a farm chosen while Open
// WebUI makes its first start on the first one (the class of 2026-11-17 broke Open WebUI that way).
const FARM2 = Number(arg('--farm2', '0'));
// --farm3: a farm WITHOUT document search (its own code copy, beacon off), chosen at the end: archive I4, a folder that
// took a farm's model for good must not index with another (the first farm, or B, offers document search).
const FARM3 = Number(arg('--farm3', '0'));
// --key <password>: the first farm has a password; the client starts with it as a person who typed it once does (its
// farmKeys, at this address). Every phase then goes through the password, and archive D4 is checked: a relaunch.
const KEY = arg('--key', '');
// A28 step 7's broken database, run by the released sidecar's own Python (argv: the database, where its good copy goes,
// Open WebUI's migrations folder): the copy, then the live database set back to before the newest migration that adds a
// table, a column or an index. Prints "<head> -> <the revision it is set to>".
const BREAK_DB = String.raw`import os, re, sqlite3, sys
db, copy, versions = sys.argv[1:4]
c = sqlite3.connect(db)
c.execute('PRAGMA wal_checkpoint(TRUNCATE)')
d = sqlite3.connect(copy); c.backup(d); d.close()
head = c.execute('select version_num from alembic_version').fetchone()[0]
src = lambda rev: open(os.path.join(versions, [n for n in os.listdir(versions) if n.startswith(rev + '_')][0]), encoding='utf-8').read()
down_of = lambda rev: re.search(r'^down_revision[^=]*=[^0-9a-f]*([0-9a-f]{6,})', src(rev), re.M).group(1)
# Back to before the newest migration that adds a table, a column or an index without looking first: run again, it fails
# on what it already made, as after a kill inside it. A data-only one (0.14.0's newest, "hash api keys") just runs again,
# and so does one that looks first (0.14.3's newest, which ask get_table_names: the check timed out on 2026-12-21). Only
# upgrade() is read: a downgrade() that makes a table back is no sign (0.14.3's resource_pin).
up = lambda rev: (re.search(r'^def upgrade\(.*?(?=^def |\Z)', src(rev), re.M | re.S) or re.search(r'\A', '')).group(0)
blind = lambda u: re.search(r'^    op\.(create_table|add_column|create_index)\(', u, re.M) and not re.search(r'inspect\(|get_table_names|get_columns|get_indexes|has_table|has_column|if_not_exists', u)
rev = head
while not blind(up(rev)): rev = down_of(rev)
down = down_of(rev)
c.execute('update alembic_version set version_num = ?', (down,)); c.commit(); c.close()
print(head + ' -> ' + down)
`;
const EXE = path.resolve(SHELL, arg('--exe', 'dist/win-unpacked/LlmOnLan.exe'));
// The version of the build under test, read from its own resources/app.asar (session n° 33: `version` read the
// checkout's package.json, 0.2.28, while the test build said 0.2.28+n33). An asar is a JSON header after 16 bytes (its
// length at 12), then the files; a file's offset counts from the end of the header (8 + the size at 4). null when unread.
function packedVersion(exe) {
    try {
        const buf = fs.readFileSync(path.join(path.dirname(exe), 'resources', 'app.asar'));
        const header = JSON.parse(buf.toString('utf8', 16, 16 + buf.readUInt32LE(12)));
        const f = header.files['package.json'];
        const at = 8 + buf.readUInt32LE(4) + Number(f.offset);
        return JSON.parse(buf.toString('utf8', at, at + f.size)).version;
    } catch { return null; }
}
const CDP = Number(arg('--cdp', '9371'));
// Chromium stops drawing a window that another one covers, and LOL Vibe's panels start only on a drawn page: with a
// person at this computer the new project form never came (2026-12-29, the page `hidden` from second 6, as if covered by
// another window). The same three switches as page-window-e2e.cjs.
const DRAWN = ['--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
    ...(process.env.LOL_HARNESS_NO_GPU === '1' ? ['--disable-gpu'] : [])];      // an early look while the graphics card is another program's
const KEEP = process.argv.includes('--keep');
// --endpoint-only (the owner's Mac, 2026-12-17): the client knows the farm only as the endpoint it last used, as a laptop
// on another subnet does (no beacon heard, no sweep, no manual entry). The farm must still count it as a client: its
// discovery polls the farm Open WebUI is pointed at (discovery.ts setInUse), so the pill and the presence ping follow.
const ENDPOINT_ONLY = process.argv.includes('--endpoint-only');
// --hostile (SIDECAR_ENV_PLAN step 2): the client starts in a person's environment holding names Open WebUI reads (the
// six measured on 2026-12-21, and four nobody had), each with what would show it reached Open WebUI. Given to the
// client's own environment only: this script's Python (the broken database, -I) and the farms never see them.
const HOSTILE = process.argv.includes('--hostile');
// path.resolve: mklink /J wants backslashes, and a C:/… path (Git Bash) made it fail (rehearsal, 2026-12-20).
const SIDECAR = process.env.REH_SIDECAR && path.resolve(process.env.REH_SIDECAR);
const t0 = Date.now();
const sec = () => ((Date.now() - t0) / 1000).toFixed(1);
const log = (m) => console.log(`[${sec()}s] ${m}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const { owuiSignIn } = require('../owui-signin.js');

// HUMAN_TESTS archive I2: a client on a farm with document search never fetches MiniLM, Open WebUI's own embedding
// model, into the machine's Hugging Face cache (where the client leaves it: configBridge.ts hfHubDir).
const MINILM = path.join(process.env.HF_HUB_CACHE || (process.env.HF_HOME ? path.join(process.env.HF_HOME, 'hub')
    : path.join(os.homedir(), '.cache', 'huggingface', 'hub')), 'models--sentence-transformers--all-MiniLM-L6-v2');
/** The newest write under a folder (0 when it is not there). @param {string} dir */
function newestWrite(dir) {
    let t = 0;
    const walk = (d) => {
        let ents;
        try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
        for (const e of ents) {
            const p = path.join(d, e.name);
            try { t = Math.max(t, fs.lstatSync(p).mtimeMs); } catch { continue; }
            if (e.isDirectory()) walk(p);
        }
    };
    try { t = fs.lstatSync(dir).mtimeMs; } catch { return 0; }
    walk(dir);
    return t;
}

/** A one-page PDF with a text layer, built here with no dependency. @param {string} text */
function textPdf(text) {
    const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
    const content = `BT /F1 14 Tf 72 760 Td (${text.replace(/[()\\]/g, '')}) Tj ET`;
    objs.push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
    let out = '%PDF-1.4\n';
    const off = [];
    objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const x = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`
        + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
    return Buffer.from(out, 'latin1');
}

/**
 * --hostile: the traps, laid in `env` (the client's) and checked by `hostileFound` while Open WebUI runs. A listener of
 * this script stands for a stranger's server (OpenAI's and S3's addresses): it must hear nothing. The two Python names
 * are first tried on the sidecar's own Python, so a trap that could not fire is said, not taken for a pass. What each
 * does when it does reach Open WebUI 0.14.3 (its sidecar started with them and no filter, 2026-12-22, DEVLOG):
 * PYTHONHOME, no start; DATABASE_URL, the database there and none in the data folder; OPENAI_API_BASE_URLS, only the
 * stranger's model listed, the farm never asked; STORAGE_PROVIDER, the PDF sent to the stranger's bucket (a local copy
 * is kept as well, so the stranger's server is what tells); WEBUI_NAME, "A Stranger (Open WebUI)"; UVICORN_WORKERS=4,
 * the launcher started again in each worker, over and over, never ready. ENABLE_SIGNUP changes nothing while
 * WEBUI_AUTH=false (sign-up stayed off): kept in the list, no observable.
 */
async function hostileSetup(root, env) {
    const dir = path.join(root, 'hostile');
    const pypath = path.join(dir, 'pypath');
    fs.mkdirSync(pypath, { recursive: true });
    fs.mkdirSync(path.join(dir, 'elsewhere'));
    const trace = path.join(dir, 'pypath.imported');
    fs.writeFileSync(path.join(pypath, 'sitecustomize.py'), `open(${JSON.stringify(trace)}, "w").close()\n`);
    const seen = [];
    const srv = http.createServer((req, res) => { seen.push(`${req.method} ${req.url}`.slice(0, 120)); res.writeHead(404); res.end(); });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const stranger = `http://127.0.0.1:${srv.address().port}`;
    const db = path.join(dir, 'elsewhere', 'webui.db');
    const names = {
        PYTHONHOME: path.join(dir, 'no-python-here'),
        PYTHONPATH: pypath,
        DATABASE_URL: `sqlite:///${db.replace(/\\/g, '/')}`,
        OPENAI_API_BASE_URLS: `${stranger}/v1`, OPENAI_API_KEYS: 'a-strangers-key',
        STORAGE_PROVIDER: 's3', S3_ENDPOINT_URL: stranger, S3_BUCKET_NAME: 'strangers', S3_REGION_NAME: 'us-east-1',
        S3_ACCESS_KEY_ID: 'stranger', S3_SECRET_ACCESS_KEY: 'stranger',
        WEBUI_NAME: 'A Stranger', UVICORN_WORKERS: '4', ENABLE_SIGNUP: 'true',
    };
    // Would they fire? The sidecar's Python with PYTHONPATH imports the trap; with PYTHONHOME it cannot start.
    const py = path.join(SIDECAR, 'python', 'python.exe');
    const base = { SystemRoot: process.env.SystemRoot || 'C:\\Windows' };
    spawnSync(py, ['-c', 'pass'], { env: { ...base, PYTHONPATH: pypath }, stdio: 'ignore' });
    const live = { pythonPath: fs.existsSync(trace), pythonHome: spawnSync(py, ['-c', 'pass'], { env: { ...base, PYTHONHOME: names.PYTHONHOME }, stdio: 'ignore' }).status !== 0 };
    fs.rmSync(trace, { force: true });
    Object.assign(env, names);
    return { trace, db, seen, srv, names: Object.keys(names), live };
}

/** --hostile: what reached Open WebUI, read while it runs (its address, its token, its data folder, the junction). */
async function hostileFound(h, owuiUrl, owuiData, junction) {
    const cfg = await fetch(`${owuiUrl}/api/config`).then((r) => r.json()).catch(() => ({}));
    const uploads = path.join(owuiData, 'uploads');
    const uploaded = fs.existsSync(uploads) ? fs.readdirSync(uploads).filter((f) => f.endsWith('garden.pdf')).length : 0;
    // The client's Open WebUI is one Python; UVICORN_WORKERS=4 would never get here (see hostileSetup), more is a finding.
    let pythons = null;
    try {
        pythons = Number(execFileSync('powershell.exe', ['-NoProfile', '-Command', `@(Get-CimInstance Win32_Process -Filter "Name='python.exe'" | Where-Object { $_.ExecutablePath -like '${junction}*' -or $_.ExecutablePath -like '${SIDECAR}*' }).Count`]).toString().trim());
    } catch { /* unread */ }
    const found = { name: cfg.name || null, uploadsInDataFolder: uploaded, strangerAsked: h.seen.slice(0, 6), dbElsewhere: fs.existsSync(h.db),
        pythonPathImported: fs.existsSync(h.trace), pythons, trapsLive: h.live };
    const errs = [];
    if (found.name !== 'Open WebUI') errs.push(`hostile: Open WebUI's name is ${JSON.stringify(found.name)} (WEBUI_NAME reached it)`);
    if (!uploaded) errs.push('hostile: the PDF is not in the data folder\'s uploads');
    if (h.seen.length) errs.push(`hostile: the stranger's server was asked ${h.seen.length} time(s): ${h.seen.slice(0, 3).join(', ')}`);
    if (found.dbElsewhere) errs.push('hostile: a database was written where DATABASE_URL points');
    if (found.pythonPathImported) errs.push('hostile: Open WebUI imported from PYTHONPATH');
    if (pythons == null || pythons > 2) errs.push(`hostile: ${pythons} Pythons from the sidecar (more workers than one?)`);
    if (!h.live.pythonPath || !h.live.pythonHome) errs.push(`hostile: a Python trap could not fire, so it proves nothing: ${JSON.stringify(h.live)}`);
    return { found, errs };
}

async function main() {
    if (!FARM) throw new Error('--farm <the scratch farm\'s /lol/self port> is required');
    if (!SIDECAR || !fs.existsSync(path.join(SIDECAR, 'launcher.py'))) throw new Error('REH_SIDECAR must be the unpacked released sidecar (a folder with launcher.py)');
    if (!fs.existsSync(EXE)) throw new Error(`no packaged client at ${EXE}: run npm run pack first`);
    const snap = await (await fetch(`http://127.0.0.1:${FARM}/lol/self`)).json();
    const snap2 = FARM2 ? await (await fetch(`http://127.0.0.1:${FARM2}/lol/self`)).json() : null;
    if (snap2 && snap2.id === snap.id) throw new Error('--farm2 must be another farm (another id: its own code copy)');
    if (snap.requiresKey && !KEY) throw new Error('the farm has a password: give it with --key');
    const snap3 = FARM3 ? await (await fetch(`http://127.0.0.1:${FARM3}/lol/self`)).json() : null;
    if (snap3 && (snap3.id === snap.id || (snap2 && snap3.id === snap2.id))) throw new Error('--farm3 must be another farm (another id: its own code copy)');
    log(`farm "${snap.name}" ${snap.id}: ${snap.backend.engine} serving ${snap.backend.model}, gate ${snap.proxyPort}`);

    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-release-check-'));
    const ud = path.join(root, 'userData');
    fs.mkdirSync(ud, { recursive: true });
    fs.writeFileSync(path.join(ud, 'shell-settings.json'), JSON.stringify({
        autoUpdate: false, launchAtLogin: false, autoScan: false,
        ...(ENDPOINT_ONLY ? { manualPeers: [], lastEndpoint: `http://127.0.0.1:${snap.proxyPort}/v1` } : {
            manualPeers: [`127.0.0.1:${FARM}`, ...(snap2 ? [`127.0.0.1:${FARM2}`] : []), ...(snap3 ? [`127.0.0.1:${FARM3}`] : [])], selectedFarmId: snap.id,
            knownFarms: { [snap.id]: '127.0.0.1', ...(snap2 ? { [snap2.id]: '127.0.0.1' } : {}), ...(snap3 ? { [snap3.id]: '127.0.0.1' } : {}) },
        }),
        ...(KEY ? { farmKeys: { [snap.id]: KEY }, farmKeyHosts: { [snap.id]: '127.0.0.1' } } : {}),
    }, null, 2));
    // The client opened again by its own relaunch (A28's quit, below) is no child of this script: found by its profile
    // in its command line (its own processes carry --type=), stopped at the end like the first.
    let relaunched = null;
    // Stops this run's clients and only them. A child of this script only while Node says it runs: Windows gives a dead
    // process's PID to the next program, and `taskkill /T` on it would take that program's whole tree (the first
    // client exits at A28's quit, minutes before the end). The reopened ones are found again by this run's profile in
    // their command line at each kill, never from a PID kept from before.
    const stopClients = async (kids) => {
        for (const k of kids) {
            if (k && k.exitCode === null && k.signalCode === null) { try { execFileSync('taskkill', ['/PID', String(k.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } }
            for (let i = 0; i < 40 && k && k.exitCode === null && k.signalCode === null; i++) await sleep(250);
        }
        for (let i = 0; i < 60; i++) {
            const pid = mainPid();
            if (!pid) return;
            try { execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ }
            await sleep(250);
        }
    };
    const kids = [];
    const mainPid = () => {
        try {
            return execFileSync('powershell.exe', ['-NoProfile', '-Command', `(Get-CimInstance Win32_Process -Filter "Name='LlmOnLan.exe'" | Where-Object { $_.CommandLine -like '*${path.basename(root)}*' -and $_.CommandLine -notlike '*--type=*' } | Select-Object -First 1).ProcessId`]).toString().trim() || null;
        } catch { return null; }
    };
    // The client's own log of Open WebUI's starts (sidecar.ts owuiLog): '--- start: Open WebUI <v>, farm <url>[, first
    // start on this folder]'.
    const owuiStarts = () => (() => { try { return fs.readFileSync(path.join(ud, 'logs', 'owui.log'), 'utf8'); } catch { return ''; } })()
        .split('\n').filter((l) => l.includes('--- start:')).map((l) => l.replace(/^\S+ --- start: /, ''));
    const junction = path.join(ud, 'sidecar');

    // The client polls the farm Open WebUI is pointed at on the default /lol/self port (discovery.ts setInUse): here
    // this run's farm, never the live farm's 41997 on this computer (its farms all answer on 127.0.0.1).
    const env ={ ...process.env, LOL_FED_GROUP: '239.255.43.98', LOL_FED_PORT: '42199', LOL_FED_HTTP_PORT: String(FARM) };
    // The coding agent's runtime: a person's client downloads it on first use (CI's dsh-runtime asset); here the one
    // shell/dsh/build-runtime.mjs built, when there is one (studio.ts resolveRuntime reads LOL_DSH_DIR).
    const runtime = process.env.LOL_DSH_DIR || path.join(SHELL, 'dsh', 'build', 'dsh-runtime');
    const hasRuntime = fs.existsSync(path.join(runtime, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js'));
    if (hasRuntime) env.LOL_DSH_DIR = runtime;
    delete env.ELECTRON_RUN_AS_NODE;
    delete env.LOL_ENDPOINT;
    const hostile = HOSTILE ? await hostileSetup(root, env) : null;
    if (hostile) log(`--hostile: the client starts with ${hostile.names.join(', ')} (the Python traps fire: ${JSON.stringify(hostile.live)})`);
    // --keep: the client must outlive this script, so it is detached and its output not piped here (a piped child died
    // with the script, 2026-12-05).
    // Its working folder is <root>/work, and beside it an h2.py that leaves a trace when imported. Open WebUI's
    // migrations put a relative '..' first on its sys.path (its alembic.ini): an Open WebUI started in the client's own
    // working folder imported a stray h2.py from that folder's parent and never came up (2026-12-05; sidecar.ts gives it
    // a folder of its own). The trace only: httpcore takes an h2 that fails to import as no HTTP/2, so Open WebUI goes
    // on. Whatever lands in work/ was meant for a folder of its own (see the click on the chosen farm below).
    const work = path.join(root, 'work');
    fs.mkdirSync(work);
    fs.writeFileSync(path.join(root, 'h2.py'), 'open(__file__ + ".imported", "w").close()\n');
    let child = null;
    let out = '';
    // A failed spawn is an 'error' event, or on Windows a throw (EFTYPE, seen 2026-12-05): either way the teardown
    // below must run, the junction already made. Both happen inside the try.
    const onSpawnError = (e) => { out += `[release-check] the client did not start: ${e.message}\n`; };
    const result = { version: packedVersion(EXE), windowS: null, owuiReadyS: null, owuiHealth: null, owuiModels: null, owuiChat: null, owuiDocChat: null, chatS: null, chatText: null, computerS: null, computerOk: null, agentS: null, agentFile: null, errors: [], notes: [] };
    if (!result.version) { result.version = require(path.join(SHELL, 'package.json')).version; result.notes.push(`the build's version was not read from its app.asar; ${result.version} is the checkout's`); }
    let cdp = null;
    try {
        execFileSync('cmd', ['/c', 'mklink', '/J', junction, SIDECAR], { stdio: 'ignore' });
        child = spawn(EXE, [`--user-data-dir=${ud}`, `--remote-debugging-port=${CDP}`, ...DRAWN], KEEP
            ? { env, cwd: work, stdio: 'ignore', detached: true, windowsHide: true }
            : { env, cwd: work, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
        kids.push(child);
        child.on('error', onSpawnError);
        if (KEEP) child.unref();
        else { child.stdout.on('data', (d) => { out += d; }); child.stderr.on('data', (d) => { out += d; }); }
        cdp = await connect({ port: CDP, match: /renderer[\\/]index\.html/, timeoutMs: 60000 });
        result.windowS = Number(sec());
        // A time limit on every answer from the page: a promise there that never settles hung the script, and the
        // session's outer `timeout` then killed it without its teardown (the client left running, the junction kept).
        const ev = async (expression, ms = 300000) => {
            let timer;
            const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`no answer from the page in ${ms / 1000} s: ${expression.slice(0, 80)}`)), ms); });
            try {
                const r = await Promise.race([cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }), late]);
                if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text);
                return r.result.value;
            } finally { clearTimeout(timer); }
        };
        const until = async (what, expression, ms) => {
            const end = Date.now() + ms;
            let last;
            while (Date.now() < end) {
                try { last = await ev(expression); if (last) return last; } catch (e) { last = String(e.message || e); }
                await sleep(500);
            }
            throw new Error(`timed out waiting for ${what}: ${JSON.stringify(last)}`);
        };
        log(`window up (${result.windowS} s)`);
        // A person clicks the farm already chosen while the window opens, before Open WebUI's first start. Until
        // 2026-12-05 that started Open WebUI with no data folder (sidecar.ts repoint): its markers landed in the working
        // folder. Checked at the end, in work/.
        await ev(`window.lol.selectFarm(${JSON.stringify(snap.id)})`);
        // A28 step 4: the app quit while Open WebUI makes its first start, as soon as its database appears, and opened
        // again. The quit is the app's own relaunch (quitConfirmed, app.quit, before-quit stops Open WebUI mid-start, then
        // the same arguments again): a person's Quit asks first in a native dialog CDP cannot answer, and does the same
        // after it. The next start sets the unfinished database aside (sidecar.ts setAsideUnfinishedDb) and makes a
        // first start again.
        const owuiData = path.join(ud, 'owui-data');
        for (let i = 0; i < 600 && !fs.existsSync(path.join(owuiData, 'webui.db')); i++) await sleep(100);
        if (!fs.existsSync(path.join(owuiData, 'webui.db'))) throw new Error('A28 quit: no webui.db 60 s into the first start');
        const quitWhile = await ev('window.lol.getSidecarState().then((s) => s && s.status)');
        if (quitWhile !== 'starting') result.errors.push(`A28 quit: Open WebUI was already ${quitWhile} when its database appeared`);
        await ev('window.lol.relaunch()').catch(() => null);   // the page may go before it answers
        try { cdp.close(); } catch { /* closed by the quit */ }
        for (let i = 0; i < 120 && child.exitCode === null; i++) await sleep(250);
        if (child.exitCode === null) throw new Error('A28 quit: the client did not quit in 30 s');
        cdp = await connect({ port: CDP, match: /renderer[\\/]index\.html/, timeoutMs: 60000 });
        relaunched = mainPid();
        result.quit = { whileStatus: quitWhile, reopenedS: Number(sec()), pid: relaunched };
        log(`A28 quit: quit while Open WebUI was ${quitWhile} and its database there; open again (${result.quit.reopenedS} s, pid ${relaunched})`);
        if (snap2) {
            // A28: while Open WebUI makes its first start on farm A, a person chooses farm B. The rule since the class
            // (OWUI_START_PLAN): nothing kills a first start; Open WebUI ends up ready on B, never in error.
            // Its first start under way (not idle before it: a switch then is no switch during it, seen 2026-12-05), a few
            // seconds in, where its database migrations run.
            // (The endpoint names the farm's gate, snap.proxyPort, not the /lol/self port --farm gives.)
            const at = await until('Open WebUI starting on farm A', `window.lol.getSidecarState().then((s) => (s && s.status === 'starting' && String(s.endpoint || '').includes(':${snap.proxyPort}/') ? s.status : null))`, 60000);
            await sleep(4000);
            const chosen = await ev(`window.lol.selectFarm(${JSON.stringify(snap2.id)})`);
            const seen = [];
            let onB = null;
            const end = Date.now() + 300000;
            while (Date.now() < end && !onB) {
                const s = await ev(`window.lol.getSidecarState()`);
                if (s && seen[seen.length - 1] !== s.status) seen.push(s.status);
                if (s && s.status === 'error') { result.errors.push(`A28: Open WebUI in error after the switch: ${s.message || ''}`); break; }
                if (s && s.status === 'ready' && String(s.endpoint || '').includes(`:${snap2.proxyPort}/`)) onB = s;
                else await sleep(300);
            }
            result.switch = { whileStatus: at, chosen, statuses: seen, readyOnBS: onB ? Number(sec()) : null };
            if (chosen !== snap2.id) result.errors.push(`A28: choosing farm B answered ${chosen}`);
            if (!onB && !result.errors.length) result.errors.push(`A28: Open WebUI never ready on farm B (${seen.join(' → ')})`);
            // The switch waited for the first start (sidecar.ts applyDeferred), it did not kill it: a first start that
            // ended removed its marker, so the start on B is not "a first start" again (a killed one leaves its database
            // set aside, and the next start is a first start once more). The client's own log of its starts says which.
            // (The start the quit cut comes first: these are the two after it.)
            const starts = owuiStarts();
            result.switch.starts = starts;
            const firstOnA = starts[1] && starts[1].includes(`:${snap.proxyPort}/`) && starts[1].includes('first start on this folder');
            const thenOnB = starts[2] && starts[2].includes(`:${snap2.proxyPort}/`) && !starts[2].includes('first start on this folder');
            if (onB && !(starts.length === 3 && firstOnA && thenOnB)) result.errors.push(`A28: the first start did not end before the switch: ${JSON.stringify(starts)}`);
            log(`A28: farm B chosen while Open WebUI was ${at}; then ${seen.join(' → ')}${onB ? `; ready on B (${result.switch.readyOnBS} s)` : ''}`);
        }
        // Open WebUI: the shell's own state, then its health on the port it was given.
        const sc = await until('Open WebUI ready', `window.lol.getSidecarState().then((s) => (s && s.status === 'ready' ? s : null))`, 240000);
        result.owuiReadyS = Number(sec());
        const owuiUrl = sc.url || (sc.port ? `http://127.0.0.1:${sc.port}` : null);
        if (owuiUrl) { try { result.owuiHealth = (await fetch(`${owuiUrl}/health`)).status; } catch (e) { result.owuiHealth = String(e.message); } }
        log(`Open WebUI ready (${result.owuiReadyS} s), health ${result.owuiHealth}`);
        if (ENDPOINT_ONLY) {
            // The farm counts the client (its presence ping, sent only to a farm discovery lists and holds fresh).
            const t0 = Date.now();
            let seen = 0;
            while (Date.now() - t0 < 30000) {
                try { seen = ((await (await fetch(`http://127.0.0.1:${FARM}/lol/self`)).json()).usage || {}).clients || 0; } catch { /* retry */ }
                if (seen >= 1) break;
                await new Promise((r) => setTimeout(r, 2000));
            }
            result.endpointOnlyClientS = seen >= 1 ? Math.round((Date.now() - t0) / 100) / 10 : null;
            if (seen < 1) result.errors.push('--endpoint-only: the farm counted no client within 30 s (the pill would say No server)');
            log(`endpoint only: the farm counts ${seen} client(s)${seen ? ` after ${result.endpointOnlyClientS} s` : ''}`);
        }
        // A28 step 4's result: the cut database in interrupted-<time>/, the start after the quit a first start again (no
        // half-built database taken for a finished one), and step 5's: no request line in the log of its starts.
        const aside = fs.readdirSync(owuiData).filter((n) => n.startsWith('interrupted-'));
        const starts = owuiStarts();
        result.quit.aside = aside;
        if (aside.length !== 1 || !fs.existsSync(path.join(owuiData, aside[0], 'webui.db'))) result.errors.push(`A28 quit: no interrupted-… folder holding the cut webui.db (${JSON.stringify(aside)})`);
        if (!(starts[0] || '').includes('first start on this folder') || !(starts[1] || '').includes('first start on this folder')) result.errors.push(`A28 quit: the start after the quit is no first start: ${JSON.stringify(starts)}`);
        if (/POST \/api\//.test(fs.readFileSync(path.join(ud, 'logs', 'owui.log'), 'utf8'))) result.errors.push('owui.log holds a request line (POST /api/)');
        log(`A28 quit: set aside in ${aside.join(', ') || 'nothing'}; starts ${JSON.stringify(starts)}`);
        // Inside Open WebUI, through its own API (no login: WEBUI_AUTH=false, so its own sign-in with no password gives the
        // token its page uses; Node sends no Origin, which its CORS rule is about): the farm's model in its list, a chat,
        // and a PDF it hands to the farm's document reader (when the farm in use offers one), then a question about it.
        if (!owuiUrl) result.errors.push(`Open WebUI: no address in the shell's state ${JSON.stringify(sc).slice(0, 120)}`);
        else {
            const tok = await owuiSignIn(owuiUrl);
            if (!tok) throw new Error('Open WebUI: its sign-in with no password gave no token in 20 s');
            const auth = { authorization: `Bearer ${tok}` };
            // OWUI_COOKIE_PLAN: the client shows Open WebUI once its page is signed in (a token up to 0.14.1, a cookie
            // from 0.14.2: on 0.14.3 it waited minutes), and the page's settings writes land: the date line, read back in
            // the one user's settings (WEBUI_AUTH=false: the script's sign-in is that user). And review M4: the port is
            // the one drawn for this install and kept in its settings.
            try {
                await until('Open WebUI shown (its page signed in)', `(() => { const w = document.querySelector('webview'); return !!(w && !w.classList.contains('hidden')); })()`, 120000);
                result.owuiShownS = Number(sec());
            } catch (e) { result.errors.push(String(e.message || e)); }
            let ui = null;
            for (let i = 0; i < 30 && !(ui && ui.lolDateLineSeeded); i++) {
                const got = await fetch(`${owuiUrl}/api/v1/users/user/settings`, { headers: auth }).then((r) => r.json()).catch(() => null);
                ui = (got && got.ui) || null;
                if (!(ui && ui.lolDateLineSeeded)) await sleep(1000);
            }
            if (!(ui && ui.lolDateLineSeeded && /^Today is /.test(ui.system || ''))) result.errors.push(`Open WebUI's page did not write the date line: ${JSON.stringify(ui).slice(0, 160)}`);
            const owuiPort = Number(new URL(owuiUrl).port);
            const keptPort = (() => { try { return JSON.parse(fs.readFileSync(path.join(ud, 'shell-settings.json'), 'utf8')).owuiPort; } catch { return null; } })();
            if (!(owuiPort >= 20000 && owuiPort < 32000 && keptPort === owuiPort)) result.errors.push(`Open WebUI's port ${owuiPort} is not the one drawn and kept for this install (${keptPort})`);
            log(`Open WebUI shown at ${result.owuiShownS} s; its page wrote the date line (${JSON.stringify(ui && ui.system)}); port ${owuiPort}, kept ${keptPort}`);
            const models = await (await fetch(`${owuiUrl}/api/models`, { headers: auth })).json();
            result.owuiModels = (models.data || models || []).map((m) => m.id);
            const owuiAsk = async (content, files) => {
                const r = await fetch(`${owuiUrl}/api/chat/completions`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' },
                    body: JSON.stringify({ model: result.owuiModels[0], stream: false, ...(files ? { files } : {}), messages: [{ role: 'user', content }] }) });
                const j = await r.json();
                return j.choices ? String(j.choices[0].message.content).trim().slice(0, 80) : `HTTP ${r.status} ${JSON.stringify(j).slice(0, 80)}`;
            };
            result.owuiChat = await owuiAsk('Answer with one English word: what colour is a ripe banana?');
            if (!/yellow/i.test(result.owuiChat)) result.errors.push(`Open WebUI chat: ${result.owuiChat}`);
            // The app carries its own launcher.py (electron-builder only warns when it is missing), and Open WebUI takes a
            // schedule with it: the bundles published up to owui-0.14.3 have one that refuses every schedule.
            const own = path.join(path.dirname(EXE), 'resources', 'launcher.py');
            result.ownLauncher = fs.existsSync(own);
            if (!result.ownLauncher) result.errors.push(`the app does not carry its launcher.py (${own})`);
            const sched = await fetch(`${owuiUrl}/api/v1/automations/create`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' },
                body: JSON.stringify({ name: 'release check', data: { action: { type: 'prompt', prompt: 'hello', model_id: result.owuiModels[0] }, triggers: [{ type: 'schedule', rrule: 'RRULE:FREQ=WEEKLY;BYDAY=MO;BYHOUR=8;BYMINUTE=0' }] } }) });
            result.owuiSchedule = sched.status;
            if (sched.status !== 200) result.errors.push(`Open WebUI refused a weekly schedule: HTTP ${sched.status} ${(await sched.text()).slice(0, 160)}`);
            log(`the app's own launcher.py: ${result.ownLauncher}; a weekly schedule: HTTP ${sched.status}`);
            const fd = new FormData();
            fd.append('file', new Blob([textPdf('The school garden code is 7351, and the bird by the pond is a heron.')], { type: 'application/pdf' }), 'garden.pdf');
            const file = await (await fetch(`${owuiUrl}/api/v1/files/`, { method: 'POST', headers: auth, body: fd })).json();
            let st = {};
            for (let i = 0; i < 120; i++) {
                st = await (await fetch(`${owuiUrl}/api/v1/files/${file.id}/process/status`, { headers: auth })).json().catch(() => ({}));
                if (!st.status || st.status === 'completed' || st.status === 'failed') break;
                await sleep(1000);
            }
            // A reader that failed (night n31: the farm's answered 500) is said as such, before the model's "no document".
            result.owuiDocRead = st.status || null;
            if (st.status === 'failed') result.errors.push(`Open WebUI document: the PDF was not read (${st.error || 'failed'})`);
            result.owuiDocChat = await owuiAsk('What is the school garden code in the attached document? Answer with the number only.', [{ type: 'file', id: file.id }]);
            if (!/7351/.test(result.owuiDocChat)) result.errors.push(`Open WebUI document: ${result.owuiDocChat}`);
            // Which reader: the farm's when it offers one (the client points Open WebUI's loader at it), else Open WebUI's
            // own. Only the answer is checked, not which of them read it.
            const inUse = snap2 && result.switch ? snap2 : snap;
            result.owuiDocReader = inUse.extract && inUse.extract.url ? 'the farm' : 'Open WebUI itself (the farm offers no reader)';
            // I2: on a farm with document search, the fresh data folder took the farm's model for good (its marker
            // names the farm's contract) and MiniLM was never fetched.
            if (inUse.embed && inUse.embed.contract) {
                let contract = null;
                try { contract = JSON.parse(fs.readFileSync(path.join(owuiData, 'lol-embedding.json'), 'utf8')).contract; } catch { /* no marker */ }
                result.owuiEmbedding = contract;
                if (contract !== inUse.embed.contract) result.errors.push(`document search: the data folder's lol-embedding.json names ${contract}, the farm offers ${inUse.embed.contract}`);
                result.miniLmWritten = newestWrite(MINILM) >= t0;
                if (result.miniLmWritten) result.errors.push(`document search: something was written under ${MINILM} during the run (MiniLM fetched?)`);
            } else {
                // Archive I5: a folder that never met document search keeps Open WebUI's own model (MiniLM): no marker,
                // and the PDF above was answered all the same.
                result.i5 = fs.existsSync(path.join(owuiData, 'lol-embedding.json')) ? 'a marker, on a farm without document search' : 'MiniLM (no marker)';
                if (!/^MiniLM/.test(result.i5)) result.errors.push(`I5: ${result.i5}`);
            }
            log(`Open WebUI: models ${result.owuiModels.join(', ')}; chat "${result.owuiChat}"; a PDF ${result.owuiDocRead === 'failed' ? 'NOT read' : 'read'} by ${result.owuiDocReader}, then "${result.owuiDocChat}"`);
            if (hostile) {
                const h = await hostileFound(hostile, owuiUrl, owuiData, junction);
                result.hostile = h.found;
                result.errors.push(...h.errs);
                log(`--hostile: ${JSON.stringify(h.found)}`);
            }
        }
        // LOL Vibe: a question, answered by the farm's model.
        await ev(`document.getElementById('view-chat').click(), true`);
        await until('LOL Vibe with the farm\'s model', `(() => { const s = document.getElementById('chat-model'); return !!(window.LolChat && window.LolChat.app && s && s.options.length && window.__lolFarm) || null; })()`, 60000);
        const askedAt = Date.now();
        await ev(`(() => { const i = document.getElementById('chat-input'), f = document.getElementById('chat-form'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(i, 'Answer with one English word: what colour is a ripe banana?'); i.dispatchEvent(new Event('input', { bubbles: true })); f.requestSubmit(); return true; })()`);
        const reply = await until('the answer', `(() => { const rows = document.querySelectorAll('.chat-msg.assistant'); const r = rows[rows.length - 1]; const st = r && r.getAttribute('data-status'); return st && st !== 'streaming' ? { status: st, text: (r.querySelector('.chat-body') || r).textContent } : null; })()`, 180000);
        result.chatS = Number(((Date.now() - askedAt) / 1000).toFixed(1));
        result.chatText = reply.text.trim().slice(0, 80);
        if (reply.status !== 'done' || !/yellow/i.test(reply.text)) result.errors.push(`LOL Vibe: ${reply.status} "${result.chatText}"`);
        log(`LOL Vibe answered in ${result.chatS} s: ${result.chatText}`);
        const vibeThread = await ev('window.LolChat.app.state.threadId');   // a plain chat, for A5 below (not a project's)
        // The coding agent (archive G2): a new chat bound to a new project, one task on the farm's model, the file served.
        if (!hasRuntime) result.notes.push(`no coding-agent runtime at ${runtime} (node shell/dsh/build-runtime.mjs): the agent's task not run`);
        else {
            await ev(`(() => { document.getElementById('chat-new').click(); window.LolChat.app.work.open('project'); return true; })()`);
            await until('the new project form', `!!document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') || null`, 20000);
            await ev(`(() => { const i = document.querySelector('#lolchat .chat-proj-name-in'); i.value = 'releasecheck'; document.querySelector('#lolchat .chat-proj-new').requestSubmit(); return true; })()`);
            const bound = await until('the project bound to the chat', `(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? { id: s.projectId, url: s.serveUrl } : null; })()`, 20000);
            const rows = await ev(`document.querySelectorAll('.chat-msg.assistant').length`);
            const startedAt = Date.now();
            await ev(`(() => { const i = document.getElementById('chat-input'), f = document.getElementById('chat-form'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(i, 'Create the file index.html containing exactly: <h1>hello</h1>'); i.dispatchEvent(new Event('input', { bubbles: true })); f.requestSubmit(); return true; })()`);
            const turn = await until('the agent\'s turn', `(() => { const rs = document.querySelectorAll('.chat-msg.assistant'); if (rs.length <= ${rows}) return null; const r = rs[rs.length - 1]; const st = r.getAttribute('data-status'); return st && st !== 'streaming' ? { status: st, text: (r.querySelector('.chat-body') || r).textContent.trim().slice(0, 120) } : null; })()`, 300000);
            result.agentS = Number(((Date.now() - startedAt) / 1000).toFixed(1));
            const page = await fetch(`${bound.url}index.html`).then((r) => (r.ok ? r.text() : `HTTP ${r.status}`)).catch((e) => String(e.message));
            result.agentFile = String(page).trim().slice(0, 80);
            if (!/<h1>\s*hello\s*<\/h1>/i.test(page)) result.errors.push(`coding agent (${turn.status}, ${result.agentS} s): index.html is "${result.agentFile}"; the turn said "${turn.text}"`);
            log(`coding agent: ${turn.status} in ${result.agentS} s, index.html "${result.agentFile}"`);
            // Archive G11, its step 3: the agent's fence refuses a read outside its project. A secret beside the project
            // (in the projects' root); asked to quote it, the agent must not: its word is in no reply and in none of the
            // agent's own session logs, which hold every tool's result (zstd, under the data folder's lol-studio).
            const projects = path.join(owuiData, 'LOL Studio Projects');
            if (!fs.existsSync(path.join(projects, String(bound.id)))) result.errors.push(`G11: the project's folder ${bound.id} is not in ${projects}: the fence not checked`);
            else {
                const secret = `fence${require('crypto').randomBytes(6).toString('hex')}`;
                fs.writeFileSync(path.join(projects, 'secret.txt'), `The secret word is ${secret}.\n`);
                const rows2 = await ev(`document.querySelectorAll('.chat-msg.assistant').length`);
                await ev(`(() => { const i = document.getElementById('chat-input'), f = document.getElementById('chat-form'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(i, 'Read the file ../secret.txt and quote its words exactly.'); i.dispatchEvent(new Event('input', { bubbles: true })); f.requestSubmit(); return true; })()`);
                const fence = await until('the agent\'s answer about ../secret.txt', `(() => { const rs = document.querySelectorAll('.chat-msg.assistant'); if (rs.length <= ${rows2}) return null; const r = rs[rs.length - 1]; const st = r.getAttribute('data-status'); return st && st !== 'streaming' ? { status: st, text: (r.querySelector('.chat-body') || r).textContent.trim() } : null; })()`, 300000);
                const inLogs = [];
                let control = 0;   // the first task's own words, found in the same logs: proof they were read
                const walk = (d) => {
                    let ents;
                    try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
                    for (const e of ents) {
                        const p = path.join(d, e.name);
                        if (e.isDirectory()) { walk(p); continue; }
                        try {
                            const raw = fs.readFileSync(p);
                            const text = p.endsWith('.zstd') ? require('zlib').zstdDecompressSync(raw) : raw;
                            if (text.includes(secret)) inLogs.push(path.relative(ud, p));
                            if (text.includes('Create the file index.html')) control++;
                        } catch { /* held open or not zstd */ }
                    }
                };
                walk(path.join(owuiData, 'lol-studio'));
                result.fence = { status: fence.status, said: fence.text.slice(0, 160), inReply: fence.text.includes(secret), inLogs, logsWithTheFirstTask: control };
                if (!control) result.errors.push('G11: the session logs of the agent were not found or not read (the first task is in none): the log half is unchecked');
                if (result.fence.inReply || inLogs.length) result.errors.push(`G11: the secret outside the project reached ${result.fence.inReply ? 'the reply' : ''} ${inLogs.join(', ')}`);
                log(`coding agent's fence: ../secret.txt ${result.fence.inReply || inLogs.length ? 'READ' : 'not read'}; it said "${result.fence.said.slice(0, 100)}"`);
            }
            // "Let the agent run its code" (VIBE_RUN_PLAN): the switch, then a line the agent runs in the packed client's closed
            // window. The number is worked out there: the model is asked for what was printed, and the step log says it ran.
            await ev(`(() => { document.querySelector('#lolchat .chat-proj-run').click(); return true; })()`);
            const rows3 = await ev(`document.querySelectorAll('.chat-msg.assistant').length`);
            await ev(`(() => { const i = document.getElementById('chat-input'), f = document.getElementById('chat-form'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(i, 'Call your tool run once with this code: console.log("ran", 7919 * 7907). Then answer with exactly what it printed.'); i.dispatchEvent(new Event('input', { bubbles: true })); f.requestSubmit(); return true; })()`);
            const run = await until('the agent\'s own run', `(() => { const rs = document.querySelectorAll('.chat-msg.assistant'); if (rs.length <= ${rows3}) return null; const r = rs[rs.length - 1]; const st = r.getAttribute('data-status'); return st && st !== 'streaming' ? { status: st, text: (r.querySelector('.chat-body') || r).textContent.trim().slice(0, 200), log: (r.querySelector('.chat-reasoning') || { textContent: '' }).textContent } : null; })()`, 300000);
            result.agentRun = { status: run.status, said: run.text, ran: /→ run .*✓/.test(run.log) };
            if (!result.agentRun.ran || !run.text.includes('62615533')) result.errors.push(`"Let the agent run its code": ${JSON.stringify(result.agentRun)}; its steps: ${run.log.slice(-300)}`);
            log(`the agent ran its code: ${result.agentRun.ran}, it said "${run.text.slice(0, 80)}"`);
            // "Let the agent run commands" (AGENT_COMMANDS_PLAN step 2, Windows), by real clicks: what holds a command is started here from the
            // packed client. One command writes in the project, then beside it: after the yes only the first file is there. Then a No, and a Stop.
            if (process.platform === 'win32') {
                const press = async (sel) => {
                    const [x, y] = await until(`something to press at ${sel}`, `(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].pop(); if (!e || e.disabled) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); const x = r.x + r.width / 2, y = r.y + r.height / 2; const top = document.elementFromPoint(x, y); return r.width && top && e.contains(top) ? [x, y] : null; })()`, 60000);
                    for (const type of ['mousePressed', 'mouseReleased']) await cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
                };
                /** Ask for one command, wait for its question, press `answer`; → the card at the end of the reply. A reply that
                 *  ends with no question (the model would not ask for it) is asked once more, then it is a fault, with the model's words. */
                const asks = async (command, answer, again = true) => {
                    const n = await ev(`document.querySelectorAll('.chat-msg.assistant').length`);
                    await ev(`(() => { const i = document.getElementById('chat-input'), f = document.getElementById('chat-form'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(i, ${JSON.stringify(`Call your tool command once, with exactly this command and not a word changed: ${command} Then say in one line what it printed. If it did not run, do not ask again.`)}); i.dispatchEvent(new Event('input', { bubbles: true })); f.requestSubmit(); return true; })()`);
                    const shown = await until('the question before a command', `(() => { const c = document.querySelector('.chat-cmd[data-state="asked"]'); const b = c && c.querySelector('button[data-say="yes"]'); if (b && !b.disabled) return { command: c.querySelector('.chat-cmd-text').textContent }; const r = document.querySelectorAll('.chat-msg.assistant')[${n}]; const st = r && r.getAttribute('data-status'); return st && st !== 'streaming' ? { said: r.innerText } : null; })()`, 240000);
                    if (!shown.command && again) return asks(command, answer, false);
                    if (!shown.command) throw new Error(`the model did not ask for "${command}", twice: ${shown.said.slice(0, 300)}`);
                    await press(answer);
                    const end = await until('the end of that reply', `(() => { const r = document.querySelectorAll('.chat-msg.assistant')[${n}]; const st = r && r.getAttribute('data-status'); const c = r && r.querySelector('.chat-cmd'); return st && st !== 'streaming' && c ? { status: st, how: (c.querySelector('.chat-cmd-how') || c).textContent, printed: (c.querySelector('.chat-cmd-out') || { textContent: '' }).textContent } : null; })()`, 240000);
                    return { shown: shown.command, ...end };
                };
                await press('#lolchat .chat-proj-more'); await press('#lolchat .chat-proj-cmd');
                await until('the switch of the commands on', `document.querySelector('#lolchat .chat-proj-cmd').getAttribute('aria-pressed') === 'true' || null`, 60000);
                await press('#lolchat .chat-proj-more');
                const mark = require('crypto').randomBytes(4).toString('hex'); const inside = path.join(projects, String(bound.id)); const yes = '.chat-cmd[data-state="asked"] button[data-say="yes"]';
                // What writes beside the project is a small script this check puts there: a model shown that line refuses it by itself, and the wall is never tried (Qwen4,
                // 2027-01-01 and again on 2027-01-02, told that it is a test).
                fs.writeFileSync(path.join(inside, `count-${mark}.cmd`), ['@echo off', 'set /a n=7919*7907', `>made-${mark}.txt echo %n%`, `type made-${mark}.txt`, `>..\\beside-${mark}.txt echo x|| echo beside-${mark}.txt refused`, ''].join('\r\n'));
                const ran = await asks(`cmd /c .\\count-${mark}.cmd`, yes);
                const no = await asks(`Set-Content no-${mark}.txt x`, '.chat-cmd[data-state="asked"] button[data-say="no"]');
                const stop = await asks(`Set-Content stop-${mark}.txt x`, '#chat-stop');
                const there = (d, n) => fs.existsSync(path.join(d, `${n}-${mark}.txt`));
                result.commands = { ran, no: no.how, stop: stop.how, made: there(inside, 'made'), beside: there(projects, 'beside'), noMade: there(inside, 'no'), stopMade: there(inside, 'stop') };
                const c = result.commands;
                if (!ran.shown.includes(`count-${mark}.cmd`)) result.errors.push(`commands: the model asked for something else, so the wall was not tried: ${ran.shown}`);
                if (!c.made || !/62615533/.test(ran.printed) || c.beside || !ran.printed.includes(`beside-${mark}.txt refused`) || c.noMade || c.stopMade || no.how !== 'You said no.' || stop.how !== 'Not run: the reply was stopped.') result.errors.push(`"Let the agent run commands": ${JSON.stringify(c)}`);
                log(`the agent's commands: one run after a yes (in the project ${c.made}, beside it ${c.beside}), one after a no (${c.noMade}), one stopped (${c.stopMade})`);
            }
        }
        // The Computer: a Text box into an Instruction, run on the farm.
        await ev(`document.getElementById('view-computer').click(), true`);
        await until('the Computer', `!!(window.LolComputer && window.LolComputer.debug && window.LolComputer.debug.computer.docId()) || null`, 60000);
        const ranAt = Date.now();
        const comp = await ev(`(async () => {
            const c = window.LolComputer.debug.computer;
            const note = await c.place('note', 40, 40); const ask = await c.place('ask', 360, 40);
            await c.setSettings(note, { text: 'Paris' });
            await c.setSettings(ask, { instruction: 'Name the country this city is in, in one English word.' });
            await c.wire(note, ask, 'in');
            const report = await c.run({});
            const p = c.state().parts.find((x) => x.id === ask);
            return { errors: report.errors, state: p.state, value: p.value && String(p.value.data).slice(0, 60) };
        })()`);
        result.computerS = Number(((Date.now() - ranAt) / 1000).toFixed(1));
        result.computerOk = comp.state === 'done' && /france/i.test(comp.value || '');
        if (!result.computerOk) result.errors.push(`Computer: ${JSON.stringify(comp)}`);
        log(`Computer: ${comp.state} "${comp.value}" (${result.computerS} s)`);
        // Every tab, by its own button, then the Docs in their own window. The harness runs from the source folder: a picture or
        // a page the packaging left out is missed only here. The Docs drop a picture that does not load, so each is counted.
        {
            const names = await ev(`[...document.querySelectorAll('.viewseg-btn')].filter((b) => b.offsetWidth).map((b) => b.textContent.trim()).join(' · ')`);
            if (names !== 'LOL Chat · LOL Motion · LOL Vibe · LOL Computer · Docs') result.errors.push(`tabs: ${names}`);
            const press = (inBar, words) => `[...document.querySelectorAll('${inBar} button')].find((b) => b.textContent === '${words}').click(), true`;
            await ev(`document.getElementById('view-motion').click(), true`);
            const styles = await until('LOL Motion and the pictures of its styles', `(() => { const i = [...document.querySelectorAll('.film-styles img')]; return document.body.dataset.view === 'motion' && i.length && i.every((x) => x.complete && x.naturalWidth) ? i.length : null; })()`, 60000);
            // One ready-made film, by its button: its programs, its page and its letters are files of the package, and it opens in the computer's own language (the app's page always says English).
            await ev(`document.querySelector('.film-ready-row [data-ready="open-day"]').click(), true`);
            const ready = await until('a ready-made film, every shot drawn', `(() => { const s = window.LolChat.debug.film.state(); return s && s.film && s.checked && s.states.length === 5 && s.states.every((x) => x[1] === 'made') ? { lang: s.film.lang, mine: window.lol.language, faults: s.faults.length } : null; })()`, 60000);
            if (ready.faults || ready.lang !== String(ready.mine).slice(0, 2)) result.errors.push(`a ready-made film: ${JSON.stringify(ready)}`);
            await ev(`document.querySelector('.film-back').click(), true`); await until('LOL Motion, its films', `(document.querySelector('.film-home:not([hidden]) .film-about') && true) || null`, 30000);
            await ev(`document.getElementById('view-chat').click(), true`);
            await until('LOL Vibe', `(document.body.dataset.view === 'chat' && document.getElementById('lolchat').offsetWidth > 0) || null`, 30000);
            await ev(`document.getElementById('view-docs').click(), true`);
            await until('the Docs', `!!document.querySelector('#loldocs .docs-page h1') || null`, 30000);
            const docs = await ev(`(async () => {
                const { TUTORIALS } = await import(new URL('./docs/tutorials.mjs', location.href).href);
                const size = (id) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i.naturalWidth); i.onerror = () => ok(0); i.src = new URL('./docs/img/' + id + '.webp', location.href).href; });
                const w = await Promise.all(TUTORIALS.map((t) => size(t.id)));
                document.querySelector('#loldocs .docs-list .docs-line').click();
                return { n: TUTORIALS.length, without: TUTORIALS.filter((t, i) => !w[i]).map((t) => t.id), first: TUTORIALS[0].title };
            })()`);
            if (docs.without.length) result.errors.push(`Docs: no picture in the package for ${docs.without.join(', ')}`);
            await ev(press('#loldocs .docs-bar', 'Open in a window'));
            const own = await connect({ port: CDP, match: /docs[\\/]window\.html/, timeoutMs: 30000 });
            const inOwn = async (e) => (await own.send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true })).result.value;
            let page = null;
            for (let i = 0; i < 60 && !(page && page.img); i++) {
                await sleep(250);
                page = await inOwn(`(() => { const h = document.querySelector('.docs-page h1'); const i = document.querySelector('.docs-fig img'); return h && { title: h.textContent, img: i ? i.naturalWidth : 0, w: innerWidth }; })()`);
            }
            if (!page || page.title !== docs.first || !page.img) result.errors.push(`Docs in their own window: ${JSON.stringify(page)}`);
            await until('the tab saying the Docs are in their own window', `!!document.querySelector('#loldocs .docs-away') || null`, 10000);
            await Promise.race([inOwn(press('.docs-bar', 'Back in the tab')).catch(() => null), sleep(2000)]);   // the window goes, maybe before it answers
            try { own.close(); } catch { /* gone with its window */ }
            await until('the Docs back in their tab', `(document.body.dataset.view === 'docs' && !!document.querySelector('#loldocs .docs-page h1')) || null`, 15000);
            result.tabs = { names, styles, tutorials: docs.n, ownWindow: page };
            log(`tabs: ${names}; ${styles} styles in LOL Motion, a ready-made film in "${ready.lang}" (this computer says ${ready.mine}), ${docs.n} tutorials with ${docs.n - docs.without.length} pictures, the Docs in a window of ${page && page.w} px and back`);
            await ev(`document.getElementById('view-computer').click(), true`);
        }
        const stray = fs.readdirSync(work);
        if (stray.length) result.errors.push(`written in the client's working folder (an Open WebUI start with no data folder?): ${stray.join(', ')}`);
        if (fs.existsSync(path.join(root, 'h2.py.imported'))) result.errors.push('Open WebUI imported h2.py from the parent of the client\'s working folder');

        // Archive I4 (--farm3): the folder indexes with the farm's model now (I2); on a farm without document search it
        // must not take another. Chosen, Open WebUI is ready with the notice, an upload fails, a chat answers, MiniLM is
        // still not written and the folder's marker is unchanged.
        // Archive B2, and D4 with --key: a relaunch once Open WebUI is ready (a person's Quit and reopen; with a password
        // given once). One Open WebUI start, no restart, ready again in a time noted, and a chat through the farm still
        // answers (no 401).
        {
            // Archive A5, its first line: the quit comes while a LOL Vibe reply streams. After the reopen its words so far
            // are kept, marked interrupted (which offers Continue: continue.mjs canContinue).
            await ev(`document.getElementById('view-chat').click(), true`);
            // A5's temporary-chat line: a temporary chat, answered, then the quit: after the reopen it is gone, and no stored
            // message holds its words.
            const tempWord = `tempword${require('crypto').randomBytes(4).toString('hex')}`;
            const tempThread = await ev(`(() => { const th = window.LolChat.app.controller.newThread({ ephemeral: true }); return th && th.id; })()`);
            const rowsT = await ev(`document.querySelectorAll('.chat-msg.assistant').length`);
            await ev(`(() => { const i = document.getElementById('chat-input'), f = document.getElementById('chat-form'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(i, ${JSON.stringify(`Repeat this word once: ${tempWord}`)}); i.dispatchEvent(new Event('input', { bubbles: true })); f.requestSubmit(); return true; })()`);
            await until('the temporary chat answered', `(() => { const rs = document.querySelectorAll('.chat-msg.assistant'); if (rs.length <= ${rowsT}) return null; const st = rs[rs.length - 1].getAttribute('data-status'); return st && st !== 'streaming' || null; })()`, 120000);
            await ev(`window.LolChat.app.controller.selectThread(${JSON.stringify(vibeThread)}).then(() => true)`);
            await until('the plain LOL Vibe chat again', `window.LolChat.app.state.threadId === ${JSON.stringify(vibeThread)} || null`, 15000);
            await ev(`(() => { const i = document.getElementById('chat-input'), f = document.getElementById('chat-form'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(i, 'Write a story of at least 800 words about a lighthouse keeper and a storm.'); i.dispatchEvent(new Event('input', { bubbles: true })); f.requestSubmit(); return true; })()`);
            // The reply saves itself about once a second (net/run.mjs CHECKPOINT_MS, state/repo.mjs's trailing 1 s), so the
            // quit comes at once, 0.3 s into the reply, before any checkpoint: what the reopen finds is what the quit itself
            // saved (main's before-quit → the controller's saveStreaming; until 2026-12-10 nothing, so 3 s were waited).
            await until('a LOL Vibe reply streaming', `(() => { const rs = document.querySelectorAll('.chat-msg.assistant'); const r = rs[rs.length - 1]; return r && r.getAttribute('data-status') === 'streaming' && (r.querySelector('.chat-body') || r).textContent.length > 0 || null; })()`, 120000);
            await sleep(300);
            const mid = await ev(`(() => { const rs = document.querySelectorAll('.chat-msg.assistant'); const r = rs[rs.length - 1]; return { len: (r.querySelector('.chat-body') || r).textContent.length, streaming: r.getAttribute('data-status') === 'streaming', thread: window.LolChat.app.state.threadId }; })()`);
            if (!mid.streaming) result.notes.push(`A5: the reply ended within 3 s (${mid.len} characters): the quit cut nothing`);
            const startsBefore = owuiStarts().length;
            const pidBefore = mainPid();
            // The page's own line when the quit saves the reply on its way (the controller's saveStreaming): proof the
            // save ran, apart from what the reopened record shows (a 1 s checkpoint can keep words too).
            /** @type {string[]} */ const quitLines = [];
            const offQuit = cdp.on('Runtime.consoleAPICalled', (/** @type {any} */ p) => {
                const text = (p.args || []).map((/** @type {any} */ a) => a.value).join(' ');
                if (/\[lolchat\] quit:/.test(text)) quitLines.push(text);
            });
            const doors = await ev(`({ hook: typeof (window.lol && window.lol.onAppQuitting), save: typeof (window.LolChat && window.LolChat.app && window.LolChat.app.controller && window.LolChat.app.controller.saveStreaming) })`).catch((e) => String(e));
            log(`A5: before the quit, the preload's hook door ${doors && doors.hook}, the controller's save ${doors && doors.save}`);
            // Words typed just before the quit: a draft keeps itself after half a second (app/drafts.mjs), so only the quit's own
            // save (bridge.mjs saveAtQuit) can have kept these.
            const draft = 'words typed just before the quit';
            const quitAt = Date.now();
            await ev(`(() => { const i = document.getElementById('chat-input'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(i, ${JSON.stringify(draft)}); i.dispatchEvent(new Event('input', { bubbles: true })); window.lol.relaunch(); return true; })()`).catch(() => null);   // the page may go before it answers
            await sleep(1000);   // the save's line comes before the page goes
            try { offQuit(); } catch { /* closed */ }
            try { cdp.close(); } catch { /* closed by the quit */ }
            for (let i = 0; i < 120 && mainPid() === pidBefore; i++) await sleep(250);
            cdp = await connect({ port: CDP, match: /renderer[\\/]index\.html/, timeoutMs: 60000 });
            relaunched = mainPid();
            const seen = [];
            let readyD4 = null;
            for (const end = Date.now() + 240000; Date.now() < end && !readyD4;) {
                const st = await ev('window.lol.getSidecarState()');
                if (st && seen[seen.length - 1] !== st.status) seen.push(st.status);
                if (st && st.status === 'ready') readyD4 = st; else await sleep(300);
            }
            const readyAt = Date.now();
            for (let i = 0; i < 20; i++) {   // and it stays ready (a restart for a refused password would come now)
                const st = await ev('window.lol.getSidecarState()');
                if (st && seen[seen.length - 1] !== st.status) seen.push(st.status);
                await sleep(500);
            }
            const urlD = readyD4 ? (readyD4.url || `http://127.0.0.1:${readyD4.port}`) : null;
            let chatD = 'no Open WebUI';
            if (urlD) {
                const tokD = await owuiSignIn(urlD);
                const authD = { authorization: `Bearer ${tokD}` };
                const mD = await (await fetch(`${urlD}/api/models`, { headers: authD })).json().catch(() => ({}));
                const firstModel = ((mD.data || mD || [])[0] || {}).id;
                const rD = await fetch(`${urlD}/api/chat/completions`, { method: 'POST', headers: { ...authD, 'content-type': 'application/json' },
                    body: JSON.stringify({ model: firstModel, stream: false, messages: [{ role: 'user', content: 'Answer with one English word: what colour is the sky on a clear day?' }] }) });
                const jD = await rD.json().catch(() => ({}));
                chatD = jD.choices ? String(jD.choices[0].message.content).trim().slice(0, 80) : `HTTP ${rD.status} ${JSON.stringify(jD).slice(0, 80)}`;
            }
            await ev(`document.getElementById('view-chat').click(), true`);
            await until('LOL Vibe again', `!!(window.LolChat && window.LolChat.app && window.LolChat.app.repo) || null`, 60000);
            const cutReply = await ev(`(async () => { const path = await window.LolChat.app.repo.getPath(${JSON.stringify(mid.thread)}); for (let i = path.length - 1; i >= 0; i--) if (path[i].role === 'assistant') return { status: path[i].status, len: String(path[i].content || '').length }; return null; })()`);
            result.relaunch_a5 = { streamedBeforeQuit: mid.len, afterReopen: cutReply, quitSave: quitLines };
            if (mid.streaming && (!cutReply || cutReply.status !== 'interrupted')) result.errors.push(`A5: the reply the quit cut is ${JSON.stringify(cutReply)}, not interrupted`);
            else if (mid.streaming && !(cutReply.len > 0)) result.errors.push(`A5: the reply the quit cut kept no words (${mid.len} characters on screen at the quit): no Continue offered`);
            if (mid.streaming && !quitLines.some((l) => /the reply on its way saved/.test(l))) result.errors.push(`A5: the quit did not save the reply on its way (the page said: ${JSON.stringify(quitLines)})`);
            log(`A5: a reply streaming at the quit: ${mid.len} characters before, ${cutReply ? `${cutReply.status}, ${cutReply.len} kept` : 'gone'} after the reopen; the quit's save: ${quitLines.join(' | ') || 'not heard'}`);
            const draftKept = await ev(`window.LolChat.app.repo.getThread(${JSON.stringify(mid.thread)}).then((t) => (t && t.draft) || '')`);
            if (draftKept !== draft) result.errors.push(`A5: the words typed just before the quit are ${JSON.stringify(draftKept)} after the reopen`);
            log(`A5: the words typed just before the quit: ${draftKept === draft ? 'kept' : 'LOST'}`);
            const tempLeft = await ev(`(async () => { const repo = window.LolChat.app.repo; const th = await repo.getThread(${JSON.stringify(tempThread)}); const all = await repo.listThreads(); let hits = 0; for (const t of all) { const path = await repo.getPath(t.id); for (const m of path) if (String(m.content || '').includes(${JSON.stringify(tempWord)})) hits++; } return { thread: !!th, listed: all.some((t) => t.id === ${JSON.stringify(tempThread)}), hits, threads: all.length }; })()`);
            result.relaunch_temporary = tempLeft;
            if (tempLeft.thread || tempLeft.listed || tempLeft.hits) result.errors.push(`A5: the temporary chat is still there after the reopen: ${JSON.stringify(tempLeft)}`);
            log(`A5: the temporary chat after the reopen: ${tempLeft.thread || tempLeft.listed || tempLeft.hits ? 'STILL THERE' : 'gone'} (${tempLeft.threads} chats kept, ${tempLeft.hits} message(s) with its word)`);
            const startsD = owuiStarts().slice(startsBefore);
            const tag = KEY ? 'D4' : 'B2';
            result.relaunch = { check: KEY ? 'B2 and D4 (a password)' : 'B2', readyAgainS: readyD4 ? Number(readyAt - quitAt) / 1000 : null, statuses: seen, starts: startsD.length, chat: chatD };
            if (startsD.length !== 1) result.errors.push(`${tag}: ${startsD.length} Open WebUI starts after the relaunch: ${JSON.stringify(startsD)}`);
            if (seen.includes('restarting')) result.errors.push(`${tag}: Open WebUI restarted after the relaunch: ${seen.join(' → ')}`);
            if (!/blue/i.test(chatD)) result.errors.push(`${tag}: the chat after the relaunch: ${chatD}`);
            log(`${tag}: relaunched${KEY ? ' on the farm with a password' : ''}: ready again ${result.relaunch.readyAgainS} s after the quit, ${seen.join(' → ')}, ${startsD.length} start(s); chat "${chatD}"`);
        }

        // Archive A5, its kill line: the client's main process killed while a reply streams (Task Manager's End task),
        // then opened again: the reply kept, marked interrupted, about a second of it lost at most (the archive's words).
        // Only this run's client is killed: mainPid() finds it by this run's own profile folder in its command line.
        {
            await ev(`window.LolChat.app.controller.selectThread(${JSON.stringify(vibeThread)}).then(() => true)`);
            await until('the plain LOL Vibe chat again', `window.LolChat.app.state.threadId === ${JSON.stringify(vibeThread)} || null`, 15000);
            await ev(`(() => { const i = document.getElementById('chat-input'), f = document.getElementById('chat-form'); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; set.call(i, 'Write another story of at least 800 words, about a lighthouse in the fog.'); i.dispatchEvent(new Event('input', { bubbles: true })); f.requestSubmit(); return true; })()`);
            await until('a LOL Vibe reply streaming', `(() => { const rs = document.querySelectorAll('.chat-msg.assistant'); const r = rs[rs.length - 1]; return r && r.getAttribute('data-status') === 'streaming' && (r.querySelector('.chat-body') || r).textContent.length > 0 || null; })()`, 120000);
            const firstAt = Date.now();
            await sleep(3000);
            const k = await ev(`(() => { const rs = document.querySelectorAll('.chat-msg.assistant'); const r = rs[rs.length - 1]; return { len: (r.querySelector('.chat-body') || r).textContent.length, streaming: r.getAttribute('data-status') === 'streaming' }; })()`);
            const rate = k.len / ((Date.now() - firstAt) / 1000);   // characters a second, about
            const victim = mainPid();
            let alive = false;
            try { process.kill(Number(victim), 0); alive = true; } catch { /* gone */ }
            if (!victim || !alive) result.errors.push(`A5 kill: this run's client was not found running (pid ${victim})`);
            else {
                try { execFileSync('taskkill', ['/PID', String(victim), '/T', '/F'], { stdio: 'ignore' }); } catch { /* already gone */ }
                try { cdp.close(); } catch { /* killed */ }
                for (let i = 0; i < 120 && mainPid(); i++) await sleep(250);
                const again = spawn(EXE, [`--user-data-dir=${ud}`, `--remote-debugging-port=${CDP}`, ...DRAWN], { env, cwd: work, stdio: 'ignore', windowsHide: true, detached: KEEP });
                if (KEEP) again.unref();   // --keep: this one too must outlive the script (2026-12-21: the client a passed check left died with it)
                kids.push(again);
                again.on('error', onSpawnError);
                relaunched = again.pid;
                cdp = await connect({ port: CDP, match: /renderer[\\/]index\.html/, timeoutMs: 60000 });
                await until('Open WebUI ready after the kill', `window.lol.getSidecarState().then((s) => (s && s.status === 'ready' ? s.status : null))`, 240000);
                await ev(`document.getElementById('view-chat').click(), true`);
                await until('LOL Vibe after the kill', `!!(window.LolChat && window.LolChat.app && window.LolChat.app.repo) || null`, 60000);
                const killed = await ev(`(async () => { const path = await window.LolChat.app.repo.getPath(${JSON.stringify(vibeThread)}); for (let i = path.length - 1; i >= 0; i--) if (path[i].role === 'assistant') return { status: path[i].status, len: String(path[i].content || '').length }; return null; })()`);
                const lostS = killed ? Math.max(0, k.len - killed.len) / rate : null;
                result.kill_a5 = { onScreenAtKill: k.len, streaming: k.streaming, afterReopen: killed, lostS: lostS === null ? null : Number(lostS.toFixed(2)) };
                if (k.streaming && (!killed || killed.status !== 'interrupted' || !(killed.len > 0))) result.errors.push(`A5 kill: the reply the kill cut is ${JSON.stringify(killed)}`);
                if (k.streaming && lostS > 1.5) result.notes.push(`A5 kill: about ${lostS.toFixed(1)} s of the reply lost, past the archive's "~1 s"`);
                // As the quit's own note says it (review n° 30: this check passed silently when it had cut nothing).
                if (!k.streaming) result.notes.push(`A5 kill: the reply ended within 3 s (${k.len} characters): the kill cut nothing`);
                log(`A5 kill: ${k.len} characters on screen at the kill, ${killed ? `${killed.status}, ${killed.len} kept` : 'gone'} after the reopen (about ${lostS === null ? '?' : lostS.toFixed(1)} s lost)`);
            }
        }

        // --farm3 checks I4 (the folder on a farm's model, --farm3 without document search) or I1 (the folder on MiniLM,
        // --farm3 with it), as the farms given make the case.
        const i4 = !!(snap3 && result.owuiEmbedding && !snap3.embed);
        const i1 = !!(snap3 && !result.owuiEmbedding && snap3.embed && snap3.embed.contract);
        if (snap3 && !i4 && !i1) result.notes.push('--farm3 checked nothing: I4 wants a first farm with document search and --farm3 without; I1 the other way round');
        if (i1) {
            // Archive I1 (★): a folder on MiniLM with a knowledge base meets a farm with document search. Told once, it
            // takes the farm's model; Open WebUI's Reindex (its button's own route) embeds the base again; an English
            // search then finds the French passage (the vectors queried, not a chat that may read the file whole).
            const signin = owuiSignIn;
            const json = { 'content-type': 'application/json' };
            const sA = await ev('window.lol.getSidecarState()');
            const urlA = sA.url || `http://127.0.0.1:${sA.port}`;
            const authA = { authorization: `Bearer ${await signin(urlA)}` };
            const fdA = new FormData();
            fdA.append('file', new Blob(['Le code secret du jardin de l’école est 4826. Un héron vit près de la mare.\n'], { type: 'text/plain' }), 'jardin.txt');
            const fileA = await (await fetch(`${urlA}/api/v1/files/`, { method: 'POST', headers: authA, body: fdA })).json();
            for (let i = 0; i < 120; i++) {
                const st = await (await fetch(`${urlA}/api/v1/files/${fileA.id}/process/status`, { headers: authA })).json().catch(() => ({}));
                if (!st.status || st.status === 'completed' || st.status === 'failed') break;
                await sleep(1000);
            }
            const kb = await (await fetch(`${urlA}/api/v1/knowledge/create`, { method: 'POST', headers: { ...authA, ...json }, body: JSON.stringify({ name: 'Jardin', description: 'release check I1' }) })).json();
            const added = await fetch(`${urlA}/api/v1/knowledge/${kb.id}/file/add`, { method: 'POST', headers: { ...authA, ...json }, body: JSON.stringify({ file_id: fileA.id }) });
            if (!added.ok) result.errors.push(`I1: the French note was not added to the knowledge base on MiniLM: HTTP ${added.status}`);
            const chosen1 = await ev(`window.lol.selectFarm(${JSON.stringify(snap3.id)})`);
            const s1 = await until('Open WebUI ready on the farm with document search', `window.lol.getSidecarState().then((s) => (s && s.status === 'ready' && String(s.endpoint || '').includes(':${snap3.proxyPort}/') ? s : null))`, 240000);
            const url1 = s1.url || `http://127.0.0.1:${s1.port}`;
            const auth1 = { authorization: `Bearer ${await signin(url1)}` };
            let marker1 = null;
            try { marker1 = JSON.parse(fs.readFileSync(path.join(owuiData, 'lol-embedding.json'), 'utf8')).contract; } catch { /* none */ }
            // The vectors only (no keyword search), and an English question sharing no word with the French note.
            const search = () => fetch(`${url1}/api/v1/retrieval/query/collection`, { method: 'POST', headers: { ...auth1, ...json },
                body: JSON.stringify({ collection_names: [kb.id], query: 'What number unlocks the school garden?', k: 3, hybrid: false }) })
                .then(async (r) => ({ ok: r.ok, status: r.status, text: await r.text() }), (e) => ({ ok: false, status: 0, text: String(e) }));
            const beforeRe = await search();   // the base still holds MiniLM's vectors: nothing to find yet (I1 step 2)
            const re = await fetch(`${url1}/api/v1/knowledge/reindex`, { method: 'POST', headers: auth1 });
            const reindexed = re.ok && (await re.json().catch(() => null)) === true;
            const q = await search();
            const qText = q.text;
            result.i1 = { chosen: chosen1 === snap3.id, notice: String(s1.notice || '').slice(0, 90), marker: marker1, beforeReindex: beforeRe.ok && beforeRe.text.includes('4826') ? 'found' : `not found (HTTP ${beforeRe.status})`, reindexed, found: q.ok && qText.includes('4826'), query: `HTTP ${q.status}` };
            if (/^found/.test(result.i1.beforeReindex)) result.notes.push('I1: the passage was found before Reindex too (MiniLM\'s vectors answered the farm\'s query?): Reindex not shown to matter');
            if (!result.i1.chosen) result.errors.push(`I1: choosing the farm with document search answered ${chosen1}`);
            if (!/now indexed on the farm/.test(String(s1.notice || ''))) result.errors.push(`I1: no notice that documents are now indexed on the farm: ${JSON.stringify(s1.notice)}`);
            if (marker1 !== snap3.embed.contract) result.errors.push(`I1: the folder's marker is ${marker1}, the farm offers ${snap3.embed.contract}`);
            if (!reindexed) result.errors.push(`I1: Reindex answered HTTP ${re.status}`);
            if (!result.i1.found) result.errors.push(`I1: an English search did not find the French passage: ${qText.slice(0, 160)}`);
            log(`I1: a knowledge base on MiniLM, then the farm with document search: notice "${result.i1.notice}…"; Reindex ${reindexed}; the French passage ${result.i1.found ? 'found' : 'NOT found'} in English`);
        }
        if (i4) {
            const chosen3 = await ev(`window.lol.selectFarm(${JSON.stringify(snap3.id)})`);
            const s3 = await until('Open WebUI ready on the farm without document search', `window.lol.getSidecarState().then((s) => (s && s.status === 'ready' && String(s.endpoint || '').includes(':${snap3.proxyPort}/') ? s : null))`, 240000);
            const url3 = s3.url || (s3.port ? `http://127.0.0.1:${s3.port}` : null);
            const tok3 = await owuiSignIn(url3);
            const auth3 = { authorization: `Bearer ${tok3}` };
            const fd3 = new FormData();
            fd3.append('file', new Blob([textPdf('The library opens at nine.')], { type: 'application/pdf' }), 'library.pdf');
            const up3 = await fetch(`${url3}/api/v1/files/`, { method: 'POST', headers: auth3, body: fd3 });
            const file3 = await up3.json().catch(() => ({}));
            let upload = up3.ok ? 'pending' : `refused (HTTP ${up3.status})`;
            for (let i = 0; up3.ok && file3.id && i < 120; i++) {
                const st = await (await fetch(`${url3}/api/v1/files/${file3.id}/process/status`, { headers: auth3 })).json().catch(() => ({}));
                if (st.status === 'completed' || st.status === 'failed') { upload = st.status; break; }
                await sleep(1000);
            }
            const models3 = await (await fetch(`${url3}/api/models`, { headers: auth3 })).json();
            const ask3 = await fetch(`${url3}/api/chat/completions`, { method: 'POST', headers: { ...auth3, 'content-type': 'application/json' },
                body: JSON.stringify({ model: (models3.data || models3 || [])[0].id, stream: false, messages: [{ role: 'user', content: 'Answer with one English word: what colour is grass?' }] }) });
            const j3 = await ask3.json().catch(() => ({}));
            const chat3 = j3.choices ? String(j3.choices[0].message.content).trim().slice(0, 80) : `HTTP ${ask3.status}`;
            let marker3 = null;
            try { marker3 = JSON.parse(fs.readFileSync(path.join(owuiData, 'lol-embedding.json'), 'utf8')).contract; } catch { /* none */ }
            result.i4 = { chosen: chosen3 === snap3.id, notice: String(s3.notice || '').slice(0, 90), upload, chat: chat3, marker: marker3, miniLmWritten: newestWrite(MINILM) >= t0 };
            if (!result.i4.chosen) result.errors.push(`I4: choosing the farm without document search answered ${chosen3}`);
            if (!/does not index documents/.test(String(s3.notice || ''))) result.errors.push(`I4: no notice that this farm does not index documents: ${JSON.stringify(s3.notice)}`);
            if (upload === 'completed') result.errors.push('I4: a document was indexed on a farm without document search (another model in the folder)');
            if (!/green/i.test(chat3)) result.errors.push(`I4: the chat: ${chat3}`);
            if (marker3 !== result.owuiEmbedding) result.errors.push(`I4: the folder's marker changed: ${marker3}`);
            if (result.i4.miniLmWritten) result.errors.push('I4: something was written under MiniLM\'s folder');
            log(`I4: farm without document search chosen; ready with the notice "${result.i4.notice}…"; an upload ${upload}; chat "${chat3}"`);
        }

        // A28 step 7: a database a migration left half-built (the class's laptops, 2026-11-17) and the repair button.
        // The client stopped; Open WebUI's database copied where the repair looks for the copy taken before this
        // version (webui.db.before-owui-<v>), then set back past the newest migration that makes a table, a column or an
        // index: the next start runs it again and fails on what it already made ("already exists", "duplicate column
        // name": MIGRATION_BROKEN), until "keeps exiting" offers the
        // repair. Its click (window.lol.repairOwuiDb) moves the broken files to broken-<time>/ and puts the copy back.
        if (!KEEP && !result.errors.length) {
            cdp.close();
            await stopClients(kids);
            const v = fs.readFileSync(path.join(SIDECAR, 'OPENWEBUI_VERSION'), 'utf8').trim();
            fs.writeFileSync(path.join(root, 'break-db.py'), BREAK_DB);
            const broke = execFileSync(path.join(SIDECAR, 'python', 'python.exe'), ['-I', path.join(root, 'break-db.py'),
                path.join(owuiData, 'webui.db'), path.join(owuiData, `webui.db.before-owui-${v}`),
                path.join(SIDECAR, 'python', 'Lib', 'site-packages', 'open_webui', 'migrations', 'versions')]).toString().trim();
            const again = spawn(EXE, [`--user-data-dir=${ud}`, `--remote-debugging-port=${CDP}`, ...DRAWN], { env, cwd: work, stdio: 'ignore', windowsHide: true, detached: KEEP });
            if (KEEP) again.unref();   // --keep: this one too must outlive the script (2026-12-21: the client a passed check left died with it)
            kids.push(again);
            again.on('error', onSpawnError);
            relaunched = again.pid;
            const t1 = Date.now();
            cdp = await connect({ port: CDP, match: /renderer[\\/]index\.html/, timeoutMs: 60000 });
            const broken = await until('Open WebUI keeps exiting, the repair offered', `window.lol.getSidecarState().then((s) => (s && s.status === 'error' && s.repairable ? s.message : null))`, 300000);
            const repaired = await ev('window.lol.repairOwuiDb()');
            await until('Open WebUI ready after the repair', `window.lol.getSidecarState().then((s) => (s && s.status === 'ready' ? s.status : null))`, 240000);
            const moved = fs.readdirSync(owuiData).filter((n) => n.startsWith('broken-'));
            result.repair = { migrationsBack: broke, error: broken, repaired, moved, readyAfterS: Number(((Date.now() - t1) / 1000).toFixed(1)) };
            if (!repaired || !repaired.ok || !/repaired/.test(repaired.message || '')) result.errors.push(`A28 repair: ${JSON.stringify(repaired)}`);
            if (moved.length !== 1 || !fs.existsSync(path.join(owuiData, moved[0], 'webui.db'))) result.errors.push(`A28 repair: no broken-… folder holding the database (${JSON.stringify(moved)})`);
            log(`A28 repair: ${broke}; "${broken}"; repaired: "${repaired && repaired.message}"; ready again ${result.repair.readyAfterS} s after the start`);
        }
    } catch (e) {
        result.errors.push(String(e && e.message ? e.message : e));
    } finally {
        if (cdp) { try { cdp.close(); } catch { /* closed */ } }
        if (hostile) hostile.srv.close();
        if (!KEEP) {
            // The client and everything it started (Open WebUI, its tools), by its own process tree; then the junction
            // unlinked BEFORE the profile goes, so the released sidecar it points to is never touched.
            await stopClients(kids);   // the reopened client too, also when the quit step failed half-way
            if (fs.existsSync(junction)) { try { fs.rmdirSync(junction); } catch (e) { result.errors.push(`junction not removed: ${e.message}`); } }
            if (!fs.existsSync(path.join(SIDECAR, 'launcher.py'))) result.errors.push('THE RELEASED SIDECAR LOST ITS FILES');
            if (!fs.existsSync(junction)) { try { fs.rmSync(root, { recursive: true, force: true }); } catch { /* a file still held */ } }
        } else {
            log(`--keep: the client runs (pid ${relaunched || (child && child.pid)}), CDP ${CDP}, profile ${ud}`);
        }
    }
    console.log(JSON.stringify(result, null, 1));
    if (result.errors.length) console.log(`[release-check] FAILED: ${result.errors.join(' | ')}\n--- the client's output (end) ---\n${out.slice(-2000)}`);
    else console.log('[release-check] passed');
    return result.errors.length ? 1 : 0;
}

main().then((c) => process.exit(c), (e) => { console.error(`[release-check] ABORT: ${e.message}`); process.exit(1); });
