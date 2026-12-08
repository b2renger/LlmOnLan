// Nothing stays on the farm (HUMAN_TESTS archive I3 ★, I7 and K12 ★, the farm side; TEST_AUTOMATION_PLAN step 2). Opt-in,
// a few minutes, about 1 GB of GPU memory (document search):
//
//   LOL_REAL=1 [LOL_SCRATCH=<folder>] node test/nothing-kept.real.js
//
// A real `lol up` from a scratch folder (its own ports, beacon off, never production's vLLM root): the real seat gate
// and LiteLLM, the real reader (farm/.extract), document search (EmbeddingGemma 2 on the pinned llama-server, from
// farm/.models) and Classify (farm/.classify), with test/fake-ollama.js as the engine and as the reader's vision model.
// A made-up word, made at run time, held in memory and never printed or written by this script, goes through each:
// two chats through the gate, the reader (a text file, a text-layer PDF, a scanned PDF, a picture, a .docx whose file
// name carries the word, and a scanned PDF the client leaves half-way), document search's vectors, Classify, and ten
// uploads and ten searches at once (I7). Each upload must leave the reader's work folder empty while the farm still
// runs (its start and stop empty it too, which would hide a leak). Then every file written since the start under the
// scratch folder, this farm folder, the temp folder, %APPDATA%, %LOCALAPPDATA% and ~/.cache, ~/.config, ~/.local is
// searched for the word (UTF-8, UTF-16, upper case), while the farm runs and again after `lol down`. Two planted copies
// (one UTF-8, one UTF-16) prove the search finds what is there: each search must return exactly those two files.
// The inputs carry the word as bytes a search can find even in a kept copy: uncompressed PDFs with it in their title,
// a stored (not deflated) .docx, a PNG with it in a text chunk.
// K12: a scanned document cut by the reader turned off from the panel, then by the farm stopped: no `lolocr_*` left;
// and, when SearXNG is installed in this checkout (farm/.searxng), twenty web searches holding the word, through the
// farm's SearXNG: they go out to the public engines it asks (the owner's yes, 2026-12-07), and the word stays out of
// the farm's log and every file. Not covered: speech to text (audio), the engine's own log (a fake here).
// On the Farm app's Node: ELECTRON_RUN_AS_NODE=1 ../farm-app/node_modules/electron/dist/electron.exe test/nothing-kept.real.js

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, execFileSync } = require('child_process');
const { killTree, RUNTIME_FILE } = require('../src/proc');
const { startFakeOllama } = require('./fake-ollama');
const WEB = require('../src/searxng').installed();   // K12's searches run only where SearXNG is installed

if (process.env.LOL_REAL !== '1') { console.log('skipped: set LOL_REAL=1 to run it (a real farm from a scratch folder, a few minutes)'); process.exit(0); }

