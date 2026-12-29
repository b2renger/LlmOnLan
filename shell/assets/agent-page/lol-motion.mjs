// lol-motion.mjs — a project page makes a film out of code (LOL_MOTION_PLAN step 1; the motion skill says how to use it).
// LlmOnLan serves this file at /lol-motion.mjs to a project's page on THIS computer only (the Preview, "Open in browser").
//
//   import { film, prog, write } from '/lol-motion.mjs';
//   film({ title: 'Mon film', shots: [{ name: 'Titre', seconds: 4, draw(g, t) { write(g, 'Bonjour', { show: prog(t, 0, 1) }); } }] });
//
// One rule: draw(g, t) draws the picture at t seconds of its shot, from t alone. The film is then the same on a slow
// computer and on a fast one, and the page can look at any moment of it. The page plays it, shows a strip of its pictures
// with how much changes from one to the next, says what is wrong (console.error: LlmOnLan's page check hears it), and
// writes the .mp4 (lol-mediabunny.mjs: Mediabunny, MPL-2.0, unmodified).

/** @typedef {CanvasRenderingContext2D} G */
/** @typedef {{name: string, seconds: number, start: number, fade: number, still: boolean, draw: Function}} Shot */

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
  over: (/** @type {string} */ a, /** @type {string} */ b, /** @type {string} */ at) => `les textes « ${a} » et « ${b} » sont l'un sur l'autre à ${at}.`,
  tiny: (/** @type {string} */ s, /** @type {number} */ px, /** @type {number} */ min) => `le texte « ${s} » est trop petit pour être lu (${px} px : au moins ${min}).`,
  long: (/** @type {string} */ f, /** @type {string} */ a, /** @type {string} */ b) => `Le son ${f} finit à ${a} et le film à ${b} : la fin du son est coupée.`,
  gone: (/** @type {string} */ f) => `${f} n'est pas dans le projet.`,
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
  over: (/** @type {string} */ a, /** @type {string} */ b, /** @type {string} */ at) => `the texts “${a}” and “${b}” are on top of each other at ${at}.`,
  tiny: (/** @type {string} */ s, /** @type {number} */ px, /** @type {number} */ min) => `the text “${s}” is too small to read (${px} px: at least ${min}).`,
  long: (/** @type {string} */ f, /** @type {string} */ a, /** @type {string} */ b) => `The sound ${f} ends at ${a} and the film at ${b}: the end of the sound is cut.`,
  gone: (/** @type {string} */ f) => `${f} is not in the project.`,
};
const secs = (/** @type {number} */ t) => `${FR ? t.toFixed(1).replace('.', ',') : t.toFixed(1)} s`;

// ---- what a shot draws with ----------------------------------------------------------------------------------------

