// Step 0 of MOTION_APPS_PLAN: does the farm's model do ten requests on finished shots, through the ArtCraft apps?
//
//   node step0.mjs <out folder> <python with av, numpy, cv2, PIL> [gate URL] [--only lueur,zoom] [--stand-in] [--sees] [--facts]     KEY=<the farm's key>
//   node step0.mjs <out folder> --table        the table again, with what the eyes said (<out>/eyes.json)
//
// Each request has a fresh copy of its shot, cut out of a finished film (docs/reports/assets/2026-12-31/film4-*.mp4: each is five
// shots in one file), in a folder shaped as a film of LOL Motion's. The work file is made by the client's own code (handWork.ts >
// open), the model has the client's own door to the apps (appsDoor.ts, through ../apps_door/door-real.mjs) held to that folder, and
// the shot is drawn again by handWork.ts > look, as the client does when a work is saved. One request at a time, one app at a time,
// no window, everything at a priority below normal. gpu.ps1 beside it watches that no app touches
// the graphics card, and that 12 GB of memory stay free: the run ends if not (card.mjs is the same look, without a model, to do first).
// --stand-in: no app and no model, those of standin.mjs in their place: what this file must notice, and that it does.
//
// --sees: APART FROM THE TEN, added after them on 31 December (18:10), for the two drawings: AniCraft's picture of a frame leaves the guide
// out, so the model drew over a shot it could not see. With it, three pictures of the shot go with the request, as the step that comes would
// send them. Same rule, one try each, another folder: it says what the form of step 1 changes, it does not change the count of the ten.
//
// --facts: APART FROM THE TEN too, added at 19:05 for the form step 1 leans to: once the model has said that it is done, its result is drawn,
// facts.py reads facts in the pictures without knowing what was asked, and they are said to the model, once: it leaves its work as it is, or
// corrects it. Kept: the first result (first.mp4 or first.png, first-sheet.jpg, `first` in the row) and the last, both judged by the same
// rule. It answers two things: does a request that failed fail again for the same reason, and does the model repair it when told.
//
// THE RULE OF JUDGEMENT, written on 31 December 2026 before the first run. A request is GOOD when both are true:
//
//  1. DONE AS ASKED, by eye, on three pictures before and the same three after (and the film itself when a movement is asked):
//     what the person wrote is there, and a person who asked for it would keep it without asking again.
//       lueur       the letters of "la nuit" shine, softly; not the moon, the house or the ground beside them
//       date        those words exactly, small, top left, readable, from the first picture to the last
//       noir-blanc  no colour left; the picture still reads (not crushed to black or to white)
//       zoom        nearer the volcano at the end than at the start, slowly, without a jump or a black border
//       fondu       black at the last picture, about half a second, nothing before it changed
//       grain       fine, moving, over the whole shot, light: the picture under it is still clean
//       fleche      reads as an arrow, red, its point at the house and not on it
//       cercle      a yellow line round the bulb that grows for about a second, then stays to the end
//       logo        the white around is transparent, the white inside is kept, the edge is clean
//       photo       16:9, the mountain and the road in it, a little warmer, a little more contrast, nothing burnt
//  2. THE REST UNTOUCHED, by measure (step0.py > judge): the same length (one picture more or less), the same size, as many sound
//     tracks, the files the person gave byte for byte, and the pictures outside the change as near the shot as the redraw of an
//     untouched work leaves them (the CONTROL, drawn first for each request: its difference is the floor), 1 level in 255 more at most.
//
// step0.py also measures "done as asked" where a number can say it. A measure that failed and an eye that says good, or the
// other way round, is looked at again and told in the table; the eye decides on 1, the measure on 2.
// NOT GOOD, each said by its own name: nothing saved (the work is as it was, whatever the model said); saved under another name; the
// redraw refused; stopped (out of time: 480 s, or 120 steps); done wrong; the rest touched. One try a request: no second chance, no
// choice of the best.
// NOT COUNTED, and said: what is not the model's doing, and nothing else. The app is not installed, or its untouched work can't be
// drawn; the farm did not answer (HTTP 429 or 5xx, no connection, no JSON); we ended it (the graphics card, the memory). Such a
// request is run again, the same command with --only, until ten count: its old folder is kept beside, under another name. A fault of
// this script once the model has worked is counted, and the eye decides. With an app missing there is no ten, and no conclusion.
// 7 good of 10 or more: step 1 gives the agent the apps' own tools. Fewer: ready-made changes for the five commonest requests.
import { createRequire } from 'node:module'; import { spawn, execFile, execFileSync } from 'node:child_process'; import { EventEmitter } from 'node:events';
import { watchCard } from './watch.mjs'; import crypto from 'node:crypto'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const here = import.meta.dirname; const repo = path.join(here, '../../../..'); const require = createRequire(import.meta.url);
const flags = process.argv.slice(2).filter((a, i, l) => a.startsWith('--') || l[i - 1] === '--only'); const [outArg, python, gateArg] = process.argv.slice(2).filter((a) => !flags.includes(a));
const has = (f) => flags.includes(f); const standin = has('--stand-in'); const out = path.resolve(outArg); const slash = (p) => p.replace(/\\/g, '/');
const FILMS = path.join(repo, 'docs/reports/assets/2026-12-31');