// Long names everywhere: a short name (ATELIE~1) and its long one are one folder, and the search compares paths.
const real = (p) => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };
const FARM = real(path.join(__dirname, '..'));
const LOL = path.join(FARM, 'bin', 'lol.js');
const WORK = path.join(FARM, '.extract', 'work');
const PY = path.join(FARM, '.extract', 'venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
// Outside the web's blocked ports, the live farm's, the lifecycle test's and the harness's, and below WSL's reserved block.
const PORTS = { gate: 4320, litellm: 4321, ollama: 4322, panel: 4329, ocr: 8920, classify: 8923, embed: 8924, llamacpp: 8925, vllm: 8926, searxng: 8927 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t0 = Date.now();
const TOKEN = crypto.randomBytes(16).toString('hex');   // the panel's, for K12's switch

// The word: lower-case letters only (JSON and URL escaping leave it as it is), never printed, never written but planted.
const WORD = `zq${crypto.randomBytes(9).toString('hex').replace(/[0-9]/g, (d) => 'ghijklmnop'[d])}`;
const safe = (s) => String(s == null ? '' : s).split(WORD).join('<the word>').slice(0, 300);

let pass = 0; let fail = 0;
const unproven = [];   // what a run could not prove, named in its last line (a check the internet decides)
const check = (name, ok, detail = '') => {
    if (ok) { pass++; console.log(`  PASS ${name}`); } else { fail++; console.log(`  FAIL ${name}${detail ? `\n       ${safe(detail)}` : ''}`); }
    return ok;
};

// ---- the search ----------------------------------------------------------------------------------------------------
const NEEDLES = [Buffer.from(WORD, 'utf8'), Buffer.from(WORD, 'utf16le'), Buffer.from(WORD.toUpperCase(), 'utf8')];
const OVERLAP = Math.max(...NEEDLES.map((n) => n.length));
const BIG = 1024 * 1024 * 1024;   // ponytail: a file over 1 GB is named, not read; none of the farm's own may be one
function hasWord(file, size) {
    const fd = fs.openSync(file, 'r');
    try {
        const buf = Buffer.alloc(Math.min(size, 16 * 1024 * 1024) + OVERLAP);
        let pos = 0; let carry = 0;
        while (pos < size) {
            const n = fs.readSync(fd, buf, carry, buf.length - carry, pos);
            if (n <= 0) break;
            const view = buf.subarray(0, carry + n);
            if (NEEDLES.some((needle) => view.indexOf(needle) >= 0)) return true;
            carry = Math.min(OVERLAP, view.length);
            view.copy(buf, 0, view.length - carry);
            pos += n;
        }
        return false;
    } finally { fs.closeSync(fd); }
}
const inside = (p, root) => { const r = path.relative(root, p); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
// Every file under each root written since `since` (all of `always`'s), searched; symbolic links and junctions skipped.
function search(roots, always, since) {
    roots = roots.filter((r) => r && fs.existsSync(r)).map(real);
    roots = roots.filter((r, i) => !roots.some((o, j) => j !== i && inside(r, o) && (r !== o || j < i)));
    const found = []; const unreadable = []; const big = []; let files = 0;
    for (const root of roots) {
        const stack = [root];
        while (stack.length) {
            const dir = stack.pop();
            let ents;
            try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
            for (const e of ents) {
                const p = path.join(dir, e.name);
                if (e.isSymbolicLink()) continue;
                if (e.isDirectory()) { stack.push(p); continue; }
                if (!e.isFile()) continue;
                let st;
                try { st = fs.statSync(p); } catch { continue; }
                if (!inside(p, always) && Math.max(st.mtimeMs, st.birthtimeMs) < since) continue;
                files++;
                if (st.size > BIG) { big.push(p); continue; }
                try { if (st.size > 0 && hasWord(p, st.size)) found.push(p); } catch (err) { unreadable.push(`${p} (${err.code || err.message})`); }
            }
        }
    }
    return { roots, found: found.sort(), unreadable, big, files };
}
const ROOTS = () => [scratch, FARM, real(os.tmpdir()), process.env.APPDATA, process.env.LOCALAPPDATA,
    ...['.cache', '.config', '.local'].map((d) => path.join(os.homedir(), d))];
let planted = [];
function plant() {
    const a = path.join(scratch, 'planted', 'control-utf8.txt');
    fs.mkdirSync(path.dirname(a), { recursive: true });
    fs.writeFileSync(a, `a planted copy: ${WORD}\n`, 'utf8');
    const b = path.join(real(os.tmpdir()), `lol-nothing-kept-control-${process.pid}.log`);
    fs.writeFileSync(b, `a planted copy: ${WORD}\r\n`, 'utf16le');
    planted = [a, b].map(real).sort();
}
function judge(label, r) {
    const ours = (p) => inside(p, scratch) || inside(p, FARM);
    console.log(`  (${label}: ${r.files} files written since the start, in ${r.roots.length} folders)`);
    check(`${label}: the search finds both planted copies`, planted.every((p) => r.found.includes(p)), `found ${r.found.length}`);
    const leaks = r.found.filter((p) => !planted.includes(p));
    check(`${label}: the word is in no other file`, leaks.length === 0, leaks.join('\n       '));
    check(`${label}: every file of the farm's was read`, !r.unreadable.some(ours) && !r.big.some(ours), [...r.unreadable, ...r.big].filter(ours).join('\n       '));
    // Named, never only counted: SearXNG's cache hid twice as "2 held open" (2026-12-07). Another program's file held
    // open is not this farm's; a file of a farm's service in the shared temp folder is a finding.
    if (r.unreadable.length || r.big.length) {
        console.log(`  (not read, outside the farm: ${r.unreadable.length} held open, ${r.big.length} over 1 GB)`);
        for (const p of [...r.unreadable, ...r.big]) console.log(`       ${p}`);
    }
}

// ---- the farm ------------------------------------------------------------------------------------------------------
const scratch = real(fs.mkdtempSync(path.join(process.env.LOL_SCRATCH || os.tmpdir(), 'lol-nothing-kept-')));
const farmLog = path.join(scratch, 'farm.log');
let farm = null;
// `lol` runs on this script's own runtime: run it as `ELECTRON_RUN_AS_NODE=1 <the Farm app's electron> test/…` and the
// farm runs on Electron's Node, as the Farm app runs it (the variable is inherited).
function up() {
    farm = spawn(process.execPath, [LOL, 'up', '--no-pick'], { cwd: scratch, env: process.env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    const tap = (d) => fs.appendFileSync(farmLog, d);
    farm.stdout.on('data', tap); farm.stderr.on('data', tap);
}
async function down() {
    // Every number the run recorded, read before `lol down` clears the file: each must be gone after it. `lol down` kills a
    // recorded number only while its command line says it is this farm's program (proc.js ownRuntime, review n° 30): a
    // rule too strict would leave the farm's services running, and this is where it would show.
    let recorded = [];
    try {
        const rt = JSON.parse(fs.readFileSync(path.join(FARM, '.lol-runtime.json'), 'utf8'));
        recorded = [...Object.keys(rt).filter((k) => /Pid$/.test(k)).map((k) => rt[k]), ...(rt.ollamaPids || [])].filter((p) => Number.isInteger(p) && p > 0);
    } catch { /* no record: the check below says so */ }
    try { execFileSync(process.execPath, [LOL, 'down'], { cwd: scratch, env: process.env, timeout: 240000, windowsHide: true, stdio: 'ignore' }); } catch { /* checked below */ }
    const gone = await new Promise((r) => { if (farm.exitCode !== null) return r(true); farm.once('exit', () => r(true)); setTimeout(() => r(false), 60000).unref(); });
    if (!gone) { check('`lol up` exits after `lol down`', false, `pid ${farm.pid}: killed`); await killTree(farm.pid); }
    const alive = (p) => { try { process.kill(p, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
    await waitFor(async () => !recorded.some(alive), 15000, 'the recorded processes to end').catch(() => null);
    check(`\`lol down\` ends every process the run recorded (${recorded.length})`, recorded.length > 0 && !recorded.some(alive), `still running: ${recorded.filter(alive).join(', ')}`);
}
const self = async () => { try { return await (await fetch(`http://127.0.0.1:${PORTS.panel}/lol/self`)).json(); } catch { return null; } };
async function waitFor(fn, ms, what) {
    const end = Date.now() + ms;
    for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) throw new Error(`timed out after ${ms / 1000} s waiting for ${what}`); await sleep(1000); }
}
const workLeft = () => { try { return fs.readdirSync(WORK).filter((n) => n.startsWith('lolocr_')); } catch { return []; } };
const workEmpty = (ms = 10000) => waitFor(async () => workLeft().length === 0, ms, 'the reader\'s work folder to empty').then(() => true, () => false);

// The inputs, made by the reader's own Python in memory: the word goes in on stdin and the files come out on stdout.
function inputs() {
    const code = String.raw`
import sys, io, json, base64, zipfile, struct, zlib
import pymupdf
from docx import Document
w = sys.stdin.read().strip()
out = {}
def raw(d): return d.tobytes(garbage=0, deflate=False, use_objstms=0)
d = pymupdf.open(); p = d.new_page()
p.insert_text((72, 100), "The " + w + " report.", fontsize=14)
p.insert_text((72, 130), w + " is a made-up word for a privacy test.", fontsize=12)
d.set_metadata({"title": w + " notes"})
out["text.pdf"] = raw(d)
def scanned(n):
    s = pymupdf.open()
    for i in range(n):
        src = pymupdf.open(); sp = src.new_page(); sp.insert_text((72, 120), w + " page " + str(i + 1), fontsize=28)
        pix = sp.get_pixmap(dpi=100)
        pg = s.new_page(); pg.insert_image(pg.rect, pixmap=pix)
    s.set_metadata({"title": w + " scan"})
    return raw(s)
out["scanned.pdf"] = scanned(2)
out["long-scan.pdf"] = scanned(4)
src = pymupdf.open(); sp = src.new_page(width=400, height=120); sp.insert_text((20, 70), w, fontsize=32)
png = sp.get_pixmap(dpi=100).tobytes("png")
data = b"Comment\x00" + w.encode()
chunk = struct.pack(">I", len(data)) + b"tEXt" + data + struct.pack(">I", zlib.crc32(b"tEXt" + data) & 0xffffffff)
out["picture.png"] = png[:33] + chunk + png[33:]
doc = Document(); doc.add_paragraph("Minutes: " + w + " was discussed.")
b = io.BytesIO(); doc.save(b)
zin = zipfile.ZipFile(io.BytesIO(b.getvalue())); b2 = io.BytesIO()
with zipfile.ZipFile(b2, "w", zipfile.ZIP_STORED) as zout:
    for it in zin.infolist(): zout.writestr(it.filename, zin.read(it.filename), compress_type=zipfile.ZIP_STORED)
out["minutes.docx"] = b2.getvalue()
out["notes.txt"] = ("Notes about " + w + ".\n").encode()
sys.stdout.write(json.dumps({k: base64.b64encode(v).decode() for k, v in out.items()}))
`;
    const res = execFileSync(PY, ['-I', '-c', code], { input: WORD, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, windowsHide: true });
    return Object.fromEntries(Object.entries(JSON.parse(res)).map(([k, v]) => [k, Buffer.from(v, 'base64')]));
}
const MIME = { pdf: 'application/pdf', png: 'image/png', txt: 'text/plain', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
const put = (snap, name, body, { key, signal } = {}) => fetch(`${snap.extract.url}/process`, {
    method: 'PUT', body, signal,
    headers: { authorization: `Bearer ${key || snap.extract.key}`, 'content-type': MIME[name.split('.').pop()], 'x-filename': encodeURIComponent(name) },
});
const embed = (snap, input) => fetch(`${snap.embed.url}/v1/embeddings`, {
    method: 'POST', headers: { authorization: `Bearer ${snap.embed.key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: snap.embed.model, input }),
});

let images = () => 0;
async function main() {
    console.log(`nothing-kept: a farm from ${scratch}`);
    if (fs.existsSync(RUNTIME_FILE)) throw new Error(`${RUNTIME_FILE} exists (a farm from this folder runs, or one died): move it aside first`);
    for (const port of [PORTS.gate, PORTS.panel]) {
        if (await fetch(`http://127.0.0.1:${port}/`).then(() => true, () => false)) throw new Error(`something already answers on port ${port}`);
    }
    if (!fs.existsSync(PY)) throw new Error(`no reader installed here (${PY}): run \`lol install\` with ocr on first`);
    const files = inputs();
    const ollama = await startFakeOllama(PORTS.ollama);
    fs.writeFileSync(path.join(scratch, 'lol.config.json'), JSON.stringify({
        name: 'Nothing-kept test farm',
        beacon: { enabled: false, httpPort: PORTS.panel },
        proxy: { host: '127.0.0.1', port: PORTS.gate, internalPort: PORTS.litellm },
        models: [{ id: 'fake-ollama:1b', default: true }],
        preinstall: [],
        ollama: { hosts: [`http://127.0.0.1:${PORTS.ollama}`], contextLength: 8192 },
        llamacpp: { enabled: false, port: PORTS.llamacpp },
        vllm: { enabled: false, root: '~/lol-vllm-nothing-kept-none', port: PORTS.vllm },
        websearch: { enabled: WEB, port: PORTS.searxng }, tts: { enabled: false }, stt: { enabled: false }, bus: { enabled: false },
        ocr: { enabled: true, port: PORTS.ocr, model: 'fake-ollama:1b' },
        classify: { enabled: true, port: PORTS.classify },
        embed: { enabled: true, port: PORTS.embed },
        admin: { token: TOKEN },
    }, null, 2));
    up();
    try {
        const snap = await waitFor(async () => { const s = await self(); return s && s.extract && s.extract.key && s.classify && s.embed && (!WEB || s.searxngUrl) ? s : null; },
            420000, `the farm with its reader, Classify, document search${WEB ? ' and web search' : ''}`);
        console.log(`  ready in ${((Date.now() - t0) / 1000).toFixed(0)} s: ${snap.backend.engine} serving ${snap.backend.model}`);
        const model = snap.backend.alias || 'fake-ollama:1b';

        // Two chats through the gate (one streamed).
        for (const stream of [false, true]) {
            const r = await fetch(`http://127.0.0.1:${PORTS.gate}/v1/chat/completions`, {
                method: 'POST', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ model, stream, messages: [{ role: 'user', content: `Please remember ${WORD} for the meeting.` }] }),
            });
            const text = await r.text();
            check(`a chat through the gate${stream ? ', streamed' : ''}: answered`, r.status === 200 && /fake ollama reply/.test(text), `${r.status} ${text}`);
        }

        // The reader, one document of each kind; the work folder empty after each.
        images = () => ollama.requests.filter((l) => l === 'POST /api/generate images').length;
        for (const [name, kind] of [['notes.txt', 'text'], ['text.pdf', 'text'], ['minutes.docx', 'text'], ['scanned.pdf', 'vision'], ['picture.png', 'vision']]) {
            const before = images();
            const sent = name === 'minutes.docx' ? `${WORD}-minutes.docx` : name;
            const r = await put(snap, sent, files[name]);
            const text = await r.text();
            const read = kind === 'text' ? text.includes(WORD) : /fake page text/.test(text) && images() > before;
            check(`the reader: ${name}${name === 'minutes.docx' ? ' (the word in its file name)' : ''} read ${kind === 'text' ? 'from its text' : 'by the vision model'}`, r.status === 200 && read, `${r.status} ${text}`);
            check(`…and its work folder is empty again, the farm still running`, await workEmpty(), workLeft().join(', '));
        }
        const wrong = await put(snap, 'notes.txt', files['notes.txt'], { key: 'not-the-key' });
        check('the reader refuses a wrong key (401)', wrong.status === 401, String(wrong.status));

        // A client that leaves half-way through a scanned document.
        ollama.knobs.generateMs = 4000;
        const before = images();
        const ac = new AbortController();
        const pending = put(snap, 'long-scan.pdf', files['long-scan.pdf'], { signal: ac.signal }).catch(() => null);
        await waitFor(async () => images() > before, 60000, 'the reader to send the first page');
        check('a scanned document the client leaves: its pages are in the work folder while it reads', workLeft().length > 0, 'nothing in the work folder');
        ac.abort();
        await pending;
        check('…the client gone, the work folder empties, the farm still running', await workEmpty(30000), workLeft().join(', '));
        await waitFor(async () => /the client left/.test(fs.readFileSync(farmLog, 'utf8')), 30000, 'the reader to see the client leave').catch(() => null);
        check('…and the reader stopped before the end, as it says', /the client left; stopped after \d+ of 4/.test(fs.readFileSync(farmLog, 'utf8')), 'no "the client left" line');
        ollama.knobs.generateMs = 0;

        // Document search's vectors, for a document's piece and a search.
        const e = await embed(snap, [`title: none | text: ${WORD} was discussed at length.`, `task: search result | query: what is ${WORD}?`]);
        const ej = await e.json().catch(() => ({}));
        check('document search: vectors for a piece and a search', e.status === 200 && ej.data && ej.data.length === 2 && ej.data[0].embedding.length === snap.embed.dims, `${e.status} ${JSON.stringify(ej).slice(0, 200)}`);

        // Classify (it may warm up first).
        let c; let cj;
        await waitFor(async () => {
            c = await fetch(`${snap.classify.url}/classify`, {
                method: 'POST', headers: { authorization: `Bearer ${snap.classify.key}`, 'content-type': 'application/json' },
                body: JSON.stringify({ items: [`${WORD} wins the cup final`, `A new ${WORD} vaccine is tested`], question: { instructions: 'What is each headline about?', options: ['sport', 'science'] } }),
            });
            return c.status !== 503;
        }, 240000, 'Classify to warm up');
        cj = await c.json().catch(() => ({}));
        check('Classify: both headlines answered', c.status === 200, `${c.status} ${JSON.stringify(cj).slice(0, 200)}`);

        // K12, step 3: twenty web searches holding the word, four at a time, as Open WebUI asks SearXNG.
        if (!WEB) console.log("  K12's web searches: skipped, SearXNG is not installed in this checkout");
        else {
            const topics = ['meeting', 'garden', 'river', 'lesson'];
            const rs = [];
            for (let i = 0; i < 20; i += 4) {
                rs.push(...await Promise.all(topics.map((t) => fetch(`${snap.searxngUrl}/search?q=${WORD}+${t}&format=json`)
                    .then(async (r) => ({ t, status: r.status, json: await r.json().catch(() => null) }), (err) => ({ t, status: 0, json: String(err) })))));
            }
            // SearXNG answers 200 with its query even when every engine fails: the engines are the internet's, not ours.
            check("K12: twenty web searches holding the word, through the farm's SearXNG: each answered with its query",
                rs.every((r) => r.status === 200 && r.json && r.json.query === `${WORD} ${r.t}`), rs.map((r) => r.status).join(' '));
            const engines = rs.reduce((n, r) => n + ((r.json && r.json.results) || []).length, 0);
            console.log(`  (the engines returned ${engines} results in all; ${(rs[0].json && rs[0].json.unresponsive_engines || []).length} engines did not answer the first)`);
            // The check below means something only if the path that wrote the query to disk ran: DuckDuckGo web's answer
            // (duckduckgo_web.py stores its next-page link, with the query, in the engines' cache). Every engine down
            // still answers 200 with the query, so the checks above alone pass on a network that reaches no engine.
            // DuckDuckGo refuses this network some nights (HTTP 202 to its first request, 2026-12-08 02:25): then the checks
            // below are not a proof for its path, and the run says so in its last line rather than failing on the internet.
            const ddg = rs.filter((r) => ((r.json && r.json.results) || []).some((x) => (x.engines || [x.engine]).includes('duckduckgo web'))).length;
            if (ddg > 0) check(`…DuckDuckGo web answered ${ddg} of ${rs.length} (the path that kept searches on disk ran)`, true);
            else unproven.push('DuckDuckGo web answered none of the twenty searches: its path, the one that kept searches on disk, did not run');
            await sleep(1000);   // the last line SearXNG wrote, held for its stream to go quiet (log.js childPrefix)
            const searxLines = fs.readFileSync(farmLog, 'utf8').split(/\r?\n/).filter((l) => l.includes('[searxng]'));
            check("…the word is not in the farm's log", !fs.readFileSync(farmLog, 'utf8').includes(WORD));
            // SearXNG's caches are in memory (src/pysvc/searxng_hook): its temp folder, the farm's own, holds no cache file.
            const sxTmp = require('../src/searxng').TMP;
            const sxFiles = fs.existsSync(sxTmp) ? fs.readdirSync(sxTmp) : [];
            check("…and SearXNG's temp folder holds no file (its caches are in memory)", sxFiles.length === 0, sxFiles.join(', '));
            // Mojeek, Bing and DuckDuckGo put it in `q=`, Swisscows in `query=` (the farm's own probe asks "searxng").
            const asked = /https?:\/\/\S*[?&](q|query)=/;
            check("…nor an engine's address with a query in it", !searxLines.some((l) => asked.test(l)), searxLines.filter((l) => asked.test(l)).length + ' lines');
        }

        // I7: ten uploads and ten searches at once.
        const logLines = () => fs.readFileSync(farmLog, 'utf8').split('\n');
        const l0 = logLines().length; const b0 = Date.now();
        const timed = (p) => p.then(async (r) => ({ status: r.status, ms: Date.now() - b0, body: await r.text() }), (err) => ({ status: 0, ms: Date.now() - b0, body: String(err) }));
        const burst = await Promise.all([
            ...Array.from({ length: 10 }, () => timed(put(snap, 'text.pdf', files['text.pdf']))),
            ...Array.from({ length: 10 }, (_, i) => timed(embed(snap, Array.from({ length: 8 }, (__, k) => `title: none | text: piece ${k} of document ${i}: ${WORD}.`)))),
        ]);
        const ups = burst.slice(0, 10); const searches = burst.slice(10);
        check('ten uploads at once: each read', ups.every((r) => r.status === 200 && r.body.includes(WORD)), ups.map((r) => r.status).join(' '));
        check('ten documents\' pieces at once: each turned into vectors', searches.every((r) => r.status === 200), searches.map((r) => r.status).join(' '));
        await sleep(1000);   // a last line the farm holds for its stream to go quiet (log.js childPrefix)
        const meanwhile = logLines().slice(l0 - 1);
        const of = (tag) => meanwhile.filter((l) => l.includes(`[${tag}]`)).length;
        console.log(`  (I7: uploads answered in ${Math.max(...ups.map((r) => r.ms))} ms at most, the vectors in ${Math.max(...searches.map((r) => r.ms))} ms; ${meanwhile.length} log lines meanwhile: ${of('extract')} the reader's, ${of('embed')} document search's)`);
        // I7's own words: "farm.log has no line per piece of text". The reader writes two per document (its request,
        // and what it read without the text); document search none per piece (80 here; 82 lines before 2026-12-07).
        check('…the reader: at most two log lines per upload', of('extract') <= 2 * 10 + 2, `${of('extract')} lines`);
        check('…document search: no log line per piece of text (80 pieces)', of('embed') < 10, `${of('embed')} lines`);
        check('…the work folder empty again', await workEmpty(), workLeft().join(', '));

        // K12: the reader turned off from the panel in the middle of a scanned document. Its process is stopped (its own
        // cleanup never runs): the farm empties the work folder itself (registry.js afterStop). Then on again.
        const admin = (route) => fetch(`http://127.0.0.1:${PORTS.panel}/lol/admin/${route}`, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}`, 'content-type': 'application/json' }, body: '{}' });
        ollama.knobs.generateMs = 4000;
        let mark = images();
        const cut = put(snap, 'long-scan.pdf', files['long-scan.pdf']).then((r) => r.status, () => 'cut');
        await waitFor(async () => images() > mark, 60000, 'the reader to send a page');
        check('K12: a scanned document being read when the reader is turned off: its pages in the work folder', workLeft().length > 0);
        const off = await admin('plugin/ocr/disable');
        await waitFor(async () => { const s = await self(); return s && !s.extract; }, 60000, 'the reader to be off');
        await cut;
        check('…turned off from the panel, the work folder is empty (the farm emptied it)', off.ok && await workEmpty(5000), `${off.status} ${workLeft().join(', ')}`);
        ollama.knobs.generateMs = 0;
        await admin('plugin/ocr/enable');
        const again = await waitFor(async () => { const s = await self(); return s && s.extract && s.extract.key ? s : null; }, 120000, 'the reader to be on again');
        check('…turned on again, it reads', (await (await put(again, 'notes.txt', files['notes.txt'])).text()).includes(WORD));
        snap.extract = again.extract;

        await sleep(3000);
        plant();
        judge('while the farm runs', search(ROOTS(), scratch, t0 - 5000));

        // K12: the farm stopped in the middle of a scanned document (`lol down` below): nothing of it stays.
        ollama.knobs.generateMs = 4000;
        mark = images();
        put(snap, 'long-scan.pdf', files['long-scan.pdf']).catch(() => null);
        await waitFor(async () => images() > mark, 60000, 'the reader to send a page');
        check('K12: a scanned document being read when the farm stops: its pages in the work folder', workLeft().length > 0);
    } finally {
        await down();
        await ollama.close();
    }
    const tempLeft = fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('lolocr_'));
    check('…the farm stopped: no `lolocr_*` in the work folder nor in the temp folder', workLeft().length === 0 && tempLeft.length === 0, [...workLeft(), ...tempLeft].join(', '));
    judge('after `lol down`', search(ROOTS(), scratch, t0 - 5000));
    for (const p of planted) fs.rmSync(p, { force: true });
}

main().catch((err) => { fail++; console.log(`  FAIL ${safe(err.message)}`); }).finally(() => {
    for (const p of planted) fs.rmSync(p, { force: true });
    console.log(`\nnothing-kept: ${pass} passed, ${fail} failed, ${unproven.length} not proven (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    for (const u of unproven) console.log(`  NOT PROVEN: ${u}`);
    if (fail === 0) fs.rmSync(scratch, { recursive: true, force: true });
    else console.log(`  kept for a look: ${scratch}`);
    process.exitCode = fail ? 1 : 0;
});
