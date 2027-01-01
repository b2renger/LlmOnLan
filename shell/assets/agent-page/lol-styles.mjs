// lol-styles.mjs — the looks of LlmOnLan's films (LOL_MOTION_PLAN step 1b): a style decides how a shape is MADE (cut in
// paper, printed in two inks, drawn by hand, lit), a subject is only its outlines. So any subject goes with any style.
//
//   import { film, prog, style } from '/lol-motion.mjs';
//   const k = style('papier');
//   film({ style: k, shots: [{ name: 'Titre', seconds: 4, draw(g, t) { k.set(g, 'paysage'); k.put(g, 'school'); k.title(g, 'Bonjour', { show: prog(t, 0.2, 1.4, 'linear') }); } }] });

/** @typedef {CanvasRenderingContext2D} G */
/** @typedef {import('./lol-shapes.mjs').Shape} Shape */
import { TAU, clamp, mix, rand, soft, wave, path, circle, box, poly, begun, shaky, bounds, lines } from './lol-shapes.mjs';
import { SUBJECTS, SETS } from './lol-subjects.mjs';
import { FAINT, FIVE, asDrawn, blend, contrast, faint, reads, rgb } from './lol-colours.mjs';

const out = (/** @type {number} */ x) => 1 - (1 - x) ** 4;
const inOut = (/** @type {number} */ x) => (x < 0.5 ? 8 * x ** 4 : 1 - (-2 * x + 2) ** 4 / 2);
const over = (/** @type {number} */ x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2);
const trace = (/** @type {G} */ g, /** @type {Shape} */ s) => { g.beginPath(); for (const { p, z } of s) { p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); if (z) g.closePath(); } };

// ---- grounds and textures ----------------------------------------------------------------------------------------------

const sheet = (/** @type {number} */ w, /** @type {number} */ h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: /** @type {G} */ (c.getContext('2d')) }; };
/** Grey noise, transparent where it is light. @type {Map<string, HTMLCanvasElement>} */ const made = new Map();
function texture(/** @type {string} */ kind, /** @type {number} */ seed = 1) {
  const id = kind + seed; const had = made.get(id); if (had) return had;
  const { c, g } = sheet(512, 512); let r = seed * 7919; const next = () => { r = (r * 1103515245 + 12345) % 2147483648; return r / 2147483648; };
  if (kind === 'fibre') { for (let i = 0; i < 2600; i += 1) { const x = next() * 512; const y = next() * 512; const a = next() * TAU; const l = 3 + next() * 16; g.strokeStyle = next() > 0.5 ? `rgba(255,255,255,${0.05 + next() * 0.13})` : `rgba(40,20,0,${0.02 + next() * 0.07})`; g.lineWidth = 0.5 + next() * 0.9; for (const [dx, dy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) { g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx + Math.cos(a) * l, y + dy + Math.sin(a) * l, x + dx + Math.cos(a + 0.7) * l * 1.6, y + dy + Math.sin(a + 0.7) * l * 1.6); g.stroke(); } } }
  const d = g.getImageData(0, 0, 512, 512); const px = d.data;
  if (kind === 'grain') for (let i = 0; i < px.length; i += 4) { const v = next(); px[i] = px[i + 1] = px[i + 2] = v > 0.5 ? 255 : 0; px[i + 3] = Math.abs(v - 0.5) * 2 * 46; }
  if (kind === 'fibre') for (let i = 0; i < px.length; i += 4) { const v = next(); if (v > 0.6 && px[i + 3] < 30) { px[i] = px[i + 1] = px[i + 2] = v > 0.8 ? 255 : 0; px[i + 3] = 9; } }
  if (kind === 'chalk') { const cell = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ s) => rand((Math.floor(x / s) % (512 / s)) + (Math.floor(y / s) % (512 / s)) * 97.3 + s * 11 + seed); for (let y = 0; y < 512; y += 1) for (let x = 0; x < 512; x += 1) { const i = (y * 512 + x) * 4; const v = cell(x, y, 2) * 0.55 + cell(x, y, 4) * 0.25 + next() * 0.35; px[i] = px[i + 1] = px[i + 2] = 255; px[i + 3] = clamp((v - 0.24) * 3.4) * 255; } }
  g.putImageData(d, 0, 0); made.set(id, c); return c;
}
/** From here on, draw only round this box (`b`, in the measures of now) and what a glow of `blur` can reach. In the mode 'lighter', Chromium draws each thing that glows on two sheets of its own, as large as all that may be drawn on (`CompositedDraw`, canvas_2d_recorder_context.h): without this, two whole pictures for a letter's glow. Whole points, or its edge would show; and before the outline is traced. */
const round = (/** @type {G} */ g, /** @type {{x: number, y: number, w: number, h: number}} */ b, /** @type {number} */ blur) => { const q = seen(g, b); const e = blur * 1.5 + 2; const x = Math.floor(q.x - e); const y = Math.floor(q.y - e); const m = g.getTransform(); g.resetTransform(); g.beginPath(); g.rect(x, y, Math.ceil(q.x + q.w + e) - x, Math.ceil(q.y + q.h + e) - y); g.clip(); g.setTransform(m); };
/** A pattern that stays still on the picture, whatever moves above it. */
function fixed(/** @type {G} */ g, /** @type {HTMLCanvasElement} */ c, dx = 0, dy = 0, k = 1) { const p = /** @type {CanvasPattern} */ (g.createPattern(c, 'repeat')); p.setTransform(g.getTransform().inverse().multiply(new DOMMatrix([k, 0, 0, k, dx, dy]))); return p; }
const flat = (/** @type {G} */ g, /** @type {any} */ fill) => { g.save(); g.resetTransform(); g.fillStyle = fill; g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.restore(); };
const glass = (/** @type {string} */ c, /** @type {number} */ a) => `rgba(${rgb(c).join(',')},${a})`;
const scaleOf = (/** @type {G} */ g) => { const m = g.getTransform(); return Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) || 1; };
function vignette(/** @type {G} */ g, /** @type {string} */ c, /** @type {number} */ a) { const W = g.canvas.width; const H = g.canvas.height; const r = g.createRadialGradient(W * 0.45, H * 0.4, Math.min(W, H) * 0.3, W / 2, H / 2, Math.hypot(W, H) * 0.59); r.addColorStop(0, glass(c, 0)); r.addColorStop(1, glass(c, a)); flat(g, r); }

// ---- the styles ----------------------------------------------------------------------------------------------------------

/** Each style: its colours by role, its letters, its rhythm (`step`: pictures a second, 0 for all), and how it makes a ground, a
 * shape, a line, its last touch and its passage from one shot to the next. @type {Record<string, any>} */
