// Before step0.mjs, with no model: do the apps draw on the processor? Each one is started as step0.mjs starts it (the client's door,
// handWork.ts), one at a time, and draws for some seconds while gpu.ps1 looks at the card. It ends at the first that touches it.
//   node card.mjs <out folder> <python, as for step0.mjs> [effectcraft,anicraft,photocraft]      exit 0: proved
import { createRequire } from 'node:module'; import { spawn, execFileSync } from 'node:child_process'; import { EventEmitter } from 'node:events'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import readline from 'node:readline';
import { watchCard } from './watch.mjs';
const here = import.meta.dirname; const require = createRequire(import.meta.url); const repo = path.join(here, '../../../..'); const out = path.resolve(process.argv[2]); const python = process.argv[3];
const { createHandWork } = require(path.join(repo, 'shell/build/main/handWork.js')); const { chatKey } = require(path.join(repo, 'shell/build/main/appsDoor.js'));
os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL); process.env.TMP = process.env.TEMP = path.join(out, 'tmp'); fs.mkdirSync(process.env.TMP, { recursive: true });
const shotId = `2026-12-31-${chatKey('one-chat')}`; const place = path.join(out, 'film', 'shots', shotId); fs.mkdirSync(place, { recursive: true });
fs.copyFileSync(path.join(repo, 'docs/reports/assets/2026-12-31/film4-nuit.mp4'), path.join(place, 'shot.mp4'));      // a whole film, fifteen seconds: long enough to be looked at
fs.writeFileSync(path.join(out, 'logo.json'), JSON.stringify({ id: 'logo', app: 'photocraft', place })); execFileSync(python, ['-I', path.join(here, 'step0.py'), 'make', path.join(out, 'logo.json')]);
let shown; let heard; const hand = createHandWork({ folder: async () => path.join(out, 'film'), memory: path.join(out, 'hand.json'), emit: (m) => { if (heard && /done|failed/.test(m.state)) heard(m); }, show: () => { shown = new EventEmitter(); setImmediate(() => shown.emit('spawn')); return shown; } });
const bad = []; const say = (ok, t) => { if (!ok) bad.push(t); console.log(`  ${ok ? '' : 'NO: '}${t}`); };
/** The app at work through the door: `first`, then `draw` again and again for seven seconds (a look at the card takes half a second), then `last`. Each call must be accepted, each drawing must give a picture. */
async function door(app, first, draw, last) {
    const p = spawn(process.execPath, [path.join(here, '../apps_door/door-real.mjs'), path.join(out, 'film', 'shots')], { stdio: ['pipe', 'pipe', 'inherit'], windowsHide: true, env: { ...process.env, ONLY: app, NEVER: 'gpu|render\\.backend' } }); const wait = new Map(); let n = 0;
    readline.createInterface({ input: p.stdout }).on('line', (l) => { const m = JSON.parse(l); wait.get(m.id)?.(m.result || m.error); }); const gone = new Promise((r) => p.on('close', r));
    const call = async (tool, args, picture) => { const r = await Promise.race([gone.then(() => ({ isError: true, content: [{ text: 'the door ended' }] })), new Promise((ok) => { wait.set(++n, ok); p.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: n, method: 'tools/call', params: { name: 'run_tool', arguments: { app, tool, arguments: args } } })}\n`); })]); const fine = !r.isError && !!r.content && (!picture || r.content.some((c) => c.type === 'image')); if (!fine || !picture) say(fine, `${tool} ${JSON.stringify(args)}: ${(r.content || []).map((c) => c.text || `[${c.type}]`).join(' ').replace(/\s+/g, ' ').slice(0, 200) || r.message}`); return fine; };
    for (const [tool, args] of first) if (!card.touched()) await call(tool, args);
    const end = Date.now() + 7000; let k = 0; while (Date.now() < end && !card.touched() && await call(...draw(k), true)) k++; say(k > 0, `${k} pictures drawn`);
    for (const [tool, args] of last) if (!card.touched()) await call(tool, args);
    p.stdin.end(); await gone;
}
const redraw = async (file) => { const t = Date.now(); const now = new Date(); fs.utimesSync(path.join(place, file), now, now); const p = new Promise((r) => { heard = r; setTimeout(r, 120000, { state: 'not drawn in 120 s' }).unref(); }); hand.watch('film'); const m = await p; hand.watch(''); say(m.state === 'done', `${file} drawn again: ${m.state} ${m.why || ''} (${Date.now() - t} ms)`); };
const card = await watchCard(out);
for (const app of (process.argv[4] || 'effectcraft,anicraft,photocraft').split(',')) {
    if (card.touched()) break; console.log(app);
    if (app === 'photocraft') await door(app, [['doc_open', { path: 'logo.png' }]], (i) => (i % 2 ? ['render_preview', { max_side: 0 }] : ['render_preview', {}]), [['doc_save', { path: 'logo-2.png' }]]);
    else {
        const pictures = []; if (app === 'anicraft') { const c = path.join(out, 'guide.json'); /* two seconds of the film */ fs.writeFileSync(c, JSON.stringify({ id: 'x', app, place: path.join(out, 'two'), guide: path.join(out, 'guide'), film: path.join(place, 'shot.mp4'), cut: [0, 60] })); execFileSync(python, ['-I', path.join(here, 'step0.py'), 'make', c]); for (const f of fs.readdirSync(path.join(out, 'guide')).sort()) pictures.push(new Uint8Array(fs.readFileSync(path.join(out, 'guide', f)))); }
        const o = await hand.open('film', shotId, app, { width: 960, height: 540, seconds: app === 'anicraft' ? 2 : 15 }, pictures); say(o.ok, `the work made: ${JSON.stringify(o)}`); if (!o.ok) continue; shown.emit('exit');
        if (app === 'effectcraft') await door(app, [['open_project', { path: 'effect.ecproj' }]], (i) => ['render_frame', { time: Math.round((i * .37 % 14.5) * 100) / 100 }], [['save_project', { path: 'effect.ecproj' }]]);
        else await door(app, [['anicraft_run', { command: 'file.open', params: { path: 'drawing.anicraft' } }]], (i) => ['anicraft_render', { frame: i % 24 }], [['anicraft_run', { command: 'file.save', params: {} }]]);
        if (!card.touched()) await redraw(app === 'effectcraft' ? 'effect.ecproj' : 'drawing.anicraft');
    }
}
hand.stop(); const seen = await card.end(); console.log(seen);
// The proof: each app drew all that was asked, was itself seen running five times at least meanwhile, and never held anything on a card.
const looks = (app) => [...seen.matchAll(new RegExp(` APP ${app}-cli\\S* pid (\\d+)`, 'gi'))].reduce((n, [, pid]) => n + Number((seen.match(new RegExp(` ${pid}=(\\d+)`)) || [0, 0])[1]), 0);
const apps = (process.argv[4] || 'effectcraft,anicraft,photocraft').split(','); const ok = !bad.length && !/ (STOPPED|LOW) /.test(seen) && / END /.test(seen) && apps.every((a) => looks(a) >= 5);
console.log(`${ok ? 'PROVED' : 'NOT PROVED'}: ${bad.length ? `${bad.length} not done (${bad[0].slice(0, 160)}), ` : ''}${apps.map((a) => `${a} seen ${looks(a)} times`).join(', ')}, ${/ CARD /.test(seen) ? 'named on a card (see the CARD lines)' : 'never on a card'}`); process.exitCode = ok ? 0 : 1;
