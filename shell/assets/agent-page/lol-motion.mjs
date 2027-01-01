// lol-motion.mjs — a project page makes a film out of code (LOL_MOTION_PLAN steps 1 and 1b; the motion skill says how to use it).
// LlmOnLan serves this file at /lol-motion.mjs to a project's page on THIS computer only (the Preview, "Open in browser").
//
//   import { film, prog, style } from '/lol-motion.mjs';
//   const k = style('papier');
//   film({ title: 'Mon film', style: k, shots: [{ name: 'Titre', seconds: 4, draw(g, t) { k.set(g, 'mer'); k.title(g, 'Bonjour', { show: prog(t, 0, 1) }); } }] });
//
// One rule: draw(g, t) draws the picture at t seconds of its shot, from t alone. The film is then the same on a slow
// computer and on a fast one, and the page can look at any moment of it. The page plays it, shows a strip of its pictures
// with how much changes from one to the next, says what is wrong (console.error: LlmOnLan's page check hears it), and
// writes the .mp4 (lol-mediabunny.mjs: Mediabunny, MPL-2.0, unmodified).

import { style, drawing, waysFor } from './lol-styles.mjs';
import { clamp, mix, rand, path, circle, box, poly, morph } from './lol-shapes.mjs';

export { style, drawing, mix, rand, path, circle, box, poly, morph };

/** @typedef {CanvasRenderingContext2D} G */
/** @typedef {{name: string, seconds: number, start: number, fade: number, still: boolean, black: number, draw: Function, check: Function|null, hand: Function|null, own: ((text: string) => string)|null, lettered: Function|null, grounds: Set<string>, ways?: Map<any, number[]>, looked?: number, lost?: any}} Shot: `black`, the seconds it takes to end in black; `check`, what a shot knows is wrong with itself (lol-scene.mjs); `grounds`, the texts of it that were hard to read, which the style now puts a ground behind; `hand`, what a person made of the shot in another program (lol-film.mjs); `own`, for a shot that LlmOnLan draws from a person's table (lol-chart.mjs): what may be said in place of a text of it. Nothing of such a shot is said to the page check, and it is in no picture the farm's model looks at */

const RATE = 48000;          // the sound's samples a second
const SMALL = 160;           // a picture is compared at this width
const MOVED = 10;            // out of 255: a smaller change of a pixel is not one
const STRIP = 12;            // pictures in the strip: it fits the Preview, and one screenshot of it

const FR = typeof document !== 'undefined' && /^fr/i.test(document.documentElement.lang || '');
const say = FR ? {
  play: 'Lire', pause: 'Pause', time: 'Moment du film', sheet: 'Planche', back: 'Retour au film', make: 'Fabriquer le film (.mp4)', stop: 'Arrêter',
  making: (/** @type {number} */ i, /** @type {number} */ n) => `Image ${i} sur ${n}. Reste sur cette page.`, save: (/** @type {string} */ mb) => `Enregistrer le film (${mb} Mo)`,
  looking: 'Vérification…', fine: 'Rien à signaler.', changes: 'change', failed: 'Le film n\'a pas pu être fabriqué : ',
  noCodec: 'Ce navigateur ne sait pas fabriquer de vidéo de cette taille.', noSound: 'Ce navigateur ne sait pas ajouter le son.',
  shot: (/** @type {string} */ s) => `Plan « ${s} »`,
  stops: (/** @type {string} */ at, /** @type {string} */ why) => `s'arrête à ${at} : ${why}`,
  blank: 'ne dessine rien : une seule couleur du début à la fin.',
  still: 'ne bouge pas du tout. Fais bouger quelque chose avec t, ou écris still: true si c\'est voulu.',
  twice: 'donne deux images différentes pour le même moment. Dessine seulement à partir de t : rand(i) au lieu de Math.random, pas de Date.now, pas de variable qui grandit à chaque image.',
  cut: (/** @type {string} */ s, /** @type {string} */ at) => `le texte « ${s} » est coupé par le bord de l'image à ${at}.`,
  faint: (/** @type {string} */ s, /** @type {string} */ at) => `le texte « ${s} » se détache mal du fond à ${at} : change sa couleur ou sa place.`,
  on: (/** @type {string} */ a, /** @type {string} */ b, /** @type {string} */ at) => `le texte « ${a} » passe sur « ${b} » à ${at} : déplace l'un des deux.`,
  backwards: (/** @type {string} */ at) => `une personne marche à reculons à ${at} : elle va d'un côté et regarde de l'autre. Vers la gauche il faut face: -1, vers la droite aucun face.`,
  head: (/** @type {string} */ at) => `la tête de la personne est coupée par le haut de l'image à ${at} : baisse-la (y plus grand), ou recule la caméra.`,
  away: (/** @type {string} */ s) => `« ${s} » n'est jamais dans l'image. x et y se comptent en pixels depuis le coin en haut à gauche ; y, ses pieds, vers le bas.`,
  over: (/** @type {string} */ a, /** @type {string} */ b, /** @type {string} */ at) => `les textes « ${a} » et « ${b} » sont l'un sur l'autre à ${at}.`,
  brief: (/** @type {string} */ s, /** @type {number} */ n, /** @type {string} */ whole, /** @type {string} */ must) => `le texte « ${s} » n'est entier que pendant ${whole}, et il faut ${must} pour lire ses ${n} mots : montre-le plus tôt ou laisse-le plus longtemps ; change ses mots seulement si cela ne suffit pas.`,
  tiny: (/** @type {string} */ s, /** @type {number} */ px, /** @type {number} */ min) => `le texte « ${s} » est trop petit pour être lu (${px} px : au moins ${min}).`,
  long: (/** @type {string} */ f, /** @type {string} */ a, /** @type {string} */ b) => `Le son ${f} finit à ${a} et le film à ${b} : la fin du son est coupée. Pour une musique, écris loop: true.`,
  gone: (/** @type {string} */ f) => `${f} n'est pas dans le projet.`,
  ofTable: (/** @type {string} */ f) => `${f} a été fait avec un tableau de la personne : aucun programme ne le montre. Son plan est une ligne de film.json, avec "file", et rien d'autre.`,
  plain: (/** @type {string} */ f) => `cut: true enlève un fond uni, et celui de ${f} ne l'est pas : montre l'image entière, ou demande une image sur fond uni.`,
} : {
  play: 'Play', pause: 'Pause', time: 'Moment of the film', sheet: 'Contact sheet', back: 'Back to the film', make: 'Make the film (.mp4)', stop: 'Stop',
  making: (/** @type {number} */ i, /** @type {number} */ n) => `Picture ${i} of ${n}. Stay on this page.`, save: (/** @type {string} */ mb) => `Save the film (${mb} MB)`,
  looking: 'Checking…', fine: 'Nothing to report.', changes: 'changes', failed: 'The film could not be made: ',
  noCodec: 'This browser can\'t make a video of this size.', noSound: 'This browser can\'t add the sound.',
  shot: (/** @type {string} */ s) => `Shot “${s}”`,
  stops: (/** @type {string} */ at, /** @type {string} */ why) => `stops at ${at}: ${why}`,
  blank: 'draws nothing: one colour from start to end.',
  still: 'does not move at all. Make something move with t, or write still: true if that is meant.',
  twice: 'gives two different pictures for the same moment. Draw from t alone: rand(i) instead of Math.random, no Date.now, no variable that grows with each picture.',
  cut: (/** @type {string} */ s, /** @type {string} */ at) => `the text “${s}” is cut by the edge of the picture at ${at}.`,
  faint: (/** @type {string} */ s, /** @type {string} */ at) => `the text “${s}” hardly stands out from what is behind it at ${at}: change its colour or its place.`,
  on: (/** @type {string} */ a, /** @type {string} */ b, /** @type {string} */ at) => `the text “${a}” goes over “${b}” at ${at}: move one of the two.`,
  backwards: (/** @type {string} */ at) => `a person walks backwards at ${at}: they go one way and look the other. To the left it takes face: -1, to the right no face.`,
  head: (/** @type {string} */ at) => `the person's head is cut by the top of the picture at ${at}: put them lower (a larger y), or move the camera back.`,
  away: (/** @type {string} */ s) => `“${s}” is never in the picture. x and y count in pixels from the top left corner; y, its foot, goes down.`,
  over: (/** @type {string} */ a, /** @type {string} */ b, /** @type {string} */ at) => `the texts “${a}” and “${b}” are on top of each other at ${at}.`,
  brief: (/** @type {string} */ s, /** @type {number} */ n, /** @type {string} */ whole, /** @type {string} */ must) => `the text “${s}” is whole for ${whole} only, and its ${n} words take ${must} to read: show it sooner or let it go later; change its words only if that is not enough.`,
  tiny: (/** @type {string} */ s, /** @type {number} */ px, /** @type {number} */ min) => `the text “${s}” is too small to read (${px} px: at least ${min}).`,
  long: (/** @type {string} */ f, /** @type {string} */ a, /** @type {string} */ b) => `The sound ${f} ends at ${a} and the film at ${b}: the end of the sound is cut. For a music, write loop: true.`,
  gone: (/** @type {string} */ f) => `${f} is not in the project.`,
  ofTable: (/** @type {string} */ f) => `${f} was made of a table of the person's: no program shows it. Its shot is a line of film.json, with "file", and nothing else.`,
  plain: (/** @type {string} */ f) => `cut: true takes away a plain ground, and the one of ${f} is not: show the whole picture, or ask for one on a plain ground.`,
};
const secs = (/** @type {number} */ t) => `${FR ? t.toFixed(1).replace('.', ',') : t.toFixed(1)} s`;

