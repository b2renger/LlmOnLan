// A mark on a thing, by our own film library instead of AniCraft: where the thing is at each picture of the shot, worked out from the
// shot's own source with the library's own camera. No window, no app, no model: plain Node, then mark.py draws the mark on the finished
// shot and step0.py judges it by the measures the two drawings of step0.mjs were judged by.
//   node mark.mjs <film.mjs> <number of the shot, from 0> <the thing's name> <out folder> <python> [a second name…]
// The library is copied into the out folder with ONE function added (`where`, below): the whole of what the library would need to know.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)); const LIB = path.join(HERE, '..', '..', '..', '..', 'shell', 'assets', 'agent-page');
const [filmFile, n, key, outDir, python] = process.argv.slice(2); const lib = path.join(outDir, 'lib'); fs.mkdirSync(lib, { recursive: true });
for (const f of fs.readdirSync(LIB)) if (/^lol-(matter|figures|subjects|shapes)\.mjs$/.test(f)) fs.copyFileSync(path.join(LIB, f), path.join(lib, f));
// how thick a figure is, is measured on its painted picture, which plain Node does not have: a stand-in here (THICK), exact in the app
const figures = path.join(lib, 'lol-figures.mjs'); const top = 'export function topOf(r, edt) {'; const was = fs.readFileSync(figures, 'utf8'); if (was.split(top).length !== 2) throw new Error('topOf() has changed'); fs.writeFileSync(figures, was.replace(top, `${top} return ${Number(process.env.THICK || 0.4)};`));
const WHERE = `
/** Where a named thing stands in the picture at the second t: its middle and half its width and height, 0,0 the picture's middle, 1 its height. Null: out of the picture, or behind the eye. */
export function where(P, t, key) {
  const c = P.camera(t); const at = flat([P.things(t)[key]]).filter((f) => f.kind !== 'cut').map((f) => (f.kind === 'ball' ? { ...f, size: f.size.map((v) => v / 0.72) } : f)).flatMap(corners)   /* corners() counts a ball smaller than it is */.map((p) => seen(c, p)); if (!at.length || at.some((p) => p[2] < 0.05)) return null;
  const [x0, x1, y0, y1] = [0, 1].flatMap((j) => { const v = at.map((p) => p[j]); return [Math.min(...v), Math.max(...v)]; }); return x1 < -WIDE / 2 || x0 > WIDE / 2 || y1 < -0.5 || y0 > 0.5 ? null : { x: (x0 + x1) / 2, y: -(y0 + y1) / 2, w: (x1 - x0) / 2, h: (y1 - y0) / 2 };
}
`;
const src = fs.readFileSync(path.join(LIB, 'lol-stage.mjs'), 'utf8'); const last = 'return list.map((s, i) => (!s.things ? s : { ...s,'; if (src.split(last).length !== 2) throw new Error('stage() has changed');
fs.writeFileSync(path.join(lib, 'lol-stage.mjs'), src.replace(last, `${last} where: (t, key) => where(of(i), timeOf(of(i), t), key),`) + WHERE);
fs.writeFileSync(path.join(lib, 'lol-motion.mjs'), 'export const film = (o) => { globalThis.FILM = o; };\n'); fs.copyFileSync(filmFile, path.join(lib, 'film.mjs'));

// the letters' widths come from the film's own typeface: the camera makes room for a word, so a wrong width is a wrong place
const widths = new Map(); const wide = (text) => { if (!widths.has(text)) widths.set(text, JSON.parse(execFileSync(python, ['-I', path.join(HERE, 'mark.py'), 'width', path.join(LIB, 'lol-bricolage.ttf'), text], { encoding: 'utf8' }))); return widths.get(text); };
/** A canvas that draws nothing: it measures letters, and knows where it is after a move, a turn or a change of size. */
const canvas = () => {
  let m = [1, 0, 0, 1, 0, 0]; const kept = []; const by = ([a, b, c, d, e, f]) => { const [A, B, C, D, E, F] = m; m = [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F]; };
  const own = { font: '', letterSpacing: '0px', save() { kept.push(m); }, restore() { m = kept.pop() || m; }, translate: (x, y) => by([1, 0, 0, 1, x, y]), scale: (x, y) => by([x, 0, 0, y, 0, 0]), rotate: (r) => by([Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]), getTransform: () => ({ a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }), getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    measureText: (s) => { const px = Number((/(\d+(\.\d+)?)px/.exec(own.font) || [])[1]) || 10; const [w, up, down] = wide(s); return { width: w * px + s.length * (parseFloat(own.letterSpacing) || 0), actualBoundingBoxAscent: up * px, actualBoundingBoxDescent: down * px }; } };
  const g = new Proxy(own, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } }); const c = { width: 1, height: 1, getContext: () => g }; own.canvas = c; return c;
};
globalThis.document = { documentElement: { lang: 'fr' }, createElement: canvas };
await import(pathToFileURL(path.join(lib, 'film.mjs')).href); const film = globalThis.FILM; fs.writeFileSync(path.join(outDir, 'shots.json'), JSON.stringify(film.shots.map((s) => ({ name: s.name, seconds: s.seconds, ground: s.ground, size: s.size, to: s.to, from: s.from, see: s.see, leave: s.leave, words: s.words, marks: s.marks, things: String(s.things), more: String(s.more) })))); if (key === '-') process.exit(0);      // what the shots say, for words.mjs
const shot = film.shots[Number(n)]; const fps = film.fps || 30; const frames = Math.round(shot.seconds * fps);
const places = Array.from({ length: frames }, (_, i) => shot.where((i + 0.5) / fps, key)); fs.writeFileSync(path.join(outDir, 'places.json'), JSON.stringify({ key, fps, places }));
const f3 = (p) => (p ? `${p.x.toFixed(3)} ${p.y.toFixed(3)} ±${p.w.toFixed(3)} ±${p.h.toFixed(3)}` : 'not in the picture'); console.log(shot.name, frames, 'pictures;', key, 'at the start', f3(places[0]), '| middle', f3(places[frames >> 1]), '| end', f3(places[frames - 1]));
