// @ts-nocheck — a renderer: its numbers are a shader's.
// lol-figures.mjs — the subjects of lol-subjects.mjs (a bike, a person, a house) as things with a volume, for lol-matter.mjs. Each outline is a
// pillow laid on what is under it: its height comes from the distance to its edge, so a stroke is a tube and a plate has a round edge.
import { SUBJECTS } from './lol-subjects.mjs';
import { begun, path } from './lol-shapes.mjs';

const N = 512; const PAINT = 1024; const PAD = 1.08;   // a figure's cell: its relief, its colours, the room round it
export const CELL = { N, PAINT, PAD };
export const FIGURES = Object.keys(SUBJECTS).filter((x) => x !== 'crowd');
const SKIN = ['#f2c29d', '#d99a6c', '#a5683f', '#6d4428']; const HAIR = ['#2b1a20', '#6a3a22', '#c88a3a', '#8b8790'];
const BASE = { a: '#e4572e', b: '#2f6fb3', c: '#f2b632', d: '#3f9a6b', ink: '#2a2730', white: '#f7f1e6', line: '#2a2226', letters: '#2a2226', pale: '#efe3c8', ground: '#efe8da' };
const OWN = new Set(['kind', 'name', 'at', 'size', 'high', 'turn', 'q', 'color', 'rgb', 'matter', 'round', 'meld', 'glow', 'metal', 'rough', 'clear', 'thick', 'corner', 'print', 'bend', 'press', 'middle', 'fig']);
const known = new Map(); const tops = new Map();
/** What moves by itself in a figure, twelve poses a second at most, each drawn once: [how long before it begins again, how many poses, its moment]. What goes along the ground (steps, wheels) goes by the way made, never by the time: a foot on the ground stays there. */
const TURN = Math.PI * 2; const LIVES = {
  person: (f, x, h) => (f.pose === 'walk' ? [TURN / 5.2, 12, (f.face === -1 ? -x : x) / (92 / 632 * h) / 5.2] : f.pose === 'wave' ? [TURN / 9, 8] : f.pose === 'cheer' ? [TURN / 8, 8] : f.pose === 'type' ? [0.97, 8] : null),
  bike: (f, x, h) => [TURN / 8 / 6, 4, x / (64 / 210 * h) / 6], bus: (f, x, h) => [TURN / 8, 8, x / (0.17 * h) / 8], car: (f, x, h) => [TURN / 8, 8, x / (0.19 * h) / 8], ball: (f, x, h) => [TURN / 2, 12, x / (0.5 * h) / 2],
  gear: () => [TURN / 8 / 0.9, 10], globe: () => [TURN / 8 / 0.6, 12], heart: () => [TURN / 6, 10], bird: () => [TURN / 9, 8], fish: () => [TURN / 7, 10], cat: () => [Math.PI, 12], rocket: () => [0.33, 4],
};

/** Every outline a subject is made of, in order, where it stands: [points, closed][], a colour, a width for a stroke. */
function outlines(name, o) {
  const all = []; const g = document.createElement('canvas').getContext('2d');
  const add = (s, col, w, x = {}) => { if (x.soft || (x.show !== undefined && x.show <= 0)) return; const m = g.getTransform(); const q = typeof s === 'string' ? path(s) : s; all.push({ s: q.map(({ p, z }) => ({ z, p: p.map(([a, b]) => [m.a * a + m.c * b + m.e, m.b * a + m.d * b + m.f]) })), col, w: w && w * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)), depth: x.solid ? 0.12 : x.flat ? 0.16 : x.depth ?? 1 }); };
  const k = { shape: (_, s, col, x) => add(s, col || 'a', 0, x), line: (_, s, col, w = 8, x = {}) => add(begun(typeof s === 'string' ? path(s) : s, x.show ?? 1), col || 'a', w, x), at: (_, v, fn) => { g.save(); g.translate(v.x || 0, v.y || 0); g.rotate(v.turn || 0); g.scale(v.scale ?? 1, v.scale ?? 1); fn(); g.restore(); }, put() {}, text() {}, title() {}, camera: (_, c, d, fn) => fn(), colors: {} };
  if (Array.isArray(o.draw)) { for (const [d, col, w] of [].concat(typeof o.draw[0] === 'string' ? [o.draw] : o.draw)) if (w) k.line(g, String(d), col, w); else k.shape(g, String(d), col); } else SUBJECTS[name].draw(k, g, o);
  if (!all.length) throw new Error(`figure '${name || 'draw'}': nothing drawn.`); return all;
}
const trace = (g, s, k) => { g.beginPath(); for (const { p, z } of s) { p.forEach(([x, y], i) => (i ? g.lineTo(k(x, 0), k(y, 1)) : g.moveTo(k(x, 0), k(y, 1)))); if (z) g.closePath(); } };