// ---- what a shot draws with ----------------------------------------------------------------------------------------

/** @type {Record<string, (x: number) => number>} */
const EASE = {
  linear: (x) => x, in: (x) => x ** 3, out: (x) => 1 - (1 - x) ** 3, inOut: (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2),
  back: (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2,   // goes a little past its place, then settles
};
/** How far a movement is, that starts at `from` seconds and ends at `to`: 0 before and 1 after, exactly (a circle refuses a radius of -1e-14). `ease`: linear, in, out, inOut, back. @param {number} t @param {number} from @param {number} to @param {string} [ease] */
export const prog = (t, from, to, ease = 'out') => (t <= from ? 0 : t >= to ? 1 : (EASE[ease] || EASE.out)((t - from) / (to - from)));
/** How black a shot that ends in black is at `t`, 0 to 1: all of it a twentieth of a second before its end, so that its last picture is; and it stays so while the next one comes. @param {number} t @param {number} seconds @param {number} black */
export const blackAt = (t, seconds, black) => (black > 0 ? prog(t, seconds - 0.05 - black, seconds - 0.05, 'linear') : 0);
/** How much of each other two boxes cover. @param {any} a @param {any} b */
const shared = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** Is this thing behind these words, so that they are hard to read? One as tall as the picture is its ground (a night sky drawn behind everything), but for a person seen from near. @param {any} a the words @param {any} b @param {number} H */
export const behind = (a, b, H) => !!b.thing && (b.h < 0.9 * H || b.s === 'person') && shared(a, b) > 0.14 * a.w * a.h;
/** Black over the whole picture, whatever the shot left behind: a camera, a mask. @param {any} g @param {number} p */
export function darken(g, p) { if (!p) return; for (let i = 0; i < 40; i += 1) g.restore(); g.resetTransform(); g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.globalAlpha = p; g.fillStyle = '#000000'; g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.globalAlpha = 1; }
const bytes = async (/** @type {string} */ file) => {
  const r = await fetch(file).catch(() => null);
  if (!r || !r.ok) throw new Error(r && r.status === 403 ? say.ofTable(file) : say.gone(file));
  return r.blob();
};
/**
 * The plain ground round a logo or a drawing is taken away, from its edges only: a white closed inside it stays. The rim keeps the colour of the mark, seen through as much as
 * the ground was in it: no pale edge. A picture whose edge is mostly transparent has no ground to lose: it stays as it is. False, and nothing changed, when the ground is not plain. ponytail: one colour of ground, a mark at least a third of a channel away from it; a photo of a room needs a model that cuts out.
 * @param {Uint8ClampedArray} px the picture, RGBA @param {number} w @param {number} h
 */
export function cutOut(px, w, h) {
  const n = w * h; const edge = [...Array.from({ length: w }, (_, x) => [x, n - 1 - x]), ...Array.from({ length: h }, (_, y) => [y * w, y * w + w - 1])].flat(); const was = px.slice();
  const clear = (/** @type {number} */ i) => was[i * 4 + 3] < 8; const seen = edge.filter((i) => !clear(i)); if (seen.length < edge.length / 2) return true;   // a transparent point is written as black: a dark logo went with it
  const ground = [0, 1, 2].map((j) => seen.map((i) => was[i * 4 + j]).sort((a, b) => a - b)[seen.length >> 1]); const off = (/** @type {number} */ i) => ground.map((v, j) => Math.abs(was[i * 4 + j] - v)); const sum = (/** @type {number} */ i) => off(i).reduce((a, b) => a + b);
  const plain = (/** @type {number} */ i) => clear(i) || Math.max(...off(i)) < 60; const from = edge.filter(plain); if (from.length < edge.length * 0.7) return false;
  const out = new Uint8Array(n); const todo = from; for (const i of from) out[i] = 1;
  while (todo.length) { const i = /** @type {number} */ (todo.pop()); const x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < n && !out[j] && plain(j)) { out[j] = 1; todo.push(j); } }
  /** The points round this one, four away at most, nearest first. */ const round = (/** @type {number} */ i) => SQUARE.filter(([a, b]) => i % w + a >= 0 && i % w + a < w && i + b * w >= 0 && i + b * w < n).map(([a, b]) => i + a + b * w);
  /** Is there a point of the ground (1) or of the mark (0) that near? */ const near = (/** @type {number} */ i, /** @type {number} */ r, /** @type {number} */ v) => { const x = i % w; const y = (i - x) / w; for (let b = Math.max(0, y - r); b <= Math.min(h - 1, y + r); b += 1) for (let a = Math.max(0, x - r); a <= Math.min(w - 1, x + r); a += 1) if (out[a + b * w] === v) return true; return false; };
  for (let i = 0; i < n; i += 1) {
    if (out[i] && !near(i, 1, 0)) { px[i * 4 + 3] = 0; continue; } if (!out[i] && !near(i, 2, 1)) continue;
    const mark = round(i).filter((j) => !out[j]); const own = mark.find((j) => !near(j, 2, 1)) ?? mark.reduce((a, b) => (sum(b) > sum(a) ? b : a), mark[0]);   // a line too thin to have an inside: its strongest point
    const a = Math.min(1, sum(i) / Math.max(1, sum(own))); if (a < 1) { for (const j of [0, 1, 2]) px[i * 4 + j] = was[own * 4 + j]; px[i * 4 + 3] = Math.round(a * was[i * 4 + 3]); }
  }
  return true;
}
const SQUARE = Array.from({ length: 81 }, (_, i) => [i % 9 - 4, Math.floor(i / 9) - 4]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
/** A picture of the project (PNG, JPEG, WebP, SVG): `const photo = await picture('refs/photo.jpg')`, before film(). `cut`: without the plain ground round it, for a logo. @param {string} file @param {{cut?: boolean}} [o] @returns {Promise<any>} */
export async function picture(file, o = {}) {
  const img = new Image();
  img.src = URL.createObjectURL(await bytes(file));
  await img.decode(); if (!o.cut) return img;
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = /** @type {G} */ (c.getContext('2d', { willReadFrequently: true })); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height);
  if (!cutOut(d.data, c.width, c.height)) throw new Error(say.plain(file)); g.putImageData(d, 0, 0); return Object.assign(c, { lolCut: true });
}

