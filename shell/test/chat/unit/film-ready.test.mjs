// @ts-check
// The ready-made films of LOL Motion (assets/films, renderer/chat/projects/film-ready.mjs), opened in Node with the real library and a canvas that
// draws nothing. What must stay true when the library, or a film, changes: every shot runs, from its first picture to its last; the fields find
// every one of its words, and put others in their place; and each word is whole and still for the time it takes to read it, in English, in French,
// and in a film about something else with longer words (test/docs-pictures/ready-other.json). How it looks: test/docs-pictures/ready-films.cjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { READY, readyFilm, withWords } from '../../../renderer/chat/projects/film-ready.mjs';
import { STYLES, LETTERS, readFilm } from '../../../renderer/chat/projects/film.mjs';
import { wordsIn } from '../../../renderer/chat/projects/film-words.mjs';
import { hurried } from '../../../assets/agent-page/lol-motion.mjs';

const SHELL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..'); const FILMS = path.join(SHELL, 'assets', 'films');
const read = async (/** @type {string} */ rel) => fs.readFileSync(path.join(FILMS, rel), 'utf8').replace(/\r\n/g, '\n');
const OTHER = JSON.parse(fs.readFileSync(path.join(SHELL, 'test', 'docs-pictures', 'ready-other.json'), 'utf8'));