const clamp = (/** @type {number} */ x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** @type {Record<string, (x: number) => number>} */
const EASE = {
  linear: (x) => x, in: (x) => x ** 3, out: (x) => 1 - (1 - x) ** 3, inOut: (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2),
  back: (x) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2,   // goes a little past its place, then settles
};
/** How far a movement is, that starts at `from` seconds and ends at `to`: 0 before and 1 after, exactly (a circle refuses a radius of -1e-14). `ease`: linear, in, out, inOut, back. @param {number} t @param {number} from @param {number} to @param {string} [ease] */
export const prog = (t, from, to, ease = 'out') => (t <= from ? 0 : t >= to ? 1 : (EASE[ease] || EASE.out)((t - from) / (to - from)));
/** From a to b. @param {number} a @param {number} b @param {number} p */
export const mix = (a, b, p) => a + (b - a) * p;
/** A number from 0 to 1 that is always the same for the same i (Math.random would change at every picture). @param {number} i */
export const rand = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/** What a line never ends between: a number and its unit, a French « word », and what comes before : ; ! ? % € °. @param {string} s */
const hold = (s) => s.replace(/(?<=\d) (?=\p{L}{1,2}(?!\p{L}))|(?<=«) | (?=[:;!?»%€°])/gu, '\u00a0');

/**
 * Text that wraps in lines of about the same length, and shrinks until it fits. `x` (its left, its middle or its right, as `align` says) and `y` (its top) may be
 * left out: the middle of the picture. `show`, 0 to 1, brings the words in one after the other. Returns where it is, so
 * the next text can go under it: `y: a.bottom + 30`.
 * @param {G} g @param {string} text @param {{x?: number, y?: number, width?: number, size?: number, weight?: number|string, font?: string, color?: string, align?: 'left'|'center'|'right', line?: number, show?: number}} [o]
 * @returns {{top: number, bottom: number, left: number, right: number, size: number}}
 */
export function write(g, text, o = {}) {
  const W = g.canvas.width; const H = g.canvas.height;
  const align = o.align || 'center';
  const x = o.x ?? (align === 'center' ? W / 2 : align === 'left' ? W * 0.08 : W * 0.92);
  const room = align === 'center' ? 2 * Math.min(x, W - x) : align === 'left' ? W - x : x;
  const width = Math.min(o.width || W * 0.84, Math.max(W * 0.1, room - W * 0.02));
  const gap = o.line || 1.18;
  const paras = hold(String(text ?? '')).split('\n').map((p) => p.split(/[ \t]+/).filter(Boolean));
  let size = o.size || H / 12;
  /** @type {{words: string[], w: number}[]} */ let lines = [];
  g.save();
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  /** The lines at a width, or null when a word alone is wider. */
  const wrap = (/** @type {number} */ within) => {
    const space = g.measureText(' ').width; /** @type {{words: string[], w: number}[]} */ const out = []; let wide = false;
    for (const words of paras) {
      /** @type {{words: string[], w: number}} */ let line = { words: [], w: 0 };
      for (const word of words) {
        const w = g.measureText(word).width;
        if (w > within) wide = true;
        if (line.words.length && line.w + space + w > within) { out.push(line); line = { words: [], w: 0 }; }
        line.w += (line.words.length ? space : 0) + w;
        line.words.push(word);
      }
      out.push(line);
    }
    lines = out;
    return wide ? null : out;
  };
  for (let tries = 0; tries < 40; tries += 1, size *= 0.94) {
    g.font = `${o.weight || 600} ${size}px ${o.font || '"Segoe UI", system-ui, sans-serif'}`;
    if (wrap(width) && lines.length * size * gap <= (o.y === undefined ? H * 0.92 : H * 0.97 - o.y)) break;
  }
  // No word left alone on the last line: the narrowest width that keeps the same number of lines.
  if (lines.length > paras.length) {
    const whole = lines; let lo = 0; let hi = width;
    for (let k = 0; k < 10; k += 1) { const mid = (lo + hi) / 2; if ((wrap(mid) || []).length === whole.length) hi = mid; else lo = mid; }
    lines = wrap(hi) || whole;
  }
  const high = lines.length * size * gap;
  const top = o.y ?? (H - high) / 2;
  const n = lines.reduce((s, l) => s + l.words.length, 0);
  const alpha = g.globalAlpha; const space = g.measureText(' ').width;
  g.fillStyle = o.color || '#ffffff';
  let i = 0; let left = W; let right = 0;
  lines.forEach((l, k) => {
    let at = align === 'left' ? x : align === 'right' ? x - l.w : x - l.w / 2;
    left = Math.min(left, at); right = Math.max(right, at + l.w);
    for (const word of l.words) {
      const p = o.show === undefined ? 1 : EASE.out(clamp((o.show * (n + 2) - i) / 3));   // three words on their way at a time
      if (p > 0) { g.globalAlpha = alpha * p; g.fillText(word, at, top + k * size * gap + size * 0.94 + (1 - p) * size * 0.4); }
      at += g.measureText(word).width + space;
      i += 1;
    }
  });
  g.restore();
  return { top, bottom: top + high, left, right, size };
}

/** A picture, a clip's image or a canvas that fills a box, cut to its shape. `zoom` 1 and more; `px`, `py` (-1 to 1) move over what is cut.
 * @param {G} g @param {any} src @param {{x?: number, y?: number, w?: number, h?: number, zoom?: number, px?: number, py?: number}} [o] */
export function cover(g, src, o = {}) {
  const { x = 0, y = 0, w = g.canvas.width, h = g.canvas.height, zoom = 1, px = 0, py = 0 } = o;
  const sw = src.naturalWidth || src.videoWidth || src.width; const sh = src.naturalHeight || src.videoHeight || src.height;
  const k = Math.min(sw / w, sh / h) / Math.max(1, zoom);
  const cw = w * k; const ch = h * k;
  g.drawImage(src, (sw - cw) / 2 * (1 + clamp(px, -1, 1)), (sh - ch) / 2 * (1 + clamp(py, -1, 1)), cw, ch, x, y, w, h);
}

const bytes = async (/** @type {string} */ file) => {
  const r = await fetch(file).catch(() => null);
  if (!r || !r.ok) throw new Error(say.gone(file));
  return r.blob();
};
/** A picture of the project (PNG, JPEG, WebP, SVG): `const photo = await picture('refs/photo.jpg')`, before film(). @param {string} file @returns {Promise<HTMLImageElement>} */
export async function picture(file) {
  const img = new Image();
  img.src = URL.createObjectURL(await bytes(file));
  await img.decode();
  return img;
}

const bunny = () => import(/** @type {any} */ ('/lol-mediabunny.mjs'));
/** A video of the project (mp4, webm, mov): `const c = await clip('vague.mp4')` before film(), then in draw, which becomes async,
 * `cover(g, await c.at(t))`. Every picture is the exact one of that moment. @param {string} file */
export async function clip(file) {
  const M = await bunny();
  const input = new M.Input({ source: new M.BlobSource(await bytes(file)), formats: M.ALL_FORMATS });
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error(say.gone(file));
  const sink = new M.CanvasSink(track);
  const seconds = await track.computeDuration();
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

/** @type {Map<string, Promise<AudioBuffer>>} */ const heard = new Map();
function hear(/** @type {string} */ file) {
  let p = heard.get(file);
  if (!p) { p = bytes(file).then((b) => b.arrayBuffer()).then((b) => new OfflineAudioContext(2, 1, RATE).decodeAudioData(b)); heard.set(file, p); }
  return p;
}

// ---- the film ------------------------------------------------------------------------------------------------------

/**
 * The film, its player and its .mp4. A shot's `seconds` may be left out when it has a `sound` (a voice): it then lasts as long as
 * the voice, and a little more. `fade`: this many seconds over the shot before. `sound` on the film: a music, `volume` 0 to 1.
 * @param {{title?: string, width?: number, height?: number, fps?: number, background?: string, sound?: any,
 *   shots: {name?: string, seconds?: number, sound?: string, fade?: number, still?: boolean, draw: (g: G, t: number, shot: {seconds: number, width: number, height: number}) => any}[]}} o
 */
export async function film(o) {
  const W = Math.round((o.width || 1920) / 2) * 2; const H = Math.round((o.height || 1080) / 2) * 2;
  const fps = o.fps || 30; const ground = o.background || '#0f1115';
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
    shots.push({ name, seconds, start: total, fade: clamp(Number(s.fade) || 0, 0, seconds), still: !!s.still, draw: s.draw });
    total += seconds;
  }
  for (const x of o.sound ? [].concat(o.sound) : []) {
    const s = /** @type {any} */ (typeof x === 'string' ? { file: x } : x);
    sounds.push({ file: s.file, buffer: await hear(s.file), at: Number(s.at) || 0, volume: s.volume ?? 1, loop: !!s.loop });
  }
  await Promise.all([...document.fonts].map((f) => f.load().catch(() => null)));   // a canvas does not wait for a font by itself

  // Drawn apart, then shown at once: a shot that waits for its clip never shows half a picture.
  /** @type {null | {s: string, x: number, y: number, w: number, h: number, size: number}[]} */ let texts = null;
  const sheet = () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = /** @type {G} */ (c.getContext('2d'));
    const real = g.fillText.bind(g);
    g.fillText = (/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y, /** @type {number|undefined} */ most) => {
      if (most === undefined) real(s, x, y); else real(s, x, y, most);
      if (texts) note(g, String(s), x, y);
    };
    return { c, g };
  };
  function note(/** @type {G} */ g, /** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y) {
    const faint = /^rgba\(.*,\s*([\d.]+)\)$/.exec(String(g.fillStyle));
    if (!s.trim() || g.globalAlpha * (faint ? Number(faint[1]) : 1) < 0.5) return;
    const m = g.measureText(s); const k = g.getTransform();
    const at = [[-m.actualBoundingBoxLeft, -m.actualBoundingBoxAscent], [m.actualBoundingBoxRight, -m.actualBoundingBoxAscent], [-m.actualBoundingBoxLeft, m.actualBoundingBoxDescent], [m.actualBoundingBoxRight, m.actualBoundingBoxDescent]]
      .map(([a, b]) => k.transformPoint(new DOMPoint(x + a, y + b)));
    const l = Math.min(...at.map((p) => p.x)); const t = Math.min(...at.map((p) => p.y));
    const px = parseFloat((/([\d.]+)px/.exec(g.font) || ['', '0'])[1]) * Math.hypot(k.c, k.d);
    /** @type {any[]} */ (texts).push({ s, x: l, y: t, w: Math.max(...at.map((p) => p.x)) - l, h: Math.max(...at.map((p) => p.y)) - t, size: px });
  }
  const work = sheet(); const under = sheet(); const over = sheet();
  async function paint(/** @type {{c: HTMLCanvasElement, g: G}} */ to, /** @type {Shot|null} */ s, /** @type {number} */ t) {
    to.g.reset();
    to.g.fillStyle = ground; to.g.fillRect(0, 0, W, H);
    if (s) await s.draw(to.g, t, { seconds: s.seconds, width: W, height: H });
  }
  /** One at a time: the check, the player and the .mp4 share the canvases and the clips. @type {Promise<any>} */ let line = Promise.resolve();
  const alone = (/** @type {() => Promise<any>} */ fn) => { const p = line.then(fn); line = p.catch(() => null); return p; };
  async function seek(/** @type {number} */ T) {
    const now = clamp(T, 0, total - 1e-6);
    const i = shots.findLastIndex((s) => s.start <= now); const s = shots[i]; const t = now - s.start;
    if (t >= s.fade) { await paint(work, s, t); return; }
    // Each on its own canvas: a transform or a clip one of them leaves behind never touches the other.
    await paint(under, i ? shots[i - 1] : null, i ? shots[i - 1].seconds + t : 0);
    await paint(over, s, t);
    work.g.reset();
    work.g.drawImage(under.c, 0, 0);
    work.g.globalAlpha = EASE.inOut(t / s.fade);
    work.g.drawImage(over.c, 0, 0);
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
  const look = () => { sg.drawImage(work.c, 0, 0, sw, sh); return sg.getImageData(0, 0, sw, sh).data; };
  /** The share of the picture that changed, 0 to 1. @param {Uint8ClampedArray} a @param {Uint8ClampedArray} b */
  const changed = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) > MOVED || Math.abs(a[i + 1] - b[i + 1]) > MOVED || Math.abs(a[i + 2] - b[i + 2]) > MOVED) n += 1; return n / (a.length / 4); };
  const oneColour = (/** @type {Uint8ClampedArray} */ a) => { for (let i = 4; i < a.length; i += 4) if (Math.abs(a[i] - a[0]) > 3 || Math.abs(a[i + 1] - a[1]) > 3 || Math.abs(a[i + 2] - a[2]) > 3) return false; return true; };

  /** @type {string[]} */ const faults = [];
  function fault(/** @type {string} */ s) {
    if (faults.includes(s)) return;
    faults.push(s);
    setTimeout(console.error, 0, s);   // from the browser's own timer: the line names no file, since the fault is in the film, not here
    ui.faults();
  }
  /** @type {{T: number, shot: string, picture: HTMLCanvasElement, moved: number|null}[]} */ const strip = [];
  async function check() {
    for (const f of sounds) if (!f.loop && f.at + f.buffer.duration > total + 0.25) fault(say.long(f.file, secs(f.at + f.buffer.duration), secs(total)));
    const every = Math.max(1, Math.ceil(shots.reduce((s, x) => s + Math.max(4, Math.min(10, Math.round(x.seconds * 2))), 0) / 48));
    /** @type {typeof strip} */ const all = [];
    for (const s of shots) {
      const n = Math.max(4, Math.min(10, Math.round(s.seconds * 2 / every)));
      const who = say.shot(s.name);
      /** @type {Uint8ClampedArray|null} */ let first = null; /** @type {Uint8ClampedArray|null} */ let before = null; /** @type {any[]} */ let read = [];
      let most = 0; let empty = true; let broke = false; let firstT = 0;
      /** @type {Set<string>} */ const told = new Set();
      for (let k = 0; k < n && !broke; k += 1) {
        const t = s.start + s.seconds * (k + 0.5) / n;
        await alone(async () => {
          texts = [];
          try { await seek(t); } catch (e) { broke = true; fault(`${who} ${say.stops(secs(t), String((e && /** @type {any} */ (e).message) || e))}`); }
          const seen = texts; texts = null;
          if (broke) return;
          const px = look();
          if (!oneColour(px)) empty = false;
          const moved = before ? changed(before, px) : null;
          if (moved !== null) most = Math.max(most, moved);
          if (!first) { first = px; firstT = t; }
          words(who, t, read, seen, told);
          before = px; read = seen;
          const c = document.createElement('canvas'); c.width = 384; c.height = Math.round(384 * H / W);
          /** @type {G} */ (c.getContext('2d')).drawImage(work.c, 0, 0, c.width, c.height);
          all.push({ T: t, shot: s.name, picture: c, moved });
        });
        await breathe();
      }
      if (broke) continue;
      await alone(async () => { await seek(firstT); if (changed(/** @type {any} */ (first), look()) > 0.004) fault(`${who} ${say.twice}`); });
      if (empty) fault(`${who} ${say.blank}`);
      else if (most < 0.0005 && !s.still) fault(`${who} ${say.still}`);
    }
    const take = Math.min(STRIP, all.length);
    for (let i = 0; i < take; i += 1) strip.push(all[Math.round(i * (all.length - 1) / Math.max(1, take - 1))]);
    ui.strip();
  }
  /** The texts that stay where they are from one look to the next: cut by the edge, one on the other, too small. */
  function words(/** @type {string} */ who, /** @type {number} */ T, /** @type {any[]} */ was, /** @type {any[]} */ is, /** @type {Set<string>} */ told) {
    const rest = is.filter((a) => was.some((b) => a.s === b.s && Math.abs(a.x - b.x) < 1.5 && Math.abs(a.y - b.y) < 1.5));
    const least = Math.round(H / 45);
    const tell = (/** @type {string} */ kind, /** @type {string} */ s) => { if (!told.has(kind)) { told.add(kind); fault(`${who}${FR ? ' : ' : ': '}${s}`); } };
    for (const a of rest) {
      if (a.x < -2 || a.y < -2 || a.x + a.w > W + 2 || a.y + a.h > H + 2) tell('cut', say.cut(a.s, secs(T)));
      if (a.size < least - 0.5) tell('tiny', say.tiny(a.s, Math.round(a.size), least));
      for (const b of rest) {
        if (a === b || a.s === b.s) continue;
        const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x); const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (w > 0 && h > 0 && w * h > 0.25 * Math.min(a.w * a.h, b.w * b.h)) tell('over', say.over(a.s, b.s, secs(T)));
      }
    }
  }
  /** Lets the page answer. Not a timer: a tab in the background gets one a second. */
  const breathe = () => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); ok(null); }; c.port2.postMessage(0); });

  /** The film as an .mp4. @param {{onStep?: (i: number, n: number) => void, signal?: AbortSignal}} [m] @returns {Promise<Blob>} */
  async function make(m = {}) {
    const M = await bunny();
    const quality = M.QUALITY_HIGH;
    const codec = await M.getFirstEncodableVideoCodec(['avc', 'vp9', 'av1'], { width: W, height: H, quality });
    if (!codec) throw new Error(say.noCodec);
    const all = await sound();
    const voice = all && await M.getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 2, sampleRate: RATE, quality });
    if (all && !voice) throw new Error(say.noSound);
    const out = new M.Output({ format: new M.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new M.BufferTarget() });
    const images = new M.CanvasSource(work.c, { codec, quality });
    out.addVideoTrack(images, { frameRate: fps });
    const heardIt = voice ? new M.AudioBufferSource({ codec: voice, quality }) : null;
    if (heardIt) out.addAudioTrack(heardIt);
    await out.start();
    return alone(async () => {
      try {
        if (heardIt) { await heardIt.add(all); heardIt.close(); }
        const n = Math.max(1, Math.round(total * fps));
        for (let i = 0; i < n; i += 1) {
          if (m.signal && m.signal.aborted) throw new DOMException('stopped', 'AbortError');
          await seek(i / fps);
          await images.add(i / fps, 1 / fps);   // waits when the encoder is behind
          if (i % 5 === 0) { if (m.onStep) m.onStep(i + 1, n); await breathe(); }
        }
        await out.finalize();
        return new Blob([out.target.buffer], { type: 'video/mp4' });
      } catch (e) { await out.cancel().catch(() => null); throw e; }
    });
  }

  const api = { title: o.title || 'film', width: W, height: H, fps, seconds: total, shots: shots.map(({ name, seconds, start }) => ({ name, seconds, start })), faults, strip,
    /** @param {number} t @returns {Promise<HTMLCanvasElement>} */ at: (t) => alone(async () => { await seek(t); return work.c; }), make, checked: /** @type {Promise<void>|null} */ (null) };
  const ui = player(api, sound);
  await api.at(shots[0].seconds * 0.7).then(ui.show, () => null);   // a cover: the first instant of a film is mostly empty
  api.checked = check().then(ui.done);
  /** @type {any} */ (window).lolFilm = api;
  return api;
}