export const STYLES = {
  affiche: {
    font: '"Arial Black", "Helvetica Neue", Impact, sans-serif', weight: 900, text: '"Segoe UI", "Helvetica Neue", Arial, sans-serif', space: -0.045, lead: 0.92, how: 'rise', step: 0, blur: 8, enter: 'panels',
    palettes: { rouge: { ground: '#f2ebdf', ink: '#17151a', a: '#e4362b', b: '#1f4fa3', c: '#f5b61a', d: '#12876a', white: '#fffaf0' }, nuit: { ground: '#24327a', ink: '#0c1030', letters: '#fdf3e1', pale: '#34459a', a: '#ff5a43', b: '#7fb2ff', c: '#ffc83d', d: '#36c49b', white: '#fdf3e1' } },
    ground(/** @type {G} */ g, /** @type {any} */ c) { flat(g, c.ground); },
    shape(/** @type {G} */ g, /** @type {Shape} */ s, /** @type {string} */ col, /** @type {any} */ o) {
      trace(g, s); g.fillStyle = col; g.fill();
      if (o.flat) return;
      const b = bounds(s); g.save(); trace(g, s); g.clip(); g.beginPath(); g.rect(b.x - 9, b.y - 9, b.w + 18, b.h + 18);   // the side away from the light
      const dx = -Math.min(b.w * 0.24, 60); const dy = 0; for (const { p } of s) { p.forEach(([x, y], i) => (i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy))); g.closePath(); }
      g.fillStyle = 'rgba(40,10,60,.15)'; g.fill('evenodd'); g.restore();
    },
    line(/** @type {G} */ g, /** @type {Shape} */ s, /** @type {string} */ col, /** @type {number} */ w) { trace(g, s); g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = col; g.stroke(); },
    finish(/** @type {G} */ g, /** @type {any} */ c, /** @type {number} */ n) { g.globalAlpha = 0.32; flat(g, fixed(g, texture('grain'), rand(n) * 512, rand(n + 7) * 512)); g.globalAlpha = 1; },
  },
  papier: {
    font: 'Rockwell, "Rockwell Extra Bold", "Arial Black", Georgia, serif', weight: 800, text: 'Rockwell, Georgia, serif', space: 0.01, lead: 1.02, how: 'pieces', step: 12, blur: false, enter: 'tear',
    palettes: { terre: { ground: '#e8d6b8', ink: '#2c2a3c', a: '#d6533a', b: '#2d6e74', c: '#e7a534', d: '#7d9f78', white: '#fbf4e6' }, mer: { line: '#10303c', ground: '#1d5a6c', ink: '#fbf1dc', a: '#f2664b', b: '#8cc7c4', c: '#f7c04a', d: '#3f8a7c', white: '#fbf1dc' } },
    ground(/** @type {G} */ g, /** @type {any} */ c) { flat(g, c.ground); flat(g, fixed(g, texture('fibre'))); vignette(g, '#3a1c00', 0.26); },
    shape(/** @type {G} */ g, /** @type {Shape} */ s, /** @type {string} */ col, /** @type {any} */ o) {
      const z = scaleOf(g); const d = (o.depth ?? 1);
      g.save(); trace(g, s); g.shadowColor = 'rgba(40,18,0,.42)'; g.shadowBlur = 5 + 9 * d; g.shadowOffsetX = 3 + 4 * d; g.shadowOffsetY = 5 + 8 * d; g.fillStyle = col; g.fill(); g.restore();
      g.save(); trace(g, s); g.clip(); trace(g, s); g.fillStyle = fixed(g, texture('fibre', 2), rand(s[0].p.length) * 300); g.fill();
      g.translate(0.8 / z, 1.2 / z); trace(g, s); g.lineWidth = 3 / z; g.strokeStyle = 'rgba(255,255,255,.38)'; g.stroke(); g.restore();   // the cut edge catches the light
    },
    line(/** @type {G} */ g, /** @type {Shape} */ s, /** @type {string} */ col, /** @type {number} */ w) { g.save(); g.shadowColor = 'rgba(40,18,0,.3)'; g.shadowBlur = 4; g.shadowOffsetX = 2; g.shadowOffsetY = 4; trace(g, s); g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = col; g.stroke(); g.restore(); },
    finish() {},
  },
  riso: {
    font: '"Arial Black", Impact, sans-serif', weight: 900, text: '"Courier New", monospace', space: -0.03, lead: 0.95, how: 'print', step: 12, blur: false, enter: 'dots',
    inks: { p: '#ff4c94', q: '#1660b8', y: '#ffd400' },
    palettes: { rose: { skins: ['p.18 y.22', 'p.3 y.42', 'p.42 y.6 q.22', 'p.4 y.6 q.5'], hairs: ['q1', 'q1 p.6', 'y1 p.4', 'q.45'], ground: '#f4eee0', ink: 'q1', a: 'p1', b: 'q.55', c: 'y1', d: 'q.3 y1', white: '' }, menthe: { skins: ['p.2', 'p.36', 'p.5 q.22', 'p.5 q.5'], hairs: ['q1', 'q1 p.6', 'p.7', 'q.45'], inks: { p: '#ff6a3d', q: '#17457a', y: '#5fd0a5' }, ground: '#f6f0e2', ink: 'q1', a: 'p1', b: 'q.5', c: 'y1', d: 'y.5', white: '' } },
    ground(/** @type {G} */ g, /** @type {any} */ c) { flat(g, c.ground); g.globalAlpha = 0.6; flat(g, fixed(g, texture('fibre', 3))); g.globalAlpha = 1; },
    shape(/** @type {G} */ g, /** @type {Shape} */ s, /** @type {any} */ col, /** @type {any} */ o) {
      const z = scaleOf(g); trace(g, s); g.fillStyle = o.c.ground; g.fill();   // the paper is left blank under it
      if (!col) { this.line(g, s, 'q1', 5 / z, o); return; }
      for (const [ink, tint] of inksOf(col, o.inks)) { const [dx, dy] = { p: [-3.5, 2.5], q: [0, 0], y: [3.5, -2], r: [2, 3.5] }[/** @type {'p'|'q'|'y'|'r'} */ (ink)]; g.save(); const m = g.getTransform(); g.setTransform(m.a, m.b, m.c, m.d, m.e + dx, m.f + dy); g.globalCompositeOperation = 'multiply'; trace(g, s); g.fillStyle = screen(g, o.inks[ink], tint, ink); g.fill(); g.restore(); }
    },
    line(/** @type {G} */ g, /** @type {Shape} */ s, /** @type {any} */ col, /** @type {number} */ w, /** @type {any} */ o) { for (const [ink, tint] of inksOf(col || 'q1', o.inks)) { const [dx, dy] = { p: [-3.5, 2.5], q: [0, 0], y: [3.5, -2], r: [2, 3.5] }[/** @type {'p'|'q'|'y'|'r'} */ (ink)]; g.save(); const m = g.getTransform(); g.setTransform(m.a, m.b, m.c, m.d, m.e + dx, m.f + dy); g.globalCompositeOperation = 'multiply'; trace(g, s); g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = screen(g, o.inks[ink], tint, ink); g.stroke(); g.restore(); } },
    finish(/** @type {G} */ g, /** @type {any} */ c, /** @type {number} */ n) { g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.55; flat(g, fixed(g, texture('grain', 4), rand(n) * 512, rand(n + 3) * 512)); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; },
  },
  carnet: {
    font: '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive', weight: 700, text: '"Segoe Print", "Bradley Hand", cursive', space: 0, lead: 1.12, how: 'hand', own: true, step: 8, blur: false, enter: 'scribble',
    palettes: { encre: { ground: '#fbf7ec', ink: '#1f2c4d', a: '#f2835a', b: '#7db9c4', c: '#f7d154', d: '#a5c882', white: '#ffffff' }, tableau: { ground: '#21392f', ink: '#f4f2e6', a: '#ff9e85', b: '#8fd2e4', c: '#ffe07d', d: '#b4e08c', white: '#f4f2e6', chalk: true, line: '#f4f2e6', skins: ['#f0d6c4', '#e2b795', '#c79673', '#a87f66'], hairs: ['#c9d6cf', '#d8b48a', '#ffe07d', '#f4f2e6'] } },
    ground(/** @type {G} */ g, /** @type {any} */ c) { flat(g, c.ground); if (c.chalk) { g.globalAlpha = 0.05; flat(g, fixed(g, texture('chalk', 5), 0, 0, 3)); g.globalAlpha = 1; vignette(g, '#04110b', 0.5); } else { g.globalAlpha = 0.5; flat(g, fixed(g, texture('fibre', 3))); g.globalAlpha = 1; g.save(); g.resetTransform(); g.fillStyle = glass(c.b, 0.38); for (let y = 45; y < g.canvas.height; y += 54) for (let x = 33; x < g.canvas.width; x += 54) g.fillRect(x, y, 3.4, 3.4); g.restore(); } },
    shape(/** @type {G} */ g, /** @type {Shape} */ s, /** @type {string} */ col, /** @type {any} */ o) {
      const z = scaleOf(g); const show = o.show ?? 1; const line = shaky(s, 2.6 / z, 46 / z, o.seed + o.boil);
      g.save(); trace(g, line); g.fillStyle = o.c.ground; if (show >= 1 || show > 0.55) { g.globalAlpha *= clamp((show - 0.55) / 0.2); g.fill(); } g.restore();
      const wash = clamp((show - 0.55) / 0.45);
      if (wash > 0 && col !== o.c.ground && !(o.c.chalk && (col === o.c.ink || col === o.c.white || o.c.skins.includes(col) || Math.min(bounds(s).w, bounds(s).h) * z < 26))) { g.save(); trace(g, line); g.clip(); const b = bounds(s); g.beginPath(); g.rect(b.x - 9, b.y - 9, (b.w + 18) * wash, b.h + 18); g.clip(); g.translate(5 / z, 4 / z);
        if (o.c.chalk) { const n = Math.ceil((b.w + b.h) / (13 / z)); g.beginPath(); for (let i = 0; i <= n; i += 1) { const x = b.x + i * 13 / z; const w = wave(i, 3 + o.boil) * 5 / z; g.moveTo(x + w, b.y - 9); g.lineTo(x - b.h + w, b.y + b.h + 9); } g.strokeStyle = tinted(g, col, 0.8); g.lineWidth = 7 / z; g.stroke(); } else { trace(g, line); g.fillStyle = glass(col, 0.88); g.fill(); g.lineWidth = 9 / z; g.strokeStyle = glass(blend(col, '#40302a', 0.35), 0.28); g.stroke(); }
        g.restore(); }
      if (!o.bare) this.line(g, s, o.c.ink, o.w || 5.5 / z, { ...o, show: clamp(show / 0.7) });
    },
    line(/** @type {G} */ g, /** @type {Shape} */ s, /** @type {string} */ col, /** @type {number} */ w, /** @type {any} */ o) { const z = scaleOf(g); const l = begun(shaky(s, 2.6 / z, 46 / z, o.seed + o.boil), o.show ?? 1); trace(g, l); g.lineCap = g.lineJoin = 'round'; g.lineWidth = w; g.strokeStyle = o.c.chalk ? tinted(g, col, 1) : col; g.stroke(); if (!o.c.chalk) { trace(g, begun(shaky(s, 3.4 / z, 60 / z, o.seed + o.boil + 5), o.show ?? 1)); g.lineWidth = w * 0.35; g.stroke(); } },
    finish() {},
  },
  argile: {
    font: '"Arial Rounded MT Bold", "Hiragino Maru Gothic ProN", "Segoe UI Black", "Trebuchet MS", sans-serif', weight: 700, text: '"Arial Rounded MT Bold", "Trebuchet MS", sans-serif', space: -0.01, lead: 1.02, how: 'pop', step: 0, blur: 4, enter: 'bubble',
    palettes: { bonbon: { ground: '#f6d9d5', ink: '#4a3560', a: '#ff7d6e', b: '#7aa7f2', c: '#ffc95c', d: '#7fcfa8', white: '#fffaf5' }, menthe: { ground: '#cfeae0', ink: '#24506a', a: '#ff8f70', b: '#5aa9c9', c: '#ffd36b', d: '#58b98f', white: '#fffdf6' } },
    ground(/** @type {G} */ g, /** @type {any} */ c) { const W = g.canvas.width; const H = g.canvas.height; const r = g.createRadialGradient(W * 0.32, H * 0.18, 0, W * 0.4, H * 0.4, Math.hypot(W, H) * 0.78); r.addColorStop(0, blend(c.ground, '#ffffff', 0.45)); r.addColorStop(0.6, c.ground); r.addColorStop(1, blend(c.ground, c.ink, 0.22)); flat(g, r); },
    shape(/** @type {G} */ g, /** @type {Shape} */ s, /** @type {string} */ col, /** @type {any} */ o) {
      const z = scaleOf(g); const b = bounds(s); const big = Math.min(b.w, b.h) * z; const e = clamp(big * 0.16, 3, 26); const deep = blend(col, '#2a1040', 0.42);
      g.save(); trace(g, s); g.lineJoin = 'round'; if (!o.flat || o.depth) { g.shadowColor = glass('#3a1440', 0.3); g.shadowBlur = 10 + e * (o.depth ?? 1); g.shadowOffsetX = 2 + e * 0.22; g.shadowOffsetY = 4 + e * 0.6; }
      const l = g.createLinearGradient(b.x, b.y, b.x + b.w * 0.5, b.y + b.h); l.addColorStop(0, blend(col, '#ffffff', 0.16)); l.addColorStop(1, blend(col, '#40104a', 0.1)); g.fillStyle = l; g.fill(); g.restore();
      if (big < 9) return;
      g.save(); trace(g, s); g.clip(); trace(g, s); g.lineJoin = 'round'; g.lineWidth = e * 1.1 / z;   // the light goes round the edge
      g.strokeStyle = glass(deep, 0.02); g.shadowColor = glass(deep, 0.6); g.shadowBlur = e; const far = 9000; const m = g.getTransform(); g.setTransform(m.a, m.b, m.c, m.d, m.e - far, m.f); trace(g, s); g.shadowOffsetX = far - e * 0.55; g.shadowOffsetY = -e * 0.75; g.strokeStyle = '#000'; g.stroke();
      g.shadowColor = 'rgba(255,255,255,.72)'; g.shadowBlur = e * 0.75; g.shadowOffsetX = far + e * 0.5; g.shadowOffsetY = e * 0.62; g.lineWidth = e * 0.62 / z; g.stroke(); g.restore();
    },
    line(/** @type {G} */ g, /** @type {Shape} */ s, /** @type {string} */ col, /** @type {number} */ w) { g.save(); g.lineCap = g.lineJoin = 'round'; trace(g, s); g.shadowColor = glass('#3a1440', 0.28); g.shadowBlur = 7; g.shadowOffsetY = 4; g.lineWidth = w; g.strokeStyle = col; g.stroke(); g.shadowColor = 'transparent'; g.translate(-w * 0.12, -w * 0.16); trace(g, s); g.lineWidth = w * 0.32; g.strokeStyle = 'rgba(255,255,255,.3)'; g.stroke(); g.restore(); },
    finish() {},
  },
  bd: {
    font: 'Impact, "Anton", "Haettenschweiler", "Arial Narrow Bold", sans-serif', weight: 400, text: '"Comic Sans MS", "Chalkboard SE", "Trebuchet MS", sans-serif', space: 0.01, lead: 1.04, how: 'slam', step: 0, blur: 8, enter: 'panels',
    palettes: { pop: { ground: '#fdf0c8', ink: '#15121c', a: '#ee3d3a', b: '#2a9fd6', c: '#ffd02e', d: '#52b86a', white: '#ffffff' }, nuit: { ground: '#2b3a8c', ink: '#120f24', letters: '#ffffff', pale: '#4253b8', a: '#ff5a5a', b: '#43c0f0', c: '#ffd84a', d: '#8a6be0', white: '#ffffff' } },
    ground(/** @type {G} */ g, /** @type {any} */ c) { flat(g, c.ground); g.globalAlpha = 0.5; flat(g, dots(g, blend(c.ground, c.c, 0.55), 26, 7)); g.globalAlpha = 1; },
    shape(/** @type {G} */ g, /** @type {Shape} */ s, /** @type {string} */ col, /** @type {any} */ o) {
      const z = scaleOf(g); const b = bounds(s); const big = Math.min(b.w, b.h) * z; g.lineJoin = 'round'; trace(g, s); g.fillStyle = col; g.fill();
      if (big > 34 && col !== o.c.ink && !o.flat) { g.save(); trace(g, s); g.clip(); g.beginPath(); g.rect(b.x - 9, b.y - 9, b.w + 18, b.h + 18); const dx = -Math.min(b.w * 0.26, 60 / z); for (const { p } of s) { p.forEach(([x, y], i) => (i ? g.lineTo(x + dx, y) : g.moveTo(x + dx, y))); g.closePath(); } g.clip('evenodd'); trace(g, s); g.fillStyle = dots(g, blend(col, '#1a1030', 0.42), 13, 4.6); g.fill(); g.restore(); }
      if (!o.bare) { trace(g, s); g.strokeStyle = o.c.ink; g.lineWidth = clamp(big * 0.045, 3, 9) / z; g.stroke(); }
    },
    line(/** @type {G} */ g, /** @type {Shape} */ s, /** @type {string} */ col, /** @type {number} */ w, /** @type {any} */ o) { trace(g, s); g.lineCap = g.lineJoin = 'round'; if (col !== o.c.ink && w > 9) { g.lineWidth = w + 9; g.strokeStyle = o.c.ink; g.stroke(); } g.lineWidth = w; g.strokeStyle = col; g.stroke(); },
    finish() {},
  },
  neon: {
    font: 'Bahnschrift, "DIN Alternate", "Segoe UI", sans-serif', weight: 600, text: 'Bahnschrift, "DIN Alternate", "Segoe UI", sans-serif', space: 0.02, lead: 1.04, how: 'flicker', own: true, step: 0, blur: 4, enter: 'through',
    palettes: { ville: { ground: '#0a0a1f', ground2: '#2a1050', ink: '#f6f2ff', a: '#ff3f8e', b: '#37dcff', c: '#ffd25e', d: '#9a6bff', white: '#f6f2ff', line: '#f6f2ff', skins: ['#ffb3cf', '#ff9c9c', '#d58cff', '#a89bff'], hairs: ['#9a6bff', '#37dcff', '#ffd25e', '#ff3f8e'] }, foret: { ground: '#04130f', ground2: '#0b3b35', ink: '#eafff6', a: '#ff7a4d', b: '#38f0b0', c: '#f7f06a', d: '#4aa8ff', white: '#eafff6', line: '#eafff6', skins: ['#ffd0b0', '#ffb08a', '#e39a7a', '#c9b08f'], hairs: ['#38f0b0', '#4aa8ff', '#f7f06a', '#ff7a4d'] } },
    ground(/** @type {G} */ g, /** @type {any} */ c, /** @type {number} */ t) { const W = g.canvas.width; const H = g.canvas.height; const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, c.ground); l.addColorStop(0.72, c.ground2); l.addColorStop(1, c.ground); flat(g, l); g.save(); g.resetTransform(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 90; i += 1) { const z = 0.3 + rand(i) * 0.9; const x = (rand(i + 200) * W * 1.1 + t * 26 * z) % (W * 1.1) - W * 0.05; const y = rand(i + 400) * H; const r = 1 + z * 2.6; g.globalAlpha = 0.16 + 0.5 * rand(i + 9) * (0.6 + 0.4 * Math.sin(t * 2 + i)); g.fillStyle = [c.b, c.a, c.d][i % 3]; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } g.restore(); },
    shape(/** @type {G} */ g, /** @type {Shape} */ s, /** @type {string} */ col, /** @type {any} */ o) { trace(g, s); g.fillStyle = blend(o.c.ground, col, col === o.c.ink || col === o.c.white ? 0.05 : 0.13); g.fill(); if (!o.bare) this.line(g, s, col, o.w || 4.5 / scaleOf(g), o); },
    line(/** @type {G} */ g, /** @type {Shape} */ s, /** @type {string} */ col, /** @type {number} */ w, /** @type {any} */ o) { const l = begun(s, o.show ?? 1); if (!l.length) return; w = Math.min(w, 9); const b = bounds(l); g.save(); round(g, { x: b.x - w, y: b.y - w, w: b.w + 2 * w, h: b.h + 2 * w }, 34); g.lineCap = g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter'; trace(g, l); g.shadowColor = col; g.shadowBlur = 34; g.strokeStyle = glass(col, 0.55); g.lineWidth = w * 1.7; g.stroke(); g.shadowBlur = 10; g.strokeStyle = col; g.lineWidth = w; g.stroke(); g.shadowBlur = 0; g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = w * 0.34; g.stroke(); g.restore(); },
    finish(/** @type {G} */ g, /** @type {any} */ c, /** @type {number} */ n) { vignette(g, '#000000', 0.3); g.globalAlpha = 0.14; flat(g, fixed(g, texture('grain'), rand(n) * 512, rand(n + 7) * 512)); g.globalAlpha = 1; },
  },
};
/** Printed dots, still on the picture. */
const dots = (/** @type {G} */ g, /** @type {string} */ col, /** @type {number} */ cell, /** @type {number} */ r) => { const id = `o${col}${cell}`; let c = made.get(id); if (!c) { const s = sheet(cell * 2, cell * 2); s.g.fillStyle = col; for (const [x, y] of [[0.5, 0.5], [1.5, 1.5]]) { s.g.beginPath(); s.g.arc(x * cell, y * cell, r, 0, TAU); s.g.fill(); } c = s.c; made.set(id, c); } return fixed(g, c); };
/** Chalk: a colour with holes in it. */
const tinted = (/** @type {G} */ g, /** @type {string} */ col, /** @type {number} */ a) => { const id = `t${col}${a}`; let c = made.get(id); if (!c) { const s = sheet(512, 512); s.g.drawImage(texture('chalk'), 0, 0); s.g.globalCompositeOperation = 'source-in'; s.g.fillStyle = glass(col, a); s.g.fillRect(0, 0, 512, 512); c = s.c; made.set(id, c); } return fixed(g, c); };
/** "p.3 y1" → [['p', .3], ['y', 1]]. */
const inksOf = (/** @type {string} */ col, /** @type {any} */ inks) => col.split(' ').map((x) => /** @type {[string, number]} */ ([x[0], Number(x.slice(1)) || 1])).filter(([i]) => inks[i]);
/** An ink's dots: the lighter the tint, the smaller the dots, each ink at its own angle. */
function screen(/** @type {G} */ g, /** @type {string} */ ink, /** @type {number} */ tint, /** @type {string} */ which) {
  if (tint >= 0.99) return ink;
  const id = `d${ink}${tint}`; let c = made.get(id);
  if (!c) { const s = sheet(24, 24); s.g.fillStyle = ink; const r = Math.sqrt(tint / Math.PI) * 24; for (const [x, y] of [[12, 12]]) { s.g.beginPath(); s.g.arc(x, y, r, 0, TAU); s.g.fill(); } if (tint > 0.78) s.g.fillRect(0, 0, 24, 24); c = s.c; made.set(id, c); }
  const a = { p: 15, q: 45, y: 0, r: 75 }[which] || 0; const p = /** @type {CanvasPattern} */ (g.createPattern(c, 'repeat')); p.setTransform(g.getTransform().inverse().multiply(new DOMMatrix().rotate(a).scale(which === 'p' ? 0.36 : 0.4))); return p;
}

