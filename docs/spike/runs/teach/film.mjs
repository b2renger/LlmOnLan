// TEACH_A_MODEL_PLAN step 0: films of printed tags and posters whose true place is known in every picture. Plain Node, no window: each picture is
// a ray from a known camera to flat things at a known place. What a real camera adds is added: a lens that bends the lines, softness, the blur of a move, grain.
//   node docs/spike/runs/teach/film.mjs <folder of art.mjs> <opencv.js> <out folder> [seed, 1] [film names, all]
// Writes <film>-<seed>.y4m (1280 x 720, 30 a second: Chromium's fake camera plays it) and <film>-<seed>.json {cam, frames: [{at, part, truth: [...]}]}.
// A truth: {kind, id, R, t (cm), corners (in the picture), tilt (from the line of sight, degrees), cm (away), whole, hidden (0 to 1)}. Axes are OpenCV's: x right, y down, z away.
// Seed 1 is the one to tune on, seed 2 the one to score on. Not drawn: JPEG, a rolling shutter, a focus that hunts, colours that move by themselves.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

export const W = 1280, H = 720, FOV = 60, FPS = 30;
const F = W / 2 / Math.tan(FOV * Math.PI / 360), CX = (W - 1) / 2, CY = (H - 1) / 2;
const rad = Math.PI / 180;

// ---- small algebra: a matrix is nine numbers, by rows
const mul = (a, b) => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
const inv = ([a, b, c, d, e, f, g, h, i]) => { const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, k = 1 / (a * A + b * B + c * C); return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((n) => n * k); };
const norm = (v) => { const n = Math.hypot(...v); return v.map((x) => x / n); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** A flat thing at `t` whose face is turned `tilt` away from the camera, towards `az`, then rolled on itself. */
const facing = (t, tilt, az, roll) => {
  const z = norm(t.map((n) => -n)), x = norm(cross([0, -1, 0], z)), y = cross(z, x);
  const c = Math.cos(tilt * rad), s = Math.sin(tilt * rad), u = Math.cos(az * rad), v = Math.sin(az * rad), k = 1 - c;
  const turn = [c + u * u * k, u * v * k, v * s, u * v * k, c + v * v * k, -u * s, -v * s, u * s, c], cr = Math.cos(roll * rad), sr = Math.sin(roll * rad);
  return mul(mul([x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]], turn), [cr, -sr, 0, sr, cr, 0, 0, 0, 1]);
};

// ---- the lens
export const LENS = [-0.1, 0.02];
const bend = (x, y, k) => { const r2 = x * x + y * y, m = 1 + k[0] * r2 + k[1] * r2 * r2; return [x * m, y * m]; };
const straight = (x, y, k) => { let a = x, b = y; for (let i = 0; i < 8; i++) { const r2 = a * a + b * b, m = 1 + k[0] * r2 + k[1] * r2 * r2; a = x / m; b = y / m; } return [a, b]; };
const SUB = [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]];
const raysOf = (k) => SUB.map(([du, dv]) => { const o = new Float32Array(W * H * 2); for (let v = 0, i = 0; v < H; v++) for (let u = 0; u < W; u++) { const [x, y] = straight((u + du - CX) / F, (v + dv - CY) / F, k); o[i++] = x; o[i++] = y; } return o; });
const seenAt = (p, k) => { const [x, y] = bend(p[0] / p[2], p[1] / p[2], k); return [x * F + CX, y * F + CY]; };
const at = (q, X, Y) => [0, 1, 2].map((i) => q.R[i * 3] * X + q.R[i * 3 + 1] * Y + q.t[i]);