function soften(q, w, h, r) {
  const k = 1 / (2 * r + 1); const line = (at, step, n) => { const v = new Float32Array(n); let s = 0; for (let i = 0; i < n; i += 1) v[i] = q[at + i * step]; for (let i = 0; i <= Math.min(r, n - 1); i += 1) s += v[i]; for (let i = 0; i < n; i += 1) { q[at + i * step] = s * k; s += (v[i + r + 1] || 0) - (i - r >= 0 ? v[i - r] : 0); } };
  for (let y = 0; y < h; y += 1) line(y * w, 1, w); for (let x = 0; x < w; x += 1) line(x, w, h);
}
/** What a figure asked for is: its key, and its width over its height. */
export function figure(f, tones, now = 0) {
  if (!Array.isArray(f.draw) && !SUBJECTS[f.name]) throw new Error(`figure '${f.name}' ? ${FIGURES.join(', ')}. Or draw: [['M0 0 L… Z', '#rrggbb'], …].`);
  const o = { t: 0 }; for (const [k, v] of Object.entries(f)) if (!OWN.has(k)) o[k] = typeof v === 'number' ? Math.round(v * 8) / 8 : v; if (f.color) o.color = 'main';
  const life = f.draw || f.t !== undefined ? null : LIVES[f.name] && LIVES[f.name](f, Array.isArray(f.at) ? f.at[0] || 0 : 0, f.high ?? 1); const same = `${f.name}|${f.color || ''}|${JSON.stringify(o)}`; if (life) { const [long, n, at = now] = life; const p = ((Math.floor(at / long * n + 1e-6) % n) + n) % n; o.t = p * long / n; }
  const key = `${same}|${o.t}`; let r = known.get(key); if (r) return r;
  const all = outlines(f.name, o); let [x0, y0, x1, y1] = [1e9, 1e9, -1e9, -1e9]; for (const { s, w } of all) for (const { p } of s) for (const [x, y] of p) { x0 = Math.min(x0, x - w / 2); y0 = Math.min(y0, y - w / 2); x1 = Math.max(x1, x + w / 2); y1 = Math.max(y1, y + w / 2); }
  r = { key, same, all, asp: (x1 - x0) / (y1 - y0), mid: [(x0 + x1) / 2, (y0 + y1) / 2], half: Math.max(x1 - x0, y1 - y0) / 2 * PAD, tones: { ...BASE, ...tones, main: f.color }, thick: 0.13 };
  if (known.size > 36) known.delete(known.keys().next().value); known.set(key, r); return r;
}

/** Its highest point, when half its cell is 1: measured on one of its poses. */
export function topOf(r, edt) { let v = tops.get(r.same); if (v === undefined) { v = relief(r, edt).top; tops.set(r.same, v); } return v; }

