// LOL_MOTION_PLAN step 7: does the farm's model make a film's shot in Blender from one sentence?
//   node blender-shots.mjs <write|draft|final> <out folder> [gate /v1] [at once] [ids]
// write: the model writes each scene.py, a Blender without a window runs it, its errors go back to the model, twice at most.
// draft, final: the pictures of the scenes already written, one at a time, with how long each took.
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const [how, out, gate = 'http://127.0.0.1:4000/v1', par = '3', only = ''] = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url)); const BLENDER = process.env.BLENDER_PATH || 'C:/Program Files/Blender Foundation/Blender 5.1/blender.exe';
const shots = JSON.parse(fs.readFileSync(path.join(here, 'shots.json'), 'utf8')).filter((s) => !only || only.split(',').includes(s.id));
const GUIDE = `You make one shot of a film in Blender 5.1. Answer with one Python program, in one \`\`\`python block, and nothing else.
The program runs in a new, EMPTY file, in a Blender without a window: no default cube, camera or light. It only builds the scene:
- the objects, each with a material; a ground or a background, so that no part of the picture is empty; a world colour;
- a light (a sun or an area light) strong enough, and a camera set as bpy.context.scene.camera, aimed at the subject with a Track To constraint on an empty, the whole subject in the picture (16:9);
- the movement, with keyframes from frame 1 to frame LAST. SECONDS, FPS and LAST are already defined. Something must move from the first picture to the last.
Do not set the size, the frame rate, the engine or the output, do not render, do not save: it is done after you.
Blender 5.1: obj.keyframe_insert(data_path="location", frame=f) works as before; action.fcurves no longer exists (to make a movement linear, set bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR' before the keyframes). A material's colour: mat.use_nodes = True, then the node of type 'BSDF_PRINCIPLED', input "Base Color" (R, G, B, 1). One unit is one metre.
Rotate a thing about its edge by placing its origin there or by a parent empty. Say nothing about the program.`;
const run = (dir, mode, s) => new Promise((done) => { const t0 = Date.now(); const p = spawn(BLENDER, ['-b', '--factory-startup', '--python-exit-code', '3', '-P', path.join(here, 'shot.py'), '--', path.join(dir, 'scene.py'), dir, mode, String(s.seconds)], { cwd: dir, windowsHide: true });
  let log = ''; p.stdout.on('data', (d) => { log += d; }); p.stderr.on('data', (d) => { log += d; }); const stop = setTimeout(() => p.kill(), mode === 'build' ? 60000 : 300000);
  p.on('close', (code) => { clearTimeout(stop); const m = /^SHOT (.*)$/m.exec(log); const info = m ? JSON.parse(m[1]) : null; const trace = /Traceback[\s\S]*?\n(?=\S*(Blender quit|Saved|Info|$))/.exec(log); fs.writeFileSync(path.join(dir, `${mode}.log`), log);
    done({ code, info, seconds: (Date.now() - t0) / 1000, why: info && info.faults.length ? info.faults.join('; ') : code ? (trace ? trace[0] : log.slice(-1500)) : '' }); }); });
let line = Promise.resolve(); const oneByOne = (f) => (line = line.then(f, f));
async function ask(messages) { const r = await fetch(`${gate}/chat/completions`, { method: 'POST', signal: AbortSignal.timeout(280000), headers: { 'content-type': 'application/json', authorization: 'Bearer none' }, body: JSON.stringify({ model: 'assistant', messages, max_tokens: 24000 }) });
  const j = await r.json(); if (!r.ok) throw new Error(`${r.status} ${JSON.stringify(j).slice(0, 300)}`); return { text: j.choices[0].message.content || '', tokens: j.usage?.completion_tokens }; }
const file = path.join(out, 'rows.json'); const rows = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {}; const keep = () => fs.writeFileSync(file, JSON.stringify(rows, null, 1)); fs.mkdirSync(out, { recursive: true });
async function write(s) { const dir = path.join(out, s.id); fs.mkdirSync(dir, { recursive: true }); const t0 = Date.now(); const messages = [{ role: 'system', content: GUIDE }, { role: 'user', content: `${s.say}\n(${s.seconds} seconds)` }]; const row = { say: s.say, tries: [], ok: false };
  for (let i = 0; i < 3 && !row.ok; i++) { let a; try { a = await ask(messages); } catch (e) { row.tries.push({ error: e.message }); break; } const code = (/```(?:python)?\s*\n([\s\S]*?)```/.exec(a.text) || [])[1] || ''; if (!code) { row.tries.push({ tokens: a.tokens, error: 'no program' }); messages.push({ role: 'user', content: 'Your answer had no ```python block. Answer with the whole program.' }); continue; }
    fs.writeFileSync(path.join(dir, 'scene.py'), code); fs.writeFileSync(path.join(dir, `scene-${i + 1}.py`), code); const b = await oneByOne(() => run(dir, 'build', s)); row.tries.push({ tokens: a.tokens, code: b.code, why: b.why.slice(-300), blender: +b.seconds.toFixed(1) }); row.ok = b.code === 0;
    if (!row.ok) messages.push({ role: 'assistant', content: a.text }, { role: 'user', content: `Blender says:\n${b.why.slice(-1500)}\n\nCorrect it, and answer with the whole program again.` }); }
  row.seconds = (Date.now() - t0) / 1000; rows[s.id] = { ...rows[s.id], ...row }; keep(); console.log(s.id, row.ok ? 'runs' : 'FAILS', `${row.tries.length} tries`, `${row.seconds.toFixed(0)} s`, row.tries.map((t) => t.tokens).join('+'), row.ok ? '' : row.tries.at(-1).why || row.tries.at(-1).error); }
if (how === 'write') { let n = 0; await Promise.all(Array.from({ length: +par }, async () => { while (n < shots.length) await write(shots[n++]); })); }
else for (const s of shots) { const dir = path.join(out, s.id); if (!rows[s.id]?.ok) continue; const r = await run(dir, how, s); rows[s.id][how] = { code: r.code, drawn: r.info?.drawn, all: +r.seconds.toFixed(1) }; keep(); console.log(s.id, how, r.code, `${r.info?.drawn} s of drawing, ${r.seconds.toFixed(1)} s in all`); }