// ---- pictures on flat things, in linear light (what a lens mixes is light, not a file's numbers), with their smaller copies
const GAMMA = Number(process.env.GAMMA || 2.2);          // 1, to check the truth alone: a mixed edge is then in its true place
const LIN = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** GAMMA);
const ENC = Uint8Array.from({ length: 4097 }, (_, i) => Math.round(255 * (i / 4096) ** (1 / GAMMA)));
function texture(w, h, rgba) {
  let d = new Float32Array(w * h * 4); for (let i = 0; i < w * h; i++) { const a = rgba[i * 4 + 3] / 255; for (let c = 0; c < 3; c++) d[i * 4 + c] = LIN[rgba[i * 4 + c]] * a; d[i * 4 + 3] = a; }
  const mips = [{ w, h, d }];
  while (Math.min(w, h) > 8) {
    const w2 = w >> 1, h2 = h >> 1, e = new Float32Array(w2 * h2 * 4);
    for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) for (let c = 0; c < 4; c++) e[(y * w2 + x) * 4 + c] = (d[(y * 2 * w + x * 2) * 4 + c] + d[(y * 2 * w + x * 2 + 1) * 4 + c] + d[((y * 2 + 1) * w + x * 2) * 4 + c] + d[((y * 2 + 1) * w + x * 2 + 1) * 4 + c]) / 4;
    d = e; w = w2; h = h2; mips.push({ w, h, d });
  }
  return mips;
}
const LIGHT = norm([-0.5, -0.9, -1]);
const seeded = (seed) => { let s = (seed * 7919 + 17) % 2147483647; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

/** One flat thing, ready to be looked up: what takes a ray to a place on its picture. */
function ready(q) {
  const m = inv([q.R[0], q.R[1], q.t[0], q.R[3], q.R[4], q.t[1], q.R[6], q.R[7], q.t[2]]);
  const ratio = (q.tex[0].w / q.w) * q.t[2] / F / 2, mip = q.tex[Math.max(0, Math.min(q.tex.length - 1, Math.floor(Math.log2(Math.max(1, ratio)))))];
  const face = q.R[2] * LIGHT[0] + q.R[5] * LIGHT[1] + q.R[8] * LIGHT[2];
  return { m, mip, kx: mip.w / q.w, ky: mip.h / q.h, lit: (q.light ?? 1) * (0.45 + 0.6 * Math.max(0, face)) };
}
/** The rectangle of the picture a flat thing can be in, over its places during the exposure. */
function reach(qs, k) {
  let l = W, t = H, r = -1, b = -1;
  for (const q of qs) for (let i = 0; i <= 8; i++) for (const [X, Y] of [[i / 8 - 0.5, -0.5], [i / 8 - 0.5, 0.5], [-0.5, i / 8 - 0.5], [0.5, i / 8 - 0.5]]) { const p = at(q, X * q.w, Y * q.h); if (p[2] < 1) return [0, 0, W - 1, H - 1]; const [u, v] = seenAt(p, k); l = Math.min(l, u); r = Math.max(r, u); t = Math.min(t, v); b = Math.max(b, v); }
  return [Math.max(0, Math.floor(l) - 2), Math.max(0, Math.floor(t) - 2), Math.min(W - 1, Math.ceil(r) + 2), Math.min(H - 1, Math.ceil(b) + 2)];
}

/** Things over a ground, in light: `places` is a list of moments of the exposure, each a list of flat things, the farthest first. */
function shoot(ground, places, rays, k, into) {
  into.set(ground); if (!places[0].length) return;
  const box = places[0].map((_, j) => reach(places.map((p) => p[j]), k)).reduce((a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])]);
  const moments = places.map((p) => p.map(ready)), n = moments.length * rays.length;
  for (let v = box[1]; v <= box[3]; v++) for (let u = box[0]; u <= box[2]; u++) {
    const i = v * W + u; let R = 0, G = 0, B = 0; const g0 = ground[i * 3], g1 = ground[i * 3 + 1], g2 = ground[i * 3 + 2];
    for (const ray of rays) { const x = ray[i * 2], y = ray[i * 2 + 1];
      for (const things of moments) { let r = g0, g = g1, b = g2;
        for (const { m, mip, kx, ky, lit } of things) {
          const c = m[6] * x + m[7] * y + m[8]; if (c <= 0) continue;
          const tx = (m[0] * x + m[1] * y + m[2]) / c * kx + mip.w / 2 - 0.5, ty = mip.h / 2 - (m[3] * x + m[4] * y + m[5]) / c * ky - 0.5;
          if (tx < -0.5 || ty < -0.5 || tx > mip.w - 0.5 || ty > mip.h - 0.5) continue;
          const x0 = Math.max(0, Math.min(mip.w - 2, Math.floor(tx))), y0 = Math.max(0, Math.min(mip.h - 2, Math.floor(ty))), fx = Math.max(0, Math.min(1, tx - x0)), fy = Math.max(0, Math.min(1, ty - y0));
          const p = (y0 * mip.w + x0) * 4, q = p + mip.w * 4, d = mip.d, a = (1 - fx) * (1 - fy), e = fx * (1 - fy), f = (1 - fx) * fy, h = fx * fy;
          const al = 1 - (d[p + 3] * a + d[p + 7] * e + d[q + 3] * f + d[q + 7] * h);
          r = r * al + (d[p] * a + d[p + 4] * e + d[q] * f + d[q + 4] * h) * lit; g = g * al + (d[p + 1] * a + d[p + 5] * e + d[q + 1] * f + d[q + 5] * h) * lit; b = b * al + (d[p + 2] * a + d[p + 6] * e + d[q + 2] * f + d[q + 6] * h) * lit;
        }
        R += r; G += g; B += b; } }
    into[i * 3] = R / n; into[i * 3 + 1] = G / n; into[i * 3 + 2] = B / n;
  }
}
/** The lens is never perfectly sharp: a small blur, 0.6 points. */
function soften(a, tmp) {
  const g = [0.0027, 0.1657, 0.6632, 0.1657, 0.0027];
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) for (let c = 0; c < 3; c++) { let s = 0; for (let d = -2; d <= 2; d++) s += g[d + 2] * a[(v * W + Math.max(0, Math.min(W - 1, u + d))) * 3 + c]; tmp[(v * W + u) * 3 + c] = s; }
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) for (let c = 0; c < 3; c++) { let s = 0; for (let d = -2; d <= 2; d++) s += g[d + 2] * tmp[(Math.max(0, Math.min(H - 1, v + d)) * W + u) * 3 + c]; a[(v * W + u) * 3 + c] = s; }
}

