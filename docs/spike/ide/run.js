// The IDE's coding agent on real tasks, as LOL Vibe runs it: shell/build/main/studio.js createStudio (the profile
// patch, the project fence, the syntax check, dsh on its own Node), one prompt per task in a fresh project folder,
// then the task's check.js on what the agent left. Added for the Flint evaluation (docs/spike/RESULTS.md, 2026-10-23).
//
//   npm --prefix shell run build          # once: the runner uses the built studio.js
//   node docs/spike/ide/run.js <label> <farm /v1 URL> <context per person> <model id> <maxTokens> <task,task,...> [rep]
//
// The coding agent: <userData>/dsh-runtime (the installed client's "Install the coding agent"), or LOL_DSH_DIR (+
// LOL_DSH_NODE) as in dev. The farm password, if any: LOL_FARM_KEY. Projects and dsh's own files go to IDE_DATA
// (default <tmp>/lol-ide-<label>); one JSON line per task is appended to <IDE_DATA>/results.jsonl and printed.
// maxTokens: what LOL Vibe sends for the model (renderer/chat/projects/models.mjs: 8192 for a model it does not know).
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const S = require(path.join(ROOT, 'shell', 'build', 'main', 'studio.js'));
const TASKS = path.join(__dirname, 'tasks');
const THREE_LIB = path.join(ROOT, 'shell', 'assets', 'three-r187');
const SCULTA_LIB = path.join(ROOT, 'shell', 'assets', 'sculta-0.6.0');
const [, , label, endpoint, ctxArg, model, maxTokArg, taskArg, repArg] = process.argv;
if (!taskArg) { console.log('usage: node run.js <label> <farm /v1 URL> <context per person> <model id> <maxTokens> <task,...> [rep]'); process.exit(2); }
const rep = repArg || '1';
const dataDir = process.env.IDE_DATA || path.join(os.tmpdir(), `lol-ide-${label}`);
const root = path.join(dataDir, 'LOL Studio Projects');
fs.mkdirSync(root, { recursive: true });
const userData = process.platform === 'win32' ? path.join(process.env.APPDATA || '', 'LlmOnLan')
    : process.platform === 'darwin' ? path.join(os.homedir(), 'Library', 'Application Support', 'LlmOnLan') : path.join(os.homedir(), '.config', 'LlmOnLan');
const runtime = S.resolveRuntime(process.env, userData);
if (!runtime) { console.log('No coding agent: install it from the client, or set LOL_DSH_DIR.'); process.exit(2); }

// IDE_RUN=1: "Let the agent run its code" is on (VIBE_RUN_PLAN), its programs in the client's own closed window: an Electron
// of the client beside this Node, asked one program at a time.
const ELECTRON = process.env.IDE_ELECTRON || path.join(ROOT, 'shell', 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'electron');
let runProgram; let programsWindow = null; const ran = [];
if (process.env.IDE_RUN === '1') {
    const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
    programsWindow = spawn(ELECTRON, [path.join(__dirname, 'pictures', 'run-window.cjs'), path.join(dataDir, 'electron')], { env, stdio: ['ignore', 'ignore', 'ignore', 'ipc'], windowsHide: true });
    const waiting = new Map(); let n = 0; let up;
    const ready = new Promise((ok) => { up = ok; });
    programsWindow.on('message', (m) => { if (m.ready) up(); else { waiting.get(m.id)(m.r); waiting.delete(m.id); } });
    runProgram = async (q) => { await ready; const r = await new Promise((ok) => { waiting.set(++n, ok); programsWindow.send({ id: n, q }); }); ran.push({ argv: q.argv, ended: r.ended, code: r.code, out: r.out.slice(0, 1500), err: r.err.slice(0, 1500) }); return r; };
}