// ---- from one shot to the next: under is the shot that ends, over the one that begins ----------------------------------------

/** @type {Record<string, (g: G, under: HTMLCanvasElement, over: HTMLCanvasElement, p: number, c: any) => void>} */
const ENTER = {
  fade(g, u, o, p) { g.drawImage(u, 0, 0); g.globalAlpha = soft(p); g.drawImage(o, 0, 0); g.globalAlpha = 1; },
  /** Three slanted panels cross the picture; the new shot is behind the last. */
  panels(g, u, o, p, c) {
    const W = g.canvas.width; const H = g.canvas.height; const lean = H * 0.32; g.drawImage(u, 0, 0);
    [c.a, c.c, c.b, null].forEach((col, i) => { const q = inOut(clamp(p * 1.45 - i * 0.15)); if (q <= 0) return; const x = mix(W + lean, -lean, q); g.save(); g.beginPath(); g.moveTo(x, H); g.lineTo(x + lean, 0); g.lineTo(W * 2, 0); g.lineTo(W * 2, H); g.closePath(); if (col) { g.fillStyle = col; g.fill(); } else { g.clip(); g.drawImage(o, 0, 0); } g.restore(); });
  },
  /** The new sheet slides over the old one, its left edge torn. */
  tear(g, u, o, p) {
    const W = g.canvas.width; const H = g.canvas.height; const q = inOut(p); const x = mix(W + 60, -80, q); g.drawImage(u, 0, 0); g.drawImage(u, -W * 0.12 * q, 0);      // also where it was: the new sheet comes a little after it has moved
    const edge = (/** @type {number} */ d) => { g.beginPath(); g.moveTo(x + d, -20); for (let y = -20; y <= H + 20; y += 9) g.lineTo(x + d + wave(y / 60, 3) * 26 + (rand(y) - 0.5) * 9, y); g.lineTo(W * 2, H + 20); g.lineTo(W * 2, -20); g.closePath(); };
    g.save(); edge(-14); g.shadowColor = 'rgba(40,18,0,.5)'; g.shadowBlur = 40; g.shadowOffsetX = -16; g.fillStyle = '#fffaf0'; g.fill(); g.restore();
    g.save(); edge(0); g.clip(); g.drawImage(o, Math.max(0, x) * 0.25 * (1 - q), 0); g.restore();
  },
  /** Dots that grow until they are the new picture. */
  dots(g, u, o, p) {
    const W = g.canvas.width; const H = g.canvas.height; const s = 54; g.drawImage(u, 0, 0); g.save(); g.beginPath();
    for (let j = -1; j * s < H + s; j += 1) for (let i = -1; i * s < W + s; i += 1) { const x = (i + (j % 2 ? 0.5 : 0)) * s; const y = j * s; const r = clamp(p * 2.1 - (x / W * 0.75 + y / H * 0.35)) * s * 0.78; if (r > 0.3) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } }
    g.clip(); g.drawImage(o, 0, 0); g.restore();
  },
  /** A thick pen scribbles the new page in. */
  scribble(g, u, o, p) {
    const W = g.canvas.width; const H = g.canvas.height; g.drawImage(u, 0, 0); const m = sheetOf(W, H); m.g.reset(); m.g.lineCap = m.g.lineJoin = 'round'; m.g.lineWidth = H * 0.23; m.g.translate(W / 2, H / 2); m.g.rotate(-0.42); m.g.scale(1.32, 1.5); m.g.translate(-W / 2, -H / 2); m.g.beginPath(); const n = 9; const all = n * 2; const at = soft(p) * all;
    m.g.moveTo(-100, -40); for (let i = 1; i <= Math.ceil(at); i += 1) { const f = Math.min(1, at - i + 1); const y0 = (i - 1) / all * H * 1.12; const y1 = i / all * H * 1.12; const [x0, x1] = i % 2 ? [-100, W + 100] : [W + 100, -100]; m.g.lineTo(mix(x0, x1, f), mix(y0, y1, f)); } m.g.stroke(); m.g.resetTransform();
    m.g.globalCompositeOperation = 'source-in'; m.g.drawImage(o, 0, 0); g.drawImage(m.c, 0, 0);
  },
  /** The new shot swells from a point, soft-edged. */
  bubble(g, u, o, p, c) {
    const W = g.canvas.width; const H = g.canvas.height; const q = inOut(p); const R = Math.hypot(W, H) * 0.62; g.save(); g.translate(W / 2, H / 2); g.scale(1 + q * 0.08, 1 + q * 0.08); g.drawImage(u, -W / 2, -H / 2); g.restore();
    for (const [d, col] of /** @type {[number, string|null][]} */ ([[0, c.a], [0.09, c.c], [0.18, null]])) { const r = R * clamp(q * 1.2 - d); if (r <= 1) continue; g.save(); g.beginPath(); for (let i = 0; i <= 80; i += 1) { const a = i / 80 * TAU; const k = r * (1 + 0.05 * Math.sin(a * 5 + p * 6) * (1 - q)); g.lineTo(W / 2 + Math.cos(a) * k, H / 2 + Math.sin(a) * k); } g.closePath(); if (col) { g.fillStyle = col; g.fill(); } else { g.clip(); g.drawImage(o, 0, 0); } g.restore(); }
  },
  /** The camera goes through the old picture into the new one. */
  through(g, u, o, p) {
    const W = g.canvas.width; const H = g.canvas.height; const q = inOut(p); const put = (/** @type {HTMLCanvasElement} */ c, /** @type {number} */ k, /** @type {number} */ a) => { g.save(); g.globalAlpha = clamp(a); g.translate(W / 2, H / 2); g.scale(k, k); g.drawImage(c, -W / 2, -H / 2); g.restore(); };
    g.fillStyle = '#000'; g.fillRect(0, 0, W, H); put(o, mix(1.35, 1, q), soft(clamp(q * 1.6 - 0.3))); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i += 1) put(u, mix(1, 3.4, q ** 1.6) * (1 + i * 0.03 * q), (1 - clamp(q * 1.5)) / 5); g.globalCompositeOperation = 'source-over';
  },
};
// Matter and light: its shots say what is there and lol-stage.mjs draws it; what else a film of this style shows (a title over a clip) is drawn flat.
STYLES.matiere = { ...STYLES.affiche, font: '"LOL letters", "Segoe UI Variable Display", "Avenir Next", "Helvetica Neue", Arial, sans-serif', weight: 800, space: -0.03, lead: 0.98, enter: 'cut',
  palettes: { studio: { ground: '#efe9de', ink: '#16130f', a: '#e4502e', b: '#2a6f93', c: '#f0b32f', d: '#3f8f5a', white: '#f7f2e8' }, soir: { ground: '#262a4d', ink: '#10122a', letters: '#f6efe4', pale: '#3a3f6b', a: '#ff6a48', b: '#6f7bf0', c: '#ffbd6b', d: '#27998c', white: '#f6efe4' } },
  finish() {} };
