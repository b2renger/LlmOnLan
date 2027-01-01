// lol-shapes.mjs — outlines, for LlmOnLan's films (LOL_MOTION_PLAN step 1b). Everything a style draws is a list of points: a style can
// then cut it, print it, draw it by hand or light it, and one outline can become another.

/** @typedef {{p: number[][], z: boolean}[]} Shape  outlines: points, and closed or not */

/** Text in lines no wider than `within`, all of about the same length: no word left alone. A line never ends between a number and its unit, in a French « word »,
 * nor before : ; ! ? % € °. @param {string} text @param {number} within @param {(s: string) => number} wide */
export function lines(text, within, wide) {
  const held = String(text ?? '').replace(/(?<=\d) (?=\p{L}{1,2}(?!\p{L}))|(?<=«) | (?=[:;!?»%€°])/gu, '\u00a0');
  return held.split('\n').flatMap((p) => {
    const fold = (/** @type {number} */ w) => { const out = ['']; for (const word of p.split(/[ \t]+/)) { const l = out[out.length - 1]; if (l && wide(`${l} ${word}`) > w) out.push(word); else out[out.length - 1] = l ? `${l} ${word}` : word; } return out; };
    const n = fold(within).length; let lo = 0; let hi = within; if (n > 1) for (let i = 0; i < 10; i += 1) { const mid = (lo + hi) / 2; if (fold(mid).length > n) lo = mid; else hi = mid; }
    return fold(hi);
  });
}