// ---- the page's player ---------------------------------------------------------------------------------------------

function player(/** @type {any} */ f, /** @type {() => Promise<AudioBuffer|null>} */ sound) {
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
    @media (max-width:520px){.strip{grid-template-columns:repeat(4,minmax(0,1fr))}}
  </style><div class="f"><h1></h1><canvas class="stage"></canvas>
  <div class="row"><button class="go"></button><input type="range" min="0" step="0.01" value="0"><output></output><button class="see"></button><button class="main make"></button></div>
  <p class="said" role="status"></p><div class="strip"></div><ul hidden></ul><p class="state" role="status"></p></div>`;
  document.body.append(host);
  const $ = (/** @type {string} */ s) => /** @type {any} */ (root.querySelector(s));
  const head = $('h1'); head.textContent = f.title;
  const facts = document.createElement('span'); facts.textContent = `${secs(f.seconds)} · ${f.width} × ${f.height} · ${f.fps}/s`; head.append(facts);
  const stage = $('.stage'); stage.width = f.width; stage.height = f.height; const sg = stage.getContext('2d');
  const go = $('.go'); const bar = $('input'); const clock = $('output'); const make = $('.make'); const see = $('.see'); const said = $('.said'); const state = $('.state');
  bar.max = String(f.seconds); bar.setAttribute('aria-label', say.time);
  go.textContent = say.play; make.textContent = say.make; see.textContent = say.sheet; state.textContent = say.looking;
  let T = 0; let playing = false; let since = 0; let shown = 0; /** @type {AudioContext|null} */ let ac = null; /** @type {AudioBufferSourceNode|null} */ let voice = null;
  const show = (/** @type {HTMLCanvasElement} */ c) => { sg.drawImage(c, 0, 0); clock.textContent = `${secs(T)} / ${secs(f.seconds)}`; };
  const draw = () => { const mine = ++shown; return f.at(T).then((/** @type {any} */ c) => { if (mine === shown) show(c); }).catch(() => null); };
  function pause() { playing = false; go.textContent = say.play; if (voice) { voice.stop(); voice = null; } }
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
    for (let n = 3; on && n <= 6; n++) { grid.style.gridTemplateColumns = `repeat(${n},minmax(0,1fr))`; if (box.getBoundingClientRect().height <= innerHeight + 1) break; }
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