// ---- the films. Each gives, for a moment in seconds, its flat things: the farthest first.
export function films(art, seed) {
  const r = seeded(seed), b = (lo, hi) => lo + r() * (hi - lo), pick = (l) => l[Math.floor(r() * l.length)];
  const wave = (lo, hi, every) => { const p = b(0, 6.28), e = every * b(0.85, 1.15), p2 = b(0, 6.28); return (s) => (lo + hi) / 2 + (hi - lo) / 2 * (0.8 * Math.sin(s * 6.2832 / e + p) + 0.2 * Math.sin(s * 6.2832 / (e * 0.37) + p2)); };
  const ramp = (from, to, sec) => (s) => from + (to - from) * Math.min(1, s / sec);
  const tag = (id, pos, tilt, az, roll, size = 5, dict = '') => (s) => { const t = pos(s); return { kind: 'tag', id, size, tex: art[`tag${dict}-${id}`], w: size * art[`label${dict}`], h: size * art[`label${dict}`], t, R: facing(t, tilt(s), az(s), roll(s)), tilt: tilt(s) }; };
  const sheet = (name, pos, tilt, az, roll, w) => (s) => { const t = pos(s), x = art[name][0]; return { kind: 'poster', id: name, tex: art[name], w, h: w * x.h / x.w, t, R: facing(t, tilt(s), az(s), roll(s)), tilt: tilt(s) }; };
  const hand = (pos) => (s) => { const t = pos(s); return { kind: 'hand', tex: art.hand, w: 15, h: 18.3, t, R: facing(t, 10, 40, 15) }; };
  const inView = (fx, fy, z) => (s) => { const d = z(s); return [fx(s) * d * 0.577, fy(s) * d * 0.325, d]; };        // fx and fy: -1 to 1 is the whole picture
  const still = (n) => () => n, id = () => Math.floor(b(1, 30)), around = (k) => { const a = b(0, 360); return (s) => a + k * s; };
  const mid = (n) => inView(wave(-n, n, 4.1), wave(-n, n, 3.3), wave(55, 65, 5)), one = id();
  const A3 = 29.7, A5 = 14.8;
  const turnIt = (name) => { const tilt = (s) => 60 * Math.abs(Math.sin(s * 1.2566)), z = wave(85, 125, 4); return [sheet(name, inView(wave(-0.25, 0.25, 4), wave(-0.1, 0.1, 3), z), tilt, around(70), wave(-8, 8, 5), A3)]; };
  const inHand = (name) => [sheet(name, inView(wave(-0.35, 0.35, 2.6), wave(-0.2, 0.2, 2.1), wave(45, 75, 4)), wave(5, 40, 2.2), around(90), wave(-40, 40, 3.1), A5)];
  const T = {
    // tags of 5 cm
    'tag-turned': [tag(one, mid(0.3), wave(0, 62, 2.4), around(80), around(75))],
    'tag-near-far': [tag(id(), inView(wave(-0.3, 0.3, 4), wave(-0.25, 0.25, 3), (s) => 90 - 60 * Math.cos(s * 1.2566)), wave(10, 40, 3), around(50), wave(-60, 60, 4))],
    'tag-straight': [tag(id(), inView(wave(-0.35, 0.35, 5), wave(-0.35, 0.35, 4), wave(50, 100, 5)), wave(0, 9, 2.7), around(60), wave(-20, 20, 4))],
    'tag-fast': [tag(id(), inView((s) => 0.5 * Math.sin(s * 2.9), (s) => 0.35 * Math.sin(s * 3.7 + 1), still(60)), wave(5, 30, 2), around(60), wave(-40, 40, 2))],          // up to half a metre a second
    'tag-hidden': (() => { const where = mid(0.15), at0 = b(0.8, 1.2); return [tag(id(), where, wave(5, 30, 3), around(40), wave(-30, 30, 4)), hand((s) => { const t = where(s); const u = s < at0 ? 1 : Math.max(0, 1 - (s - at0) / 2.5); return [t[0] + 7 + 7 * u - (s > 4 ? (4 - s) * 12 : 0), t[1] + 5, t[2] - 3]; })]; })(),
    'tag-edges': [tag(id(), inView((s) => 0.86 * Math.cos(s * 1.2566), (s) => 0.8 * Math.sin(s * 1.2566), still(70)), wave(5, 35, 3), around(50), wave(-40, 40, 3))],
    'tag-table': [0, 1, 2, 3].map((i) => tag(3 + i * 7, inView(wave(-0.75 + i * 0.5 - 0.08, -0.75 + i * 0.5 + 0.08, 4), wave(-0.1, 0.5, 3 + i), wave(60, 90, 4)), wave(25, 55, 3), () => 0 + i * 4, around(i % 2 ? 40 : -40))),
    'tag-dark': [tag(id(), mid(0.3), wave(0, 55, 2.6), around(70), around(50))],
    // posters: A3 on a wall, A5 in the hand
    // Any other picture of the folder: x<name>-turned, x<name>-hand.
    ...Object.fromEntries(Object.keys(art).flatMap((n) => [[`x${n}-turned`, turnIt(n)], [`x${n}-hand`, inHand(n)]])),
    'busy-turned': turnIt('busy'), 'busy-hand': inHand('busy'), 'letters-turned': turnIt('letters'), 'letters-hand': inHand('letters'), 'empty-turned': turnIt('empty'),
    'busy-hidden': (() => { const q = inHand('busy'); return [...q, hand((s) => { const t = q[0](s).t; return [t[0] + 9 - 3 * Math.sin(s), t[1] + 9, t[2] - 4]; })]; })(),
    'other-turned': turnIt('other'), 'other-hand': inHand('other'), 'twin-turned': turnIt('twin'),
    // nothing to find: a page, a QR code, a square that looks like a tag, a tag of another family, all moving
    'nothing-page': [sheet('page', inView(wave(-0.5, 0.1, 4), wave(-0.2, 0.2, 3), wave(50, 90, 4)), wave(0, 50, 3), around(70), wave(-30, 30, 4), 21)],
    'nothing-codes': [sheet('qr', inView(wave(-0.7, -0.3, 4), wave(-0.4, 0.4, 3), wave(40, 90, 4)), wave(0, 50, 3), around(70), around(50), 9), sheet('nearly', inView(wave(-0.1, 0.3, 4), wave(-0.4, 0.4, 3.4), wave(40, 90, 4)), wave(0, 50, 2.6), around(70), around(60), 7),
      { other: true, at: tag(id(), inView(wave(0.45, 0.75, 4), wave(-0.4, 0.4, 3.1), wave(40, 90, 4)), wave(0, 50, 2.8), around(60), around(40), 5, 'x') }],
    // for information: from across the room, and a move of more than half a metre a second
    'busy-far': [sheet('busy', inView(wave(-0.25, 0.25, 4), wave(-0.1, 0.1, 3), (s) => 100 + 40 * s), wave(0, 35, 3), around(70), wave(-8, 8, 5), A3)],
    'busy-fast': [sheet('busy', inView((s) => 0.5 * Math.sin(s * 2.9), (s) => 0.2 * Math.sin(s * 3.7 + 1), still(60)), wave(5, 30, 2), around(60), wave(-20, 20, 2), A5)],
  };
  return Object.fromEntries(Object.entries(T).map(([name, things]) => [name, { light: name === 'tag-dark' ? 0.16 : 1, grain: name === 'tag-dark' ? 8 : 3.5, things: (s) => things.map((f) => (typeof f === 'function' ? f(s) : { ...f.at(s), kind: 'other' })) }]));
}
export const SECONDS = 5;