/** The words that the line of a shot puts over its picture or its clip (film.json, "words"), whoever wrote them: a list is lines. @param {any} s @returns {string} */
export const wordsOver = (s) => [].concat((s && s.words) || []).map((/** @type {any} */ w) => (typeof w === 'string' ? w : String((w && w.say) || ''))).join('\n').trim();
export const TAU = Math.PI * 2;
export const clamp = (/** @type {number} */ x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ p) => a + (b - a) * p;
export const rand = (/** @type {number} */ i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export const soft = (/** @type {number} */ x) => x * x * (3 - 2 * x);
/** Smooth noise along a line, -1 to 1. */
export const wave = (/** @type {number} */ x, /** @type {number} */ seed) => { const i = Math.floor(x); return mix(rand(i + seed * 57.3), rand(i + 1 + seed * 57.3), soft(x - i)) * 2 - 1; };

/** @type {Map<string, Shape>} */ const kept = new Map();
/** An arc whole, its seven numbers: its two flags may be glued to what follows ('a5 5 0 01100 0'), and the next arc starts after its point, not inside it. */
const ARC = (() => { const n = '(-?(?:\\d+\\.?\\d*|\\.\\d+)(?:e-?\\d+)?)'; const s = '[\\s,]*'; return new RegExp(`${n}${s}${n}${s}${n}${s}([01])${s}([01])${s}${n}${s}${n}`, 'gi'); })();
/** The outlines of an SVG path ("M0 0 L10 0 C…"), as points. @param {string} d @returns {Shape} */
export function path(d) {   // ponytail: an unknown command is skipped, not reported
  const had = kept.get(d); if (had) return had;
  /** @type {Shape} */ const all = []; /** @type {{p: number[][], z: boolean}} */ let now = { p: [], z: false };
  let x = 0; let y = 0; let sx = 0; let sy = 0; let cx = 0; let cy = 0; let last = '';
  const to = (/** @type {number} */ a, /** @type {number} */ b) => { now.p.push([a, b]); x = a; y = b; };
  const curve = (/** @type {number[]} */ c) => { const [x0, y0] = [x, y]; const [x1, y1, x2, y2, x3, y3] = c; const n = clamp(Math.ceil(Math.hypot(x3 - x0, y3 - y0) / 6 + Math.hypot(x1 - x0, y1 - y0) / 8), 10, 40); for (let i = 1; i <= n; i += 1) { const t = i / n; const u = 1 - t; to(u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3); } };
  for (const [, c, rest] of d.matchAll(/([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/gi)) {
    const n = ((/a/i.test(c) ? rest.replace(ARC, '$1 $2 $3 $4 $5 $6 $7 ') : rest).match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || []).map(Number); const C = c.toUpperCase(); const r = c !== C;
    const size = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }[C]; if (size === undefined) continue;
    if (C === 'Z') { now.z = true; x = sx; y = sy; last = C; if (now.p.length) all.push(now); now = { p: [], z: false }; continue; }
    for (let i = 0; i + size <= n.length; i += size) {
      const v = n.slice(i, i + size); const ox = r ? x : 0; const oy = r ? y : 0;
      if (C === 'M' && !i) { if (now.p.length > 1) all.push(now); now = { p: [], z: false }; to(v[0] + ox, v[1] + oy); sx = x; sy = y; } else {
        if (!now.p.length) now.p.push([x, y]);
        if (C === 'M' || C === 'L') to(v[0] + ox, v[1] + oy);
        else if (C === 'H') to(v[0] + ox, y); else if (C === 'V') to(x, v[0] + oy);
        else if (C === 'C') { cx = v[2] + ox; cy = v[3] + oy; curve([v[0] + ox, v[1] + oy, cx, cy, v[4] + ox, v[5] + oy]); } else if (C === 'S') { const [ax, ay] = 'CS'.includes(last) ? [2 * x - cx, 2 * y - cy] : [x, y]; cx = v[0] + ox; cy = v[1] + oy; curve([ax, ay, cx, cy, v[2] + ox, v[3] + oy]); } else if (C === 'Q' || C === 'T') {
          if (C === 'Q') { cx = v[0] + ox; cy = v[1] + oy; } else { [cx, cy] = 'QT'.includes(last) ? [2 * x - cx, 2 * y - cy] : [x, y]; }
          const [ex, ey] = C === 'Q' ? [v[2] + ox, v[3] + oy] : [v[0] + ox, v[1] + oy];
          curve([x + (cx - x) * 2 / 3, y + (cy - y) * 2 / 3, ex + (cx - ex) * 2 / 3, ey + (cy - ey) * 2 / 3, ex, ey]);
        } else if (C === 'A') {
          let [rx, ry] = [Math.abs(v[0]), Math.abs(v[1])]; const f = v[2] * Math.PI / 180; const ex = v[5] + ox; const ey = v[6] + oy; const co = Math.cos(f); const si = Math.sin(f);
          const px = co * (x - ex) / 2 + si * (y - ey) / 2; const py = -si * (x - ex) / 2 + co * (y - ey) / 2;
          if (!rx || !ry) { to(ex, ey); last = C; continue; }
          const big = px * px / rx / rx + py * py / ry / ry; if (big > 1) { rx *= Math.sqrt(big); ry *= Math.sqrt(big); }
          const q = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * py * py - ry * ry * px * px) / (rx * rx * py * py + ry * ry * px * px || 1))) * (v[3] === v[4] ? -1 : 1);
          const mx = q * rx * py / ry; const my = -q * ry * px / rx; const kx = co * mx - si * my + (x + ex) / 2; const ky = si * mx + co * my + (y + ey) / 2;
          const a0 = Math.atan2((py - my) / ry, (px - mx) / rx); let da = Math.atan2((-py - my) / ry, (-px - mx) / rx) - a0;
          if (v[4] && da < 0) da += TAU; if (!v[4] && da > 0) da -= TAU;
          const m = Math.max(4, Math.ceil(Math.abs(da) * 7), Math.ceil(Math.abs(da) * Math.sqrt(Math.max(rx, ry)) / 1.2)); for (let j = 1; j <= m; j += 1) { const a = a0 + da * j / m; to(kx + rx * Math.cos(a) * co - ry * Math.sin(a) * si, ky + rx * Math.cos(a) * si + ry * Math.sin(a) * co); }
        }
      }
      last = C;
    }
  }
  if (now.p.length > 1) all.push(now);
  if (kept.size > 4000) kept.clear();   // a path written from t is another one at every picture
  kept.set(d, all); return all;
}
/** @param {number} x @param {number} y @param {number} r @param {number} [ry] @returns {Shape} */
export const circle = (x, y, r, ry = r) => [{ p: Array.from({ length: 56 }, (_, i) => [x + r * Math.cos(i / 56 * TAU), y + ry * Math.sin(i / 56 * TAU)]), z: true }];
/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} [r] @returns {Shape} */
export const box = (x, y, w, h, r = 0) => {
  if (!r) return [{ p: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], z: true }];
  const q = Math.min(r, w / 2, h / 2); /** @type {number[][]} */ const p = [];
  for (const [cx, cy, a] of [[x + w - q, y + q, -90], [x + w - q, y + h - q, 0], [x + q, y + h - q, 90], [x + q, y + q, 180]]) for (let i = 0; i <= 8; i += 1) { const b = (a + i * 11.25) * Math.PI / 180; p.push([cx + q * Math.cos(b), cy + q * Math.sin(b)]); }
  return [{ p, z: true }];
};
/** @param {number[][]} p @param {boolean} [z] @returns {Shape} */
export const poly = (p, z = true) => [{ p, z }];
/** A limb: a soft tube along three points or more, thick `a` at its start and `b` at its end. @param {number[][]} q @param {number} a @param {number} b @returns {Shape} */
export function tube(q, a, b) {
  /** @type {number[][]} */ const c = [];
  for (let i = 0; i < q.length - 1; i += 1) {   // Catmull-Rom through the joints
    const [p0, p1, p2, p3] = [q[Math.max(0, i - 1)], q[i], q[i + 1], q[Math.min(q.length - 1, i + 2)]];
    for (let j = 0; j < 12; j += 1) { const t = j / 12; const f = (/** @type {number} */ k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t * 0.72 + (2 * p1[k] * 0 + (3 * (p2[k] - p1[k]) - 0.72 * (p2[k] - p0[k]) - 0.36 * (p3[k] - p1[k])) * 2) * t * t + ((0.72 * (p2[k] - p0[k]) / 2 + 0.36 * (p3[k] - p1[k]) - 2 * (p2[k] - p1[k])) * 2) * t * t * t); c.push([f(0), f(1)]); }
  }
  c.push(q[q.length - 1]);
  /** @type {number[][]} */ const l = []; /** @type {number[][]} */ const r = []; const n = c.length;
  const dir = (/** @type {number} */ i) => { const [u, v] = [c[Math.max(0, i - 1)], c[Math.min(n - 1, i + 1)]]; return Math.atan2(v[1] - u[1], v[0] - u[0]); };
  for (let i = 0; i < n; i += 1) { const w = mix(a, b, i / (n - 1)) / 2; const d = dir(i) + Math.PI / 2; l.push([c[i][0] + w * Math.cos(d), c[i][1] + w * Math.sin(d)]); r.push([c[i][0] - w * Math.cos(d), c[i][1] - w * Math.sin(d)]); }
  const cap = (/** @type {number[]} */ m, /** @type {number} */ w, /** @type {number} */ from) => Array.from({ length: 7 }, (_, i) => { const d = from + Math.PI * (i + 1) / 8; return [m[0] + w / 2 * Math.cos(d), m[1] + w / 2 * Math.sin(d)]; });
  return [{ p: [...r, ...cap(c[n - 1], b, dir(n - 1) - Math.PI / 2), ...l.reverse(), ...cap(c[0], a, dir(0) + Math.PI / 2)], z: true }];
}
/** One outline becomes another: both read as the same number of points. @param {Shape} a @param {Shape} b @param {number} p @returns {Shape} */
export function morph(a, b, p) {
  const N = 160; const even = (/** @type {Shape} */ s) => { const q = [...s[0].p, s[0].p[0]]; const L = [0]; for (let i = 1; i < q.length; i += 1) L.push(L[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); /** @type {number[][]} */ const r = []; let j = 0; for (let i = 0; i < N; i += 1) { const w = L[L.length - 1] * i / N; while (L[j + 1] < w) j += 1; const f = (w - L[j]) / (L[j + 1] - L[j] || 1); r.push([mix(q[j][0], q[j + 1][0], f), mix(q[j][1], q[j + 1][1], f)]); }
    const area = r.reduce((n, [x, y], i) => n + x * r[(i + 1) % N][1] - r[(i + 1) % N][0] * y, 0); if (area < 0) r.reverse(); const cx = r.reduce((n, v) => n + v[0], 0) / N; const cy = r.reduce((n, v) => n + v[1], 0) / N; const at = r.reduce((m, v, i) => (Math.abs(Math.atan2(v[1] - cy, v[0] - cx) + Math.PI / 2) < Math.abs(Math.atan2(r[m][1] - cy, r[m][0] - cx) + Math.PI / 2) ? i : m), 0); return [...r.slice(at), ...r.slice(0, at)]; };
  const u = even(a); const v = even(b); return [{ p: u.map((w, i) => [mix(w[0], v[i][0], p), mix(w[1], v[i][1], p)]), z: true }];
}
/** The part of an outline drawn so far. @param {Shape} s @param {number} show @returns {Shape} */
export function begun(s, show) {
  if (show >= 1) return s; if (show <= 0) return [];
  const len = s.map(({ p, z }) => { const q = z ? [...p, p[0]] : p; let n = 0; for (let i = 1; i < q.length; i += 1) n += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); return n; });
  let left = len.reduce((a, b) => a + b, 0) * show; /** @type {Shape} */ const r = [];
  s.forEach(({ p, z }) => { if (left <= 0) return; const q = z ? [...p, p[0]] : p; const o = [q[0]]; for (let i = 1; i < q.length && left > 0; i += 1) { const d = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); const f = Math.min(1, left / (d || 1)); o.push([mix(q[i - 1][0], q[i][0], f), mix(q[i - 1][1], q[i][1], f)]); left -= d; } r.push({ p: o, z: false }); });
  return r;
}
/** A hand's line: the same outline, never quite where it should be. @param {Shape} s @param {number} by @param {number} step @param {number} seed @returns {Shape} */
export function shaky(s, by, step, seed) {
  return s.map(({ p, z }, k) => { const q = z ? [...p, p[0]] : p; /** @type {number[][]} */ const r = []; let run = 0;
    for (let i = 0; i < q.length; i += 1) { const a = q[i]; const b = q[i + 1]; const put = (/** @type {number} */ x, /** @type {number} */ y) => r.push([x + by * wave(run / step, seed + k * 3), y + by * wave(run / step + 40, seed + k * 3 + 9)]); if (!b) { if (!z) put(a[0], a[1]); break; } const d = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.max(1, Math.ceil(d / (step / 2))); for (let j = 0; j < n; j += 1) { put(mix(a[0], b[0], j / n), mix(a[1], b[1], j / n)); run += d / n; } }
    return { p: r, z }; });
}