/** Its relief (distance to the edge, height from 0 to 1, slope) and its colours: painted once, when it is first shown. */
export function relief(r, edt) {
  if (r.data) return r; const to = (n) => (v, i) => (v - r.mid[i] + r.half) / (2 * r.half) * n; const width = (w, n) => w / (2 * r.half) * n;
  const colour = (c) => { const m = /^(skin|hair)(\d?)$/.exec(c); const v = m ? (m[1] === 'skin' ? SKIN : HAIR)[+m[2] || 0] : r.tones[c] || c; return r.tones[v] || v; };
  const paint = (g, n, { s, col, w }, c) => { trace(g, s, to(n)); if (w) { g.lineWidth = width(w, n); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.stroke(); } else { g.fillStyle = c; g.fill(); } };
  const C = document.createElement('canvas'); C.width = C.height = PAINT; const cg = C.getContext('2d'); for (const x of r.all) paint(cg, PAINT, x, colour(x.col));
  cg.globalCompositeOperation = 'destination-over'; for (const d of [2, 4, 8, 16]) for (let i = 0; i < 8; i += 1) cg.drawImage(C, d * Math.cos(i * 0.7854), d * Math.sin(i * 0.7854));   // the colour goes past the edge, so that the edge has no dark line
  const M = document.createElement('canvas'); M.width = M.height = N; const g = M.getContext('2d', { willReadFrequently: true }); const H = new Float32Array(N * N); const A = new Float32Array(N * N);
  for (const x of r.all) {
    let [a, b, c, d] = [N, N, 0, 0]; const k = to(N); const e = width(x.w, N) / 2 + 2; for (const { p } of x.s) for (const q of p) { a = Math.min(a, k(q[0], 0) - e); b = Math.min(b, k(q[1], 1) - e); c = Math.max(c, k(q[0], 0) + e); d = Math.max(d, k(q[1], 1) + e); } a = Math.max(0, Math.floor(a)); b = Math.max(0, Math.floor(b)); c = Math.min(N, Math.ceil(c)); d = Math.min(N, Math.ceil(d)); const w = c - a; const h = d - b; if (w < 1 || h < 1) continue;
    g.clearRect(0, 0, N, N); paint(g, N, x, '#fff'); const px = g.getImageData(a, b, w, h).data; const W = w + 2; const o = new Float32Array(W * (h + 2)); let under = 0; let n = 0;
    for (let y = 0; y < h; y += 1) for (let u = 0; u < w; u += 1) { const v = px[(y * w + u) * 4 + 3] / 255; const j = (y + b) * N + u + a; o[(y + 1) * W + u + 1] = v <= 0 ? 0 : v >= 1 ? 1e20 : Math.max(0, v - 0.5) ** 2; if (v > 0.5) { under += H[j]; n += 1; } A[j] = Math.max(A[j], v); }
    edt(o, W, h + 2); let most = 0; for (const v of o) most = Math.max(most, v); most = Math.sqrt(most); const R = Math.max(1, Math.min(most, (0.05 * N + 0.22 * most) * x.depth)); under = n ? under / n * 0.92 : 0;
    const q = o.map((v) => { const s = 1 - Math.min(1, Math.sqrt(v) / R); return R * R * (1 - s * s); }); const r1 = Math.round(R * 0.3); if (r1) { soften(q, W, h + 2, r1); soften(q, W, h + 2, r1); }   // squared heights, softened: no crease where two edges meet, and an edge that has a little thickness
    for (let y = 0; y < h; y += 1) for (let u = 0; u < w; u += 1) { const i = (y + 1) * W + u + 1; if (o[i] <= 0) continue; const j = (y + b) * N + u + a; H[j] = Math.max(H[j], under + Math.sqrt(q[i])); }
  }
  for (let j = 0; j < N * N; j += 1) if (A[j] < 0.99 && H[j]) H[j] = 0;
  for (let n = 0; n < 6; n += 1) { const from = H.slice(); for (let y = 1; y < N - 1; y += 1) for (let x = 1; x < N - 1; x += 1) { const j = y * N + x; if (from[j]) continue; let s = 0; let c = 0; for (const e of [-1, 1, -N, N, -N - 1, -N + 1, N - 1, N + 1]) if (from[j + e]) { s += from[j + e]; c += 1; } if (c) H[j] = s / c; } }   // the height goes past the edge: the edge itself is the outline's
  const i = new Float32Array(N * N); const o = new Float32Array(N * N); for (let j = 0; j < N * N; j += 1) { const v = A[j]; i[j] = v >= 1 ? 0 : v <= 0 ? 1e20 : Math.max(0, 0.5 - v) ** 2; o[j] = v <= 0 ? 0 : v >= 1 ? 1e20 : Math.max(0, v - 0.5) ** 2; } edt(i, N, N); edt(o, N, N); for (let j = 0; j < N * N; j += 1) i[j] = Math.sqrt(i[j]) - Math.sqrt(o[j]); for (let n = 0; n < 3; n += 1) soften(i, N, N, 1);   // an edge without the steps of its points
  let top = 0; const S = new Float32Array(N * N); const P = (y, x) => H[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))]; for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) { let s = 4 * P(y, x) + 2 * (P(y - 1, x) + P(y + 1, x) + P(y, x - 1) + P(y, x + 1)) + P(y - 1, x - 1) + P(y - 1, x + 1) + P(y + 1, x - 1) + P(y + 1, x + 1); s /= 16; S[y * N + x] = s; top = Math.max(top, s); }
  for (let n = 0; n < 2; n += 1) soften(S, N, N, 2); top = 0; for (const v of S) top = Math.max(top, v);
  const D = new Float32Array(N * N * 4); const Q = (y, x) => S[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))]; for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) { const j = y * N + x; D[j * 4] = i[j] * 2 / N; D[j * 4 + 1] = S[j] / top; D[j * 4 + 2] = Math.min(6, Math.max(Math.abs(Q(y, x + 1) - S[j]), Math.abs(Q(y, x - 1) - S[j]), Math.abs(Q(y + 1, x) - S[j]), Math.abs(Q(y - 1, x) - S[j])) * 1.3); }
  for (let j = 0; j < N * N; j += 1) o[j] = D[j * 4 + 2]; for (let n = 0; n < 2; n += 1) soften(o, N, N, 2); for (let j = 0; j < N * N; j += 1) D[j * 4 + 2] = o[j] * 1.25;
  r.data = D; r.paint = C; r.top = top * 2 / N; return r;   // top: its highest point, when half its cell is 1
}