/** @type {any} */ let spare = null; const sheetOf = (/** @type {number} */ w, /** @type {number} */ h) => { if (!spare || spare.c.width !== w || spare.c.height !== h) spare = sheet(w, h); return spare; };

// ---- the kit: what a shot draws with ---------------------------------------------------------------------------------------

const SKINS = ['#f2c29d', '#d99a6c', '#a5683f', '#6d4428']; const HAIRS = ['#2b1a20', '#6a3a22', '#c88a3a', '#8b8790'];
export const STYLE_NAMES = Object.keys(STYLES);
/** Typefaces for one or two big words: a sentence keeps the style's own. */ const BIG = ['syne', 'unbounded', 'anton'];

/** A person's five colours as a whole palette of this style: what it does with the light, or with the dark, of its own, and every colour from theirs but the skin of its people. @param {string} name @param {any} S @param {Record<string, string>} five */
function ownPalette(name, S, five) {
  const { ground, ink, a, b, c } = asDrawn(name, five); const dark = (/** @type {string} */ x) => contrast(x, '#000000'); const night = dark(ground) < dark(ink); const all = Object.values(S.palettes); const base = all.find((p) => (dark(p.ground) < 4) === night) || all[0];
  const d = blend(b, contrast(b, ground) > contrast(b, ink) ? ground : ink, 0.42);      // the fourth colour: their second one, on its way to the background or to the ink, whichever is the further
  if (S.inks) return { ...base, ground, inks: { p: a, q: ink, y: c, r: b }, b: 'r1', d: 'r.45', skins: ['q.1', 'q.22', 'q.4', 'q.6'], hairs: ['q1', 'q.75', 'y1', 'q.45'] };      // each colour is an ink, one more than the style's own palettes have; people are printed in the dark one
  const deep = blend(ground, '#000000', 0.55); const things = night && !['papier', 'carnet', 'neon'].includes(name) ? deep : ink;      // by night the ink is for the words, and what is dark stays dark, as in the styles' own
  return { ...base, ground, a, b, c, d, white: blend(night ? ink : ground, '#ffffff', 0.6), ink: things, letters: ink, line: base.line && base.line !== base.ink ? deep : things, pale: night ? blend(ground, '#ffffff', 0.14) : blend(ground, c, 0.42), ...(base.ground2 ? { ground2: blend(ground, b, 0.22), hairs: [d, b, c, a] } : {}) };
}

/**
 * A style ready to draw with. Everything is in the picture's own pixels: 0, 0 is its top left corner.
 * @param {string} name affiche, papier, riso, carnet, argile, bd, neon, matiere @param {{palette?: string, letters?: string, colors?: Record<string, string>}} [o] letters: the typeface lol-film.mjs has loaded, in place of the style's own; colors: a person's own five (lol-colours.mjs), in place of the palette
 */