/** @param {Shape} s */
export function bounds(s) { let [a, b, c, d] = [1e9, 1e9, -1e9, -1e9]; for (const { p } of s) for (const [x, y] of p) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return { x: a, y: b, w: c - a, h: d - b }; }

// ---- a picture that the graphics card draws ----------------------------------------------------------------------------------

/** The graphics program of the computer was restarted, and Chromium now refuses 3D to this film for some minutes. Nothing is wrong with a shot: the error says it, and the film asks again
 * every few seconds, then loads itself anew. lol-film.mjs hears of it ('lol-rests') and keeps LOL Motion from asking the agent for a correction. @returns {Error} */
export function rests() {
  const w = /** @type {any} */ (globalThis);
  if (!w.lolRests) { w.lolRests = setInterval(() => { if (document.createElement('canvas').getContext('webgl2')) location.reload(); }, 5000); w.dispatchEvent(new Event('lol-rests')); }
  return Object.assign(new Error(/^fr/i.test(document.documentElement.lang || navigator.language || '') ? 'la 3D de cet ordinateur est arrêtée pour quelques minutes : il n\'y a rien à changer dans ce plan, le film revient tout seul.' : 'the 3D of this computer has stopped for a few minutes: there is nothing to change in this shot, the film comes back by itself.'), { ours: true });
}
/** To call BEFORE 3D is asked for on this canvas: getContext only answers null, its reason comes in an event. What it returns, once refused: the error to throw, or null for a window that has no 3D at all.
 * @param {HTMLCanvasElement} canvas @returns {() => Error|null} */
export function refusal(canvas) {
  let why = ''; canvas.addEventListener('webglcontextcreationerror', (e) => { why += ` ${/** @type {any} */ (e).statusMessage || ''}`; });
  return () => (/\bblocked\b/i.test(why) ? rests() : null);      // “Web page caused context loss and was blocked” (Chromium, webgl_rendering_context_base.cc)
}
