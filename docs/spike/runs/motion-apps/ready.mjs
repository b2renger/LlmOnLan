// The other form of step 1, measured beside the ten: five ready-made changes through EffectCraft's own command line, on the very works the
// model was given (step0.mjs keeps them as before-effect.ecproj). No model, no tool server, no app that stays alive: steps, then the drawing.
//   node ready.mjs <step 0's out folder> <new folder> <python, as for step0.mjs>
// What the person's words choose would come from the model, as the arguments of one call: the text, the place, the seconds, how much.
import { createRequire } from 'node:module'; import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
const here = import.meta.dirname; const { APPS, findApp } = createRequire(import.meta.url)(path.join(here, '../../../../shell/build/main/appsDoor.js'));
const [from, out, python] = process.argv.slice(2).map((p) => path.resolve(p)); if (fs.existsSync(out)) throw new Error(`${out} is there: a new folder`); os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL);
const cli = findApp(APPS.find((a) => a.id === 'effectcraft')); const run = (cwd, ...a) => execFileSync(cli, a, { cwd, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
const L = 3; const key = (p, time, value) => ['prop.addKey', { layer: L, path: p, time, value }]; const effect = (id, values = {}) => [['effect.apply', { effect: id, layers: [L] }], ...Object.entries(values).map(([k, value]) => ['prop.set', { layer: L, path: `effects/#1/${k}`, value }])];
const READY = {      // s: seconds of the shot, w and h: its size, one: the length of a picture
    date: () => [['layer.newText', { text: '31 décembre 2026', name: 'Date', size: 20, fill: '#ffffff', box: [40, 26, 440, 32] }]],      // a box: with `position` the text is centred on it, and half of it left the picture (first try)
    'noir-blanc': () => effect('ec.color.blackwhite'),
    zoom: ({ s }) => [key('transform/scale', 0, [100, 100, 100]), key('transform/scale', s, [125, 125, 125])],
    fondu: ({ s, one }) => [key('transform/opacity', s - one - .5, 100), key('transform/opacity', s - one, 0)],      // black ON the last picture
    grain: () => effect('ec.noise.addgrain', { viewingMode: 2, preset: 1, 'tweaking/intensity': .7 }),
};
for (const [id, steps] of Object.entries(READY)) {
    const c = JSON.parse(fs.readFileSync(path.join(from, id, 'case.json'), 'utf8')); const dir = path.join(out, id); const place = path.join(dir, 'place'); fs.mkdirSync(place, { recursive: true });
    fs.copyFileSync(path.join(c.place, 'shot.mp4'), path.join(place, 'shot.mp4')); fs.copyFileSync(path.join(from, id, 'before-effect.ecproj'), path.join(place, 'effect.ecproj')); fs.copyFileSync(path.join(from, id, 'control.mp4'), path.join(dir, 'control.mp4'));
    fs.writeFileSync(path.join(dir, 'steps.json'), JSON.stringify(steps({ s: c.frames / 30, one: 1 / 30, w: c.width, h: c.height }).map(([command, params]) => ({ command, params }))));
    const t = Date.now(); run(place, 'run', '--commands', path.join(dir, 'steps.json'), '--project', 'effect.ecproj', '--save'); const t2 = Date.now(); run(place, 'render', '--project', 'effect.ecproj', '--comp', '2', '--out', path.join(dir, 'after.mp4'), '--format', 'h264', '--audio', 'off'); const t3 = Date.now();
    fs.writeFileSync(path.join(dir, 'case.json'), JSON.stringify({ ...c, dir: dir.replace(/\\/g, '/'), place: place.replace(/\\/g, '/') })); let said; try { execFileSync(python, ['-I', path.join(here, 'step0.py'), 'judge', path.join(dir, 'case.json')]); said = JSON.parse(fs.readFileSync(path.join(dir, 'measures.json'), 'utf8')).failed; } catch (e) { said = [String(e.stderr || e.message).slice(-300)]; }
    console.log(`${id}: the change ${((t2 - t) / 1000).toFixed(1)} s, the drawing ${((t3 - t2) / 1000).toFixed(1)} s; ${said.length ? `a measure says no: ${said.join('; ')}` : 'the measures say yes'}`);
}