const bunny = () => import(/** @type {any} */ ('/lol-mediabunny.mjs'));
/** A video of the project (mp4, webm, mov): `const c = await clip('vague.mp4')` before film(), then in draw, which becomes async,
 * `k.photo(g, await c.at(t))`. Every picture is the exact one of that moment. @param {string} file */
export async function clip(file) {
  const M = await bunny(); const blob = await bytes(file);
  const input = new M.Input({ source: new M.BlobSource(blob), formats: M.ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error(say.gone(file));
  const seconds = await track.computeDuration();
  if (typeof VideoDecoder === 'undefined') return played(blob, seconds, track.displayWidth, track.displayHeight);
  const sink = new M.CanvasSink(track);
  /** @type {any} */ let frames = null; /** @type {any} */ let now = null; /** @type {any} */ let next = null;
  return {
    seconds, width: track.displayWidth, height: track.displayHeight,
    /** @param {number} t @returns {Promise<HTMLCanvasElement|OffscreenCanvas>} */
    async at(t) {
      const want = clamp(t, 0, Math.max(0, seconds - 0.001));
      // Read on from where it is: a film asks for its pictures in order. Going back, or far ahead, starts again.
      if (!now || want < now.timestamp || want > now.timestamp + 2) {
        if (frames) await frames.return();
        frames = sink.canvases(want);
        now = (await frames.next()).value || now;
        next = (await frames.next()).value || null;
      }
      while (next && next.timestamp <= want + 1e-4) { now = next; next = (await frames.next()).value || null; }
      return now.canvas;
    },
  };
}
/** The same, by a <video>: a browser gives its decoder to https and to this computer only, and a film shared on the network is opened at http://… It is sent to each moment, and what it shows there is
 * drawn: slower, and the picture where the browser stops, that of the moment or the one beside it. @param {Blob} blob @param {number} seconds @param {number} width @param {number} height */
async function played(blob, seconds, width, height) {
  const v = document.createElement('video'); v.muted = v.playsInline = true; v.preload = 'auto'; const c = document.createElement('canvas'); c.width = width; c.height = height; const g = /** @type {G} */ (c.getContext('2d')); let last = -1;
  const till = (/** @type {string} */ on, /** @type {() => void} */ go) => new Promise((ok, no) => { v.addEventListener(on, ok, { once: true }); v.onerror = () => no(new Error((v.error && v.error.message) || 'video')); go(); });
  await till('loadedmetadata', () => { v.src = URL.createObjectURL(blob); });
  return { seconds, width, height, async at(/** @type {number} */ t) {
    const want = clamp(t, 0, Math.max(0, seconds - 0.001)); if (want === last) return c;
    await till('seeked', () => { v.currentTime = want + 0.001; }); g.clearRect(0, 0, width, height); g.drawImage(v, 0, 0, width, height); last = want; return c;      // a moment more: at 0.0333 it would still show the picture before
  } };
}

/** @type {Map<string, Promise<AudioBuffer>>} */ const heard = new Map();
function hear(/** @type {string} */ file) {
  let p = heard.get(file);
  if (!p) { p = bytes(file).then((b) => b.arrayBuffer()).then((b) => new OfflineAudioContext(2, 1, RATE).decodeAudioData(b)); heard.set(file, p); }
  return p;
}

/** An animated WebP (AniCraft's) taken apart: each of its pictures as a file of its own, its place, its milliseconds, whether it is mixed with what is there, and whether its place is emptied after it. No pictures in it: a still.
 * For a browser that cannot be asked for them (ImageDecoder: Safari has it since 27.3, and no browser gives it to a page at http://…). @param {ArrayBuffer} data */
export function framesOf(data) {
  const b = new Uint8Array(data); const v = new DataView(data); const word = (/** @type {number} */ i) => String.fromCharCode(...b.subarray(i, i + 4)); const three = (/** @type {number} */ i) => b[i] | b[i + 1] << 8 | b[i + 2] << 16;
  if (b.length < 30 || word(0) !== 'RIFF' || word(8) !== 'WEBP') throw new Error('WebP?');
  let size = [0, 0]; const frames = [];
  for (let i = 12; i + 8 <= b.length;) {
    const n = v.getUint32(i + 4, true); const at = i + 8; const is = word(i); i = at + n + (n & 1);
    if (is === 'VP8X') size = [three(at + 4) + 1, three(at + 7) + 1];
    if (is !== 'ANMF') continue;
    const body = b.subarray(at + 16, at + n); const file = new Uint8Array(30 + body.length); const w = new DataView(file.buffer);
    file.set([...'RIFF\0\0\0\0WEBPVP8X'].map((x) => x.charCodeAt(0))); w.setUint32(4, 22 + body.length, true); w.setUint32(16, 10, true); file[20] = 16; file.set(b.subarray(at + 6, at + 12), 24); file.set(body, 30);      // its width and height are written there as here
    frames.push({ file, x: three(at) * 2, y: three(at + 3) * 2, w: three(at + 6) + 1, h: three(at + 9) + 1, ms: three(at + 12), mix: !(b[at + 15] & 2), gone: !!(b[at + 15] & 1) });
  }
  return { width: size[0], height: size[1], frames };
}

/**
 * The texts of a shot that go before they are read, the worst first: 0.4 s to see one, which it has while it comes, then 0.3 s a word while it is whole. Said when a quarter of that is missing, and one word's time at least.
 * `looks`: which texts are whole at some moments of the shot, each by its key; `there(t)`: the keys at one more moment, asked only for a text those looks don't show long enough. A doubt counts as time to read.
 * `from`: when the passage from the shot before is half done; `after`: how long the shot is still seen after its end.
 * @param {{t: number, whole: Map<string, string>}[]} looks @param {number} seconds @param {(t: number) => Promise<Set<string>>} there @param {number} [from] @param {number} [after] @returns {Promise<{text: string, words: number, whole: number, must: number}[]>}
 */
export async function hurried(looks, seconds, there, from = 0, after = 0) {
  const all = [...new Set(looks.flatMap((l) => [...l.whole.keys()]))]; const out = [];
  for (const key of all) {
    const stem = key.replace(/[^\p{L}#]+$/u, ''); if (all.some((x) => x !== key && x.startsWith(stem))) continue;   // written a letter at a time, behind a cursor or not: each step of it is a text
    const i = looks.findIndex((l) => l.whole.has(key)); const j = looks.findLastIndex((l) => l.whole.has(key)); const text = String(looks[j].whole.get(key)); const words = (text.match(/\S*[\p{L}\p{N}]\S*/gu) || []).length; const must = 0.3 * words; const least = Math.min(must - 0.3, 0.75 * must);
    let whole = looks[j].t - Math.max(from, looks[i].t); if (whole >= least) continue;
    const edge = async (/** @type {number} */ yes, /** @type {number} */ no) => { for (let n = 0; n < 4; n += 1) { const t = (yes + no) / 2; if ((await there(t)).has(key)) yes = t; else no = t; } return no; };
    const begins = await edge(looks[i].t, i ? looks[i - 1].t : 0); const ends = await edge(looks[j].t, j < looks.length - 1 ? looks[j + 1].t : seconds);
    whole = Math.max(0, ends - Math.max(from, begins)) + (ends >= seconds ? after : 0); if (whole < least) out.push({ text, words, whole, must });
  }
  return out.sort((a, b) => a.whole - a.must - b.whole + b.must);
}

// ---- the film ------------------------------------------------------------------------------------------------------

/**
 * The film, its player and its .mp4. A shot's `seconds` may be left out when it has a `sound` (a voice): it then lasts as long as
 * the voice, and a little more. `style`: what style('papier') gives; without one, `draw` paints everything itself on `background`. `enter`: the passage
 * from the shot before ('cut', or a name of the style's ENTER; the style's own when left out), over `fade` seconds. `black`: it ends in black, over so many seconds. `sound` on the film: a music, `volume` 0 to 1, `loop: true` so that
 * it lasts as long as the film, whatever its own length.
 * @param {{title?: string, style?: any, blur?: boolean, width?: number, height?: number, fps?: number, background?: string, sound?: any,
 *   shots: {name?: string, seconds?: number, sound?: string, fade?: number, enter?: string, still?: boolean, black?: number, draw: (g: G, t: number, shot: {seconds: number, width: number, height: number}) => any}[]}} o
 */
export async function film(o) {
  const W = Math.round((o.width || 1920) / 2) * 2; const H = Math.round((o.height || 1080) / 2) * 2;
  const fps = o.fps || 30; const art = o.style || null; const ground = o.background || (art ? '#000000' : '#0f1115');
  if (!Array.isArray(o.shots) || !o.shots.length) throw new Error('film({ shots: [ … ] }): at least one shot.');

  /** @type {{file: string, buffer: AudioBuffer, at: number, volume: number, loop: boolean}[]} */ const sounds = [];
  /** @type {Shot[]} */ const shots = [];
  let total = 0;
  for (const [i, s] of o.shots.entries()) {
    const name = String(s.name || i + 1);
    if (typeof s.draw !== 'function') throw new Error(`${say.shot(name)}: draw(g, t)?`);
    const voice = s.sound ? await hear(s.sound) : null;
    const seconds = Number(s.seconds) > 0 ? Number(s.seconds) : voice ? voice.duration + 0.6 : 0;
    if (!seconds) throw new Error(`${say.shot(name)}: seconds?`);
    if (voice) sounds.push({ file: String(s.sound), buffer: voice, at: total, volume: 1, loop: false });
    const enter = s.enter ?? (art && i ? art.enter : 'fade'); const lasts = s.fade ?? (art && i ? 0.8 : 0);
    shots.push({ name, seconds, start: total, fade: enter === 'cut' ? 0 : clamp(Number(lasts) || 0, 0, seconds), enter, still: !!s.still, black: clamp(Number(s.black) || 0, 0, seconds), draw: s.draw, check: /** @type {any} */ (s).check || null, hand: /** @type {any} */ (s).hand || null, own: /** @type {any} */ (s).own || null, lettered: /** @type {any} */ (s).lettered || null, grounds: new Set() });
    total += seconds;
  }
  for (const x of o.sound ? [].concat(o.sound) : []) {
    const s = /** @type {any} */ (typeof x === 'string' ? { file: x } : x);
    sounds.push({ file: s.file, buffer: await hear(s.file), at: Number(s.at) || 0, volume: s.volume ?? 1, loop: !!s.loop });
  }
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));   // a canvas does not wait for a font by itself

  // Drawn apart, then shown at once: a shot that waits for its clip never shows half a picture.
  /** @type {null | {s: string, x: number, y: number, w: number, h: number, size: number}[]} */ let texts = null; /** @type {Set<string>|null} */ let whole = null;   // `whole`: only which texts are, while the check asks for nothing else
  const few = document.createElement('canvas'); few.width = 8; few.height = 4; const bg = /** @type {G} */ (few.getContext('2d', { willReadFrequently: true }));
  const sheet = () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = /** @type {G} */ (c.getContext('2d'));
    const real = g.fillText.bind(g);
    g.fillText = (/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y, /** @type {number|undefined} */ most) => {
      if (most === undefined) real(s, x, y); else real(s, x, y, most);
      if (texts && !(/** @type {any} */ (g).lolQuiet)) note(g, String(s), x, y);
    };
    // What a style puts: a title that goes over somebody is hard to read, and the maker of the film does not see it.
    /** @type {any} */ (g).lolThing = (/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {{way: number, x: number}|null} */ walks) => { if (texts) { const n = texts.length; put(g, s, x, y, [[0, 0], [w, 0], [0, h], [w, h]], H); if (texts.length > n) Object.assign(/** @type {any} */ (texts[n]), { thing: true, walks }); } };
    // A style draws a line of text letter by letter: it says the whole line once. `label`: of a chart, whose time to read is never asked.
    /** @type {any} */ (g).lolText = (/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h, /** @type {number} */ size, /** @type {boolean} */ faint, /** @type {string} */ block, /** @type {boolean} */ label) => { if (whole) whole.add(block); if (texts) { put(g, s, x, y, [[0, 0], [w, 0], [0, h], [w, h]], size); Object.assign(/** @type {any} */ (texts[texts.length - 1]), { block, label, ...(faint ? { faint, ground: !!on.s && on.s.grounds.has(block) } : {}) }); } };
    /** A text the check found hard to read here: the style puts a ground behind it. */
    /** @type {any} */ (g).lolGround = (/** @type {string} */ block) => !!on.s && on.s.grounds.has(block);
    /** The colour behind a line of text, before it is drawn; only while the check looks. */
    /** @type {any} */ (g).lolBehind = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ w, /** @type {number} */ h) => { if (!texts) return null; const k = g.getTransform(); const a = k.transformPoint(new DOMPoint(x, y)); const b = k.transformPoint(new DOMPoint(x + w, y + h)); bg.clearRect(0, 0, 8, 4); bg.drawImage(c, a.x, a.y, Math.max(1, b.x - a.x), Math.max(1, b.y - a.y), 0, 0, 8, 4); const d = bg.getImageData(0, 0, 8, 4).data; return Array.from({ length: 8 }, (_, x8) => [0, 1, 2].map((j) => (d[x8 * 4 + j] + d[32 + x8 * 4 + j] + d[64 + x8 * 4 + j] + d[96 + x8 * 4 + j]) / 4)); };
    const on = { c, g, s: /** @type {Shot|null} */ (null) };
    return on;
  };
  function note(/** @type {G} */ g, /** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y) {
    const faint = /^rgba\(.*,\s*([\d.]+)\)$/.exec(String(g.fillStyle));
    if (!s.trim() || g.globalAlpha * (faint ? Number(faint[1]) : 1) < 0.5) return;
    const m = g.measureText(s);
    put(g, s, x, y, [[-m.actualBoundingBoxLeft, -m.actualBoundingBoxAscent], [m.actualBoundingBoxRight, -m.actualBoundingBoxAscent], [-m.actualBoundingBoxLeft, m.actualBoundingBoxDescent], [m.actualBoundingBoxRight, m.actualBoundingBoxDescent]], parseFloat((/([\d.]+)px/.exec(g.font) || ['', '0'])[1]));
  }
  /** Where a text is: on the picture (after the camera), and in its own shot (before). */
  function put(/** @type {G} */ g, /** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y, /** @type {number[][]} */ box, /** @type {number} */ size) {
    const k = g.getTransform(); const at = box.map(([a, b]) => k.transformPoint(new DOMPoint(x + a, y + b)));
    const l = Math.min(...at.map((p) => p.x)); const t = Math.min(...at.map((p) => p.y));
    /** @type {any[]} */ (texts).push({ s: whose && whose.own ? whose.own(s) : s, x: l, y: t, w: Math.max(...at.map((p) => p.x)) - l, h: Math.max(...at.map((p) => p.y)) - t, size: size * Math.hypot(k.c, k.d), ox: x, oy: y });
  }
  const work = sheet(); const under = sheet(); const over = sheet();
  /** @type {Shot|null} */ let whose = null; /** While the farm's model is shown a picture: a chart of the person's table is left out of it. */ let veiled = false;
  let bare = false;   // while the check looks: the ground still, no grain
  /** How much of the work done by hand is drawn: 2 all of it (the film), 1 the effects without the drawing (what a drawing is made over), 0 none of it (what the agent drew). */ let hands = 2;
  let dark = 0;       // how black the picture just painted is: a shot may end in black
  const finish = (/** @type {number} */ T) => { if (art) art.finish(work.g, T); darken(work.g, dark); };   // the grain is light: black goes over it too
  /** @type {Shot|null} */ let one = null;   // this shot alone, from its own start: no passage from the shot before, no grain
  const of = (/** @type {Shot} */ s) => ({ seconds: s.seconds, width: W, height: H, hex: art ? art.hex : null });
  async function paint(/** @type {{c: HTMLCanvasElement, g: G, s: Shot|null}} */ to, /** @type {Shot|null} */ s, /** @type {number} */ t) {
    to.g.reset(); to.s = whose = s; dark = 0;
    if (whole) { to.g.beginPath(); to.g.clip(); }   // only which texts are whole: nothing is drawn
    const at = art && art.step ? Math.floor(t * art.step + 1e-6) / art.step : t;
    if (art) { art.begin(to.g, at, bare); to.g.save(); } else { to.g.fillStyle = ground; to.g.fillRect(0, 0, W, H); }
    if (!s || (veiled && s.own)) return;
    const o = of(s);
    if (s.hand && hands) await s.hand(to.g, t, o, () => drawn(to.g, s, at, o), hands); else await drawn(to.g, s, at, o);
    if (s.lettered && !one && !veiled) s.lettered(to.g, at);   // the words over a picture or a clip: not in what goes to another program, nor to the farm's model
    if (hands === 2) darken(to.g, dark = blackAt(t, s.seconds, s.black));   // not what a drawing is made over, or it would be there twice
  }
  /** A shot's own picture, then the marks it asked for (k.mark), over all of it. From which side an arrow comes is chosen once for the shot, on moments of it that are drawn nowhere (waysFor): it would jump to the other side when its thing crosses the picture. */
  async function drawn(/** @type {G} */ g, /** @type {Shot} */ s, /** @type {number} */ at, /** @type {any} */ o) {
    await s.draw(g, at, o); const had = art && !whole && art.marked && art.marked(); if (!had) return;
    const heard = texts; texts = null; const look = async (/** @type {number} */ n) => { const aside = sheet(); /** @type {any[]} */ const looks = []; for (let i = 0; i < n; i += 1) { const t = s.seconds * (i + 0.5) / n; aside.g.reset(); aside.g.beginPath(); aside.g.clip(); art.begin(aside.g, t, true); await s.draw(aside.g, t, o); const x = art.marked(); if (x) looks.push(x); } return looks; };
    /** @type {any} */ let ways = null; try { ways = await waysFor(s, had, look, { width: W, height: H }); } finally { texts = heard; }
    art.marks(g, had, ways);
  }
  /** One at a time: the check, the player and the .mp4 share the canvases and the clips. @type {Promise<any>} */ let line = Promise.resolve();
  const alone = (/** @type {() => Promise<any>} */ fn) => { const p = line.then(fn); line = p.catch(() => null); return p; };
  /** What the next picture is for, told to lol-matter.mjs, whose pictures cost a graphics card dear: 'film' whole, 'play' as large as this computer keeps up with, 'draft' for the eye of the check. */
  const pace = (/** @type {'film'|'play'|'draft'} */ want) => { const p = /** @type {any} */ (globalThis).lolPace; if (p) p.want = want; return p; };
  async function seek(/** @type {number} */ T, raw = bare) {
    if (one) { await paint(work, one, Math.min(T, one.seconds - 1e-6)); return; }
    const now = clamp(T, 0, total - 1e-6);
    const i = shots.findLastIndex((s) => s.start <= now); const s = shots[i]; const t = now - s.start;
    if (t >= s.fade) { await paint(work, s, t); if (!raw) finish(now); return; }
    // Each on its own canvas: a transform or a clip one of them leaves behind never touches the other.
    const heard = texts; texts = null; await paint(under, i ? shots[i - 1] : null, i ? shots[i - 1].seconds + t : 0); texts = heard;   // the shot that leaves is not looked at again
    await paint(over, s, t);
    work.g.reset();
    const pass = typeof s.enter === 'function' ? s.enter : art && art.ENTER[s.enter];
    if (pass) pass(work.g, under.c, over.c, t / s.fade, art ? art.colors : {});
    else { work.g.drawImage(under.c, 0, 0); work.g.globalAlpha = EASE.inOut(t / s.fade); work.g.drawImage(over.c, 0, 0); }
    if (!raw) finish(now);
  }
  // Movement blur, for the .mp4: a camera's shutter stays open for half a picture. The moments go forward only: a clip read backwards starts again.
  let subs = (art && art.blur) || 8; const blur = o.blur ?? !!(art && art.blur); /** @type {any} */ let sum = null;
  async function shoot(/** @type {number} */ T) {
    if (!blur) { await seek(T); return; }
    if (!sum) { const c = document.createElement('canvas'); c.width = W; c.height = H; sum = c.getContext('2d', { colorType: 'float16' }); }
    await seek(T, true); sum.globalAlpha = 1; sum.drawImage(work.c, 0, 0); const first = look();
    for (let j = 1; j < subs; j += 1) {
      await seek(T + j / subs * 0.5 / fps, true);
      if (j === 1 && same(first, look())) break;   // nothing moves: one moment is enough
      sum.globalAlpha = 1 / (j + 1); sum.drawImage(work.c, 0, 0);
    }
    work.g.reset(); work.g.drawImage(sum.canvas, 0, 0); if (!one) finish(T);
  }

  const mix2 = async () => {
    if (!sounds.length) return null;
    const ctx = new OfflineAudioContext(2, Math.ceil(total * RATE), RATE);
    for (const s of sounds) {
      const src = ctx.createBufferSource(); const vol = ctx.createGain();
      src.buffer = s.buffer; src.loop = s.loop; vol.gain.value = s.volume;
      src.connect(vol).connect(ctx.destination); src.start(s.at);
    }
    return ctx.startRendering();
  };
  /** @type {Promise<AudioBuffer|null>|null} */ let mixed = null;
  const sound = () => { mixed = mixed || mix2(); return mixed; };

  // ---- its check: what the maker of the film, who may not see it, needs to be told ----
  const sw = SMALL; const sh = Math.round(SMALL * H / W);
  const small = document.createElement('canvas'); small.width = sw; small.height = sh;
  const sg = /** @type {G} */ (small.getContext('2d', { willReadFrequently: true }));
  /** The picture as it is, small. Emptied first: where a picture leaves a point bare, the one before would show, and the same moment would differ from itself. */
  const look = () => { sg.clearRect(0, 0, sw, sh); sg.drawImage(work.c, 0, 0, sw, sh); return sg.getImageData(0, 0, sw, sh).data; };
  /** The share of the picture that changed, 0 to 1. @param {Uint8ClampedArray} a @param {Uint8ClampedArray} b */
  const changed = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > MOVED || Math.abs(a[i + 1] - b[i + 1]) > MOVED || Math.abs(a[i + 2] - b[i + 2]) > MOVED) n += 1; return n / (a.length / 4); };
  const same = (/** @type {Uint8ClampedArray} */ a, /** @type {Uint8ClampedArray} */ b) => { for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false; return true; };
  const oneColour = (/** @type {Uint8ClampedArray} */ a) => { for (let i = 4; i < a.length; i += 4) if (Math.abs(a[i] - a[0]) > 3 || Math.abs(a[i + 1] - a[1]) > 3 || Math.abs(a[i + 2] - a[2]) > 3) return false; return true; };

  /** @type {string[]} */ const faults = []; /** What is said of a chart: nobody wrote its program, and it stays in this page. @type {string[]} */ const kept = []; /** @type {Shot|null} */ let judged = null;
  function fault(/** @type {string} */ s) {
    if (judged && judged.own) { kept.push(s); return; }
    if (faults.includes(s)) return;
    faults.push(s);
    setTimeout(console.error, 0, s);   // from the browser's own timer: the line names no file, since the fault is in the film, not here
    ui.faults();
  }
  /** @type {{T: number, shot: string, picture: HTMLCanvasElement, moved: number|null}[]} */ const strip = [];
  async function check() {
    bare = true;
    for (const f of sounds) if (!f.loop && f.at + f.buffer.duration > total + 0.25) fault(say.long(f.file, secs(f.at + f.buffer.duration), secs(total)));
    const every = Math.max(1, Math.ceil(shots.reduce((s, x) => s + Math.max(4, Math.min(10, Math.round(x.seconds * 2))), 0) / 48));
    /** @type {typeof strip} */ const all = []; /** @type {Map<Shot, {t: number, whole: Map<string, string>}[]>} */ const looks = new Map();   // the whole texts of each shot, at each look
    for (const s of shots) {
      // A text hard to read gets a ground: the shot is then looked at again, with it.
      judged = s; for (let more = true; more;) { const had = s.grounds.size; const first = all.length; await checkShot(s); more = s.grounds.size > had; if (more) all.length = first; }
    }
    // The time to read, last: a page's console keeps the first lines, and a shot that fails counts more. The film stops on its last picture. Not a chart's: it knows how long it needs (lol-chart.mjs);
    // nor of words over a picture or a clip (`lettered`): the person wrote them, and is told on the shot's line (lol-film.mjs). ponytail: a text held over a cut is judged in each of its shots; none of 85 films has one.
    for (const [i, s] of shots.entries()) {
      judged = s; const there = async (/** @type {number} */ t) => { /** @type {Set<string>} */ const seen = new Set(); await alone(async () => { whole = seen; hands = 0; pace('draft'); try { await paint(work, s, t); } finally { whole = null; hands = 2; } }); await breathe(); return seen; };
      const [x] = s.own || s.lettered ? [] : await hurried(looks.get(s) || [], s.seconds, there, s.fade / 2, i < shots.length - 1 ? shots[i + 1].fade / 2 : 0.4).catch(() => []);
      if (x) fault(`${say.shot(s.name)}${FR ? ' : ' : ': '}${say.brief(x.text, x.words, secs(x.whole), secs(x.must))}`);
    }
    async function checkShot(/** @type {Shot} */ s) {      // what the agent drew: the work done by hand is not its to correct
      const n = Math.max(4, Math.min(10, Math.round(s.seconds * 2 / every)));
      const who = say.shot(s.name); const had = s.grounds.size; /** @type {{t: number, whole: Map<string, string>}[]} */ const mine = []; looks.set(s, mine);
      /** @type {Uint8ClampedArray|null} */ let first = null; /** @type {Uint8ClampedArray|null} */ let before = null; /** @type {any[]} */ let read = [];
      let most = -1; let empty = true; let broke = false; let firstT = 0; let beforeT = 0;
      /** @type {Set<string>} */ const told = new Set(); /** @type {Map<string, {n: number, in: boolean}>} */ const put = new Map();   // each subject: how often it was put, and whether it was ever in the picture
      for (let k = 0; k < n && !broke; k += 1) {
        const t = s.start + s.seconds * (k + 0.5) / n;
        await alone(async () => {
          texts = [];
          hands = 0; pace('draft');
          try { await seek(t); } catch (e) { broke = true; fault(`${who} ${say.stops(secs(t), String((e && /** @type {any} */ (e).message) || e))}`); }
          hands = 2; const seen = texts; texts = null;
          if (broke) return;
          const px = look();
          if (empty && art) { art.begin(over.g, 0, true); sg.drawImage(over.c, 0, 0, sw, sh); if (changed(sg.getImageData(0, 0, sw, sh).data, px) > 0.002) empty = false; } else if (empty && !oneColour(px)) empty = false;      // asked until something is seen: the bare ground is a picture too
          const moved = before ? changed(before, px) : null;
          if (moved !== null && beforeT >= s.start + s.fade) most = Math.max(most, moved);      // the passage from the shot before is no movement of this one; a shot too short to be seen twice after it is not judged
          if (!first) { first = px; firstT = t; }
          words(who, t, read, seen, told, s); /** @type {Map<string, string>} */ const lines = new Map(); for (const b of /** @type {any[]} */ (seen)) if (b.block && !b.label) { const l = lines.get(b.block) || ''; if (!l.includes(b.s)) lines.set(b.block, `${l} ${b.s}`.trim()); } mine.push({ t: t - s.start, whole: lines });
          /** @type {Record<string, number>} */ const nth = {};
          for (const b of seen) if (b.thing) { nth[b.s] = (nth[b.s] || 0) + 1; const id = `${b.s} ${nth[b.s]}`; const p = put.get(id) || { n: 0, in: false }; p.n += 1; p.in ||= b.x < W && b.y < H && b.x + b.w > 0 && b.y + b.h > 0; put.set(id, p); }
          before = px; beforeT = t; read = seen; if (s.hand) await seek(t);
          const c = document.createElement('canvas'); c.width = 384; c.height = Math.round(384 * H / W);
          /** @type {G} */ (c.getContext('2d')).drawImage(work.c, 0, 0, c.width, c.height);
          all.push({ T: t, shot: s.name, picture: c, moved });
        });
        await breathe();
      }
      if (broke) mine.length = 0; if (broke || s.grounds.size > had) return;
      await alone(async () => { hands = 0; pace('draft'); await seek(firstT); hands = 2; if (changed(/** @type {any} */ (first), look()) > 0.004) fault(`${who} ${say.twice}`); });
      // What a shot knows of itself and its picture does not show: lol-scene.mjs, a thing cut, hidden or in the air.
      if (s.check) await alone(async () => { try { for (const x of await s.check(of(s))) fault(`${who}${FR ? ' : ' : ': '}${x}`); } catch (e) { fault(`${who}${FR ? ' : ' : ': '}${String((e && /** @type {any} */ (e).message) || e)}`); } });
      for (const [id, p] of put) if (p.n > 1 && !p.in) fault(`${who}${FR ? ' : ' : ': '}${say.away(id.replace(/ \d+$/, ''))}`);
      if (empty) fault(`${who} ${say.blank}`);
      else if (most >= 0 && most < 0.0005 && !s.still) fault(`${who} ${say.still}`);
    }
    bare = false; judged = null;
    const take = Math.min(STRIP, all.length);
    for (let i = 0; i < take; i += 1) strip.push(all[Math.round(i * (all.length - 1) / Math.max(1, take - 1))]);
    ui.strip();
  }
  /** The texts that stay where they are from one look to the next: cut by the edge, one on the other, too small. */
  function words(/** @type {string} */ who, /** @type {number} */ T, /** @type {any[]} */ was, /** @type {any[]} */ is, /** @type {Set<string>} */ told, /** @type {Shot} */ shot) {
    const rest = is.filter((a) => was.some((b) => a.s === b.s && Math.abs(a.ox - b.ox) < 1.5 && Math.abs(a.oy - b.oy) < 1.5 && Math.hypot(a.x - b.x, a.y - b.y) < W * 0.04));
    const least = Math.round(H / 45);
    const tell = (/** @type {string} */ kind, /** @type {string} */ s) => { if (!told.has(kind)) { told.add(kind); fault(`${who}${FR ? ' : ' : ': '}${s}`); } };
    const feet = (/** @type {any[]} */ l) => l.filter((x) => x.s === 'person'); const then = feet(was);
    feet(is).forEach((a, i) => { const b = then[i]; if (a.walks && b && b.walks && then.length === feet(is).length && a.walks.way === b.walks.way && (a.walks.x - b.walks.x) * a.walks.way < -W * 0.01) tell('back', say.backwards(secs(T))); });
    for (const a of rest) {
      if (a.thing) { if (a.s === 'person' && a.y < -H * 0.02 && a.y + a.h > H * 0.3 && a.x + a.w > 0 && a.x < W) tell('head', say.head(secs(T))); continue; }
      if (a.x < -2 || a.y < -2 || a.x + a.w > W + 2 || a.y + a.h > H + 2) tell('cut', say.cut(a.s, secs(T)));
      if (a.faint && !a.ground) shot.grounds.add(a.block); else if (a.faint) tell('faint', say.faint(a.s, secs(T)));
      if (a.size < least - 0.5) tell('tiny', say.tiny(a.s, Math.round(a.size), least));
      for (const b of rest) if (a !== b && a.s !== b.s && !b.thing && shared(a, b) > 0.25 * Math.min(a.w * a.h, b.w * b.h)) tell('over', say.over(a.s, b.s, secs(T)));
      // A subject may move under the camera: what counts is that it is behind the words at two looks in a row.
      for (const b of is) if (behind(a, b, H) && was.some((c) => c.s === b.s && behind(a, c, H))) tell('on', say.on(a.s, b.s, secs(T)));
    }
  }
  /** Lets the page answer. Not a timer: a tab in the background gets one a second. */
  const breathe = () => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(null); }; c.port2.postMessage(0); });

  /** The film as an .mp4; or one shot of it (`only`, its number from 0), as the agent drew it: no sound, no passage, for another program to work on. @param {{onStep?: (i: number, n: number) => void, signal?: AbortSignal, only?: number}} [m] @returns {Promise<Blob>} */
  async function make(m = {}) {
    const alone1 = m.only === undefined ? null : shots[m.only];
    const M = await bunny();
    const quality = M.QUALITY_HIGH;
    const codec = await M.getFirstEncodableVideoCodec(alone1 ? ['avc'] : ['avc', 'vp9', 'av1'], { width: W, height: H, quality });
    if (!codec) throw new Error(say.noCodec);
    await api.checked;   // a text the check still has to put a ground behind would get it in the middle of the film
    const all = alone1 ? null : await sound();
    const voice = all && await M.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: RATE, quality });
    if (all && !voice) throw new Error(say.noSound);
    const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() });
    const images = new M.CanvasSource(work.c, { codec, quality });
    out.addVideoTrack(images, { frameRate: fps });
    const heardIt = voice ? new M.AudioBufferSource({ codec: voice, quality }) : null;
    if (heardIt) out.addAudioTrack(heardIt);
    await out.start();
    return alone(async () => {
      const all8 = subs;
      try {
        if (heardIt) { await heardIt.add(all); heardIt.close(); }
        if (alone1) { one = alone1; hands = 0; }
        const n = Math.max(1, Math.round((alone1 ? alone1.seconds : total) * fps));
        // A slow graphics card: fewer moments in each picture's blur, so that the film is made in minutes, not in an hour.
        const p = pace('film'); if (p && p.ms) { subs = [8, 4, 1].find((k) => k <= all8 && p.ms * W * H / 1e6 * k * n < 3e5) || 1; }
        for (let i = 0; i < n; i += 1) {
          if (m.signal && m.signal.aborted) throw new DOMException('stopped', 'AbortError');
          await shoot(i / fps);
          await images.add(i / fps, 1 / fps);   // waits when the encoder is behind
          if (i % 5 === 0) { if (m.onStep) m.onStep(i + 1, n); await breathe(); }
        }
        await out.finalize();
        return new Blob([out.target.buffer], { type: 'video/mp4' });
      } catch (e) { await out.cancel().catch(() => null); throw e; } finally { one = null; hands = 2; subs = all8; }
    });
  }
  /** One shot's pictures, `rate` a second, without the drawing made over it: what that drawing is made on. @param {number} i @param {number} rate @returns {Promise<Blob[]>} */
  async function pictures(i, rate) {
    await api.checked; const s = shots[i]; const k = Math.min(1, 640 / Math.max(W, H)); const c = document.createElement('canvas'); c.width = Math.round(W * k); c.height = Math.round(H * k); const g = /** @type {G} */ (c.getContext('2d', { willReadFrequently: true }));
    /** @type {Blob[]} */ const out = [];
    for (let j = 0; j < Math.max(1, Math.round(s.seconds * rate)); j += 1) {
      await alone(async () => { one = s; hands = 1; bare = true; pace('draft'); try { await seek(j / rate); } finally { one = null; hands = 2; bare = false; } g.imageSmoothingQuality = 'high'; g.drawImage(work.c, 0, 0, c.width, c.height); });
      // Sixteen tones a colour: a paper's grain made a second of shot weigh 10 MB, at 640 px so it is 2, and it is only there to be drawn over. Not toBlob: it waits for an idle page, a second a picture.
      const d = g.getImageData(0, 0, c.width, c.height); for (let p = 0; p < d.data.length; p += 1) if (p % 4 !== 3) d.data[p] = (d.data[p] >> 4) * 17; g.putImageData(d, 0, 0);
      out.push(new Blob([Uint8Array.from(atob(c.toDataURL('image/png').split(',')[1]), (x) => x.charCodeAt(0))], { type: 'image/png' })); await breathe();
    }
    return out;
  }

  /** Small pictures of those moments on one sheet, three in a row, each with its number: what LOL Motion shows the farm's model. @param {number[]} times @param {number} [first] the number of the first one @returns {Promise<HTMLCanvasElement>} */
  async function tiles(times, first = 1) {
    const k = 426 / Math.max(W, H); const w = Math.round(W * k); const h = Math.round(H * k); const gap = 6;
    const c = document.createElement('canvas'); c.width = 3 * (w + gap) - gap; c.height = Math.ceil(times.length / 3) * (h + gap) - gap; const g = /** @type {G} */ (c.getContext('2d'));
    g.fillStyle = '#808080'; g.fillRect(0, 0, c.width, c.height);
    for (const [i, t] of times.entries()) {
      const x = (i % 3) * (w + gap); const y = Math.floor(i / 3) * (h + gap);
      await alone(async () => { hands = 0; veiled = true; pace('draft'); try { await seek(t); } finally { hands = 2; veiled = false; } g.imageSmoothingQuality = 'high'; g.drawImage(work.c, x, y, w, h); });
      g.fillStyle = '#000000'; g.fillRect(x, y, 26, 24); g.fillStyle = '#ffffff'; g.font = '700 17px "Segoe UI", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(first + i), x + 13, y + 13);
      await breathe();
    }
    return c;
  }

  const api = { title: o.title || 'film', width: W, height: H, fps, seconds: total, shots: shots.map(({ name, seconds, start, grounds }) => ({ name, seconds, start, grounds })), faults, kept, strip,
    /** Is a chart in the picture of that moment, alone or under the passage to the next shot? @param {number} T */ own: (T) => { const i = Math.max(0, shots.findLastIndex((s) => s.start <= T + 1e-6)); return !!(shots[i].own || (i && T - shots[i].start < shots[i].fade + 0.05 && shots[i - 1].own)); },
    /** @param {number} t @param {boolean} [playing] @returns {Promise<HTMLCanvasElement>} */ at: (t, playing = false) => alone(async () => { pace(playing ? 'play' : 'film'); await seek(t); return work.c; }), tiles, make, pictures, checked: /** @type {Promise<void>|null} */ (null) };
  const ui = player(api, sound, !!o.bare); Object.assign(api, { go: ui.go, still: ui.still });
  await api.at(shots[0].seconds * 0.7).then(ui.show, () => null);   // a cover: the first instant of a film is mostly empty
  api.checked = check().then(ui.done);
  /** @type {any} */ (window).lolFilm = api;
  return api;
}

