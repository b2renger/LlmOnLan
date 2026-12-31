// The eleventh request of step 0, counted apart from the ten: a realistic turntable, drawn by the person's own Blender (the owner,
// 31 December 2026: that belongs to LOL Motion on the person's computer, never to a ComfyQ card). It is what LOL Motion does today with a
// line "maker": "blender": the model has the skill motion-3d, writes scene.py, the client's own maker (blenderShots.ts) runs and checks it,
// and what is wrong goes back to the model, twice at most as in the client (film.mjs > MENDS). Nothing is downloaded.
//   KEY=… node turntable.mjs <new folder> <python, as for step0.mjs> [gate URL]
// One difference with the client, because the graphics card here is somebody else's: Cycles on eight threads of the processor, 640 px, in
// place of EEVEE on the card. So the light and the shadows are not those a person would get; the things, their places and the turn are.
//
// THE RULE, written before the run. GOOD: a person sees at once a teapot (a body, a lid, a spout, a handle, joined to it) standing on a
// round plate; whole in the picture from the first to the last picture; one whole turn in the six seconds, steady; it reads as a photographed
// object (a glazed blue, soft shadows, nothing that floats or crosses). "Realistic" is said apart: as asked, or plain shapes.
// Not covered: a turntable of the person's OWN .blend (the plan's step 3, way A): nothing in the client opens one today.
import { createRequire } from 'node:module'; import { spawn, execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { watchCard } from './watch.mjs';
const here = import.meta.dirname; const require = createRequire(import.meta.url); const shell = path.join(here, '../../../../shell'); const [outArg, python, gate = 'http://127.0.0.1:4780/v1'] = process.argv.slice(2); const out = path.resolve(outArg);
const { blenderShots } = require(path.join(shell, 'build/main/blenderShots.js')); const { APPS, findApp } = require(path.join(shell, 'build/main/appsDoor.js'));
const { styled } = await import('../../../../shell/assets/agent-page/lol-styles.mjs'); const look = styled('affiche', {});
const ASK = 'Un plateau tournant réaliste : une théière en céramique bleue émaillée, posée sur un plateau rond, éclairage de studio, un tour complet pendant tout le plan.'; const SECONDS = 6;
if (fs.existsSync(out)) throw new Error(`${out} is there: a new folder`); fs.mkdirSync(path.join(out, 'tmp'), { recursive: true }); process.env.TMP = process.env.TEMP = path.join(out, 'tmp'); os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL);
// The client's kit, with the tests' rough rays made fair ones.
const kit = path.join(out, 'kit'); fs.mkdirSync(kit); fs.copyFileSync(path.join(shell, 'assets/blender-shot/lol3d.py'), path.join(kit, 'lol3d.py'));
const was = fs.readFileSync(path.join(shell, 'assets/blender-shot/shot.py'), 'utf8'); const rough = 's.cycles.samples = 2; s.cycles.use_denoising = False; s.cycles.max_bounces = 2;'; if (!was.includes(rough) || !was.includes('s.render.threads = 2')) throw new Error('shot.py has changed');
fs.writeFileSync(path.join(kit, 'shot.py'), was.replace(rough, "s.cycles.samples = 24; s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.denoising_use_gpu = False; s.cycles.max_bounces = 6;").replace('s.render.threads = 2', 's.render.threads = 8'));
const run = (exe, args, line) => { const p = spawn(exe, args.map((a, i) => (args[i - 1] === '-t' ? '8' : a)), { cwd: process.env.TMP, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); const log = fs.createWriteStream(path.join(out, 'blender.log'), { flags: 'a' }); for (const s of [p.stdout, p.stderr]) { let part = ''; s.setEncoding('utf8').on('data', (d) => { log.write(d); const all = (part + d).split(/\r?\n/); part = all.pop(); all.forEach(line); }); } return { over: new Promise((ok) => { p.on('error', () => ok(null)); p.on('close', ok); }), kill: () => p.kill() }; };
const maker = blenderShots({ on: () => true, find: () => findApp(APPS.find((a) => a.id === 'blender')), kit, run, cpu: true });
if (!maker.state().here) { console.log('Blender 5 is not on this computer'); process.exit(1); }
const card = await watchCard(out, ['-Path', path.dirname(findApp(APPS.find((a) => a.id === 'blender'))) + path.sep]); const t0 = Date.now(); const row = { ask: ASK, turns: [], tokens: { in: 0, out: 0 } };
const messages = [{ role: 'system', content: `You are the coding agent of LOL Motion. Follow this skill to the letter.\n\n${fs.readFileSync(path.join(shell, 'assets/skills/motion-3d/SKILL.md'), 'utf8')}\n\nYou have no tools here: answer with the whole scene.py, in one \`\`\`python block.` }, { role: 'user', content: `Make one shot of the film, and write no other file:\n- shot 1 of 1, “Théière”, ${SECONDS} seconds, "maker": "blender", in shots/theiere/scene.py: ${ASK}` }];
for (let n = 0; n <= 2 && !card.touched(); n++) {
    const t = Date.now(); const r = await fetch(`${gate}/chat/completions`, { method: 'POST', signal: AbortSignal.timeout(480000), headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.KEY || 'none'}` }, body: JSON.stringify({ model: 'assistant', messages, max_tokens: 16384 }) }); const j = await r.json(); if (!j.choices) { row.said = `the farm did not answer: HTTP ${r.status} ${JSON.stringify(j).slice(0, 300)}`; break; }
    const said = j.choices[0].message.content || ''; const code = (/```(?:python|py)?\r?\n([\s\S]*?)```/.exec(said) || [])[1]; row.tokens.in += j.usage?.prompt_tokens || 0; row.tokens.out += j.usage?.completion_tokens || 0; const turn = { model: Math.round((Date.now() - t) / 1000) }; row.turns.push(turn); console.log(`the model: ${turn.model} s, ${j.usage?.completion_tokens} tokens`);
    if (!code) { row.said = `no program (${j.choices[0].finish_reason})`; break; } fs.writeFileSync(path.join(out, `scene-${n + 1}.py`), code);
    const t2 = Date.now(); const ref = await maker.start({ what: 'film', prompt: code, film: { width: 640, height: 360, seconds: SECONDS }, colours: Object.fromEntries(['a', 'b', 'c', 'd', 'ink', 'white', 'ground'].map((c) => [c, look.hex(c)])), strict: n < 2 }); let l; let tick = 0; do { await new Promise((ok) => setTimeout(ok, 1000)); l = await maker.look(ref); if (++tick % 20 === 0) console.log(`  ${l.done || 0} of ${l.of || '?'} pictures`); if (card.touched()) await maker.stop(ref); } while (l.state === 'running');
    turn.blender = Math.round((Date.now() - t2) / 1000); turn.state = l.state; turn.why = l.why; console.log(`Blender: ${l.state} ${l.code || ''} ${l.why || ''} (${turn.blender} s)`);
    if (l.state === 'made') { fs.writeFileSync(path.join(out, 'turntable.mp4'), (await maker.take(ref, 'film')).bytes); row.said = l.why ? `drawn, the check says: ${l.why}` : 'drawn, the check finds nothing'; maker.end(); break; }
    maker.end(); if (l.code !== 'E_FAULTS' && l.code !== 'E_PROGRAM') { row.said = `${l.code} ${l.why}`; break; } row.said = `not drawn: ${l.why}`;
    messages.push({ role: 'assistant', content: said }, { role: 'user', content: `Blender ran shots/theiere/scene.py and this is wrong:\n${l.why}\nCorrect it, change nothing else, and give the whole file again.` });
}
row.seconds = Math.round((Date.now() - t0) / 1000); if (card.touched()) row.said = `we ended it: ${card.touched()}`; const seen = await card.end(); fs.writeFileSync(path.join(out, 'row.json'), JSON.stringify(row, null, 1)); console.log(`${seen}\n${row.said}; ${row.seconds} s, ${row.tokens.out} tokens written`);
if (fs.existsSync(path.join(out, 'turntable.mp4'))) execFileSync(python, ['-I', path.join(here, 'step0.py'), 'strip', path.join(out, 'turntable.mp4'), path.join(out, 'sheet.jpg')]);