let onEmit = () => {};
const studio = S.createStudio({
    dataDir: () => dataDir,
    projectsRoot: () => root,
    farm: () => ({ endpoint, key: process.env.LOL_FARM_KEY || null, ctxPerSlot: Number(ctxArg), model }),
    runtime: () => runtime,
    emit: (m) => onEmit(m),
    // IDE_SKILLS: another bundled-skills folder, to measure a skill with and without it (LOLVIBE_SKILLS_PLAN step 1).
    // Seeding adds and replaces but never removes: give each arm its own IDE_DATA.
    seedSkills: process.env.IDE_SKILLS || path.join(ROOT, 'shell', 'assets', 'skills'),
    ...(runProgram ? { runProgram } : {}),
});

const rand = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0');
// A task's limit: 20 minutes; IDE_TIMEOUT_S shortens it (the check of stopAtLimit, LAB_TIER.md).
const LIMIT_MS = Number(process.env.IDE_TIMEOUT_S || 1200) * 1000;
const atLimit = () => new Promise((resolve) => setTimeout(() => resolve({ reason: 'harness-timeout' }), LIMIT_MS));
// A turn cut at the limit: stop it, then wait for ITS `done`. studio.ts emits it after the turn's commit, and the
// harness names no turn in its listener: left unawaited on a large project, it landed in the next task's listener and
// ended that task at once (2026-12-20: t40 "stopped" after 1.1 s with no step, right after t39's limit).
const stopAtLimit = async (done) => { await studio.stop(); await Promise.race([done, new Promise((r) => setTimeout(r, 60000))]); };