// ---- the page's player ---------------------------------------------------------------------------------------------

function player(/** @type {any} */ f, /** @type {() => Promise<AudioBuffer|null>} */ sound, /** @type {boolean} */ bare) {
  const host = document.createElement('div');
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>
    :host{all:initial;display:block}
    .f{box-sizing:border-box;min-height:100vh;padding:14px;background:#15171c;color:#e8eaf0;font:14px/1.45 "Segoe UI",system-ui,sans-serif}
    .f *{box-sizing:border-box}
    h1{font-size:15px;font-weight:600;margin:0 0 10px;display:flex;gap:10px;justify-content:space-between;flex-wrap:wrap}
    h1 span{color:#9aa1b2;font-weight:400}
    canvas.stage{display:block;margin:0 auto;max-width:100%;max-height:52vh;background:#000;border-radius:6px}
    .row{display:flex;align-items:center;gap:10px;margin:10px 0;flex-wrap:wrap}
    input[type=range]{flex:1;min-width:120px;accent-color:#7aa2ff}
    button,a.save{font:inherit;color:#e8eaf0;background:#262a34;border:1px solid #3a4050;border-radius:6px;padding:7px 12px;cursor:pointer;text-decoration:none}
    button:hover,a.save:hover{background:#30364a} button:focus-visible,a.save:focus-visible{outline:2px solid #7aa2ff;outline-offset:2px}
    button:disabled{opacity:.45;cursor:default} button.main,a.save{background:#3559c7;border-color:#3559c7}
    .strip{align-items:start;display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px 6px}
    .strip button{padding:0;border:0;background:none;text-align:left;font-size:11px;line-height:1.3;color:#b9bfcd;min-width:0}
    .strip canvas{width:100%;display:block;border-radius:3px;border:1px solid #3a4050;margin-bottom:2px}
    .strip b{color:#e8eaf0;font-weight:600}
    .sheet .stage,.sheet .go,.sheet input,.sheet output{display:none} .sheet .strip button{font-size:12px}
    ul{margin:10px 0;padding:0 0 0 18px;color:#ffc48a} p{margin:8px 0;color:#9aa1b2} .said:empty{display:none}
    .bare:not(.sheet) h1,.bare:not(.sheet) .strip{display:none} .bare{padding:10px} .bare canvas.stage{max-height:calc(100vh - 118px)}
    @media (max-width:520px){.strip{grid-template-columns:repeat(4,minmax(0,1fr))}}
  </style><div class="f"><h1></h1><canvas class="stage"></canvas>
  <div class="row"><button class="go"></button><input type="range" min="0" step="0.01" value="0"><output></output><button class="see"></button><button class="main make"></button></div>
  <p class="said" role="status"></p><div class="strip"></div><ul hidden></ul><p class="state" role="status"></p></div>`;
  document.body.append(host); document.body.style.margin = '0'; /** @type {HTMLElement} */ (root.querySelector('.f')).classList.toggle('bare', bare);
  const $ = (/** @type {string} */ s) => /** @type {any} */ (root.querySelector(s));
  const head = $('h1'); head.textContent = f.title;
  const facts = document.createElement('span'); facts.textContent = `${secs(f.seconds)} · ${f.width} × ${f.height} · ${f.fps}/s`; head.append(facts);
  const stage = $('.stage'); stage.width = f.width; stage.height = f.height; const sg = stage.getContext('2d');
  const go = $('.go'); const bar = $('input'); const clock = $('output'); const make = $('.make'); const see = $('.see'); const said = $('.said'); const state = $('.state');
  bar.max = String(f.seconds); bar.setAttribute('aria-label', say.time);
  go.textContent = say.play; make.textContent = say.make; see.textContent = say.sheet; state.textContent = say.looking;
  let T = 0; let playing = false; let since = 0; let shown = 0; /** @type {AudioContext|null} */ let ac = null; /** @type {AudioBufferSourceNode|null} */ let voice = null;
  const show = (/** @type {HTMLCanvasElement} */ c) => { sg.drawImage(c, 0, 0); clock.textContent = `${secs(T)} / ${secs(f.seconds)}`; if (f.heard) f.heard(T); };
  const draw = () => { const mine = ++shown; return f.at(T, playing).then((/** @type {any} */ c) => { if (mine === shown) show(c); }).catch(() => null); };
  function pause() { const was = playing; playing = false; if (was) void draw(); go.textContent = say.play; if (voice) { voice.stop(); voice = null; } }
  async function play() {
    if (T >= f.seconds - 0.05) T = 0;
    playing = true; go.textContent = say.pause;
    const all = await sound();
    if (all && playing) { ac = ac || new AudioContext(); voice = ac.createBufferSource(); voice.buffer = all; voice.connect(ac.destination); voice.start(0, T); }
    since = performance.now() - T * 1000;
    const tick = async () => {
      if (!playing) return;
      T = (performance.now() - since) / 1000;
      if (T >= f.seconds) { T = f.seconds; pause(); }
      bar.value = String(T);
      await draw();
      if (playing) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  go.onclick = () => (playing ? pause() : void play());
  bar.oninput = () => { pause(); T = Number(bar.value); void draw(); };
  /** The contact sheet, whole in the window: what the person sends to the agent is what shows (Annotate). */
  const sheet = (/** @type {boolean} */ on) => {
    const box = $('.f'); const grid = $('.strip'); box.classList.toggle('sheet', on); see.textContent = on ? say.back : say.sheet; grid.style.gridTemplateColumns = '';
    const page = document.documentElement.style; const was = page.overflow; page.overflow = 'hidden';   // measured without a scroll bar: with one the labels take one more line, which keeps the bar
    for (let n = 3; on && n <= 6; n++) { grid.style.gridTemplateColumns = `repeat(${n},minmax(0,1fr))`; if (box.getBoundingClientRect().height <= innerHeight + 1) break; }
    page.overflow = was;
  };
  addEventListener('resize', () => { if ($('.f').classList.contains('sheet')) sheet(true); });
  see.onclick = () => { pause(); sheet(!$('.f').classList.contains('sheet')); };
  /** @type {AbortController|null} */ let going = null;
  make.onclick = async () => {
    if (going) { going.abort(); return; }
    pause();
    going = new AbortController();
    root.querySelectorAll('a.save').forEach((a) => a.remove());
    make.textContent = say.stop; go.disabled = bar.disabled = true;
    try {
      const file = await f.make({ signal: going.signal, onStep: (/** @type {number} */ i, /** @type {number} */ n) => { said.textContent = say.making(i, n); } });
      const a = document.createElement('a');
      a.className = 'save'; a.href = URL.createObjectURL(file); a.download = `${String(f.title).replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'film'}.mp4`;
      const mb = (file.size / 1048576).toFixed(1); a.textContent = say.save(FR ? mb.replace('.', ',') : mb);
      make.after(a); said.textContent = '';
    } catch (e) { said.textContent = going.signal.aborted ? '' : say.failed + ((e && /** @type {any} */ (e).message) || e); }
    going = null; make.textContent = say.make; go.disabled = bar.disabled = false;
    void draw();
  };
  return {
    show,
    /** A moment asked for from outside: LOL Motion's list of shots. */
    go(/** @type {number} */ t) { if (going) return; pause(); T = clamp(t, 0, f.seconds); bar.value = String(T); sheet(false); void draw(); },
    /** The film stops, on the picture it shows or `by` pictures further from `at`: for a person who marks it. @param {number} by @param {number} [at] @returns {Promise<{at: number, url: string}|null>} null while the .mp4 is made */
    async still(by, at) {
      if (going) return null; pause(); T = clamp((Math.round((at === undefined ? T : at) * f.fps) + by) / f.fps, 0, f.seconds - 1 / f.fps); bar.value = String(T); sheet(false);
      const here = T; shown += 1; show(await f.at(here)); return { at: here, url: stage.toDataURL('image/jpeg', 0.9) };
    },
    faults() { const ul = $('ul'); ul.hidden = false; ul.replaceChildren(...f.faults.map((/** @type {string} */ s) => { const li = document.createElement('li'); li.textContent = s; return li; })); },
    strip() {
      $('.strip').replaceChildren(...f.strip.map((/** @type {any} */ x) => {
        const b = document.createElement('button'); const when = document.createElement('b'); when.textContent = secs(x.T);
        const rest = ` ${x.shot}${x.moved === null ? '' : ` · ${say.changes} ${Math.round(x.moved * 100)} %`}`;
        b.append(x.picture, when, rest);
        b.onclick = () => { if (going) return; pause(); T = x.T; bar.value = String(T); sheet(false); void draw(); };
        return b;
      }));
    },
    done() { state.textContent = f.faults.length ? '' : say.fine; },
  };
}

// A page that forgot to import one of these still works: who writes it does not see it fail (`style`, twice in the first seven films, 2026-12-30).
if (typeof window !== 'undefined') Object.assign(window, { film, prog, picture, clip, style, drawing, mix, rand, path, circle, box, poly, morph });