/** The true places of what is to be found, and how much of each is under the hand. */
function truthOf(things, k) {
  const hand = things.find((q) => q.kind === 'hand'), cover = hand && ready(hand);
  const under = (p) => { if (!cover) return false; const { m, mip, kx, ky } = cover, x = p[0] / p[2], y = p[1] / p[2], c = m[6] * x + m[7] * y + m[8]; if (c <= 0 || 1 / c >= p[2]) return false; const tx = Math.floor((m[0] * x + m[1] * y + m[2]) / c * kx + mip.w / 2), ty = Math.floor(mip.h / 2 - (m[3] * x + m[4] * y + m[5]) / c * ky); return tx >= 0 && ty >= 0 && tx < mip.w && ty < mip.h && mip.d[(ty * mip.w + tx) * 4 + 3] > 0.5; };
  return things.filter((q) => q.kind === 'tag' || q.kind === 'poster').map((q) => {
    const w = q.kind === 'tag' ? q.size : q.w, h = q.kind === 'tag' ? q.size : q.h;
    const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => seenAt(at(q, x * w / 2, y * h / 2), k)), margin = q.kind === 'tag' ? 6 : 0;
    let n = 0; for (let i = 0; i < 20; i++) for (let j = 0; j < 20; j++) n += under(at(q, ((i + 0.5) / 20 - 0.5) * w * 1.1, ((j + 0.5) / 20 - 0.5) * h * 1.1)) ? 1 : 0;
    const hidden = n / 400;
    return { kind: q.kind, id: q.id, R: q.R, t: q.t, corners, tilt: q.tilt, cm: Math.hypot(...q.t), hidden, whole: hidden === 0 && corners.every(([u, v]) => u > margin && v > margin && u < W - margin && v < H - margin) };
  });
}