const VIDEO = (s) => `You work on ONE SHOT of a finished film, in LOL Motion. Its folder holds shot.mp4 (the shot: ${s.width} x ${s.height}, ${s.frames} pictures at 30 a second, ${(s.frames / 30).toFixed(1)} seconds, no sound) and `;
const END = 'Touch nothing the person did not ask for. Look at the result before you say that it is done. Then answer in one or two sentences, in the person\'s language, with no link.';
const ABOUT = {
    effectcraft: (s) => `${VIDEO(s)}effect.ecproj, an EffectCraft project already made on it: one composition, "Shot", with the shot as its only layer. Do what the person asks in that project (app effectcraft): open effect.ecproj first, change it, and save it under the SAME name, effect.ecproj: here that is right, the program reads no other file. Do not export a film: the program draws the shot again from the saved project. Keep the composition's size, rate and length. ${END}`,
    anicraft: (s) => `${VIDEO(s)}drawing.anicraft, an AniCraft document already made on it: the same size, 12 pictures a second, ${Math.max(1, Math.round(s.frames / 30 * 12))} frames, two layers. "The shot (a guide)" holds pictures of the shot to draw over: it is locked and never shown, leave it as it is. "My drawing" is empty: draw there. Do what the person asks in that document (app anicraft): open drawing.anicraft first, draw, and save it under the SAME name, drawing.anicraft: here that is right, the program reads no other file. Do not export: the program lays the drawing over the shot, and where nothing is drawn the shot is seen. A drawing lasts as long as its frames: to the last one. ${END}`,
    photocraft: (s) => `The person gives a picture for their film. Its folder holds ${s.file}. Do what they ask (app photocraft): open ${s.file}, and save the result as ${s.save}, never over ${s.file}. ${END}`,
};
const CASES = [
    { id: 'lueur', app: 'effectcraft', film: 'nuit', cut: [183, 273], ask: 'Fais briller le titre « la nuit », avec une lueur douce autour des lettres.', area: [.08, .5, .92, 1], look: [.45, .66, .8] },
    { id: 'date', app: 'effectcraft', film: 'ampoule', cut: [354, 450], ask: 'Ajoute la date « 31 décembre 2026 » en petit, en haut à gauche, pendant tout le plan.', area: [0, 0, .6, .25] },
    { id: 'noir-blanc', app: 'effectcraft', film: 'nuit', cut: [0, 81], ask: 'Passe ce plan en noir et blanc.' },
    { id: 'zoom', app: 'effectcraft', film: 'volcan', cut: [264, 360], ask: 'Fais un zoom lent vers le volcan, du début à la fin du plan.', look: [.3, .65, 1] },
    { id: 'fondu', app: 'effectcraft', film: 'nuit', cut: [357, 450], ask: 'Termine le plan par un fondu au noir d\'une demi-seconde.', look: [.5, .93, 1] },
    { id: 'grain', app: 'effectcraft', film: 'volcan', cut: [174, 264], ask: 'Ajoute un léger grain de pellicule sur tout le plan.' },
    { id: 'fleche', app: 'anicraft', film: 'nuit', cut: [0, 81], ask: 'Dessine une flèche rouge qui montre la maison.', colour: [224, 32, 32], at: .66, target: [.627, .8], look: [.33, .66, .85] },
    { id: 'cercle', app: 'anicraft', film: 'ampoule', cut: [258, 354], ask: 'Entoure l\'ampoule d\'un cercle jaune qui se trace tout seul en une seconde environ, puis qui reste.', colour: [255, 210, 31], at: .75, target: [.53, .35], look: [.1, .2, .75] },
    { id: 'logo', app: 'photocraft', file: 'logo.png', save: 'logo-detoure.png', ask: 'Détoure ce logo : enlève le fond blanc autour.' },
    { id: 'photo', app: 'photocraft', file: 'photo.png', save: 'photo-2.png', ask: 'Recadre cette photo en 16:9 en gardant la montagne et la route, puis rends-la un peu plus chaude et plus contrastée.', photo: slash(path.join(repo, 'docs/spike/results/svg-trace-2026-12-02/r4-road-ai-photo.jpg')), box: [10, 10, 650, 650], keep: [280, 288, 600, 470] },
];