// VIBE_PAGE_ERRORS_PLAN: the client's own page check, in the client's own Electron (pictures/page-check.js loads
// shell/build/main/pageCheck.js), and the client's own note (projects/agent.mjs pageNote) for what the button sends.
function pageCheck(dir) {
    const env = { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE;
    const c = spawnSync(ELECTRON, [path.join(__dirname, 'pictures', 'page-check.js'), dir], { encoding: 'utf8', timeout: 60000, env });
    const line = String(c.stdout || '').split('\n').find((l) => l.startsWith('{"dir"'));
    try { return line ? JSON.parse(line) : null; } catch { return null; }
}
const pageNoteOf = process.env.IDE_FIX_ONCE === '1'
    ? import(require('url').pathToFileURL(path.join(ROOT, 'shell', 'renderer', 'chat', 'projects', 'agent.mjs')).href).then((m) => m.pageNote)
    : null;

// IDE_LOOK=1 (LOL_MOTION_PLAN, question 5): after its first turn a film is looked at as LOL Motion does it, with the client's own
// words and rules (projects/film.mjs): its sheet, the same model's faults, one message to the agent, twice at most. The film is
// kept as it was at each stage in <IDE_DATA>/stages/<id>-<n>, so "without" and "with" are the same film, before and after.
// The model thinks before it answers, as in the client; IDE_LOOK_DIRECT=1: it does not.
function sheetOf(dir, name, ids) {
    const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE; const out = path.join(dataDir, 'sheets');
    const c = spawnSync(ELECTRON, [path.join(__dirname, 'pictures', 'film-sheet.js'), out, `${dir}=${name}#${ids.join(',')}`], { encoding: 'utf8', timeout: 180000, env });
    const line = String(c.stdout || '').split('\n').find((l) => l.startsWith('{"dir"'));
    const row = line ? JSON.parse(line) : null; if (!row || row.none) return null;
    return { ...row, images: row.cells.map((_, i) => fs.readFileSync(path.join(out, `${name}-${i + 1}.jpg`)).toString('base64')) };
}
async function lookAt(F, film, cells, images) {
    const content = [{ type: 'text', text: F.askLook(film, cells) }, ...images.map((b) => ({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${b}` } }))];
    const r = await fetch(`${endpoint}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.LOL_FARM_KEY || 'none'}` }, signal: AbortSignal.timeout(600000), body: JSON.stringify({ model, messages: [{ role: 'user', content }], max_tokens: 16384, response_format: { type: 'json_schema', json_schema: { name: 'look', strict: true, schema: F.LOOK_SCHEMA } }, ...(process.env.IDE_LOOK_DIRECT === '1' ? { chat_template_kwargs: { enable_thinking: false } } : {}) }) });
    const j = await r.json(); try { return F.readLook(JSON.parse(j.choices[0].message.content), cells); } catch { return null; }
}
async function looks(dir, id, turn) {
    const F = await import(require('url').pathToFileURL(path.join(ROOT, 'shell', 'renderer', 'chat', 'projects', 'film.mjs')).href);
    const texts = () => new Map(fs.readdirSync(dir, { recursive: true }).map((f) => String(f).replace(/\\/g, '/')).filter((f) => f === 'film.json' || /^[^.].*\.(mjs|py)$/.test(f) && !f.startsWith('vendor/')).map((f) => [f, fs.readFileSync(path.join(dir, f), 'utf8')]));
    const rows = []; let ids = [];
    for (let n = 0; n <= F.LOOKS; n += 1) {
        copyDir(dir, path.join(dataDir, 'stages', `${id}-${n}`));
        const read = F.readFilm(fs.readFileSync(path.join(dir, 'film.json'), 'utf8')); const sheet = read.ok ? sheetOf(dir, `${id}-${n}`, ids) : null;
        if (!sheet) { rows.push({ n, none: true }); break; }
        if (n === F.LOOKS) { rows.push({ n, faults: sheet.faults }); break; }
        const t0 = Date.now(); const film = read.film; const cells = sheet.cells.flat(); const found = await lookAt(F, film, cells, sheet.images); const lookS = (Date.now() - t0) / 1000;
        const at = ids.length ? ids : film.shots.map((s) => s.id);
        const row = { n, lookS, found, faults: sheet.faults, turnS: 0 }; rows.push(row);
        if (!found || !found.length) break;
        const asked = at.filter((s) => found.some((f) => f.id === s)); const before = texts(); const t1 = Date.now();
        await turn(F.askMend(film, found)); row.turnS = (Date.now() - t1) / 1000;
        for (const f of F.guarded([...before.keys()], film, asked)) if (fs.readFileSync(path.join(dir, f), 'utf8') !== before.get(f)) { fs.writeFileSync(path.join(dir, f), before.get(f)); row.back = [...(row.back || []), f]; }
        const after = texts(); const files = [...after.keys()].filter((f) => after.get(f) !== before.get(f)); ids = F.drawnBy(film, files).filter((s) => asked.includes(s)); row.drawn = ids;
        if (!ids.length) break;
    }
    return rows;
}
// IDE_BLENDER=1 (LOL_MOTION_PLAN step 7): the 3D shots of a film's task are asked in Blender, and drawn after each turn by the client's own
// code (build/main/blenderShots.js) and rules (projects/film.mjs): one after the other, an error or what the check finds goes back to the model,
// MENDS times at most, then the shot is drawn as it is. IT USES THE GRAPHICS CARD; IDE_BLENDER=cpu: two threads of the processor, for a trial of a few small pictures.
const blender = process.env.IDE_BLENDER || '';
const inBlender = (text) => text.split('\n').filter((l) => !/three\.js/.test(l)).join('\n').replace(/in 3D \(the motion-3d skill\), in (shots\/[^/]+)\/shot\.mjs/g, 'in Blender (the motion-3d skill, its part on Blender), in $1/scene.py');
let blendTries = new Map(); const blendRows = [];
async function blends(dir, turn, only) {
    const load = (p) => import(require('url').pathToFileURL(path.join(ROOT, 'shell', ...p.split('/'))).href); const F = await load('renderer/chat/projects/film.mjs'); const { style } = await load('assets/agent-page/lol-styles.mjs');
    const { blenderShots } = require(path.join(ROOT, 'shell', 'build', 'main', 'blenderShots.js')); const { APPS, findApp } = require(path.join(ROOT, 'shell', 'build', 'main', 'appsDoor.js'));
    const maker = blenderShots({ on: () => true, find: () => findApp(APPS.find((a) => a.id === 'blender')), kit: path.join(ROOT, 'shell', 'assets', 'blender-shot'), cpu: blender === 'cpu' });
    const list = path.join(dir, 'film.json'); const read = () => F.readFilm(fs.readFileSync(list, 'utf8')).film; let ids = only || read().shots.map((s) => s.id);
    for (;;) {
        const wrong = [];
        for (const id of ids) {
            const film = read(); const s = film.shots.find((x) => x.id === id); if (!s) continue; const file = path.join(dir, F.sourceOf(s)); if (s.maker !== 'blender' || !fs.existsSync(file)) { blendRows.push({ id, none: true }); continue; }
            const n = blendTries.get(id) || 0; const kit = style(film.style, { palette: film.palette }); const t0 = Date.now(); let l;
            const ref = await maker.start({ what: 'film', prompt: fs.readFileSync(file, 'utf8'), from: null, film: blender === 'cpu' ? { width: 320, height: 180, seconds: 0.4 } : { width: film.width, height: film.height, seconds: s.seconds }, colours: Object.fromEntries(['a', 'b', 'c', 'd', 'ink', 'white', 'ground'].map((c) => [c, kit.hex(c)])), strict: n < F.MENDS });
            do { await new Promise((r) => setTimeout(r, 200)); l = await maker.look(ref); } while (l.state === 'running');
            blendRows.push({ id, n, state: l.state, code: l.code, why: l.why, s: (Date.now() - t0) / 1000 });
            if (l.state === 'made') { fs.writeFileSync(path.join(dir, 'shots', id, 'shot.mp4'), (await maker.take(ref)).bytes); fs.writeFileSync(list, F.filmText(F.setShot(read(), id, { file: 'shot.mp4', blender: { as: F.drawnAs(film, s) } }))); }
            else if (n < F.MENDS && ['E_FAULTS', 'E_PROGRAM'].includes(l.code)) wrong.push({ id, why: l.why });
            maker.over(ref);
        }
        if (!wrong.length) return;
        for (const w of wrong) blendTries.set(w.id, (blendTries.get(w.id) || 0) + 1);
        const t1 = Date.now(); await turn(F.askRepair(read(), wrong)); blendRows.push({ repair: wrong.map((w) => w.id), s: (Date.now() - t1) / 1000 }); ids = wrong.map((w) => w.id);
    }
}
function copyDir(a, b) { fs.cpSync(a, b, { recursive: true }); }

async function runTask(task) {
    const id = `${task}-${rand()}`;
    const dir = path.join(root, id);
    const seed = path.join(TASKS, task, 'seed');
    if (fs.existsSync(seed)) copyDir(seed, dir); else fs.mkdirSync(dir, { recursive: true });   // a task may start empty
    // Files the repo already holds (three.js for the scene task), one repo-relative path a line: copied, not duplicated.
    const fromRepo = path.join(TASKS, task, 'from-repo.txt');
    if (fs.existsSync(fromRepo)) {
        for (const rel of fs.readFileSync(fromRepo, 'utf8').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)) {
            fs.copyFileSync(path.join(ROOT, rel), path.join(dir, path.basename(rel)));
        }
    }
    // A task on a real tree (the repo tier, tasks/_checks/repo.js): seed-git.txt names a commit and the repository's
    // paths the project starts with, as they were at that commit.
    if (fs.existsSync(path.join(TASKS, task, 'seed-git.txt'))) {
        const R = require(path.join(TASKS, '_checks', 'repo.js'));
        const s = R.seedOf(path.join(TASKS, task));
        R.materialize(s.commit, s.paths, dir);
    }
    // A task whose project already holds three.js (a page's second turn: the Preview copied it at the first), as the
    // client's Preview leaves it (LOLVIBE_SKILLS_PLAN step 2).
    if (fs.existsSync(path.join(TASKS, task, 'vendor-three.txt'))) S.ensureVendorThree(dir, 'vendor/three/three.module.js', THREE_LIB);
    let prompt = fs.readFileSync(path.join(TASKS, task, 'prompt.txt'), 'utf8').trim();
    if (blender) { prompt = inBlender(prompt); const f = path.join(dir, 'film.json'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/"maker": ?"3d"/g, '"maker":"blender"')); }
    const recs = []; ran.length = 0;
    const t0 = Date.now();
    const done = new Promise((resolve) => {
        onEmit = (m) => {
            if (m.rec) recs.push({ t: Date.now() - t0, ...m.rec });
            if (m.done) resolve(m.done);
        };
    });
    // IDE_VISION=1: the model is declared as seeing pictures, as LOL Vibe declares it when the farm says so
    // (PICTURE_TO_PAGE step 2, 2026-12-01); without it the agent's read_image refuses, as before that step.
    const threadId = `${task}-${rep}-${Date.now()}`;
    const ask = { projectId: id, threadId, model, maxTokens: Number(maxTokArg), vision: process.env.IDE_VISION === '1', run: !!runProgram };
    const r = await studio.prompt({ ...ask, text: prompt });
    if (!r.ok) return { task, rep, error: r.message };
    const end = await Promise.race([done, atLimit()]);
    if (end.reason === 'harness-timeout') await stopAtLimit(done);
    const wallS = (Date.now() - t0) / 1000;
    const runCheck = () => {
        const c = spawnSync(process.execPath, [path.join(TASKS, task, 'check.js'), dir], { encoding: 'utf8', timeout: 120000 });
        try { return JSON.parse(c.stdout.trim().split('\n').pop()); } catch { return { pass: false, raw: c.stdout + c.stderr }; }
    };
    // p5.js, as the Preview copies it (VIBE_P5_PLAN): when a page of the project names it.
    if (fs.readdirSync(dir).some((f) => /\.html?$/.test(f) && fs.readFileSync(path.join(dir, f), 'utf8').includes(S.VENDOR_P5))) S.ensureVendor(dir, `${S.VENDOR_P5}/p5.min.js`, S.VENDOR_P5, S.p5Files(path.join(ROOT, 'shell', 'renderer', 'chat')));
    // The Preview copies three.js into the project when the page asks for vendor/three/: the same here, before the
    // checks, so a page written the threejs skill's way can draw (a page that asks a CDN gets nothing, as in the client).
    if (/vendor\/three\//.test((() => { try { return fs.readFileSync(path.join(dir, 'index.html'), 'utf8'); } catch { return ''; } })())) {
        S.ensureVendorThree(dir, 'vendor/three/three.module.js', THREE_LIB);
        S.ensureVendor(dir, 'vendor/sculta/solid.mjs', S.VENDOR_SCULTA, SCULTA_LIB);
    }
    const check = runCheck();
    /** One more message in the same thread, to its end. */
    const turn = async (text) => {
        const over = new Promise((resolve) => { onEmit = (m) => { if (m.rec) recs.push({ t: Date.now() - t0, ...m.rec }); if (m.done) resolve(m.done); }; });
        const r3 = await studio.prompt({ ...ask, text }); if (!r3.ok) return;
        if ((await Promise.race([over, atLimit()])).reason === 'harness-timeout') await stopAtLimit(over);
    };
    if (blender) await blends(dir, turn);
    // IDE_PAGE_CHECK=1: the page runs once with the client's own check (errors, outside requests), recorded, no fix sent.
    const paged = process.env.IDE_PAGE_CHECK === '1' ? pageCheck(dir) : undefined;
    // VIBE_PAGE_ERRORS_PLAN step 3 (IDE_FIX_ONCE=1): the page runs once with the client's own check; with something to
    // fix, what "Try to fix the errors" sends goes once more in the same thread, and the page is checked again. This
    // measures the ceiling: the bench always clicks, a person may not.
    let page = null;
    if (process.env.IDE_FIX_ONCE === '1') {
        const before = pageCheck(dir);
        const note = pageNoteOf ? (await pageNoteOf)(before) : null;
        page = { before, after: null, check2: null, fixS: null };
        if (note && note.fix) {
            const t1 = Date.now();
            const done2 = new Promise((resolve) => { onEmit = (m) => { if (m.done) resolve(m.done); }; });
            const r2 = await studio.prompt({ ...ask, text: note.fix });
            if (r2.ok) {
                const end2 = await Promise.race([done2, atLimit()]);
                if (end2.reason === 'harness-timeout') await stopAtLimit(done2);
                page.after = pageCheck(dir);
                page.check2 = runCheck();
            } else page.error = r2.message;
            page.fixS = (Date.now() - t1) / 1000;
        }
    }
    const looked = process.env.IDE_LOOK === '1' ? await looks(dir, id, async (text) => {
        const scenes = () => new Map(fs.readdirSync(path.join(dir, 'shots')).map((s) => { try { return [s, fs.readFileSync(path.join(dir, 'shots', s, 'scene.py'), 'utf8')]; } catch { return [s, '']; } }));
        const was = blender ? scenes() : null; await turn(text); if (was) await blends(dir, turn, [...scenes()].filter(([s, t]) => t !== was.get(s)).map(([s]) => s));
    }) : undefined;
    const steps = recs.filter((x) => x.kind === 'step');
    // dsh's own token count for the session (input not served from the engine's cache, from it, and output).
    let usage = null;
    try {
        const sd = path.join(dataDir, 'lol-studio', 'dsh', 'storages', 'session_projcache', 'sessions');
        const f = fs.readdirSync(sd).map((n) => path.join(sd, n)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
        usage = JSON.parse(fs.readFileSync(f, 'utf8')).record.rows.tokenUsage.val.totals;
    } catch { /* none */ }
    // A step whose text or reasoning still holds template markup: a tool call the engine did not parse.
    const leaks = steps.filter((x) => /<tool_call>|<arg_key>|<\/?think>|<\|observation\|>/.test((x.text || '') + (x.reasoning || ''))).length;
    const calls = recs.filter((x) => x.kind === 'call');
    const results = recs.filter((x) => x.kind === 'result');
    return {
        task, rep, id, end, wallS, check,
        steps: steps.length,
        outTokens: steps.reduce((s, x) => s + (x.outTokens || 0), 0),
        usage, leaks,
        stopReasons: steps.map((x) => x.stopReason).join(','),
        calls: calls.length,
        callNames: calls.map((c) => `${c.name}:${c.target}`),
        failedResults: results.filter((x) => !x.ok).map((x) => x.error),
        reasoningChars: steps.reduce((s, x) => s + (x.reasoning || '').length, 0),
        finalText: ((steps.filter((x) => x.text).pop() || {}).text || '').slice(0, 400),
        ...(page ? { page } : {}),
        ...(paged !== undefined ? { ran: paged } : {}),
        ...(runProgram ? { runs: ran.slice() } : {}),
        ...(looked ? { looked } : {}),
        ...(blender ? { blender: blendRows.splice(0) } : {}),
    };
}

(async () => {
    for (const task of taskArg.split(',')) {
        const r = await runTask(task);
        console.log(JSON.stringify(r));
        fs.appendFileSync(path.join(dataDir, 'results.jsonl'), JSON.stringify(r) + '\n');
        await studio.stop();   // a fresh runtime (and dsh session) per task
    }
    if (programsWindow) programsWindow.disconnect();
    process.exit(0);
})().catch((e) => { console.log('FAILED ' + (e.stack || e)); process.exit(1); });