export function style(name, o = {}) {
  let S = STYLES[name]; if (!S) throw new Error(`style('${name}')? ${STYLE_NAMES.join(', ')}.`);
  if (o.letters) { const face = (/** @type {string} */ own) => `"LOL letters", ${own}`; S = { ...S, font: face(S.font), text: BIG.includes(o.letters) ? S.text : face(S.text) }; }
  const own = o.colors && FIVE.every((x) => /** @type {any} */ (o.colors)[x]) ? ownPalette(name, S, o.colors) : null; const pal = own || S.palettes[o.palette || ''] || Object.values(S.palettes)[0]; const inks = pal.inks || S.inks;
  const c = { skins: SKINS, hairs: HAIRS, line: S.inks ? 'q1' : pal.ink, ...pal, ...(own ? {} : o.colors) }; c.letters ||= c.ink; c.pale ||= S.inks ? 'y.4' : blend(c.ground, c.c, 0.42); let now = 0; let steady = false; let count = 0; let inside = false; let dark = false;
  /** What the picture being drawn holds, and the marks asked on it: k.mark says where it all goes. @type {Seen} */ let here = { now: 0, still: false, things: [], heads: [], marks: [] }; /** The outlines of the thing being put. @type {Box[]|null} */ let parts = null;
  const words = (/** @type {G} */ g, /** @type {string} */ text, /** @type {any} */ x, /** @type {any} */ b) => { if ((x.show ?? 1) > 0 && (x.gone ?? 0) < 1) here.things.push({ is: text, name: text, word: true, ...seen(g, { x: b.left, y: b.top, w: b.right - b.left, h: b.bottom - b.top }) }); return b; };
  const colour = (/** @type {string|undefined} */ x) => { if (x === undefined) return c.a; const m = /^(skin|hair)(\d)$/.exec(x); if (m) return c[`${m[1]}s`][Number(m[2])]; return c[x] !== undefined ? c[x] : S.inks && !/^[pqry][\d.]/.test(x) ? 'q1' : x; };
  /** A colour as '#rrggbb', whatever its name: two inks one over the other are the colour they make on the paper. For what draws elsewhere than on the canvas (lol-scene.mjs). */
  const hex = (/** @type {string} */ x) => { const v = colour(x); if (!S.inks || /^#/.test(v)) return v; return inksOf(v, inks).reduce((/** @type {string} */ on, /** @type {any} */ [ink, tint]) => { const w = blend('#ffffff', inks[ink], tint); return `#${[1, 3, 5].map((i) => Math.round(parseInt(on.slice(i, i + 2), 16) * parseInt(w.slice(i, i + 2), 16) / 255).toString(16).padStart(2, '0')).join('')}`; }, c.ground); };
  /** Wholly outside the picture: a camera that travels leaves most of a place behind it. */
  const away = (/** @type {G} */ g, /** @type {Shape} */ s, more = 0) => { const b = bounds(s); const m = g.getTransform(); const r = (Math.abs(m.a * b.w) + Math.abs(m.c * b.h)) / 2; const d = (Math.abs(m.b * b.w) + Math.abs(m.d * b.h)) / 2; const x = m.a * (b.x + b.w / 2) + m.c * (b.y + b.h / 2) + m.e; const y = m.b * (b.x + b.w / 2) + m.d * (b.y + b.h / 2) + m.f; const e = 70 + more * scaleOf(g); return x + r < -e || y + d < -e || x - r > g.canvas.width + e || y - d > g.canvas.height + e; };
  const opts = (/** @type {any} */ x) => ({ ...x, c, inks, seed: x.seed ?? (count += 1), boil: steady ? 0 : Math.floor(now * 8) % 3 * 17 });
  const known = (/** @type {any} */ list, /** @type {string} */ n) => { if (!list[n]) throw new Error(`'${n}' ? ${Object.keys(list).join(', ')}.`); return list[n]; };
  const k = {
    name, colors: c, hex, step: S.step, blur: S.blur, enter: S.enter, ENTER, floor: 0.9, behind: [],
    /** Called by film() around each picture. */
    begin(/** @type {G} */ g, /** @type {number} */ t, still = false) { now = t; here = { now: t, still, things: [], heads: [], marks: [] }; parts = null; count = 0; steady = still; inside = false; dark = false; k.floor = 0.9; k.behind = []; S.ground(g, c, still ? 0 : t); },
    finish(/** @type {G} */ g, /** @type {number} */ T) { g.resetTransform(); g.globalAlpha = 1; S.finish(g, c, Math.floor(T * 12)); },

    /** A place, in several planes. o.t moves it; its other words are its own (o.moon, o.color, o.x). */
    set(/** @type {G} */ g, /** @type {string} */ n, /** @type {any} */ x = {}) { const p = known(SETS, n); k.floor = p.floor; k.behind = p.behind ? p.behind(x) : []; dark = !!p.dark; inside = true; p.draw(k, g, x.cam || {}, { t: now, ...x }); inside = false; },
    /** What passes in front of the subjects in that place, when it has something. */
    front(/** @type {G} */ g, /** @type {string} */ n, /** @type {any} */ x = {}) { const p = known(SETS, n); inside = true; if (p.front) p.front(k, g, x.cam || {}, { t: now, ...x }); inside = false; },
    /** Puts a subject: x its middle, y its foot (the floor of the place when left out), size its height in pixels, show 0 to 1, turn in radians. */
    put(/** @type {G} */ g, /** @type {any} */ n, /** @type {any} */ x = {}) {
      const is = n; if (n && typeof n === 'object') { x = { ...n, ...x }; n = 'person'; }   // somebody, described once and put by name
      const s = typeof n === 'function' ? /** @type {any} */ ({ h: /** @type {any} */ (n).h || 300, w: /** @type {any} */ (n).w || 300, draw: n }) : known(SUBJECTS, n); const own = (/** @type {any} */ v) => (typeof v === 'function' ? v(x) : v); const sh = own(s.h); const sw = own(s.w); const z = (x.size || own(s.size) || sh) / sh; const p = x.show ?? 1; if (p <= 0) return;
      const at = { x: x.x ?? g.canvas.width / 2, y: x.y ?? g.canvas.height * k.floor, scale: z, turn: x.turn, show: p };
      k.at(g, at, () => { const { x: _x, y: _y, size: _s, show: _p, turn: _t, ...rest } = x; const outer = parts; /** @type {Box[]} */ const mine = parts = []; s.draw(k, g, { t: now, ...rest }); parts = outer; if (outer) outer.push(...mine);
        // where its outlines are; of a person, their own size: an arm that waves would shake the arrow
        here.things.push({ is, name: typeof n === 'string' ? n : /** @type {any} */ (n).name || 'dessin', at: x.x, inside, ...(n === 'person' || !mine.length ? seen(g, { x: -sw / 2, y: -sh, w: sw, h: sh }) : around(mine)) }); const say = /** @type {any} */ (g).lolThing; if (say && p >= 1 && !s.holds && !inside) say(typeof n === 'string' ? n : /** @type {any} */ (n).name || 'dessin', -sw * 0.4, -sh * 0.95, sw * 0.8, sh * 0.9, x.pose === 'walk' ? { way: x.face === -1 ? -1 : 1, x: x.x ?? 0 } : null); });
    },
    /** Puts what fn draws around its own 0, 0. */
    at(/** @type {G} */ g, /** @type {{x?: number, y?: number, scale?: number, turn?: number, show?: number}} */ v, /** @type {() => void} */ fn) { const p = v.show ?? 1; if (p <= 0) return; g.save(); g.translate(v.x || 0, v.y || 0); const s = (v.scale ?? 1) * (p < 1 ? (S.how === 'hand' ? soft(p) : Math.max(0.001, over(p))) : 1); g.rotate((v.turn || 0) + (S.how === 'pieces' ? (1 - p) * -0.35 : 0)); if (S.how === 'hand' && p < 1) { g.globalAlpha *= clamp(p * 2); g.scale(v.scale ?? 1, v.scale ?? 1); } else g.scale(s, s); fn(); g.restore(); },
    /** The camera. cam: x, y the point it looks at (the middle when left out), zoom, turn. depth: 0.2 far away, 1 the subjects, 1.5 in front. */
    camera(/** @type {G} */ g, /** @type {{x?: number, y?: number, zoom?: number, turn?: number}} */ cam, /** @type {number} */ depth, /** @type {() => void} */ fn) { const W = g.canvas.width; const H = g.canvas.height; const z = 1 + ((cam.zoom ?? 1) - 1) * depth; g.save(); g.translate(W / 2, H / 2); g.scale(z, z); g.rotate((cam.turn || 0) * depth); g.translate(-W / 2 - ((cam.x ?? W / 2) - W / 2) * depth, -H / 2 - ((cam.y ?? H / 2) - H / 2) * depth); fn(); g.restore(); },

    /** Fills an outline: an SVG path, or what path(), circle(), box(), poly() give. */
    shape(/** @type {G} */ g, /** @type {string|Shape} */ s, /** @type {string} */ col, /** @type {any} */ x = {}) { if (x.show !== undefined && x.show <= 0) return; const q = typeof s === 'string' ? path(s) : s; if (parts) parts.push(seen(g, bounds(q))); if (x.head && !inside) here.heads.push(seen(g, bounds(q))); if (away(g, q)) { count += 1; return; } if (x.solid) { trace(g, q); g.fillStyle = S.inks ? inks.q : colour(col); g.fill(); return; } g.save(); if (x.soft) g.globalAlpha *= x.soft; S.shape(g, q, colour(col), opts(x)); g.restore(); },
    /** Draws an outline, as far as show (0 to 1) says. */
    line(/** @type {G} */ g, /** @type {string|Shape} */ s, /** @type {string} */ col, w = 8, /** @type {any} */ x = {}) { const p = x.show ?? 1; if (p <= 0) return; const q = typeof s === 'string' ? path(s) : s; if (parts) parts.push(seen(g, bounds(q))); if (away(g, q, w)) { count += 1; return; } S.line(g, S.own ? q : begun(q, p), colour(col), w, opts(S.own ? x : { ...x, show: 1 })); },
    /** Big letters: x (their left, middle or right, as align says), y (the top of the first line), size, color, show and gone 0 to 1. */
    title(/** @type {G} */ g, /** @type {string} */ text, /** @type {any} */ x = {}) { return words(g, text, x, letters(g, S, c, colour, text, { font: S.font, weight: S.weight, lead: S.lead, space: S.space, how: S.how, dark, ...x }, now, opts)); },
    /** Words to read, smaller. */
    text(/** @type {G} */ g, /** @type {string} */ text, /** @type {any} */ x = {}) { return words(g, text, x, letters(g, S, c, colour, text, { font: S.text, halo: true, weight: 600, lead: 1.24, space: 0, how: ['pieces', 'print', 'pop', 'slam'].includes(S.how) ? 'rise' : S.how, size: g.canvas.height / 19, dark, ...x }, now, opts)); },
    /** An arrow that points at a thing of the picture, or a circle round it (as: 'circle'), which follows it. on: what was put, by its name; a text on screen; or a place, { x, y, size }, x and y its middle. color, show 0 to 1; from: 'left',
     * 'right', 'top' or 'bottom', for an arrow that must come from there. film() draws them last, over the whole picture: only then is it known where everything is. */
    mark(/** @type {G} */ g, /** @type {any} */ on, /** @type {any} */ x = {}) {
      const at = on && typeof on === 'object' && typeof on.size === 'number' ? on : x; const size = at.size || 0; if (x.from !== undefined && !(x.from in FROM)) throw new Error(`k.mark from: '${x.from}' ? ${Object.keys(FROM).join(', ')}.`);
      const m = { as: 'arrow', color: 'a', show: 1, ...(at === on ? on : {}), ...x, on, near: x.x, place: typeof at.x === 'number' ? seen(g, { x: at.x - size / 2, y: at.y === undefined ? g.canvas.height * k.floor - size : at.y - size / 2, w: size, h: size }) : null };
      // Which mark of the shot it is, in every picture: by its thing; one that says more (a place, which of several, from where) by the line of the program that asks it, since its place may move and a mark before it may come later.
      const line = String(new Error().stack).split('\n').find((l) => /:\d+/.test(l) && !l.includes('lol-styles')); here.marks.push({ ...m, line, key: m.place || m.from ? [line, here.marks.filter((o) => o.line === line).length, m.from].join() : same(on) });
    },
    /** What this picture holds, when a mark is asked on it. */
    marked() { return here.marks.length ? here : null; },
    /** Its marks, once all the rest is drawn. @param {Map<any, number[]>} ways from where each arrow of this shot comes: waysFor(), once for the shot */
    marks(/** @type {G} */ g, /** @type {Seen} */ had, /** @type {Map<any, number[]>} */ ways) {
      now = had.now; steady = had.still; g.save(); g.resetTransform(); g.globalAlpha = 1;
      had.marks.forEach((m, i) => { const b = m.show > 0 && whole(target(had, m), g.canvas); if (!b) return; g.save(); for (const q of had.heads) { g.beginPath(); g.rect(0, 0, g.canvas.width, g.canvas.height); g.ellipse(q.x + q.w / 2, q.y + q.h / 2, q.w * 0.54, q.h * 0.54, 0, 0, TAU); g.clip('evenodd'); }      // where there is no other way, it goes behind a face
        mark(k, g, m, b, ways.get(m.key) || waysOf([{ ...had, marks: [m] }], g.canvas).get(m.key) || [315, 1], 900 + i * 7); g.restore(); }); g.restore();
    },
    /** Bars with their names and their numbers: data [['Lun', 212], …], in the box x, y, w, h; p 0 to 1 grows them, best is the one that matters. */
    bars(/** @type {G} */ g, /** @type {[string, number][]} */ data, /** @type {any} */ x = {}) {
      const W = g.canvas.width; const H = g.canvas.height; const { x: X = W * 0.08, y: Y = H * 0.3, w = W * 0.84, h = H * 0.58, p = 1, unit = '', color = 'b', accent = 'a' } = x; const most = Math.max(...data.map((d) => d[1])); const best = x.best ?? data.findIndex((d) => d[1] === most); const n = data.length; const gap = w / n; const size = Math.min(gap * 0.34, H / 16); const room = h - size * 3;
      k.line(g, poly([[X, Y + h - size * 1.5], [X + w, Y + h - size * 1.5]], false), 'letters', 6);
      data.forEach(([name, v], i) => { const q = clamp(p * (1 + n * 0.12) - i * 0.12); const e = 1 - (1 - q) ** 3; const tall = room * v / most * e; if (tall > 2) k.shape(g, box(X + gap * i + gap * 0.17, Y + h - size * 1.5 - tall, gap * 0.66, tall, 6), i === best ? accent : color); const mid = X + gap * (i + 0.5); k.text(g, name, { x: mid, y: Y + h - size * 1.25, size: size * 0.8, align: 'center', width: gap, label: true }); if (q > 0) k.text(g, `${(Number.isInteger(v) ? Math.round(v * e) : (v * e).toFixed(1)).toString().replace('.', document.documentElement.lang.startsWith('fr') ? ',' : '.')}${unit}`, { x: mid, y: Y + h - size * 1.5 - tall - size * 1.25, size: size * (i === best ? 1.1 : 0.85), align: 'center', width: gap * 1.15, label: true }); });
    },
    /** A picture, a clip's image or a canvas, printed the way this style prints: x, y its middle, w, h, show, turn, zoom, plain. */
    photo(/** @type {G} */ g, /** @type {any} */ src, /** @type {any} */ x = {}) {
      const W = g.canvas.width; const H = g.canvas.height; const w = x.w || W; const h = x.h || (x.w ? x.w * 0.62 : H); const full = !x.w; const p = x.show ?? 1; if (p <= 0) return;
      const sw = src.naturalWidth || src.videoWidth || src.width; const sh = src.naturalHeight || src.videoHeight || src.height; const z = Math.min(sw / w, sh / h) / Math.max(1, x.zoom || 1);
      if (src.lolCut) { const b = x.w || Math.min(W, H) * 0.6; const u = b * sh / sw; k.at(g, { x: x.x ?? W / 2, y: x.y ?? H / 2, turn: x.turn ?? 0, show: p }, () => g.drawImage(src, -b / 2, -u / 2, b, u)); return; }   // a logo cut out: whole, in its own colours, on no card
      const image = (/** @type {string} */ filter) => { const tones = !x.plain && !('filter' in CanvasRenderingContext2D.prototype); const from = tones ? toned(src, sw, sh, filter) : src; const q = tones ? from.width / sw : 1; const r = tones ? from.height / sh : 1;      // never `in g`: a browser without it keeps what darken() writes there
        g.save(); g.filter = x.plain || tones ? 'none' : filter; g.drawImage(from, (sw - w * z) / 2 * q, (sh - h * z) / 2 * r, w * z * q, h * z * r, -w / 2, -h / 2, w, h); g.restore(); };
      const wash = (/** @type {GlobalCompositeOperation} */ how, /** @type {any} */ col, a = 1) => { if (x.plain) return; g.save(); g.globalCompositeOperation = how; g.globalAlpha = a; g.fillStyle = col; g.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2); g.restore(); };
      here.things.push({ is: src, name: 'photo', at: x.x, inside: full, ...seen(g, { x: (x.x ?? W / 2) - w / 2, y: (x.y ?? H / 2) - h / 2, w, h }) });
      k.at(g, { x: x.x ?? W / 2, y: x.y ?? H / 2, turn: x.turn ?? (full ? 0 : S.how === 'pieces' ? -0.035 : S.how === 'hand' ? 0.025 : 0), show: full ? 1 : p }, () => {
        if (!full && S.how === 'pieces') k.shape(g, box(-w / 2 - 22, -h / 2 - 22, w + 44, h + 44), 'white', { depth: 1.6 });
        if (!full && S.how === 'hand') k.shape(g, box(-w / 2 - 22, -h / 2 - 22, w + 44, h + 90), 'white');
        if (!full && name === 'bd') k.shape(g, box(-w / 2 - 20, -h / 2 - 20, w + 40, h + 40), 'white');
        if (!full && name === 'affiche') k.shape(g, box(-w / 2 + 34, -h / 2 + 34, w, h), 'a', { flat: true });
        if (!full && name === 'argile') k.shape(g, box(-w / 2 - 16, -h / 2 - 16, w + 32, h + 32, 48), 'white', { depth: 1.5 });
        g.save(); trace(g, box(-w / 2, -h / 2, w, h, name === 'argile' && !full ? 36 : 0)); g.clip();
        if (S.inks) { g.fillStyle = c.ground; g.fillRect(-w / 2, -h / 2, w, h); g.save(); g.globalCompositeOperation = 'multiply'; image('grayscale(1) contrast(1.5) brightness(1.15)'); g.restore(); wash('screen', inks.q); g.globalAlpha = 0.5; wash('multiply', screen(g, inks.p, 0.45, 'p')); g.globalAlpha = 1; } else if (name === 'neon') { image('grayscale(1) contrast(1.35)'); wash('multiply', c.b); wash('screen', blend(c.ground2, c.a, 0.25)); } else if (name === 'affiche') { image('contrast(1.08) saturate(0.85)'); } else if (name === 'bd') { image('contrast(1.25) saturate(1.45)'); } else if (c.chalk) image('grayscale(1) contrast(1.2) brightness(.9)'); else image('saturate(.92) contrast(1.03)');
        g.restore();
        if (!full && (name === 'neon' || name === 'bd')) k.line(g, box(-w / 2, -h / 2, w, h, 6), name === 'bd' ? 'ink' : 'b', 6);
        if (!full && S.how === 'pieces') for (const s of [-1, 1]) { g.save(); g.translate(s * w * 0.42, -h / 2 - 14); g.rotate(s * 0.5); g.fillStyle = glass(c.c, 0.82); g.fillRect(-70, -20, 140, 40); g.restore(); }
      });
    },
  };
  return k;
}

// ---- an arrow, or a circle, on a thing ---------------------------------------------------------------------------------------

/** @typedef {{x: number, y: number, w: number, h: number}} Box in the picture's pixels, after the camera */
/** @typedef {{now: number, still: boolean, things: (Box & {is: any, name: string, at?: number, inside?: boolean, word?: boolean})[], heads: Box[], marks: any[]}} Seen `inside`: of the place itself */
const around = (/** @type {Box[]} */ l) => { const [x, y] = [Math.min(...l.map((b) => b.x)), Math.min(...l.map((b) => b.y))]; return { x, y, w: Math.max(...l.map((b) => b.x + b.w)) - x, h: Math.max(...l.map((b) => b.y + b.h)) - y }; };
/** Where a box drawn here is in the picture. */
const seen = (/** @type {G} */ g, /** @type {Box} */ b) => { const m = g.getTransform(); return around([[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map(([x, y]) => ({ x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f, w: 0, h: 0 }))); };
/** The part of it that is in the picture; null when none is. */
const whole = (/** @type {Box|null|undefined} */ b, /** @type {{width: number, height: number}} */ { width: W, height: H }) => { if (!b) return null; const [x, y] = [Math.max(0, b.x), Math.max(0, b.y)]; const [w, h] = [Math.min(W, b.x + b.w) - x, Math.min(H, b.y + b.h) - y]; return w < 0 || h < 0 ? null : { x, y, w, h }; };
const FROM = /** @type {Record<string, number>} */ ({ left: 180, right: 0, top: 270, bottom: 90 });
/** A thing by what it says of itself: a shot's `draw` may make its drawing, or describe its person, anew for each picture. */
const same = (/** @type {any} */ n) => (typeof n === 'function' ? n.name || n : n && Object.getPrototypeOf(n) === Object.prototype ? JSON.stringify(n) : n);
/** What a mark is on in this picture: what was put by that name, the one nearest to the x it gives, else the last; what is of the place only when nobody put one. */
function target(/** @type {Seen} */ had, /** @type {any} */ m) {
  let all = had.things.filter((t) => t.is === m.on || t.name === m.on); if (!all.length) all = had.things.filter((t) => same(t.is) === same(m.on)); const own = all.filter((t) => !t.inside); const l = own.length ? own : all; if (!l.length) return m.place;
  return m.near === undefined ? l[l.length - 1] : l.reduce((a, b) => (Math.abs((b.at ?? 1e6) - m.near) < Math.abs((a.at ?? 1e6) - m.near) ? b : a));
}
/** An arrow that comes from the angle a (in degrees, 270 from above), `long` of its length: its point, and its tail. It stops short of the thing, or `deep` inside a large one, and stays whole in the picture. */
function arrowAt(/** @type {Box} */ b, /** @type {number[]} */ [a, long, deep = 1], /** @type {{width: number, height: number}} */ { width: W, height: H }) {
  const M = Math.min(W, H); const c = Math.cos(a * Math.PI / 180); const s = Math.sin(a * Math.PI / 180); const L = M * 0.22 * long; const far = Math.min(Math.abs(c) > 1e-6 ? b.w * 0.47 / Math.abs(c) : Infinity, Math.abs(s) > 1e-6 ? b.h * 0.47 / Math.abs(s) : Infinity) * deep + M * 0.016;
  const x = b.x + b.w / 2 + c * far; const y = b.y + b.h / 2 + s * far; const e = M * 0.055; const into = (/** @type {number} */ p, /** @type {number} */ q, /** @type {number} */ most) => Math.max(0, e - Math.min(p, q)) - Math.max(0, Math.max(p, q) - most + e);
  const dx = into(x, x + c * L, W); const dy = into(y, y + s * L, H); return { x: x + dx, y: y + dy, c, s, L, moved: Math.hypot(dx, dy) };
}
/** From where each arrow of a shot comes, the same to its end: of twelve sides, two lengths, and a point inside what is large, the one that covers least at those moments of the shot. A face first, then words, then the edge of the picture, then other things.
 * A mark on what is at none of them is a mistake, and says what there is, once the others are known. @param {Seen[]} looks @param {{width: number, height: number}} size @param {Map<any, number[]>} [ways] those known already: they stay @returns {Map<any, number[]>} */
export function waysOf(looks, size, ways = new Map()) {
  const M = Math.min(size.width, size.height); const keys = new Set(looks.flatMap((l) => l.marks.map((m) => m.key)).filter((x) => !ways.has(x))); let lost = '';
  for (const key of keys) {
    const all = looks.flatMap((l) => l.marks.filter((m) => m.key === key).map((m) => ({ l, m }))); if (all.every(({ l, m }) => !target(l, m))) { const is = same(all[0].m.on); lost ||= `k.mark '${typeof is === 'string' ? is : 'x'}' ? ${[...new Set(looks.flatMap((l) => l.things.map((t) => t.name)))].join(', ')}, { x, y, size }.`; continue; }
    const on = all.map(({ l, m }) => ({ l, m, t: target(l, m), b: whole(target(l, m), size) })).filter((x) => x.b); const now = on.filter((x) => x.m.show > 0); let best = [315, 1]; let least = Infinity; const large = on.length > 0 && on.every(({ b }) => b && Math.min(b.w, b.h) > M * 0.35);
    for (const deep of large ? [1, 0.5] : [1]) for (const long of [1, 0.65]) for (let a = 0; a < 360; a += 30) {
      const from = all[0].m.from; if (from && Math.cos((a - FROM[from]) * Math.PI / 180) < 0.8) continue; let bad = (deep < 1 ? 2.5 : 0) + (long < 1 ? 2 : 0) + (a > 0 && a < 180 ? 1.5 : a % 90 ? 0 : 0.4);
      for (const { l, t, b } of now.length ? now : on) {
        const q = arrowAt(/** @type {Box} */ (b), [a, long, deep], size); /** How much of the arrow is over a box. */ const over = (/** @type {Box} */ o) => { const e = M * 0.05; let n = 0; for (let i = 0; i <= 8; i += 1) { const [x, y] = [q.x + q.c * q.L * i / 8, q.y + q.s * q.L * i / 8]; if (x > o.x - e && x < o.x + o.w + e && y > o.y - e && y < o.y + o.h + e) n += 1; } return n / 9; };
        const sum = (/** @type {Box[]} */ o) => o.reduce((n, x) => n + over(x), 0); const other = l.things.filter((x) => x !== t && !(x.is === /** @type {any} */ (t).is && x.at === /** @type {any} */ (t).at) && x.w * x.h < size.width * size.height * 0.4);
        bad += (100 * sum(l.heads) + 30 * sum(other.filter((x) => x.word)) + 10 * q.moved / q.L + 4 * sum(other.filter((x) => !x.word && !x.inside)) + sum(other.filter((x) => x.inside)) + 0.5 * (1 - Math.min(1, Math.min(q.x + q.c * q.L, size.width - q.x - q.c * q.L) / (0.3 * M)))) / on.length * 6;
      }
      if (bad < least - 1e-9) { least = bad; best = [a, long, deep]; }
    }
    ways.set(key, best);
  }
  if (lost) throw new Error(lost); return ways;
}
/** The ways of the marks of this picture, kept with its shot: looked for at six moments of it, and when a mark, or its thing, was at none of the six, at every half second, then at every tenth: this can fall in the middle of the film as it plays. The moments are the shot's, never this picture's: the
 * same picture, whatever was drawn before it. Only then is a mark on nothing a mistake, and it is one in every picture of the shot with a mark. ponytail: what is there for less than a tenth of a second is missed; more moments if a film shows one.
 * @param {{seconds: number, ways?: Map<any, number[]>, looked?: number, lost?: any}} s @param {Seen} had @param {(n: number) => Promise<Seen[]>} look that many moments of the shot, one after the other @param {{width: number, height: number}} size */
export async function waysFor(s, had, look, size) {
  const ways = s.ways ||= new Map();
  for (const n of [6, Math.max(7, Math.round(s.seconds * 2)), Math.max(8, Math.round(s.seconds * 10))]) if ((s.looked || 0) < n && (s.lost || had.marks.some((m) => !ways.has(m.key)))) { const looks = await look(n); s.looked = n; s.lost = null; try { waysOf(looks, size, ways); } catch (e) { s.lost = e; } }
  if (s.lost) throw s.lost; return ways;
}
/** One mark, made the way this style makes a shape or a line. */
function mark(/** @type {any} */ k, /** @type {G} */ g, /** @type {any} */ m, /** @type {Box} */ b, /** @type {number[]} */ way, /** @type {number} */ seed) {
  const M = Math.min(g.canvas.width, g.canvas.height); const p = clamp(m.show);
  if (m.as === 'circle') { const e = M * 0.03; const [x0, y0, x1, y1] = [Math.max(e, b.x + b.w / 2 - b.w * 0.71 - e), Math.max(e, b.y + b.h / 2 - b.h * 0.71 - e), Math.min(g.canvas.width - e, b.x + b.w / 2 + b.w * 0.71 + e), Math.min(g.canvas.height - e, b.y + b.h / 2 + b.h * 0.71 + e)]; k.line(g, circle((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2), m.color, M * 0.014, { show: p, seed }); return; }
  const q = arrowAt(b, way, g.canvas); const head = Math.min(M * 0.08, q.L * 0.5); const up = q.c > 0 ? -1 : 1; /** From its point: u along it, v across it. */ const at = (/** @type {number} */ u, /** @type {number} */ v) => [q.c * u - q.s * v, q.s * u + q.c * v]; const spine = Array.from({ length: 9 }, (_, i) => i / 8);
  const side = (/** @type {number} */ s) => spine.map((u) => at(mix(head * 0.94, q.L, u), up * u * u * q.L * 0.13 + s * M * mix(0.019, 0.012, u)));
  const s = poly([at(0, 0), at(head, head * 0.66), ...side(1), ...side(-1).reverse(), at(head, -head * 0.66)]);
  k.at(g, { x: q.x, y: q.y, show: p }, () => { if (k.name !== 'neon') { const bare = k.name === 'carnet'; trace(g, s); g.lineJoin = 'round'; g.lineWidth = M * 0.018; g.strokeStyle = g.fillStyle = (!bare && k.colors.white) || k.colors.ground; g.stroke(); if (bare) g.fill(); } k.shape(g, s, m.color, { show: p, seed }); });      // a light edge, or what is drawn there rubbed out: a red arrow is seen on a red wall
}

/** What a canvas's `filter` does to colours, by hand: grayscale, contrast, brightness, saturate, one after the other (Filter Effects, "shorthands"). @param {Uint8ClampedArray} px RGBA @param {string} filter */
export function tint(px, filter) {
  const steps = [...filter.matchAll(/([a-z]+)\(([\d.]+)\)/g)].map(([, how, by]) => { const v = Number(by); const grey = how === 'grayscale' ? 1 - v : how === 'saturate' ? v : 1; const l = how === 'grayscale' ? [0.2126, 0.7152, 0.0722] : [0.213, 0.715, 0.072]; return [grey, ...l.map((n) => n * (1 - grey)), how === 'contrast' || how === 'brightness' ? v : 1, how === 'contrast' ? 127.5 * (1 - v) : 0]; });
  for (const [own, lr, lg, lb, times, plus] of steps) for (let i = 0; i < px.length; i += 4) { const grey = (px[i] * lr + px[i + 1] * lg + px[i + 2] * lb) * times + plus; const k = own * times; px[i] = px[i] * k + grey; px[i + 1] = px[i + 1] * k + grey; px[i + 2] = px[i + 2] * k + grey; }      // the array keeps each between 0 and 255
}
/** @type {WeakMap<object, Map<string, HTMLCanvasElement>>} */ const TONED = new WeakMap();
/** The whole picture in those tones, for a browser whose canvas has no `filter` (Safari): a photo once for all, a clip at each of its pictures. ponytail: 1,920 points wide at most, some 15 ms a picture; a shader if a clip is too slow. @param {any} src @param {number} sw @param {number} sh @param {string} filter @returns {HTMLCanvasElement} */
function toned(src, sw, sh, filter) {
  const kept = src.naturalWidth ? TONED.get(src) || new Map() : null; const had = kept && kept.get(filter); if (had) return had;
  const q = Math.min(1, 1920 / Math.max(sw, sh)); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * q)); c.height = Math.max(1, Math.round(sh * q)); const g = /** @type {G} */ (c.getContext('2d', { willReadFrequently: true }));
  g.drawImage(src, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height); tint(d.data, filter); g.putImageData(d, 0, 0); if (kept) TONED.set(src, kept.set(filter, c)); return c;
}

/** Words over a picture or a clip somebody else made (film.json, "words"): the first line large and the others small, or all of them small when the first one is a sentence. At the bottom
 * left, from `from` to the end. How they are read there is chosen once, on eight looks at what is under them (`reads`): in the style's own letters, else in its lightest colour, else
 * with a ground behind them. So nothing changes while the clip moves, and the same film is always the same. ponytail: a flash between two looks (1.4 s apart in a shot of ten) is not seen; more looks, and a longer wait, if a film shows one.
 * @param {any} k the style @param {string} text @param {{width: number, height: number, seconds: number, from: number, paint: (g: any, t: number, o: any) => any}} o `paint`: what is under them
 * @returns {Promise<{draw: (g: any, t: number) => void, way: any, long: boolean, need: number}>} `long`: too long for the picture; `need`: the seconds it takes to read them there */
export async function overPicture(k, text, o) {
  const { width: W, height: H, seconds, from } = o; const { g } = sheet(W, H); const unit = Math.min(W, H); const [head, ...rest] = text.split('\n'); const large = head.length <= 40; const small = large ? rest.join('\n').trim() : text;
  /** @type {any[]} */ const parts = [...(large ? [{ kind: 'title', text: head, size: unit * 0.13, height: H * 0.34, y: 0 }] : []), ...(small ? [{ kind: 'text', text: small, size: unit * 0.055, height: H * 0.24, y: 0 }] : [])];
  const put = (/** @type {any} */ to, /** @type {any} */ p, /** @type {any} */ way) => k[p.kind](to, p.text, { size: p.size, height: p.height, width: W * 0.86, y: p.y, halo: false, ...way });
  let y0 = H * 0.93; let least = unit;
  for (const p of [...parts].reverse()) { const b = put(g, p, { show: 0 }); p.y = y0 - (b.bottom - b.top) - (y0 < H * 0.93 ? b.size * 0.16 : 0); y0 = p.y; least = Math.min(least, b.size); const x = Math.max(0, Math.floor(b.left)); const y = Math.max(0, Math.floor(p.y)); p.box = [x, y, Math.ceil(Math.min(W, b.right)) - x, Math.ceil(p.y + b.bottom - b.top) - y]; p.looks = []; }
  /** @type {any} */ let way = { backed: true };
  try {
    for (let j = 0; j < 8; j += 1) { g.reset(); await o.paint(g, from + (seconds - 0.01 - from) * j / 7, { seconds, width: W, height: H }); for (const p of parts) { const d = g.getImageData(...p.box).data; const l = []; for (let i = 0; i < d.length; i += 4 * 31) l.push([d[i], d[i + 1], d[i + 2]]); p.looks.push(l); } }
    g.reset(); way = [{ backed: false }, { backed: false, dark: true }].find((w) => parts.every((p) => { const b = put(g, p, { ...w, show: 0 }); return reads(b.inks, p.looks, b.print); })) || way;
  } catch { /* a moment that does not open: the check of the film says it, and the words have their ground */ }
  return { way, long: y0 < 0 || least < H / 45 - 0.5, need: from + 0.65 + 0.055 * text.length, draw: (to, t) => { for (const p of parts) put(to, p, { ...way, show: clamp((t - from) / 0.7) }); } };
}

/** An SVG file of the project as a subject: `const logo = await drawing('refs/logo.svg')`, then k.put(g, logo, { x, size }). Its colours become the style's,
 * unless { keep: true }. @param {string} file @param {{keep?: boolean}} [o] */
export async function drawing(file, o = {}) {
  const r = await fetch(file); if (!r.ok) throw new Error(`${file} ?`);
  const svg = new DOMParser().parseFromString(await r.text(), 'image/svg+xml').documentElement; const host = document.createElement('div'); host.style.cssText = 'position:absolute;left:-9999px;width:0;height:0;overflow:hidden';
  svg.querySelectorAll('script,foreignObject').forEach((x) => x.remove()); host.append(document.importNode(svg, true)); document.body.append(host); const root = /** @type {any} */ (host.firstElementChild);
  /** @type {{s: Shape, fill: string, line: string, w: number}[]} */ const parts = []; const num = (/** @type {any} */ e, /** @type {string} */ a) => Number(e.getAttribute(a)) || 0; const hex = (/** @type {string} */ v) => { const m = /rgba?\(([^)]+)\)/.exec(v); if (!m) return ''; const [a, b, d, al] = m[1].split(',').map(Number); return al === 0 ? '' : `#${[a, b, d].map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`; };
  for (const e of root.querySelectorAll('path,rect,circle,ellipse,polygon,polyline,line')) {
    if (e.closest('defs,clipPath,mask,symbol')) continue; const n = e.tagName.toLowerCase(); const pts = (e.getAttribute('points') || '').match(/-?[\d.]+(?:e-?\d+)?/g); const two = pts ? pts.map(Number).reduce((/** @type {number[][]} */ q, /** @type {number} */ v, /** @type {number} */ i) => { if (i % 2) q[q.length - 1].push(v); else q.push([v]); return q; }, []) : [];
    const s = n === 'path' ? path(e.getAttribute('d') || '') : n === 'rect' ? box(num(e, 'x'), num(e, 'y'), num(e, 'width'), num(e, 'height'), num(e, 'rx')) : n === 'circle' ? circle(num(e, 'cx'), num(e, 'cy'), num(e, 'r')) : n === 'ellipse' ? circle(num(e, 'cx'), num(e, 'cy'), num(e, 'rx'), num(e, 'ry')) : n === 'line' ? poly([[num(e, 'x1'), num(e, 'y1')], [num(e, 'x2'), num(e, 'y2')]], false) : poly(two, n === 'polygon');
    if (!s.length) continue; const m = e.getCTM ? e.getCTM() : null; const css = getComputedStyle(e); const k = m ? Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) : 1;
    parts.push({ s: m ? s.map(({ p, z }) => ({ p: p.map(([x, y]) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f]), z })) : s, fill: hex(css.fill), line: hex(css.stroke), w: (parseFloat(css.strokeWidth) || 1) * k });
  }
  host.remove(); if (!parts.length) throw new Error(`${file} ?`);
  const all = bounds(parts.flatMap((p) => p.s)); const f = 300 / all.h; for (const p of parts) { p.s = p.s.map(({ p: q, z }) => ({ p: q.map(([x, y]) => [(x - all.x - all.w / 2) * f, (y - all.y - all.h) * f]), z })); p.w *= f; }
  const light = (/** @type {string} */ h) => { const [a, b, d] = rgb(h); return (a * 3 + b * 6 + d) / 2550; }; const seen = [...new Set(parts.flatMap((p) => [p.fill, p.line]).filter(Boolean))]; /** @type {Record<string, string>} */ const role = {}; let n = 0; for (const h of seen) role[h] = o.keep ? h : light(h) < 0.18 ? 'ink' : light(h) > 0.93 ? 'white' : ['a', 'b', 'c', 'd'][n++ % 4];
  const draw = (/** @type {any} */ k, /** @type {G} */ g, /** @type {any} */ x) => { for (const p of parts) { if (p.fill) k.shape(g, p.s, x.color || role[p.fill], { show: x.draw, depth: 0.6 }); if (p.line) k.line(g, p.s, role[p.line], Math.max(3, p.w), { show: x.draw }); } };
  return Object.assign(draw, { h: 300, w: all.w * f });
}