/** Every picture of a film, one after the other, as Y4M's own bytes: full Y, then U and V at half the size. */
export function* play(film, art, seed, { lens = LENS, grain = true, seconds = SECONDS, soft = true, open = 1 / 60 } = {}) {
  const rays = raysOf(lens), r = seeded(seed + 100), flat = (c) => texture(16, 16, new Uint8Array(1024).map((_, i) => (i % 4 === 3 ? 255 : c[i % 4])));
  const ground = new Float32Array(W * H * 3), lit = new Float32Array(W * H * 3), tmp = new Float32Array(W * H * 3);
  const room = [{ tex: art.shelf, w: 330, h: 206, t: [0, -10, 210], R: facing([0, 0, 1], 0, 0, 0) }, { tex: flat([150, 112, 78]), w: 400, h: 190, t: [0, 42, 130], R: [1, 0, 0, 0, 0.12, -0.99, 0, -0.99, -0.12] }];
  shoot(new Float32Array(W * H * 3), [room], rays, lens, ground);
  const noise = Float32Array.from({ length: 1 << 20 }, () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2832 * r()));
  for (let i = 0; i < ground.length; i++) ground[i] *= film.light;
  for (let f = 0; f < seconds * FPS; f++) {
    const s = f / FPS, here = film.things(s);
    const steps = Math.min(12, Math.max(1, Math.ceil(Math.max(0, ...here.map((q, j) => { const [a, c] = [q, film.things(s + open)[j]].map((x) => seenAt(at(x, x.w / 2, x.h / 2), lens)), [e, g] = [q, film.things(s + open)[j]].map((x) => seenAt(at(x, -x.w / 2, -x.h / 2), lens)); return Math.max(Math.hypot(a[0] - c[0], a[1] - c[1]), Math.hypot(e[0] - g[0], e[1] - g[1])); })) / 0.8)));
    // The truth is the middle of the exposure.
    const places = Array.from({ length: steps }, (_, i) => film.things(s + open * (i + 0.5) / steps - open / 2).map((q) => ({ ...q, light: film.light })));
    shoot(ground, places, rays, lens, lit); if (soft) soften(lit, tmp);
    const y = Buffer.allocUnsafe(W * H * 3 / 2), g = grain ? film.grain : 0, o1 = Math.floor(r() * (1 << 20)), o2 = Math.floor(r() * (1 << 20)), rgb = (i) => ENC[Math.max(0, Math.min(4096, (lit[i] * 4096) | 0))];
    for (let i = 0; i < W * H; i++) y[i] = Math.max(0, Math.min(255, Math.round(0.299 * rgb(i * 3) + 0.587 * rgb(i * 3 + 1) + 0.114 * rgb(i * 3 + 2) + g * noise[(i + o1) & 1048575])));
    for (let v = 0, k = W * H; v < H; v += 2) for (let u = 0; u < W; u += 2, k++) { const i = (v * W + u) * 3, R = rgb(i), G = rgb(i + 1), B = rgb(i + 2), n = g * 0.5 * noise[(k + o2) & 1048575]; y[k] = Math.max(0, Math.min(255, 128 - 0.169 * R - 0.331 * G + 0.5 * B + n)); y[k + W * H / 4] = Math.max(0, Math.min(255, 128 + 0.5 * R - 0.419 * G - 0.081 * B - n)); }
    yield { at: s * 1000, yuv: y, truth: truthOf(here, lens) };
  }
}