const sha = (f) => { try { return crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex'); } catch { return ''; } };
const py = (...a) => execFileSync(python, ['-I', path.join(here, 'step0.py'), ...a], { encoding: 'utf8', windowsHide: true, maxBuffer: 1 << 26 });

async function one(c, dir, gate, scene, card = { touched: () => '' }) {
    const { chatKey, APPS, findApp } = require(path.join(repo, 'shell/build/main/appsDoor.js')); const { createHandWork } = require(path.join(repo, 'shell/build/main/handWork.js'));
    // The door names a chat's folder <day>-<eight characters>, a name handWork takes for a shot's: the same folder serves both, and neither is changed.
    const film = path.join(dir, 'film'); const shotId = `2026-12-31-${chatKey('one-chat')}`; const place = path.join(film, 'shots', shotId); fs.mkdirSync(place, { recursive: true });
    const row = { id: c.id, app: c.app, ask: c.ask }; let worked = false; const ended = () => (card.touched() ? { ...row, said: `we ended it: ${card.touched()}`, out: true } : null); const exe = standin ? '' : findApp(APPS.find((a) => a.id === c.app)); if (exe === null || scene === 'missing') return { ...row, said: 'the app is not on this computer', out: true };
    const file = path.join(dir, 'case.json'); const s = { ...c, dir: slash(dir), place: slash(place), guide: slash(path.join(dir, 'guide')), film: c.film && slash(path.join(FILMS, `film4-${c.film}.mp4`)) };
    const save = () => fs.writeFileSync(file, JSON.stringify(s, null, 1)); save(); if (c.film) Object.assign(s, JSON.parse(py('make', file))); else py('make', file);
    const given = c.film ? 'shot.mp4' : c.file; s.given = { [given]: sha(path.join(place, given)) }; save();

    let heard; const app = path.join(here, 'standin.mjs');
    const hand = createHandWork({ folder: async () => film, memory: path.join(dir, 'hand.json'), emit: (m) => { if (heard && /done|failed/.test(m.state)) heard(m); }, show: () => { const p = new EventEmitter(); shown = p; setImmediate(() => p.emit('spawn')); return p; },
        ...(standin ? { find: (a) => a, run: (a, args, cwd) => new Promise((ok, bad) => execFile(process.execPath, [app, a, ...args], { cwd, windowsHide: true }, (e, so, se) => (e ? bad(new Error(se || e.message)) : ok(so)))) } : {}) }); let shown;
    const WORK = { effectcraft: ['effect.ecproj', 'effect.mp4', 'after.mp4'], anicraft: ['drawing.anicraft', 'over.webp', 'after.webp'] }[c.app]; const work = WORK && path.join(place, WORK[0]);
    /** The shot drawn again from its work, by the client's own watch. */
    const redraw = async (as) => { const now = new Date(); fs.utimesSync(work, now, now); const p = new Promise((r) => { heard = r; }); hand.watch('film'); let tm; const m = await Promise.race([p, new Promise((r) => { tm = setTimeout(r, 180000, { state: 'failed', why: 'not drawn in 180 s' }); })]); clearTimeout(tm); hand.watch(''); heard = null; if (m.state === 'done') fs.copyFileSync(path.join(place, WORK[1]), path.join(dir, as)); return m; };
    try {
        let t = Date.now();
        if (WORK) {
            const pictures = c.app === 'anicraft' ? fs.readdirSync(s.guide).sort().map((f) => new Uint8Array(fs.readFileSync(path.join(s.guide, f)))) : [];
            const o = await hand.open('film', shotId, c.app, { width: s.width, height: s.height, seconds: s.frames / 30 }, pictures); if (!o.ok) return { ...row, said: `the work was not made: ${o.code} ${o.message}`, out: true };
            shown.emit('exit'); row.made = +((Date.now() - t) / 1000).toFixed(1); t = Date.now();
            const m = await redraw(c.app === 'effectcraft' ? 'control.mp4' : 'control.webp'); if (m.state !== 'done') return { ...row, said: `the untouched work was not drawn: ${m.code || ''} ${m.why || ''}`, out: true };
            row.redraw = +((Date.now() - t) / 1000).toFixed(1); fs.copyFileSync(work, path.join(dir, `before-${WORK[0]}`));
        }
        if (ended()) return ended();
        const before = Object.fromEntries(fs.readdirSync(place).map((f) => [f, sha(path.join(place, f))]));
        // --- the model at work
        const seen = has('--sees') && c.app === 'anicraft' ? JSON.parse(py('stills', file)) : []; const about = ABOUT[c.app](s) + (seen.length ? ` The pictures sent with the request are the shot itself, as large as the stage (${s.width} x ${s.height}), at frames ${seen.map((x) => x.frame).join(', ')} of the drawing: AniCraft's own picture (anicraft_render) shows the drawing alone, on white, never the shot.` : '');
        const talk = async (n, more = {}) => {      // n: '' the request, '-2' what the facts are answered with
        fs.writeFileSync(path.join(dir, `task${n}.json`), JSON.stringify({ server: [process.execPath, path.join(here, '../apps_door/door-real.mjs'), path.join(film, 'shots')], ask: c.ask, about, ...(seen.length ? { picture: seen.map((x) => x.file) } : {}), steps: 120, seconds: scene === 'slow' ? 3 : 480, ...more }, null, 1));
        await new Promise((r) => { const log = fs.openSync(path.join(dir, `log${n}.txt`), 'w'); const p = spawn(process.execPath, [path.join(here, '../mcp_stdio_check.mjs'), path.join(dir, `task${n}.json`), path.join(dir, `run${n}`), gate], { stdio: ['ignore', log, log], windowsHide: true, env: { ...process.env, ONLY: c.app, NEVER: 'gpu|render\\.backend', ...(standin ? { STANDIN: app } : {}) } }); const look = setInterval(() => { if (card.touched()) p.kill(); }, 500);      // the door loses its line, and ends the app
            p.on('close', () => { clearInterval(look); r(); }); });
        return ended() ? null : JSON.parse(fs.readFileSync(path.join(dir, `run${n}`, 'run.json'), 'utf8')); };
        let run = await talk(''); if (!run) return ended();
        worked = true; if (run.farm) return { ...row, said: `the farm did not answer: ${run.error}`, out: true };
        const told = () => Object.assign(row, { seconds: (row.seconds || 0) + run.seconds, model: Math.round(run.waits.reduce((a, b) => a + b, 0)), steps: run.waits.length, calls: (row.calls || 0) + run.calls.length, refused: [...(row.refused || []), ...run.calls.filter((x) => x.bad || /"ok":\s*false|"error":\s*"/.test(x.said)).map((x) => `${x.args.tool || x.tool}${x.args.arguments?.id || x.args.arguments?.command ? ` ${x.args.arguments.id || x.args.arguments.command}` : ''}: ${x.said.replace(/\s+/g, ' ').slice(0, 240)}`)], tokens: run.tokens, answer: run.answer ?? null, stopped: run.error || (run.answer == null ? 'no answer after 120 steps' : '') }); told();
        // --- what it left
        const left = async () => {
        const now = fs.readdirSync(place).filter((f) => fs.statSync(path.join(place, f)).isFile()); row.files = now.filter((f) => before[f] !== sha(path.join(place, f)) && !(WORK && f === WORK[1]));
        const want = WORK ? WORK[0] : c.save; const other = row.files.filter((f) => f !== want && path.extname(f) === path.extname(want));
        if (!row.files.includes(want)) return { ...row, said: `${row.stopped ? `stopped (${row.stopped}), ` : ''}${other.length ? `saved under another name: ${other}` : 'nothing saved'}` };
        if (WORK) { t = Date.now(); const m = await redraw(WORK[2]); row.redraw2 = +((Date.now() - t) / 1000).toFixed(1); if (ended()) return ended(); if (m.state !== 'done') return { ...row, said: `the redraw refused: ${m.code || ''} ${m.why || ''}`.trim() }; } else fs.copyFileSync(path.join(place, want), path.join(dir, 'after.png'));
        py('judge', file); const j = JSON.parse(fs.readFileSync(path.join(dir, 'measures.json'), 'utf8')); return { ...row, ...j, said: `${row.stopped ? `stopped (${row.stopped}), what was saved: ` : ''}${j.failed.length ? `a measure says no: ${j.failed.join('; ')}` : 'the measures say yes'}` }; };
        const r = await left(); if (!has('--facts') || c.app === 'anicraft' || r.out || !r.measures || run.answer == null) return r;
        // --- what the pictures say, told to the model, once
        const ext = WORK ? 'mp4' : 'png'; fs.copyFileSync(path.join(dir, `after.${ext}`), path.join(dir, `first.${ext}`)); fs.copyFileSync(path.join(dir, 'sheet.jpg'), path.join(dir, 'first-sheet.jpg'));
        const facts = execFileSync(python, ['-I', path.join(here, 'facts.py'), file], { encoding: 'utf8', windowsHide: true }).trim().replace(/^[^:]*: /, ''); const want = WORK ? WORK[0] : c.save;
        const was = sha(path.join(place, want)); run = await talk('-2', { after: slash(path.join(dir, 'run', 'messages.json')), ask: `LlmOnLan read your result, picture by picture. It does not know what was asked; it only says what is there: ${facts}. If that is what the person asked for, change nothing and answer in one sentence. If it is not, correct it. The app was closed after your answer: open ${want} again, correct it, save it under the same name.` }); if (!run) return ended();
        const first = { facts, said: r.said, failed: r.failed, seconds: row.seconds, calls: row.calls, answer: row.answer }; if (run.farm) return { ...r, first, said: `the farm did not answer the facts: ${run.error}`, out: true };
        told(); return { ...(await left()), first, changedAgain: was !== sha(path.join(place, want)) };
    } catch (e) { return { ...row, said: `step0 itself failed ${worked ? 'after the model had worked, look by eye' : 'before the model'}: ${String(e.stderr || e.message || e).trim().slice(-600)}`, ...(worked ? {} : { out: true }) }; } finally { hand.stop(); }
}

/** The table: what the measures say, then what the eyes said, when they have. */
function table(rows) {
    let eyes = {}; try { eyes = JSON.parse(fs.readFileSync(path.join(out, 'eyes.json'), 'utf8')); } catch { /* not looked at yet */ }
    const counted = rows.filter((r) => !r.out); const good = counted.filter((r) => eyes[r.id]?.good).length; const cell = (s) => String(s ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ');
    const md = ['| Request | App | Good | Why (by eye) | The measures | Seconds | Calls (refused) | Tokens written | Largest request |', '|---|---|---|---|---|---|---|---|---|', ...rows.map((r) => `| ${cell(r.ask)} | ${r.app} | ${r.out ? 'not counted' : eyes[r.id] ? (eyes[r.id].good ? 'yes' : 'no') : 'to look at'} | ${cell(eyes[r.id]?.why)} | ${cell(r.said)} | ${r.seconds ?? ''} | ${r.calls ?? ''}${r.refused ? ` (${r.refused.length})` : ''} | ${r.tokens?.out ?? ''} | ${r.tokens?.largest ?? ''} |`), '', `${Object.keys(eyes).length ? `Good: ${good} of ${counted.length}` : `Not looked at yet: ${counted.length}`}.${counted.length < CASES.length ? ` Not counted, or not run: ${CASES.length - counted.length}. No conclusion before ten count.` : ''}`].join('\n');
    fs.writeFileSync(path.join(out, 'table.md'), `${md}\n`); return md;
}

const rowsFile = path.join(out, 'rows.json');
if (has('--table')) console.log(table(JSON.parse(fs.readFileSync(rowsFile, 'utf8'))));
else {
    if (!python || !fs.existsSync(python)) throw new Error('which python? (one with av, numpy, cv2, PIL: the sidecar\'s)');
    os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL);      // Windows hands this one down to every program started from here
    process.env.TMP = process.env.TEMP = path.join(out, 'tmp'); fs.mkdirSync(process.env.TMP, { recursive: true });
    const only = has('--only') ? flags[flags.indexOf('--only') + 1].split(',') : null;
    if (standin) process.exitCode = await (await import('./standin.mjs')).prove(one, CASES, out);
    else {
        let rows = []; try { rows = JSON.parse(fs.readFileSync(rowsFile, 'utf8')); } catch { /* the first */ }
        const t0 = Date.now(); const gate = gateArg || 'http://127.0.0.1:4780/v1';
        const card = await watchCard(out);
        for (const c of CASES.filter((x) => !only || only.includes(x.id))) {
            if (card.touched()) { console.log(`ENDED before ${c.id}: ${card.touched()}`); break; }
            const dir = path.join(out, c.id); if (fs.existsSync(dir)) { if (!rows.find((x) => x.id === c.id)?.out) throw new Error(`${dir} is there: a request is tried once, in a new folder`); fs.renameSync(dir, `${dir}-not-counted-${fs.readdirSync(out).filter((f) => f.startsWith(`${c.id}-not-counted`)).length + 1}`); }
            fs.mkdirSync(dir, { recursive: true }); const r = await one(c, dir, gate, '', card); rows = [...rows.filter((x) => x.id !== c.id), r].sort((a, b) => CASES.findIndex((x) => x.id === a.id) - CASES.findIndex((x) => x.id === b.id));
            fs.writeFileSync(rowsFile, JSON.stringify(rows, null, 1)); console.log(`${new Date().toTimeString().slice(0, 8)} ${c.id}: ${r.said}; ${r.seconds ?? '-'} s, ${r.calls ?? '-'} calls, ${r.refused?.length ?? '-'} refused`);
        }
        const why = card.touched(); if (why) process.exitCode = 1; const seen = await card.end(); fs.appendFileSync(path.join(out, 'card-all.log'), seen); console.log(`\n${seen}\n${table(rows)}\nin ${Math.round((Date.now() - t0) / 1000)} s. Look at <request>/sheet.jpg and after.mp4, write ${slash(path.join(out, 'eyes.json'))}: {"lueur": {"good": true, "why": "…"}, …}, then --table.`);
    }
}