/** Two colours too close to read one on the other (the web's contrast, under FAINT). @param {string} a @param {number[][]|null} b what is behind, in 8 pieces: two unreadable ones are enough @param {boolean} [over] an ink printed over it */
function near(a, b, over = false) { return !!b && b.filter((s) => faint(over ? rgb(a).map((v, i) => v * s[i] / 255) : rgb(a), s)).length > 1; }
/** The ground a style puts behind words that the check of the film found hard to read (lol-motion.mjs `grounds`): its lightest or its darkest colour, the one these letters are read on. */
function ground(/** @type {G} */ g, /** @type {any} */ S, /** @type {any} */ c, /** @type {string} */ ink, /** @type {{x: number, y: number, w: number, h: number, over?: boolean}} */ b, /** @type {number} */ size, /** @type {number} */ p, /** @type {any} */ opts) {
  const col = [c.white, c.ground, c.ink, c.pale, S.inks && opts({ seed: 1 }).inks.q].filter((v) => /^#/.test(v)).reduce((best, v) => (contrast(ink, v) > contrast(ink, best) ? v : best)); const round = S.how === 'pop' ? Math.min(b.h / 2.4, b.over ? size * 0.5 : Infinity) : S.how === 'flicker' ? size * 0.2 : 0;
  g.save(); g.globalAlpha = p; const q = box(b.x, b.y, b.w, b.h, round);
  if (S.how === 'flicker') { trace(g, q); g.fillStyle = glass(col, 0.78); g.fill(); } else if (S.inks || S.how === 'hand') { trace(g, S.how === 'hand' ? shaky(q, size * 0.04, size, 1) : q); g.fillStyle = col; g.fill(); } else S.shape(g, q, col, opts({ depth: 0.5, flat: true, seed: 1 }));
  g.restore();
}
/** What is behind a line of letters that shines, in this style's own matter: a sheet of gold paper, dots round bare paper, a pen's rays, a light. `rim`: a dark line between letters that are light themselves and that light, or they are lost in it. @param {any} S @param {G} g @param {any} c @param {string} l @param {{x: number, y: number, w: number, size: number, much: number, light: string, rim: string, now: number, over: boolean}} a `over`: what touches the letters, once the light of every line is there @param {any} opts */
function aura(S, g, c, l, { x, y, w, size, much, light, rim, now, over }, opts) {
  const stroke = (/** @type {any} */ col, /** @type {number} */ wide) => { g.strokeStyle = col; g.lineWidth = size * wide; g.strokeText(l, x, y); }; g.lineJoin = 'round'; const wide = 0.2 * much + (rim ? 0.16 : 0);
  if (over) { if (S.inks) stroke(light, rim ? 0.3 : 0.22); if (rim) stroke(rim, 0.16); return; }
  if (S.inks) { const { inks } = opts({ seed: 1 }); stroke(screen(g, inks.y, 0.35, 'y'), 0.8 * much); stroke(screen(g, inks.y, 0.7, 'y'), 0.5 * much); }
  else if (S.how === 'hand') for (let i = 0; i < 18; i += 1) { const a = (i + 0.5) / 18 * TAU; const [cx, cy] = [Math.cos(a), Math.sin(a)]; const far = Math.min(w / 2 / Math.max(1e-6, Math.abs(cx)), size * 0.5 / Math.max(1e-6, Math.abs(cy))) + size * 0.12; const to = far + size * (0.16 + 0.12 * (i % 2) + 0.05 * Math.sin(now * 5 + i * 2)) * much; const [mx, my] = [x + w / 2, y - size * 0.36]; S.line(g, poly([[mx + cx * far, my + cy * far], [mx + cx * to, my + cy * to]], false), light, size * 0.035, opts({ seed: 40 + i })); }
  else if (S.how === 'pop' || S.how === 'flicker') { if (S.how === 'flicker') { const m = g.measureText(l); const e = size * 0.05; round(g, { x: x - m.actualBoundingBoxLeft - e, y: y - m.actualBoundingBoxAscent - e, w: m.actualBoundingBoxLeft + m.actualBoundingBoxRight + 2 * e, h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent + 2 * e }, size * 0.9 * much); g.globalCompositeOperation = 'lighter'; } g.shadowColor = light; for (const b of [0.9, 0.5]) { g.shadowBlur = size * b * much; stroke(glass(light, 0.4), 0.1); } }
  else { if (S.how === 'pieces') { g.shadowColor = 'rgba(40,18,0,.42)'; g.shadowBlur = 10; g.shadowOffsetX = 5; g.shadowOffsetY = 8; } stroke(light, S.how === 'slam' ? wide + 0.14 : wide); g.shadowColor = 'transparent'; if (S.how === 'pieces') stroke(fixed(g, texture('fibre', 2)), wide); }
}
/** Words, letter by letter. Returns where they are, and what they are drawn with. `backed`: a ground behind them or none, whatever the check of the film would say (overPicture). */
function letters(/** @type {G} */ g, /** @type {any} */ S, /** @type {any} */ c, /** @type {any} */ colour, /** @type {string} */ text, /** @type {any} */ o, /** @type {number} */ now, /** @type {any} */ opts) {
  const W = g.canvas.width; const H = g.canvas.height; const align = o.align || 'left'; const x = o.x ?? (align === 'left' ? W * 0.07 : align === 'right' ? W * 0.93 : W / 2); const room = o.width || (align === 'left' ? W * 0.95 - x : align === 'right' ? x - W * 0.05 : 2 * Math.min(x, W - x) - W * 0.08);
  let size = o.size || H / 5; g.save(); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const set = () => { g.font = `${o.weight} ${size}px ${o.font}`; g.letterSpacing = `${(o.space || 0) * size}px`; }; set(); const long = (/** @type {string} */ l) => g.measureText(l).width;
  /** @type {string[]} */ let rows = []; const fit = () => { rows = lines(text, 1e9, long); if (Math.max(...rows.map(long)) > room * 1.3) rows = lines(text, room, long); const wide = Math.max(...rows.map(long)); if (wide > room) { size *= room / wide; set(); } }; fit();   // a little too long: smaller; much too long: more lines
  if (o.height) while (rows.length * size * o.lead > o.height && size > H / 45) { size *= 0.94; set(); fit(); }   // the room has a height too: smaller until all of it is in
  /** @type {any} */ (g).lolQuiet = true; const high = rows.length * size * o.lead; const top = o.y ?? (H - high) / 2; const show = o.show ?? 1; const gone = o.gone ?? 0; const total = rows.join('').length; const inks = opts({}).inks; let col = o.color === undefined ? (o.dark ? c.white || c.ground : c.letters) : colour(o.color) || c.ground; if (inks && o.how !== 'print' && !/^#/.test(col)) col = inks[col[0]]; const shown = /^#/.test(col) ? col : inks ? inks[col[0]] : c.letters; const behind = /** @type {any} */ (g).lolBehind; let i = 0; let left = 1e9; let right = -1e9;
  const put = /** @type {any} */ (g).lolGround; const shine = typeof o.glow === 'number' ? clamp(o.glow, 0, 2) : o.glow === true ? 1 : 0; const slam = o.how === 'slam'; const face = slam && o.color === undefined ? c.c : shown;
  const light = S.how === 'flicker' ? (face === c.ink ? c.a : face) : S.how === 'hand' && !c.chalk ? c.a : S.how === 'slam' || S.how === 'pop' ? '#ffffff' : inks ? c.ground : c.c; const rim = shine && !slam && S.how !== 'hand' && S.how !== 'flicker' && contrast(face, light) < 3 ? [c.ground, c.ink, c.line, inks && inks.q].filter((v) => /^#/.test(v)).reduce((best, v) => (contrast(face, v) > contrast(face, best) ? v : best)) : '';
  /** What passes over letters that shine: light, or gold when they are light themselves; less of it on dark letters, or they look cut in pieces. */ const ray = contrast(face, '#ffffff') > 1.35 ? '#ffffff' : c.c; const strong = (0.55 + 0.3 * shine) * (contrast(face, ray) > 7 ? 0.5 : 1); const block = text.replace(/\d+(?:[.,]\d+)?/g, '#');   // a number that counts up keeps one ground
  if ((o.backed ?? (put && put(block))) && show > 0 && gone < 1) { const w = Math.max(...rows.map(long)); ground(g, S, c, face, { x: (align === 'left' ? x : align === 'right' ? x - w : x - w / 2) - size * 0.24, y: top - size * 0.1, w: w + size * 0.48, h: high + size * 0.22, over: o.backed }, size, clamp(show * 3) * clamp((1 - gone) * 3), opts); }
  if (shine && show > 0 && gone < 1) for (const over of [false, true]) rows.forEach((l, n) => { const w = g.measureText(l).width; g.save(); g.globalAlpha = clamp(show * 3 - 2) * (1 - gone); aura(S, g, c, l, { x: align === 'left' ? x : align === 'right' ? x - w : x - w / 2, y: top + n * size * o.lead + size * 0.82, w, size, much: 0.6 + 0.4 * shine, light, rim, now, over }, opts); g.restore(); });
  rows.forEach((l, n) => {
    const w = g.measureText(l).width; const x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2; const y = top + n * size * o.lead + size * 0.82; left = Math.min(left, x0); right = Math.max(right, x0 + w);
    const words = l; const from = i; const faint = o.backed === undefined && behind && show >= 1 && gone <= 0 && w > 0 ? near(shown, behind(x0, y - size * 0.75, w, size * 0.95), o.how === 'print' && !/^#/.test(col)) && (!slam || near(c.line, behind(x0, y - size * 0.75, w, size * 0.95))) && (!rim || contrast(face, rim) < FAINT) : false; g.save();
    if (o.how === 'rise') { g.beginPath(); g.rect(x0 - size * 0.2, y - size * 1.02, w + size * 0.4, size * 1.32); g.clip(); }
    if (o.how === 'hand') { const p = clamp((show * (rows.length + 0.15) - n) / 1); g.beginPath(); g.rect(x0 - 40, y - size * 1.3, (w + 80) * p, size * 1.9); g.clip(); }
    for (const halo of o.halo && !shine ? [true, false] : [false]) { i = from; [...words].forEach((ch, j) => {
      const at = x0 + g.measureText(words.slice(0, j + 1)).width - g.measureText(ch).width; const p = o.how === 'hand' ? 1 : clamp((show * (1 + total * 0.09) - i * 0.09) / 1) * 1; const q = clamp((gone * (1 + total * 0.05) - i * 0.05) / 1); i += 1; if (p <= 0 || q >= 1 || ch === ' ') return;
      const mine = g.measureText(ch); const ww = mine.width; g.save(); g.fillStyle = col;
      /** The light that passes over the letters, one every two letters or so, all along the line: some is there at any moment. lx, ly: where this letter is written. */
      const gleam = (/** @type {number} */ lx, /** @type {number} */ ly) => { if (!shine || S.inks) return; const gap = size * 2.1; const off = (((now * size * 0.9 - (at - x0) - ww / 2 + n * size * 0.7) % gap) + gap) % gap; const q = lx + ww / 2 + (off > gap / 2 ? off - gap : off); const h = size * 0.34; const r = g.createLinearGradient(q - h, ly - h * 0.36, q + h, ly + h * 0.36); const hard = S.how === 'rise' || S.how === 'slam'; const a = clamp(strong);
        for (const [p0, v] of hard ? [[0, 0], [0.22, 0], [0.22, a], [0.58, a], [0.58, 0], [0.68, 0], [0.68, a], [0.78, a], [0.78, 0], [1, 0]] : [[0, 0], [0.3, a * 0.35], [0.5, a], [0.7, a * 0.35], [1, 0]]) r.addColorStop(p0, glass(ray, v)); g.fillStyle = r; g.fillText(ch, lx, ly); };
      if (halo) { g.globalAlpha = 0.9 * clamp(p * 1.5 - 0.5) * (1 - q); g.lineJoin = 'round'; g.lineWidth = size * 0.26; g.strokeStyle = o.dark ? c.ink === c.letters ? c.ground : /^#/.test(c.ink) ? c.ink : inks.q : c.ground; g.strokeText(ch, at, y); } else if (o.how === 'rise') { g.translate(at, y + size * 1.25 * (1 - out(p)) - size * 1.3 * inOut(q)); g.fillText(ch, 0, 0); gleam(0, 0); } else if (o.how === 'pieces') {
        const e = over(p) * (1 - inOut(q)); g.translate(at + ww / 2, y - size * 0.36 + (rand(i * 3) - 0.5) * size * 0.07 - (1 - p) * size * 0.8); g.rotate((rand(i) - 0.5) * 0.13 + (1 - e) * (rand(i + 5) - 0.5) * 2 + (Math.floor(now * 6 + i) % 2) * 0.008); g.scale(Math.max(0.001, e), Math.max(0.001, e));
        g.shadowColor = 'rgba(40,18,0,.42)'; g.shadowBlur = 10; g.shadowOffsetX = 6; g.shadowOffsetY = 10; g.fillStyle = o.color === undefined && o.colors ? colour(o.colors[(i - 1) % o.colors.length]) : col; g.fillText(ch, -ww / 2, size * 0.36); g.shadowColor = 'transparent'; g.fillStyle = fixed(g, texture('fibre', 2), i * 37); g.fillText(ch, -ww / 2, size * 0.36); gleam(-ww / 2, size * 0.36);
      } else if (o.how === 'slam') {
        const e = p < 1 ? mix(2.6, 1, out(p)) : 1; g.globalAlpha = clamp(p * 5) * (1 - q); g.translate(at + ww / 2, y - size * 0.36 + wave(i, 6) * size * 0.025); g.rotate(wave(i, 2) * 0.035); g.scale(e, e); g.lineJoin = 'round'; g.lineWidth = size * 0.13; g.strokeStyle = c.line; g.strokeText(ch, -ww / 2 + size * 0.025, size * 0.36 + size * 0.03); g.strokeText(ch, -ww / 2, size * 0.36); g.fillStyle = o.color === undefined ? c.c : col; g.fillText(ch, -ww / 2, size * 0.36); gleam(-ww / 2, size * 0.36);
      } else if (o.how === 'pop') {
        const e = over(p) * (1 - inOut(q)); g.translate(at + ww / 2, y - size * 0.36); g.scale(Math.max(0.001, e), Math.max(0.001, e * (1 + (1 - p) * 0.5))); const deep = blend(col, '#2a1040', 0.45); g.lineJoin = 'round'; for (let d = 5; d > 0; d -= 1) { g.fillStyle = deep; g.fillText(ch, -ww / 2 + d * size * 0.004, size * 0.36 + d * size * 0.011); } g.fillStyle = col; g.fillText(ch, -ww / 2, size * 0.36); g.globalAlpha = 0.24; g.save(); g.beginPath(); g.rect(-ww, -size, ww * 2, size * 0.98); g.clip(); g.fillStyle = '#ffffff'; g.fillText(ch, -ww / 2, size * 0.345); g.globalAlpha = 1; g.fillStyle = col; g.fillText(ch, -ww / 2 + size * 0.006, size * 0.36 + size * 0.006); g.restore(); g.globalAlpha = 1; gleam(-ww / 2, size * 0.36);
      } else if (o.how === 'print') {
        const e = out(p) * (1 - inOut(q)); if (/^#/.test(col)) { g.globalAlpha = clamp(e * 3); g.fillText(ch, at, y); } else for (const [ink, tint] of inksOf(col, inks)) { const [dx, dy] = { p: [-4, 3], q: [0, 0], y: [4, -2], r: [2, 4] }[/** @type {'p'|'q'|'y'|'r'} */ (ink)]; g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = clamp(e * 3); const m = g.getTransform(); g.setTransform(m.a, m.b, m.c, m.d, m.e + dx * (1 + (1 - e) * 12), m.f + dy); g.fillStyle = screen(g, inks[ink], tint, ink); g.fillText(ch, at, y); g.restore(); }
      } else if (o.how === 'flicker') {
        const on = p >= 1 ? 1 : p > 0.75 ? 1 : p > 0.5 ? 0.15 : p > 0.35 ? 0.9 : p > 0.2 ? 0.1 : 0.6; g.globalAlpha = on * (1 - q); round(g, { x: at - mine.actualBoundingBoxLeft, y: y - mine.actualBoundingBoxAscent, w: mine.actualBoundingBoxLeft + mine.actualBoundingBoxRight, h: mine.actualBoundingBoxAscent + mine.actualBoundingBoxDescent }, size * 0.32); g.globalCompositeOperation = 'lighter'; g.shadowColor = typeof o.glow === 'string' ? colour(o.glow) : light; g.shadowBlur = size * 0.32; g.fillText(ch, at, y); g.shadowBlur = size * 0.09; g.fillText(ch, at, y);
      } else { g.fillStyle = c.chalk ? tinted(g, col, 1) : col; g.globalAlpha = 1 - q; g.translate(at, y + wave(i * 0.7, 4) * size * 0.03); g.rotate(wave(i, 8) * 0.03); g.fillText(ch, 0, 0); }
      g.restore();
    }); }
    g.restore();
    const s2 = /** @type {any} */ (g).lolText; if (s2 && show >= 1 && gone <= 0) s2(l, x0, y - size * 0.75, w, size * 0.95, size, faint, block, o.label);
  });
  g.restore(); /** @type {any} */ (g).lolQuiet = false; return { x: left, y: top, top, bottom: top + high, left, right, size, inks: o.how === 'slam' && o.color === undefined ? [c.c, c.line] : [shown], print: o.how === 'print' && !/^#/.test(col) };
}