/** The pictures of art.mjs, and the tags, drawn from OpenCV's own table. `label`: the white label's side for a black square of 1. */
export async function artFrom(dir, opencv, family = 'DICT_APRILTAG_36h11', other = 'DICT_5X5_250') {
  const art = Object.fromEntries(Object.entries(JSON.parse(fs.readFileSync(path.join(dir, 'art.json'), 'utf8'))).map(([n, [w, h]]) => [n, texture(w, h, fs.readFileSync(path.join(dir, `${n}.rgba`)))]));
  const cv = await openCv(opencv);
  for (const [dict, kind] of [['', family], ['x', other]]) {
    const d = cv.getPredefinedDictionary(cv[kind]), cells = d.markerSize + 2, side = cells * 40; art[`label${dict}`] = (cells + 2) / cells;
    for (let id = 1; id < 30; id++) { const m = new cv.Mat(); d.generateImageMarker(id, side, m, 1); const n = side + 80, px = new Uint8Array(n * n * 4).fill(255); for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) px.fill(m.data[y * side + x], ((y + 40) * n + x + 40) * 4, ((y + 40) * n + x + 40) * 4 + 3); art[`tag${dict}-${id}`] = texture(n, n, px); m.delete(); }
  }
  return art;
}
/** OpenCV's file in plain Node (run with --stack-size=4000). It is a promise to itself: never returned bare from an async function. */
export const openCv = (file) => new Promise((ok) => { const cv = createRequire(import.meta.url)(path.resolve(file)), own = cv.onRuntimeInitialized; cv.onRuntimeInitialized = () => { if (own) own(); delete cv.then; ok(cv); }; });

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [dir, opencv, out, seed = '1', names = ''] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
  const art = await artFrom(dir, opencv, process.env.FAMILY), all = films(art, Number(seed));
  for (const [name, film] of Object.entries(all).filter(([n]) => !names || names.split(',').includes(n))) {
    const t0 = Date.now(), file = fs.openSync(path.join(out, `${name}-${seed}.y4m`), 'w'), frames = []; fs.writeSync(file, `YUV4MPEG2 W${W} H${H} F${FPS}:1 Ip A1:1 C420jpeg\n`);
    for (const { at: when, yuv, truth } of play(film, art, Number(seed))) { fs.writeSync(file, 'FRAME\n'); fs.writeSync(file, yuv); frames.push({ at: when, truth }); }
    fs.closeSync(file); fs.writeFileSync(path.join(out, `${name}-${seed}.json`), JSON.stringify({ name, seed: Number(seed), fov: FOV, lens: LENS, frames })); console.log(name, frames.length, 'pictures', Math.round((Date.now() - t0) / 1000), 's');
  }
}