/** The canvas's own matrix, as far as the styles ask of it. */
class Matrix {
  constructor(/** @type {number[]} */ m = [1, 0, 0, 1, 0, 0]) { [this.a, this.b, this.c, this.d, this.e, this.f] = m; }
  multiply(/** @type {any} */ n) { return new Matrix([this.a * n.a + this.c * n.b, this.b * n.a + this.d * n.b, this.a * n.c + this.c * n.d, this.b * n.c + this.d * n.d, this.a * n.e + this.c * n.f + this.e, this.b * n.e + this.d * n.f + this.f]); }
  inverse() { const q = this.a * this.d - this.b * this.c; return new Matrix([this.d / q, -this.b / q, -this.c / q, this.a / q, (this.c * this.f - this.d * this.e) / q, (this.b * this.e - this.a * this.f) / q]); }
  rotate(/** @type {number} */ d) { const r = d * Math.PI / 180; return this.multiply(new Matrix([Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0])); }
  scale(/** @type {number} */ x, y = x) { return this.multiply(new Matrix([x, 0, 0, y, 0, 0])); }
}
/** How wide the letters are: each film is read with wide ones and with narrow ones, since a title that is shrunk to its width when they are wide can be too high when they are not. */ let thin = 1;
/** A canvas that draws nothing: it measures letters as a bold sans serif does, about, and knows where its camera is. */
export function canvas() {
  /** @type {any} */ const c = { width: 1, height: 1, getContext: () => g, toDataURL: () => '', close() {}, transferToImageBitmap: () => c }; let m = new Matrix(); /** @type {Matrix[]} */ const kept = [];
  /** @type {any} */ const own = { canvas: c, font: '', globalAlpha: 1, save() { kept.push(m); }, restore() { m = kept.pop() || m; }, reset() { m = new Matrix(); }, resetTransform() { m = new Matrix(); }, getTransform: () => m,
    setTransform(/** @type {any} */ ...a) { m = typeof a[0] === 'object' ? a[0] : new Matrix(a); }, translate(/** @type {number} */ x, /** @type {number} */ y) { m = m.multiply(new Matrix([1, 0, 0, 1, x, y])); }, scale(/** @type {number} */ x, /** @type {number} */ y) { m = m.scale(x, y); }, rotate(/** @type {number} */ r) { m = m.rotate(r * 180 / Math.PI); },
    measureText: (/** @type {string} */ s) => { const px = (Number((/(\d+(\.\d+)?)px/.exec(own.font) || [])[1]) || 10); const w = s.length * px * (/anton/i.test(own.font) ? 0.46 : 0.56) * thin; return { width: w, actualBoundingBoxLeft: 0, actualBoundingBoxRight: w, actualBoundingBoxAscent: px * 0.73, actualBoundingBoxDescent: /[gjpqyç,]/.test(s) ? px * 0.2 : 0 }; },
    getImageData: (/** @type {number} */ _x, /** @type {number} */ _y, /** @type {number} */ w, /** @type {number} */ h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }), createImageData: (/** @type {number} */ w, /** @type {number} */ h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
    createPattern: () => ({ setTransform() {} }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }) };
  const g = new Proxy(own, { get: (o, k) => (k in o ? o[k] : /^lol/.test(String(k)) ? undefined : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  return c;
}
/** With the page the library asks for. @param {() => any} body */
export async function drawn(body) {
  const g = /** @type {any} */ (globalThis); const fake = /** @type {Record<string, any>} */ ({ document: { documentElement: { lang: 'en' }, createElement: canvas }, DOMMatrix: Matrix, OffscreenCanvas: class { constructor(/** @type {number} */ w, /** @type {number} */ h) { return Object.assign(canvas(), { width: w, height: h }); } }, Path2D: class { addPath() {} } });
  const was = Object.keys(fake).map((k) => /** @type {[string, any]} */ ([k, g[k]])); Object.assign(g, fake); try { return await body(); } finally { for (const [k, v] of was) if (v === undefined) delete g[k]; else g[k] = v; }
}
const need = (/** @type {string} */ s) => Math.max(0.9, 0.35 + 0.055 * s.length); const flat = (/** @type {string} */ s) => s.replace(/\s+/g, '');

export default (/** @type {any} */ test) => {
  const at = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-ready-')); let n = 0; process.on('exit', () => { try { fs.rmSync(at, { recursive: true, force: true }); } catch { /* the system's own cleaning takes it */ } });
  /** The film as its page has it: each shot's own program, on the real library. @param {Map<string, string>} files */
  async function open(files) {
    const dir = path.join(at, String(n += 1)); const lib = pathToFileURL(path.join(SHELL, 'assets', 'agent-page')).href;
    for (const [rel, text] of files) { fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true }); fs.writeFileSync(path.join(dir, rel), text.replace(/from '\/(lol-[a-z]+\.mjs)'/g, `from '${lib}/$1'`)); }
    const film = /** @type {any} */ (readFilm(String(files.get('film.json')))).film; const { style } = await import('../../../assets/agent-page/lol-styles.mjs'); const k = style(film.style, { palette: film.palette, letters: film.letters });
    const shots = []; for (const s of film.shots) shots.push({ name: s.name, seconds: s.seconds, ...(await import(pathToFileURL(path.join(dir, 'shots', s.id, 'shot.mjs')).href)).default(k) });
    return { film, k, shots };
  }
  /** What is wrong with a film, one line a fault. @param {Map<string, string>} files */
  async function faults(files) {
    const { film, k, shots } = await open(files); /** @type {string[]} */ const out = []; const W = film.width; const H = film.height;
    if (film.style === 'matiere') { const { stage } = await import('../../../assets/agent-page/lol-stage.mjs'); for (const s of stage(shots, { width: W, height: H, hex: k.hex })) out.push(...s.check({ seconds: s.seconds }).map((/** @type {string} */ x) => `${s.name}: ${x}`)); return out; }
    for (const [i, s] of shots.entries()) {
      const words = /** @type {any} */ (wordsIn(String(files.get(`shots/${film.shots[i].id}/shot.mjs`)))).words; /** @type {Map<string, number>} */ const read_ = new Map(); const c = canvas(); c.width = W; c.height = H; const g = c.getContext('2d'); /** @type {string[]} */ let now = []; /** @type {any[]} */ let boxes = []; /** @type {Map<string, number>} */ const over = new Map(); /** @type {any[]} */ const looks = [];
      const box = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {any} */ of) => { const m = g.getTransform(); const X = [x, x + w].map((v) => m.a * v + m.e).sort((a, b) => a - b); const Y = [y, y + h].map((v) => m.d * v + m.f); boxes.push({ x: X[0], y: Y[0], r: X[1], b: Y[1], ...of }); };
      g.lolThing = (/** @type {string} */ name, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => box(x, y, w, h, { thing: name });
      g.lolText = (/** @type {string} */ _l, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ size, /** @type {boolean} */ _f, /** @type {string} */ block) => {
        const m = g.getTransform(); const xs = [x, x + w].map((v) => m.a * v + m.e); const ys = [y, y + h].map((v) => m.d * v + m.f); if (xs[0] < -2 || xs[1] > W + 2 || ys[0] < -2 || ys[1] > H + 2) out.push(`${s.name}: “${block}” is cut`); else if (size * m.d < H / 45) out.push(`${s.name}: “${block}” is too small`); else { now.push(flat(block)); box(x, y, w, h, { block }); } };
      for (let t = 0; t < s.seconds; t += 0.1) { now = []; boxes = []; g.reset(); k.begin(g, t); await s.draw(g, t, { seconds: s.seconds, width: W, height: H }); for (const b of new Set(now)) read_.set(b, (read_.get(b) || 0) + 0.1); looks.push({ t, whole: new Map(boxes.filter((b) => b.block).map((b) => [b.block, b.block])) });
        // One text on another, or on a subject: the page's own rules (lol-motion.mjs `words`), for half a second.
        const met = new Set(); for (const a of boxes) if (a.block) for (const b of boxes) { if (b === a || b.block === a.block) continue; const area = (/** @type {any} */ v) => (v.r - v.x) * (v.b - v.y); const shared = Math.max(0, Math.min(a.r, b.r) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.y, b.y)); if (shared > (b.thing ? 0.14 * area(a) : 0.25 * Math.min(area(a), area(b)))) met.add(`${s.name}: “${a.block}” is on “${b.block || b.thing}”`); }
        for (const x of met) over.set(x, (over.get(x) || 0) + 0.1); }
      for (const [x, sec] of over) if (sec > 0.45) out.push(x);
      for (const x of await hurried(looks, s.seconds, async () => new Set())) out.push(`${s.name}: “${x.text}” is said by the film's own check`);
      for (const w of words) { const b = flat(w.text.replace(/\d+(?:[.,]\d+)?/g, '#')); const r = read_.get(b) || 0; if (r < need(w.text) - 0.05) out.push(`${s.name}: “${w.text}” is read for ${r.toFixed(1)} s, it needs ${need(w.text).toFixed(1)}`); }
    }
    return [...new Set(out)];
  }

  test('ready films: six, each with its picture, in styles, colours and letters that exist, two of them at least with matter and light, silent, 12 to 25 s', async () => {
    assert.deepEqual(fs.readdirSync(FILMS).sort(), [...READY].sort()); const all = [];
    for (const id of READY) {
      const { film } = /** @type {any} */ (readFilm((await readyFilm(id, 'en', read)).files.get('film.json') || '')); all.push(film.style); const s = film.shots.reduce((/** @type {number} */ a, /** @type {any} */ x) => a + x.seconds, 0);
      assert.ok(/** @type {any} */ (STYLES)[film.style].includes(film.palette) && LETTERS.includes(film.letters), id); assert.ok(s >= 12 && s <= 25, `${id}: ${s} s`); assert.doesNotMatch(JSON.stringify(film), /sound|"file"|"look"/, id); if (id === 'project') assert.equal(Math.round(s * 10) / 10, 20, 'it says twenty seconds');
      const card = fs.statSync(path.join(FILMS, id, 'card.webp')).size; assert.ok(card > 1000 && card < 20480, `${id}: ${card} bytes`);
    }
    assert.ok(all.filter((x) => x === 'matiere').length >= 2 && new Set(all).size >= 5, all.join());
  });

  test('ready films: the fields find every word of every shot, and nothing is worked out by the program: a film is changed to another subject with the fields alone', async () => {
    for (const id of READY) {
      const { files } = await readyFilm(id, 'en', read); const shots = [...files].filter(([f]) => /shot\.mjs$/.test(f)); assert.deepEqual(shots.map(([f]) => f.split('/')[1]), Object.keys(OTHER[id]), id);
      for (const [f, src] of shots) {
        const w = wordsIn(src); assert.ok(w && w.words.length && w.more === 0, `${id}/${f}`);
        // What the reader does not know of: a text that is drawn from another place would stay when the fields change.
        const bare = w.words.reduceRight((s, x) => s.slice(0, x.at) + s.slice(x.end), src); const left = (bare.match(/'[^'\n]*'|`[^`]*`/g) || []).filter((x) => /[A-ZÀ-Ý][a-zà-ÿ]|[a-zà-ÿ]{3} [a-zà-ÿ]/.test(x) && !/^'(?:inOut|(?:left|right) (?:low|high|side))'$/.test(x)); assert.deepEqual(left, [], `${id}/${f}: a text the fields do not show`);
        const next = withWords(src, OTHER[id][f.split('/')[1]]); assert.deepEqual(/** @type {any} */ (wordsIn(next)).words.map((/** @type {any} */ x) => x.text), OTHER[id][f.split('/')[1]]);
      }
      assert.doesNotMatch(await readyFilm(id, 'en', read).then((x) => x.files.get('look.mjs') || ''), /\.(?:title|text)\(|say:|print:/, `${id}: look.mjs has no word`);
    }
  });

  test('ready films: a French computer gets French words, any other one English', async () => {
    for (const id of READY) {
      const fr = await readyFilm(id, 'fr', read); const en = await readyFilm(id, 'de', read); const j = (/** @type {any} */ x) => JSON.parse(x.files.get('film.json'));
      assert.deepEqual([j(fr).lang, j(en).lang, j(fr).title === fr.title, j(fr).shots.map((/** @type {any} */ s) => s.id)], ['fr', 'en', true, j(en).shots.map((/** @type {any} */ s) => s.id)]); assert.match(String(fr.files.get('index.html')), /lang="fr"/);
      for (const [i, s] of j(fr).shots.entries()) { const e = j(en).shots[i]; assert.ok(s.ask !== e.ask && s.name && !('words' in s) && s.seconds === e.seconds, `${id}/${s.id}`); }
    }
  });

  test('the style says which texts are the labels of its bars: the check never says one of them went too soon', () => drawn(async () => {
    const { style } = await import('../../../assets/agent-page/lol-styles.mjs'); const k = style('papier'); const c = canvas(); c.width = 1920; c.height = 1080; const g = c.getContext('2d'); /** @type {any[]} */ const said = []; g.lolText = (/** @type {any[]} */ ...a) => said.push([a[0], !!a[8]]);
    k.begin(g, 0); k.bars(g, [['Year six', 12], ['Year seven', 30]]); k.text(g, 'Who comes by bicycle', { y: 40 }); assert.deepEqual(said, [['Year six', true], ['12', true], ['Year seven', true], ['30', true], ['Who comes by bicycle', false]]);
  }));

  for (const id of READY) test(`ready films: ${id} plays whole, and every word of it can be read, in English, in French and about something else`, () => drawn(async () => { for (thin of [1, 0.78]) {
    for (const lang of ['en', 'fr']) assert.deepEqual(await faults((await readyFilm(id, lang, read)).files), [], lang);
    const { files } = await readyFilm(id, 'en', read); for (const [s, l] of Object.entries(OTHER[id])) files.set(`shots/${s}/shot.mjs`, withWords(String(files.get(`shots/${s}/shot.mjs`)), /** @type {string[]} */ (l)));
    assert.deepEqual(await faults(files), [], 'another subject');
  } }), { timeoutMs: 60000 });
};
