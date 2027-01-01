// @ts-nocheck — geometry, with lists of numbers everywhere.
// lol-stage.mjs — a film with matter and light (FILM_CRAFT_PLAN; the style `matiere` of LOL Motion, the skill motion-matter). A shot says
// what is in it and what must be seen. The camera, the size and the place of the words, the light of the ground and the passage to the
// next shot are worked out here, from the moment `t` alone; and so is what is wrong with it, without looking at the picture.
import { within, clock, MAX, KIND, MATTER, tones, tone, whole, sound, group, matter, STUDIO, cut, print, wall, rewall, quat, qrot, lin, norm, cross, mix, out, into, both, spring, breathe, clamp } from './lol-matter.mjs';
export { group, melt, out, into, both, spring, wind, fall, squash, breathe, mix } from './lol-matter.mjs';
const FACE = '"LOL letters", "Segoe UI Variable Display", "Avenir Next", "Helvetica Neue", Arial, sans-serif';
const hex = (c) => `#${c.map((v) => Math.round(clamp(v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255).toString(16).padStart(2, '0')).join('')}`;
const lum = (c) => { const [r, g, b] = lin(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const toward = (a, b, p) => { const x = lin(a); const y = lin(b); return hex(x.map((v, i) => mix(v, y[i], p))); };
const DARK = '#16130f'; const LIGHT = '#f4efe6';
/** The person's own background and ink, when the film has their colours (lol-colours.mjs): a light studio is that background, and words are in that ink wherever it is read. @type {{ground: string, ink: string}|null} */ let mine = null;
const inkOn = (c) => (mine && [mine.ink, mine.ground].sort((x, y) => ratio(y, c) - ratio(x, c)).find((x) => ratio(x, c) >= 3)) || (lum(c) > 0.3 ? DARK : LIGHT);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

/** The studio of a ground: 'day', 'night' or a colour, which the floor and the wall share. */
export function studioOf(ground = 'day', mirror = 0) {
  if (mine && ground === 'day') ground = mine.ground;
  if (ground === 'day' || ground === 'night') return { ...STUDIO[ground], mirror };
  const n = lum(ground) < 0.05; const s = STUDIO[n ? 'night' : 'day'];
  return { ...s, floor: ground, wall: ground, ink: inkOn(ground), mirror, ambient: n ? toward(s.ambient, ground, 0.4) : toward('#8f8a84', ground, 0.25), sky: n ? [toward(ground, '#000000', 0.6), toward(ground, '#7f8796', 0.18)] : [toward(ground, '#000000', 0.45), toward(ground, '#ffffff', 0.55)], lift: n ? 4 : 1, key: n ? 1.5 : 0.74 };
}

// ---------------------------------------------------------------- words
const pen = document.createElement('canvas').getContext('2d');
const font = (size, weight = 800) => `${weight} ${size}px ${FACE}`;
export const line = (g, text, x, y, size, weight = 800, gap = -0.03) => { g.font = font(size, weight); g.letterSpacing = `${gap * size}px`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(text, x + gap / 2 * size, y); };
export const measure = (text, weight = 800, gap = -0.03) => { pen.font = font(200, weight); pen.letterSpacing = `${gap * 200}px`; pen.textAlign = 'center'; const m = pen.measureText(text); return { w: m.width / 200, up: m.actualBoundingBoxAscent / 200, down: Math.max(0, m.actualBoundingBoxDescent / 200) }; };
/** A text in n rows of about the same length. */
const rowsOf = (text, n) => { const words = String(text).split(/\s+/).filter(Boolean); const all = words.join(' ').length; const rows = [[]]; for (const x of words) { const last = rows[rows.length - 1]; if (last.length && rows.length < n && [...last, x].join(' ').length > all / n * 1.15) rows.push([x]); else last.push(x); } return rows.map((r) => r.join(' ')); };
const LEAD = 0.98; const COMES = 0.78;   // a word on the wall is whole after so many seconds
const onWall = new Map(); const solid = new Map(); let cuts = 0; const printed = new Map();
/** A text on the wall in n rows, as large as its picture allows: where its ink is, in parts of the picture. It is painted when it is first shown. */
export function wallWord(text, n) {
  const id = `${n} ${text}`; let r = onWall.get(id); if (r) return r; const rows = rowsOf(text, n); const ms = rows.map((x) => measure(x)); const w = Math.max(...ms.map((m) => m.w)); const { up } = ms[0]; const { down } = ms[ms.length - 1]; const high = up + down + (rows.length - 1) * LEAD; const size = Math.min(1960 / w, 940 / high); const top = 512 - high * size / 2; const base = top + up * size; let there = false;
  r = { rows: rows.length, em: size / 1024, wide: w * size / 2048, top: top / 1024, low: 1 - top / 1024, name: `say:${id}`, /** The heights where the bodies of its letters are, from the top of its ink, down to the line they stand on. */ lines: rows.flatMap((_, i) => [up * 0.2, up - Math.min(0.42, up * 0.8), up - 0.24, up - 0.05].map((y) => (i * LEAD + y) / high)), /** Each letter rises from behind its line, a little after the one before it. `age`: the seconds since the word came. */
    show(age = 9) {
      const all = (g, W) => rows.forEach((x, i) => line(g, x, W / 2, base + i * LEAD * size, size)); if (!there) wall(r.name, all); const now = age >= COMES ? 0 : Math.max(1, Math.round(age * 60)); if (!there && !now) { there = true; r.now = 0; return r.name; } there = true; if (r.now === now) return r.name; r.now = now;
      const step = Math.min(0.035, 0.3 / String(text).length); let n = 0;
      rewall(r.name, !now ? all : (g, W) => rows.forEach((x, i) => {
        g.font = font(size); g.letterSpacing = `${-0.03 * size}px`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const y = base + i * LEAD * size; const x0 = W / 2 - 0.015 * size - g.measureText(x).width / 2; g.save(); g.beginPath(); g.rect(0, y - 1.02 * size, W, 1.27 * size); g.clip();
        let so = ''; for (const l of x) { so += l; const p = spring(age, 0.02 + step * n++, 0.42, 0.18); g.fillText(l, x0 + g.measureText(so).width - g.measureText(l).width, y + 1.3 * size * (1 - p)); } g.restore();
      })); return r.name;
    } }; r.aspect = r.wide * 2 / (r.low - r.top); onWall.set(id, r); return r;
}
const APART = 0.06;   // solid letters have a round edge: set as close as printed ones, they grow into each other
/** A word in solid letters that stand on the ground, in n rows; one whose last row has a tail (g, p, j) is written in capitals, so that nothing sinks. */
function solidWord(text, n = 1) {
  const id = `${n} ${text}`; let r = solid.get(id); if (r) return r; let rows = rowsOf(text, n); if (measure(rows[rows.length - 1]).down > 0.03) rows = rows.map((x) => x.toLocaleUpperCase()); const w = Math.max(...rows.map((x) => measure(x, 800, APART).w)); const high = measure(rows[0]).up + (rows.length - 1) * LEAD; const size = Math.min(166 / high, 1000 / w); const base = 128 + high * size / 2; const cell = cuts++ % 8;
  for (const [k, v] of solid) if (v.cell === cell) solid.delete(k); cut(cell, (g, W) => rows.forEach((x, i) => line(g, x, W / 2, base - (rows.length - 1 - i) * LEAD * size, size, 800, APART))); r = { cell, half: w * size / 256, up: high * size / 128, rows: rows.length }; solid.set(id, r); return r;
}
/** Any outline as one solid form, painted once, white, on 1024 by 256: its cell, shared with the solid words. */
export function solidShape(id, paint) { const has = solid.get(id); if (has) return has.cell; const cell = cuts++ % 8; for (const [k, v] of solid) if (v.cell === cell) solid.delete(k); cut(cell, paint); solid.set(id, { cell }); return cell; }
/** What a painter paints, as text: one painter at two moments, or one helper given two words, are two prints. ponytail: what a Path2D, another canvas or a pattern holds is not in it, so two prints that differ only there are one, and one that moves only there stands still: the skill says to paint by `g` alone. */
const asked = (paint, w, h) => { const all = []; pen.save(); try { paint(new Proxy(pen, { get: (_, k) => (k === 'canvas' ? { width: w, height: h } : typeof pen[k] === 'function' ? (...a) => { all.push([k, a]); if (!/^(measure|create|get|is)/.test(String(k))) return undefined; const r = pen[k](...a); if (r?.addColorStop) { const add = r.addColorStop.bind(r); r.addColorStop = (...c) => { all.push(c); add(...c); }; } return r; } : pen[k]), set: (_, k, v) => { pen[k] = v; all.push([k, String(v)]); return true; } }), w, h); } finally { pen.restore(); } return JSON.stringify(all, (_, v) => v?.src || v); };
const printKey = (f) => { const [a, b] = whole(f); return `${typeof f.print === 'function' ? asked(f.print, Math.round(1024 * Math.min(1, a / b)), Math.round(1024 * Math.min(1, b / a))) : f.print}|${(a / b).toFixed(2)}|${f.color}|${f.ink || ''}`; };
/** The most different figures, and the most different prints, that one picture holds. */
const FIGS = 8; const PRINTS = 6;
/** The cell of what is printed on a box: a painter, or a sentence that is set for it. */
function printCell(f) {
  const [a, b] = whole(f); const key = printKey(f); let c = printed.get(key); if (c !== undefined) { printed.delete(key); printed.set(key, c); return c; }
  c = printed.size < PRINTS ? printed.size : printed.values().next().value; for (const [k, v] of printed) if (v === c) printed.delete(k); printed.set(key, c); const ground = tone(f.color || '#f4efe6'); const ink = tone(f.ink || inkOn(ground));
  print(c, (g, w, h) => {
    if (typeof f.print === 'function') { g.save(); g.fillStyle = g.strokeStyle = ink; f.print(g, w, h); g.restore(); g.globalCompositeOperation = 'destination-over'; g.fillStyle = ground; g.fillRect(0, 0, w, h); return; }   /* what it leaves bare is the box */ g.fillStyle = ground; g.fillRect(0, 0, w, h); g.fillStyle = ink; const words = String(f.print).split(/\s+/); let best = null;
    for (let n = 1; n <= Math.min(4, words.length); n += 1) { const t = rowsOf(f.print, n); const size = Math.min(...t.map((x) => w * 0.84 / measure(x).w), h * 0.84 / t.length); if (!best || size > best.size) best = { size, t }; }
    best.t.forEach((x, i) => line(g, x, w / 2, h / 2 + (i - (best.t.length - 1) / 2) * best.size * 1.02 + best.size * 0.35, best.size));
  }, a, b); return c;
}

// ---------------------------------------------------------------- what a form takes in space
function box(f) {
  const [a, b, c] = whole(f); const h = f.kind === 'ball' ? [a, b, c] : f.kind === 'tube' ? [a, b + a, a] : f.kind === 'ring' ? [a + c, a + c, c] : f.kind === 'disc' ? [a, b, a] : f.kind === 'cone' ? [Math.max(a, c), b, Math.max(a, c)] : f.kind === 'cut' ? [b * (f.half || 4), b * (f.up || 2) / 2, c] : [a, b, c + Math.abs(f.bend || 0) * Math.max(a, b) ** 2];
  const swell = Math.min(0.3 * (f.meld || 0), 0.6 * Math.max(...h)); return { h: h.map((v) => v + swell), q: f.q || quat(f.turn || [0, 0, 0]), at: f.at };   // forms that melt into each other swell
}
const corners = (f) => { const { h, q, at } = box(f); const k = f.kind === 'ball' ? 0.72 : 1; return [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => { const p = qrot(q, [x * h[0] * k, y * h[1] * k, z * h[2] * k]); return [p[0] + at[0], p[1] + at[1], p[2] + at[2]]; }))); };
const inside = (points) => { const lo = [1e9, 1e9, 1e9]; const hi = [-1e9, -1e9, -1e9]; for (const p of points) for (let j = 0; j < 3; j += 1) { lo[j] = Math.min(lo[j], p[j]); hi[j] = Math.max(hi[j], p[j]); } return { lo, hi, mid: lo.map((x, j) => (x + hi[j]) / 2) }; };
/** Does this form stand between the eye and the point? */
const veil = (f, eye) => {
  const { h: H, q, at } = box(f); const h = H.map((v) => v * 1.05); const back = [-q[0], -q[1], -q[2], q[3]]; const o = qrot(back, eye.map((x, j) => x - at[j])); const oo = o[0] ** 2 + o[1] ** 2 + o[2] ** 2; const R = h[0] ** 2 + h[1] ** 2 + h[2] ** 2;
  return (p) => { const w = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]]; const s = w[0] * (at[0] - eye[0]) + w[1] * (at[1] - eye[1]) + w[2] * (at[2] - eye[2]); if (oo - s * s / (w[0] ** 2 + w[1] ** 2 + w[2] ** 2) > R) return false;   // it passes far from it
  const e = qrot(back, p.map((x, j) => x - at[j])); const d = e.map((x, j) => x - o[j]);
  if (f.kind === 'ring') { const [a, , c] = whole(f); const t = -o[2] / (d[2] || 1e-9); return t > 0 && t < 0.985 && Math.abs(Math.hypot(o[0] + d[0] * t, o[1] + d[1] * t) - a) < c * 1.3; }
  if (f.kind === 'ball') { const O = o.map((x, j) => x / h[j]); const D = d.map((x, j) => x / h[j]); const a = D[0] ** 2 + D[1] ** 2 + D[2] ** 2; const b = O[0] * D[0] + O[1] * D[1] + O[2] * D[2]; const c = O[0] ** 2 + O[1] ** 2 + O[2] ** 2 - 1; const r = b * b - a * c; if (r <= 0) return false; const t = (-b - Math.sqrt(r)) / a; return t > 0 && t < 0.985; }
  let near = -1e9; let far = 1e9; for (let j = 0; j < 3; j += 1) { if (Math.abs(d[j]) < 1e-9) { if (Math.abs(o[j]) > h[j]) return false; continue; } const u = (-h[j] - o[j]) / d[j]; const v = (h[j] - o[j]) / d[j]; near = Math.max(near, Math.min(u, v)); far = Math.min(far, Math.max(u, v)); } return near < far && near > 0 && near < 0.985; };
};

/** Is this whole form shut inside that one? Only in a box, a ball, a tube, a disc or a figure one cannot see through, and that does not shine. */
function shut(f, g) {
  if (f === g || !['box', 'ball', 'tube', 'disc', 'figure'].includes(g.kind) || g.clear || g.meld || g.glow >= 1 || MATTER[g.matter]?.clear) return false; const { h, q, at } = box(g); const back = [-q[0], -q[1], -q[2], q[3]];
  if (g.kind === 'figure') return corners({ ...f, size: f.size.map((x) => x * 0.8) }).every((p) => within(g, qrot(back, p.map((v, j) => v - at[j]))));
  return corners(f).every((p) => { const [x, y, z] = qrot(back, p.map((v, j) => v - at[j])).map((v, j) => Math.abs(v) / h[j]); return g.kind === 'ball' ? x * x + y * y + z * z < 1 : g.kind === 'box' ? Math.max(x, y, z) < 1 : Math.hypot(x, z) < 1 && y < 1; });
}

// ---------------------------------------------------------------- the camera
/** The width of the picture over its height: a page holds one film. */ let WIDE = 16 / 9; const tall = () => WIDE < 1.1; const LENS = { macro: 2.1, close: 1.85, medium: 1.6, wide: 1.35 }; const FILL = { macro: 1.55, close: 0.86, medium: 0.7, wide: 0.62 }; const BLUR = { macro: 0.6, close: 0.42, medium: 0.3, wide: 0.16 };
const axes = (eye, target) => { const ahead = norm(target.map((x, j) => x - eye[j])); const right = norm(cross(ahead, [0, 1, 0])); return { ahead, right, up: cross(right, ahead) }; };
/** Where a point falls in the picture: 0, 0 the middle, half a picture high at 0.5. */
const seen = (c, p) => { const d = p.map((x, j) => x - c.eye[j]); const z = d[0] * c.ahead[0] + d[1] * c.ahead[1] + d[2] * c.ahead[2]; const k = c.lens / Math.max(z, 1e-3); return [(d[0] * c.right[0] + d[1] * c.right[1] + d[2] * c.right[2]) * k, (d[0] * c.up[0] + d[1] * c.up[1] + d[2] * c.up[2]) * k, z]; };
function angles(from = '') { const s = String(from); let yaw = /left/.test(s) ? -30 : /right/.test(s) ? 30 : 7; if (/side/.test(s)) yaw = /right/.test(s) ? 68 : -68; if (/front/.test(s)) yaw = 0; const pitch = /above/.test(s) ? 52 : /high/.test(s) ? 25 : /low/.test(s) ? 1 : 9; return { yaw, pitch }; }
/** The place from where these points fill the picture as asked: found by looking, then coming nearer or aside, twenty-four times, by steps the nearest of them can bear. `hold`: solid letters that are framed with them. */
function place(points, { yaw, pitch, lift = 0, foot = -0.44 }, fill, side, lens, hold = [], room = 1) {
  const Y = yaw * Math.PI / 180; const Q = pitch * Math.PI / 180; const dir = [Math.sin(Y) * Math.cos(Q), Math.sin(Q), Math.cos(Y) * Math.cos(Q)]; const all = inside(points); let target = [...all.mid]; let far = Math.hypot(...all.hi.map((x, j) => x - all.lo[j])) * 1.6 + 0.2; const aside = side && side !== 'center' && !tall(); const ask = aside ? (side === 'left' ? -0.24 : 0.24) * WIDE : 0; const wideAs = aside ? 0.62 : 1; /** The rest of the height is the wall word's. */ const top = room - 0.56; let cam = null;
  const span = (l, i) => { const v = l.map((p) => p[i]); return [Math.min(...v), Math.max(...v)]; };
  for (let i = 0; i < 24; i += 1) {
    const eye = target.map((x, j) => x + dir[j] * far); if (eye[1] < 0.14) eye[1] = 0.14; cam = { eye, target: [...target], lens, ...axes(eye, target) }; const flat = points.map((p) => seen(cam, p)); const [x0, x1] = span(flat, 0); const [y0, y1] = span(flat, 1); let k = Math.max((x1 - x0) / (WIDE * (fill > 0.9 ? fill * wideAs : aside ? Math.min(0.46, fill * 0.62) : Math.min(0.9, fill * 1.32))), (y1 - y0) / (fill * room)); let cx = (x0 + x1) / 2 - ask; let cy = (y0 + y1) / 2 + (fill < 0.8 ? 0.05 : 0) - lift; let close = far;
    if (hold.length) { const both_ = [...flat, ...hold.map((p) => seen(cam, p))]; close = Math.min(far, Math.max(0.1, span(both_, 2)[0])); const [a0, a1] = span(both_, 0); const [b0, b1] = span(both_, 1); k = Math.max(k, (a1 - a0) / (WIDE * (aside ? 0.62 : 0.88)), (b1 - b0) / ((top - foot) * Math.min(1, fill * 1.55))); cy = (b0 + b1) / 2 - (top + foot) / 2; cx = aside ? clamp(cx, a1 - 0.46 * WIDE, Math.max(a1 - 0.46 * WIDE, a0 + 0.46 * WIDE)) : (a0 + a1) / 2; }
    const move = close / lens; target = target.map((x, j) => x + cam.right[j] * cx * move * 0.8 + cam.up[j] * cy * move * 0.8); far *= mix(1, k, 0.75);
  }
  return { target, far, yaw, pitch, lens };
}
const view = (a) => { const Y = a.yaw * Math.PI / 180; const Q = a.pitch * Math.PI / 180; const eye = [a.target[0] + Math.sin(Y) * Math.cos(Q) * a.far, Math.max(0.12, a.target[1] + Math.sin(Q) * a.far), a.target[2] + Math.cos(Y) * Math.cos(Q) * a.far]; return { eye, target: a.target, lens: a.lens, ...axes(eye, a.target) }; };

// ---------------------------------------------------------------- a shot
const flat = (x) => (!x || typeof x !== 'object' ? [] : Array.isArray(x) ? x.flatMap((y) => flat(y)) : x.kind ? [sound(x)] : Object.values(x).flatMap((y) => flat(y)));
const AWAY = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] };
/** How much a word shines, as it says. */ const shine = (w) => clamp(Number(w.glow) || 0, 0, 3);
const need = (text) => Math.max(0.9, 0.35 + 0.055 * String(text).length);
function plan(s, i, list) {
  const p = planAt(s, i, list); const b = p.big[0]; if (!b) return p;
  /** How much of the picture the things fill, in their longest way: a word is never made large by sending them away. */
  const filled = (q) => { if (!q.main.length) return 1; const c = q.camera(q.S / 2); const l = q.main.map((x) => seen(c, x)); const over = (j) => Math.max(...l.map((x) => x[j])) - Math.min(...l.map((x) => x[j])); return clamp(Math.max(over(0) / WIDE, over(1)), 0.05, 0.9); };
  let best = p; const value = (x) => { const w = x.big[0]; return w && w.best ? w.best.score * filled(x) ** 0.8 : -1; }; for (const near of [1, 0.75, 0.55]) { for (const way of s.side || tall() ? [{}] : [{ top: true }, { side: 'left' }, { side: 'right' }]) { const q = planAt({ ...s, ...way }, i, list, near); if (value(q) > value(best) * (best === p && b.best && b.best.share <= 0.04 ? 1.3 : 1.05)) best = q; } if (best.big[0].best && best.big[0].best.share <= 0.04) break; } return best;
}
function planAt(s, i, list, near = 1) {
  const things = (t) => { clock.t = t; const r = typeof s.things === 'function' ? s.things(t, S) : s.things || {}; return r; }; const S = s.seconds; const words = [].concat(s.words || []).filter((w) => w && w.say).map((w) => ({ ...w, at: Math.max(0.05, Math.min(w.on === 'caption' ? w.at ?? 0.6 : Math.max(w.at ?? 0, s.things ? 0.8 : 0.15), S - need(w.say) - 0.45)) })); const onIt = (k) => words.some((w) => w.on === k); const behind = words.some((w) => !['floor', 'caption'].includes(w.on)); const over = behind && (tall() || s.top); const mirror = s.mirror ?? moreOf(s, S / 2).mirror; const studio = studioOf(s.ground, mirror && !onIt('floor') ? Math.min(0.4, mirror === true ? 0.35 : mirror) : 0); const dark = lum(studio.floor) < 0.08; const side = behind ? s.side : undefined;
  const some = [0.35, 0.6, 0.85].map((p) => things(p * S)); const pick = (r) => { const names = [].concat(s.see || []); if (!names.length || Array.isArray(r)) return flat(r); const got = names.flatMap((n) => flat(r[n])); if (!got.length) throw new Error(say.see(s.see, Object.keys(r))); return got; };
  const main = some.flatMap((r) => pick(r).filter((f) => f.kind !== 'cut').flatMap(corners)).filter((p) => p[1] > -0.6); const all = some.flatMap((r) => flat(r).flatMap(corners)); const body = main.length ? inside(main) : { lo: [-0.6, 0, -0.1], hi: [0.6, 0.8, 0.1], mid: [0, 0.4, 0] };
  // solid letters: before the thing, on the ground, as wide as what is there, or alone
  const letters = words.filter((w) => w.on === 'floor'); let z = body.hi[2] + 0.28; const step = main.length ? 1.9 : 0; const stand = letters.map((w) => { const rows = tall() ? 2 : 1; const m = solidWord(w.say, rows); const high = body.hi[1] - Math.max(0, body.lo[1]); const tallest = main.length ? m.rows * Math.max(0.34 * high, 0.11 * (body.hi[0] - body.lo[0])) : 9; const wide = w.high ? w.high * 2 * m.half / m.up : main.length ? Math.max(0.5, Math.min(Math.max(1.7 * (body.hi[0] - body.lo[0]), 1.1 * high), tallest * 2 * m.half / m.up)) : 3.4; const half = wide / 2 / m.half; const up = half * m.up; const rise = main.length ? Math.max(0, body.lo[1] - 0.25 * high - up * 1.15) : 0; const f = { kind: 'cut', cell: m.cell, half: m.half, up: m.up, at: [w.x ?? body.mid[0], half * m.up / 2 + rise, w.z ?? (rise ? inside(all).hi[2] + 0.12 : main.length ? z + Math.max(up * step, (up - 0.2 * high) / 0.25) : 0)], size: [m.half * half, half, w.deep ?? Math.min(0.11, up / m.rows * 0.13)], round: Math.min(0.03, up / m.rows * 0.05), matter: w.matter || 'lacquer', rough: w.matter ? undefined : 0.14, color: w.color && ratio(w.color, studio.floor) > 2.6 ? w.color : studio.ink, glow: w.glow === undefined && dark ? 0.4 : shine(w) }; if (f.rough === undefined) delete f.rough; z += 0.5; return { w, f, up, rows, rise }; });
  const wallZ = Math.min(-1.6, (all.length ? inside(all).lo[2] : 0) - 1.1); const hold = stand.flatMap((x) => corners(x.f)); const a = angles(s.from); if (onIt('caption')) { a.lift = 0.1; a.foot = -0.34; } if (over) a.lift = (a.lift || 0) - 0.17; const room = over ? 0.72 : 1; if (behind) { a.pitch = Math.min(a.pitch, 13); a.yaw = clamp(a.yaw, -34, 34); } if (onIt('floor')) { a.pitch = main.length ? clamp(a.pitch, 13, 18) : Math.min(a.pitch, 15); a.yaw = clamp(a.yaw, -17, 17); } const size = s.size in FILL ? s.size : 'medium'; const to = s.to in FILL ? s.to : size; const points = main.length ? main : hold; const lensOf = (k) => LENS[k]; /** Under its word, a thing takes more of the room it has. */ const grow = over && !tall() ? 1.25 : 1; const fillOf = (k) => (FILL[k] < 0.8 ? Math.min(0.88, FILL[k] * grow) : FILL[k]);
  const one = place(points, a, fillOf(size) * near * (size === to ? 0.94 : 1), side, lensOf(size), size === 'macro' && to !== 'macro' ? [] : hold, room); const two = place(points, { yaw: a.yaw + (s.turn ?? (a.yaw > 0 ? -9 : 9)), pitch: a.pitch, lift: a.lift, foot: a.foot }, fillOf(to) * near * (size === to ? 1.05 : 1), side, lensOf(to), hold, room);
  /** Before its word comes, the thing alone fills the picture; the camera then makes room for the word. */ const told = Math.min(...words.filter((w) => w.on !== 'caption').map((w) => w.at)); let open = null;
  if (told >= 0.7 && told < 9 && main.length && !s.follow) { const early = [0.05, told * 0.45, told * 0.85].flatMap((t) => pick(things(t)).filter((f) => f.kind !== 'cut').flatMap(corners)).filter((p) => p[1] > -0.6); if (early.length) { const o = place(early, { yaw: one.yaw, pitch: angles(s.from).pitch, lift: 0, foot: -0.44 }, size === 'macro' ? 1.1 : Math.min(0.86, FILL[size] * 1.2), undefined, lensOf(size)); if (o.far < one.far * 0.92) open = o; } }
  const before = list[i - 1]; const come = before && before.things ? before.leave || '' : ''; const go = s.leave || '';
  /** When the camera has done its journey: sooner when letters wait for it to draw back from a detail. */ const there_ = size === 'macro' && to !== 'macro' && hold.length ? 0.6 : 0.92;
  const camera = (t) => {
    const p = both(t, 0.05 * S, there_ * S, 1.6); const m = { target: one.target.map((x, j) => mix(x, two.target[j], p)), far: Math.exp(mix(Math.log(one.far), Math.log(two.far), p)), yaw: mix(one.yaw, two.yaw, p) + 0.5 * breathe(t, i), pitch: mix(one.pitch, two.pitch, p) + 0.3 * breathe(t, i + 5), lens: mix(one.lens, two.lens, p) };
    if (open) { const q = both(t, told - 0.62, told + 0.12, 1.7); if (q < 1) { m.target = m.target.map((x, j) => mix(open.target[j], x, q)); m.far = Math.exp(mix(Math.log(open.far), Math.log(m.far), q)); m.pitch = mix(open.pitch, m.pitch, q); m.lens = mix(open.lens, m.lens, q); } }
    if (s.follow) { let y = [0, 0, 0]; for (let k = 0; k < 5; k += 1) { const pts = pick(things(Math.max(0, t - k * 0.05))).flatMap(corners); if (pts.length) y = y.map((v, j) => v + (inside(pts).mid[j] - body.mid[j]) / 5); } m.target = m.target.map((x, j) => x + y[j] * 0.8); }
    const last = go && list[i + 1] && list[i + 1].things ? into(t, S - 0.3, S + 0.02, 2.6) : 0; const first = come ? 1 - out(t, -0.02, 0.42, 3) : 0; const v = view(m);
    if (go in AWAY || come in AWAY) { const [gx, gy] = AWAY[go] || [0, 0]; const [cx, cy] = AWAY[come] || [0, 0]; /** At the cut the thing is near the edge of the picture, on its way: a passage that empties it is two empty pictures. */ const [sx, sy] = seen(v, body.mid); const far = (g, s, half) => (g ? g * clamp(half + g * s, half * 0.35, half * 1.1) * 0.86 / m.lens : 0); const x = far(gx, sx, WIDE / 2) * last - far(cx, -sx, WIDE / 2) * first; const y = far(gy, sy, 0.5) * last - far(cy, -sy, 0.5) * first; const d = Math.hypot(...v.target.map((q, j) => q - v.eye[j])); v.target = v.target.map((q, j) => q + (v.right[j] * x + v.up[j] * y) * d); Object.assign(v, axes(v.eye, v.target)); }
    const near = (go === 'in' ? -0.72 * last : go === 'out' ? 1.4 * last : 0) + (come === 'in' ? 1.1 * first : come === 'out' ? -0.55 * first : 0); if (near) { v.eye = v.eye.map((q, j) => v.target[j] + (q - v.target[j]) * (1 + near)); v.eye[1] = Math.max(0.12, v.eye[1]); Object.assign(v, axes(v.eye, v.target)); }
    return v;
  };
  // solid letters come when the picture shows them whole: a shot that begins on a detail has not yet drawn back
  for (const x of stand) { const whole_ = (t) => { const c = camera(t); return corners(x.f).every((p) => { const [u, v, d] = seen(c, p); return d > 0.05 && Math.abs(u) < WIDE * 0.49 && Math.abs(v) < 0.49; }); }; for (let t = x.w.at; t <= S - need(x.w.say) - 0.45; t += 0.1) if (whole_(t + 0.2)) { x.w.at = t; break; } }
  // the word on the wall: as large as the picture shows while it is read, where the things hide it least
  const big = words.filter((w) => w.on === 'wall' || !['floor', 'caption'].includes(w.on)).slice(0, 1).map((w) => {
    const at = w.at ?? 0.15; const when = [at + 0.2, (at + S) / 2, S - 0.4].map((x) => clamp(x, 0, S)); const foot = onIt('caption') ? -0.31 : -0.45; const room = { x0: -1e9, x1: 1e9, y0: 0.02, y1: 1e9 }; let span = 1;
    for (const t of when) { const c = camera(t); const hit = (u, v) => { const d = c.ahead.map((x, j) => x * c.lens + c.right[j] * u + c.up[j] * v); if (d[2] > -1e-3) return null; const k = (wallZ - c.eye[2]) / d[2]; return [c.eye[0] + d[0] * k, c.eye[1] + d[1] * k]; }; const e = WIDE * 0.46; const L = [hit(-e, -0.45), hit(-e, 0.45)]; const R = [hit(e, -0.45), hit(e, 0.45)]; const U = [hit(-e, 0.45), hit(e, 0.45)]; const D = [hit(-e, foot), hit(e, foot)]; if ([...L, ...R].some((p) => !p)) { room.x1 = room.x0; continue; } span = R[0][0] - L[0][0]; room.x0 = Math.max(room.x0, ...L.map((p) => p[0])); room.x1 = Math.min(room.x1, ...R.map((p) => p[0])); room.y1 = Math.min(room.y1, ...U.map((p) => p[1])); room.y0 = Math.max(room.y0, ...D.map((p) => p[1])); }
    const W = room.x1 - room.x0; const H = room.y1 - room.y0; if (!(W > 0.1 && H > 0.1)) return { w, fault: say.wall(w.say) };
    /** What the things hide of the wall, seen once at three moments: a map fine enough for a stem. */
    const NX = 128; const NY = 56; const looks = [at + 0.35, ...when.slice(1)].map((t) => { const { eye } = camera(t); const f = [...flat(things(t)), ...stand.map((x) => x.f)]; const map = new Uint8Array(NX * NY); const all = f.map((x) => [veil(x, eye), x.glow > 0.4]).sort((a, b) => b[1] - a[1]); for (let j = 0; j < NY; j += 1) for (let i = 0; i < NX; i += 1) { const p = [room.x0 + W * (i + 0.5) / NX, room.y0 + H * (j + 0.5) / NY, wallZ]; const over = all.find(([hides]) => hides(p)); if (over) map[j * NX + i] = over[1] ? 4 : 1; } return map; });
    const hidden = (map, x, y) => map[clamp(Math.floor((y - room.y0) / H * NY), 0, NY - 1) * NX + clamp(Math.floor((x - room.x0) / W * NX), 0, NX - 1)]; let best = null;
    for (let n = 1; n <= Math.min(3, String(w.say).split(/\s+/).length); n += 1) { const m = wallWord(w.say, n); if (m.rows < n) continue; const { lines } = m;
      for (const k of [1, 0.85, 0.7, 0.58, 0.48, 0.4]) { const wide = Math.min(W * k, H * 0.9 * m.aspect); const high = wide / m.aspect; const em = wide / (2 * m.wide) * m.em / span * [1, 0.72, 0.58][n - 1]; if (best && em <= best.score) continue;
        for (const u of [0.5, 0, 1, 0.25, 0.75]) for (const v of [0.5, 1, 0.75, 0.25, 0]) { const cx = room.x0 + wide / 2 + (W - wide) * u; const cy = room.y0 + high / 2 + (H - high) * v; const by = looks.map((map) => { let hid = 0; for (let a1 = 0; a1 < 42; a1 += 1) { let of = 0; for (const [row, b1] of lines.entries()) { of += hidden(map, cx + wide * 1.09 * ((a1 + 0.5) / 42 - 0.5), cy + high * (0.5 - b1)) * (row % 4 === 3 ? 1.9 : 1);   /* a light on a letter, a star or the moon, is a letter lost: it counts four times */   /* letters whose feet are covered read as a mistake */ } hid += of / lines.length > 0.45 ? of * 2.2 : of; } return hid / (42 * lines.length); }); const share = (by.reduce((x, y) => x + y, 0) / by.length + Math.max(...by)) / 2; const score = em * Math.max(0.02, 1 - Math.max(0, share - 0.025) * 8); if (!best || score > best.score) best = { score, wide, high, cx, cy, share, m }; } } }
    const { m } = best; const h = best.wide / (2 * m.wide); return { w, at, best, wall: { name: m.name, glow: shine(w), z: wallZ, high: h, y: best.cy - best.high / 2 - h * (1 - m.low), x: best.cx } };
  });
  /** The shot starts when there is something to see: what falls or grows into an empty picture is already on its way. Its time is stretched by as much, so that it ends when it should. */
  let from = 0; if (s.sound === undefined) { const there = (t) => { const r = things(t); return Math.min(...taken(camera(t), flat(r).flatMap(corners))) > 0.12 || stand.some((x) => t > x.w.at + 0.15); }; for (let t = 0; t <= 0.6 && t < S / 3; t += 0.05) if (there(t)) { from = t; break; } }
  return { s, S, things, studio, words, stand, wallZ, camera, big, size, to, from, captions: words.filter((w) => w.on === 'caption'), main, body };
}

/** What a shot adds at t. The colour of its lamp and its halo are written beside `more` as often as in it, and the floor that reflects in it: each is heard from both places. */
const moreOf = (s, t) => ({ ...(s.lampColor && { lampColor: s.lampColor }), ...(s.bloom !== undefined && { bloom: s.bloom }), ...(typeof s.more === 'function' ? s.more(t, s.seconds) : s.more) });
/** What a shot adds, made sound: several lamps are one, at their middle, as strong as all of them. */
function extra(m) {
  const x = { ...(m || {}) }; if (Array.isArray(x.lamp)) { const all = (Array.isArray(x.lamp[0]) ? x.lamp : [x.lamp]).map((l) => [0, 1, 2, 3].map((i) => (Number.isFinite(+l[i]) ? +l[i] : i === 3 ? 1 : 0))).filter((l) => l[3] > 0); const sum = all.reduce((a, l) => a + l[3], 0); if (sum) x.lamp = [0, 1, 2].map((i) => all.reduce((a, l) => a + l[i] * l[3], 0) / sum).concat(sum); else delete x.lamp; } else delete x.lamp;
  if (Array.isArray(x.lampColor)) [x.lampColor] = x.lampColor; for (const k of ['bloom', 'light', 'ambient', 'edge', 'open', 'focus']) if (k in x && !Number.isFinite(x[k])) delete x[k]; return x;
}
/**
 * The place a shot stands in, made of the film's own colours: light through a window, a large shape behind the thing, a colour on the
 * walls. Chosen from the shot's rank, never the same twice in a row; `set`: 'window', 'disc', 'arch' or 'plain' when a shot asks for one.
 */
export const PLACES = ['window', 'disc', 'arch', 'plain'];
export function placesOf(list) { let last = ''; let n = 0; return list.map((s) => { if (!s.things) return (last = ''); let k = PLACES.includes(s.set) ? s.set : ''; while (!k) { const x = ['window', 'disc', 'window', 'arch'][n++ % 4]; if (x !== last) k = x; } return (last = k); }); }
const eyeOf = (c) => lin(c).map(Math.sqrt); const apart = (a, b) => Math.hypot(...eyeOf(a).map((v, j) => v - eyeOf(b)[j])); const vivid = (c) => { const x = eyeOf(c); return Math.max(...x) - Math.min(...x); };
export function placeOf(P, kind) {
  const { studio, body, wallZ, S } = P; const wall = studio.wall; const dark = lum(wall) < 0.08; const word = P.big.length > 0; const forms = flat(P.things(S * 0.6)).map((f) => [f.rgb ? hex(f.rgb) : f.color || '#cccccc', Math.max(...whole(f))]); const most = Math.max(...forms.map((f) => f[1]), 0.01);
  /** The film's colours mixed into the wall, best first: far from the thing it stands behind, and still a colour (blue in a tan wall is a grey). */
  const least = Math.min(4.5, ratio(studio.ink, wall)); const read = (c) => { for (let i = 0; i < 12 && ratio(studio.ink, c) < least; i += 1) c = toward(c, lum(studio.ink) > lum(wall) ? '#000000' : '#ffffff', 0.12); return c; };   // a word reads on the shape as it does on the wall
  const tints = ROLES.map((r) => (tones[r] ? r : INKS[r])).map((r) => { const c = toward(wall, r, dark ? 0.13 : word ? 0.3 : 0.6); return { c: word ? read(c) : c, r, k: Math.min(0.5, ...forms.filter((f) => f[1] > most * 0.3).map((f) => apart(f[0], c))) + 1.3 * vivid(c) - (dark ? 1.2 * Math.max(0, lum(c) - 0.09) : 0) - (ratio(studio.ink, c) < 4.5 ? 1 : 0) }; }).sort((x, y) => y.k - x.k);
  const c = P.camera(S * 0.6); const k = clamp((wallZ - c.eye[2]) / Math.min(-0.2, body.mid[2] - c.eye[2]), 1, 4); const at = [0, 1].map((j) => c.eye[j] + (body.mid[j] - c.eye[j]) * k); const hw = (body.hi[0] - body.lo[0]) / 2; const hh = (body.hi[1] - body.lo[1]) / 2; const r = clamp(k * Math.max(hh * 1.25, hw * 0.95), 0.5, 3.2);
  const o = { wash: [[tints[0].r, dark ? 0.4 : 0.14], [tints[1].r, dark ? 0.22 : 0.08]] };
  if (kind === 'window') Object.assign(o, { pane: [1, r * 0.85, r * 1.05, r * 0.07], paneAt: [at[0] + r * 0.35, Math.max(at[1], r * 0.7), wallZ], paneIn: dark ? [2.1, 2.5, 3.2] : [1.14, 1.09, 0.98], paneOut: dark ? [0.75, 0.75, 0.8] : [0.66, 0.68, 0.73] });
  if (kind === 'disc' || kind === 'arch') Object.assign(o, { shape: kind === 'arch' ? [at[0], Math.max(0.2, at[1] + hh * k * 0.35), r * 0.85, 2] : [at[0], Math.max(at[1], r * 0.55), r, 1], shapeColor: tints[0].c });
  return o;
}
const ROLES = ['a', 'b', 'c', 'd']; const INKS = { a: '#e4573d', b: '#2f6db3', c: '#f1b434', d: '#3f8f5f' };
/** The light of what shines, when the shot gives no lamp of its own: from the middle of all of it, its colour, stronger when it is larger; less in a studio that is already bright. A word that shines lights nothing: only its halo is asked for. */
export function lampOf(forms, dark) {
  const lit = forms.filter((f) => f.glow > 0.4 && f.kind !== 'cut').map((f) => { const [a, b, c] = whole(f); const h = [...box(f).h].sort((x, y) => y - x); return { f, w: Math.min(3, f.glow) * (f.kind === 'ring' ? 12 * a * c : f.kind === 'ball' ? 3 * h[0] * h[1] : f.kind === 'figure' ? 1.5 * h[0] * h[1] : 4 * h[0] * h[1]) }; }); const sum = lit.reduce((s, x) => s + x.w, 0); if (sum < 0.01) return {};
  const mean = (of) => [0, 1, 2].map((j) => lit.reduce((s, x) => s + of(x.f)[j] * x.w, 0) / sum); const at = mean((f) => f.at); const c = mean((f) => f.rgb || lin(f.color || '#cccccc')); const most = Math.max(...c, 1e-3);
  return { lamp: [at[0], at[1] + 0.12, at[2] + 0.3, Math.min(dark ? 1.8 : 0.35, sum * (dark ? 0.8 : 0.2))], lampColor: hex(c.map((v) => v / most)) };
}
/** Specks of dust in the light, between the eye and the thing: they drift, and the nearest are the least sharp. */
function dust(g, P, c, t, focus, dark) {
  const W = g.canvas.width; const H = g.canvas.height; const h = (n) => { const x = Math.sin(n * 127.1 + P.S * 7.7) * 43758.5453; return x - Math.floor(x); }; g.save(); g.globalCompositeOperation = dark ? 'lighter' : 'source-over';
  for (let i = 0; i < 26; i += 1) {
    const far = focus * (0.35 + 0.6 * h(i)); const u = (h(i + 40) - 0.5) * WIDE * 1.2 + 0.03 * Math.sin(t * 0.5 + i) + 0.012 * t; const v = (h(i + 80) - 0.5) * 1.2 + 0.02 * Math.sin(t * 0.7 + i * 2) + 0.01 * t; const r = H * (0.0016 + 0.011 * Math.abs(1 - focus / far) * h(i + 120)); const a = (dark ? 0.34 : 0.5) * clamp(H * 0.0022 / r, 0.1, 1) * (0.6 + 0.4 * Math.sin(t * 1.3 + i * 5));
    const x = W / 2 + u * H; const y = H / 2 - v * H; const s = g.createRadialGradient(x, y, r * 0.5, x, y, r); const k = dark ? '200,214,255' : '255,250,238'; s.addColorStop(0, `rgba(${k},${a})`); s.addColorStop(1, `rgba(${k},0)`); g.fillStyle = s; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  g.restore();
}
/** Where a named thing is in the picture at t: its middle and half its width and height, 0, 0 the middle of the picture, 1 its height; null when it is not in it. */
export function where(P, t, key) {
  const c = P.camera(t); const at = flat(P.things(t)[key]).filter((f) => f.kind !== 'cut').map((f) => (f.kind === 'ball' ? { ...f, size: f.size.map((v) => v / 0.72) } : f)).flatMap(corners).map((p) => seen(c, p)); if (!at.length || at.some((p) => p[2] < 0.05)) return null;   // a ball's corners are drawn in: here they are its edges
  const [x0, x1, y0, y1] = [0, 1].flatMap((j) => { const v = at.map((p) => p[j]); return [Math.min(...v), Math.max(...v)]; }); return x1 < -WIDE / 2 || x0 > WIDE / 2 || y1 < -0.5 || y0 > 0.5 ? null : { x: (x0 + x1) / 2, y: -(y0 + y1) / 2, w: (x1 - x0) / 2, h: (y1 - y0) / 2 };
}
/** The marks of a shot at t, each on its thing: an arrow comes from the side with more room, the same to the end of the shot. */
const marksOf = (P) => [].concat(P.s.marks || []).filter(Boolean).map((m) => ({ as: 'arrow', color: 'a', ...m, at: clamp(Number(m.at ?? 0.3) || 0, 0, Math.max(0, P.S - 1)) }));
const marksAt = (P, t) => marksOf(P).map((m) => { const b = t >= m.at && where(P, t, m.on); return b && { ...m, ...b, age: t - m.at, side: (where(P, (m.at + P.S) / 2, m.on) || b).x > 0 ? -1 : 1 }; }).filter(Boolean);
/** A circle that draws itself round the thing in a second, or an arrow whose point stops short of it. */
function mark(g, m) {
  const H = g.canvas.height; const u = H * 0.02; const [x, y, w, h] = [m.x, m.y, m.w, m.h].map((v) => v * H); g.save(); g.translate(g.canvas.width / 2, H / 2); g.strokeStyle = g.fillStyle = hex(lin(m.color)); g.lineWidth = u; g.lineCap = 'round'; g.beginPath();
  if (m.as === 'circle') { g.arc(x, y, Math.max(w, h) * 1.12 + u, -Math.PI / 2, Math.PI * (2 * Math.min(1, m.age) - 0.5)); g.stroke(); } else {
    const room = (WIDE / 2 - 0.2) * H; const L = H * 0.2 * out(m.age, 0, 0.5); const head = Math.min(L, u * 2.6); g.translate(clamp(x + m.side * (w * 1.05 + u), -room, room), clamp(y - h * 0.55, -0.35 * H, 0.45 * H)); g.rotate(m.side > 0 ? -0.45 : Math.PI + 0.45);
    if (L > u) { g.moveTo(head, 0); g.lineTo(L, 0); g.stroke(); g.beginPath(); g.moveTo(0, 0); g.lineTo(head, head * 0.62); g.lineTo(head, -head * 0.62); g.fill(); }
  } g.restore();
}
/** The moment of the shot's own time that the film shows at t. */
const timeOf = (P, t) => P.from + t * (P.S - P.from) / P.S;
function picture(P, g, at_) {
  const { s, S, studio } = P; const t = timeOf(P, at_); const c = P.camera(t); const more = extra(moreOf(s, t)); const forms = flat(P.things(t)).map((f) => (f.print !== undefined && typeof f.print !== 'number' ? { ...f, print: printCell(f) } : f));
  for (const { w, f, up, rows, rise } of P.stand) { const at = w.at ?? 0.1; const p = spring(t, at, 0.75, 0.38); if (t < at) continue; const m = solidWord(w.say, rows); forms.push(rise ? { ...f, cell: m.cell, size: f.size.map((x) => x * Math.max(0.02, p)) } : { ...f, cell: m.cell, at: [f.at[0], f.at[1] - up * 1.15 * (1 - p), f.at[2]] }); }
  const b = P.big[0]; if (b && b.best) b.best.m.show(t - b.at); const near = P.body.mid; const focus = Math.max(0.2, Math.hypot(...near.map((x, j) => x - c.eye[j])) - (P.body.hi[2] - P.body.lo[2]) * 0.35); const k = b && b.wall && t > b.at ? 1 : 0; /** How far out of focus the wall is when the lens is wide open: a word that is to be read is never a blur. */ const soft = Math.abs(c.eye[2] - P.wallZ - focus) / Math.max(0.1, c.eye[2] - P.wallZ); const open = mix(BLUR[P.size], BLUR[P.to], both(t, 0, S)) * (b ? 0.55 : 1);
  P.set = P.set || placeOf(P, P.place); matter(g, { t, studio, forms, ...P.set, ...(P.set.shape ? { shape: [P.set.shape[0], P.set.shape[1], P.set.shape[2] * mix(0.93, 1.04, out(t, 0, S, 1.6)), P.set.shape[3]] } : {}), ...(P.set.paneAt ? { paneAt: [P.set.paneAt[0] + 0.05 * t, P.set.paneAt[1], P.set.paneAt[2]] } : {}), wall: b && b.wall ? { ...b.wall, ink: k } : { name: '', z: P.wallZ, high: 3, ink: 0 }, eye: c.eye, target: c.target, lens: c.lens, focus, open: b ? mix(open, Math.min(open, 0.1 / Math.max(soft, 0.05)), both(t, b.at - 0.3, b.at + 0.2)) : open, pool: [near[0], near[1], near[2] - 0.6, Math.max(3.2, Math.hypot(...P.body.hi.map((x, j) => x - P.body.lo[j])) * 1.5)], edge: 0.34, ...(more.lamp ? {} : lampOf(forms, lum(studio.floor) < 0.12)), ...more });
  dust(g, P, c, t, focus, lum(studio.wall) < 0.08);
  const W = g.canvas.width; const H = g.canvas.height; const unit = Math.min(W, H) / 1080; let y = H * (tall() ? 0.88 : 0.913);
  for (const w of [...P.captions].reverse()) { const at = w.at ?? 0.6; const q = out(t, at, at + 0.45); const fit = (rows) => Math.min(50 * unit, ...rows.map((x) => W * 0.86 / measure(x, 600).w)); let rows = [w.say]; if (fit(rows) < 44 * unit) rows = rowsOf(w.say, 2); const size = fit(rows); if (q) { g.save(); g.globalAlpha = q; g.fillStyle = studio.ink; rows.forEach((x, i) => line(g, x, W / 2, y - (rows.length - 1 - i) * size * 1.2 + 24 * unit * (1 - q), size, 600)); g.restore(); } y -= rows.length * size * 1.24; }
  for (const m of marksAt(P, t)) mark(g, m);
  if (s.over) { g.save(); s.over(g, t); g.restore(); }
}

const POSES = { person: ['stand', 'walk', 'wave', 'point', 'think', 'cheer', 'sit', 'type', 'hold'], hand: ['open', 'hold', 'point'] };
const FR = /^fr/i.test(document.documentElement.lang || navigator.language || '');
const s1 = (v) => v.toFixed(1).replace('.', FR ? ',' : '.');
const say = FR ? {
  see: (x, all) => `see: ${JSON.stringify(x)} ne nomme rien de things (${all.join(', ')}).`,
  wall: (w) => `le mur n'est pas dans l'image, « ${w} » ne peut donc pas se lire : from: 'front' ou 'low', un plan plus large, ou on: 'floor'.`,
  read: (w, r, must, cut, hid) => `« ${w} » se lit pendant ${s1(r)} s, il en faut ${s1(must)}${cut > 0.3 ? ` ; le bord de l'image le coupe pendant ${s1(cut)} s` : ''}${hid > 0.3 ? ` ; quelque chose le cache pendant ${s1(hid)} s` : ''}.`,
  line: (w, r, must) => `la ligne « ${w} » reste ${s1(r)} s, il en faut ${s1(must)}.`, many: (n) => `${n} textes à la fois : un seul le dit, deux au plus.`,
  mark: (m, all) => `marks : ${JSON.stringify(m)} ne va pas. on: une chose de things par son nom (${all.join(', ')}), as: 'arrow' ou 'circle'.`,
  lost: (on, v) => `la marque sur « ${on} » ne montre rien pendant ${s1(v)} s : la chose est cachée ou hors de l'image. see: '${on}', un from d'où on la voit, ou at: quand elle est là.`,
  dull: (w) => `« ${w} » ne brille pas, malgré son glow : seul un mot clair brille, au mur ou au sol, pas une ligne du bas. ground: 'night', ou sur on: 'floor' une color claire.`,
  number: (f, key, t) => `dans things, une forme ${f.kind} de « ${key} » a une place, une taille ou un angle qui n'est pas un nombre à ${s1(t)} s (at: [${f.at}], size: [${f.size}]). Un verbe donne un nombre pour t : spring(t, from, seconds, bounce).`,
  word: (f, key) => { const k = !(f.kind in KIND); return `dans things, « ${key} » a ${k ? `kind: '${f.kind}'` : `matter: '${f.matter}'`}, qui n'existe pas : ${Object.keys(k ? KIND : MATTER).filter((x) => x !== 'cut').join(', ')}.${k ? '' : ' Pour une lumière : glow: 2.'}`; },
  pose: (f, key) => `dans things, « ${key} » a pose: '${f.pose}', ${POSES[f.name] ? `qui n'existe pas : ${POSES[f.name].join(', ')}` : `qui ne fait rien à ${f.name} : seules une person et une hand ont une pose`}.`,
  forms: (n) => `${n} formes à la fois, avec les lettres : l'image en tient ${MAX}, les dernières n'y sont pas. Enlève ce qui ne se verrait pas.`,
  figs: (n) => `${n} figures différentes à la fois : l'image en tient ${FIGS}, les suivantes prennent le corps d'une autre. Donne à plusieurs les mêmes who, pose et couleurs, ou enlève-en.`, prints: (n) => `${n} print différents à la fois : l'image en tient ${PRINTS}, les suivants prennent la place d'un autre. Écris-en plusieurs sur une seule boîte, ou enlève-en.`,
  bare: (t) => `pendant ${s1(t)} s il n'y a rien dans l'image. Ce dont parle le plan est déjà là quand il commence, et reste jusqu'à sa fin.`,
  sunk: (key, v) => `« ${key} » a les pieds dans le sol pendant ${s1(v)} s : sa place en y est sous 0 (wind passe sous 0 avant de monter).`, tiny: ([key, v]) => `« ${key} », la plus grande chose nommée, ne fait que ${Math.round(v * 100)} % de la hauteur de l'image : see: '${key}', une taille plus proche, ou enlève ce qui oblige la caméra à reculer.`,
  shut: (key, by, z) => `« ${key} » est enfermé dans « ${by} » pendant tout le plan : personne ne le voit. Sors-le devant (z au-dessus de ${s1(z)}), ou donne à « ${by} » matter: 'glass'.`,
  same: 'il ressemble au plan d\'avant : même fond, même taille, même place dans l\'image. Changes-en deux sur trois.', leave: 'il n\'a pas de leave : la coupe qui le suit est morte.', mute: 'le dernier plan ne dit rien : un nom, une date, un lieu.',
} : {
  see: (x, all) => `see: ${JSON.stringify(x)} names nothing in things (${all.join(', ')}).`,
  wall: (w) => `the wall is not in the picture, so “${w}” can't be read: from: 'front' or 'low', a wider size, or on: 'floor'.`,
  read: (w, r, must, cut, hid) => `“${w}” can be read for ${s1(r)} s, it needs ${s1(must)} s${cut > 0.3 ? `; the edge of the picture cuts it for ${s1(cut)} s` : ''}${hid > 0.3 ? `; a thing hides it for ${s1(hid)} s` : ''}.`,
  line: (w, r, must) => `the line “${w}” stays ${s1(r)} s, it needs ${s1(must)} s.`, many: (n) => `${n} words at once: one says it, two at most.`,
  mark: (m, all) => `marks: ${JSON.stringify(m)} is not right. on: a thing of things by its name (${all.join(', ')}), as: 'arrow' or 'circle'.`,
  lost: (on, v) => `the mark on “${on}” shows nothing for ${s1(v)} s: the thing is hidden or out of the picture. see: '${on}', a from where it is seen, or at: when it is there.`,
  dull: (w) => `“${w}” does not shine, whatever its glow: only a light word does, on the wall or on the floor, not a caption. ground: 'night', or a light color on: 'floor'.`,
  number: (f, key, t) => `in things, a ${f.kind} of “${key}” has a place, a size or a turn that is not a number at ${s1(t)} s (at: [${f.at}], size: [${f.size}]). A verb gives one number for t: spring(t, from, seconds, bounce).`,
  word: (f, key) => { const k = !(f.kind in KIND); return `in things, “${key}” has ${k ? `kind: '${f.kind}'` : `matter: '${f.matter}'`}, which does not exist: ${Object.keys(k ? KIND : MATTER).filter((x) => x !== 'cut').join(', ')}.${k ? '' : ' For a light: glow: 2.'}`; },
  pose: (f, key) => `in things, “${key}” has pose: '${f.pose}', ${POSES[f.name] ? `which does not exist: ${POSES[f.name].join(', ')}` : `which does nothing to ${f.name}: only a person and a hand have a pose`}.`,
  forms: (n) => `${n} forms at once, letters included: the picture holds ${MAX}, the last ones are not in it. Take out what nobody would miss.`,
  figs: (n) => `${n} different figures at once: the picture holds ${FIGS}, the next ones take the body of another. Give several the same who, pose and colours, or take some out.`, prints: (n) => `${n} different prints at once: the picture holds ${PRINTS}, the next ones take the place of another. Write several of them on one box, or take some out.`,
  bare: (t) => `for ${s1(t)} s nothing is in the picture. What the shot is about is already there when it starts, and stays until its end.`,
  sunk: (key, v) => `“${key}” has its feet in the ground for ${s1(v)} s: its y is under 0 (wind goes under 0 before it rises).`, tiny: ([key, v]) => `“${key}”, the largest named thing, is only ${Math.round(v * 100)} % of the picture high: see: '${key}', a closer size, or take out what makes the camera stand back.`,
  shut: (key, by, z) => `“${key}” is shut inside “${by}” for the whole shot: nobody sees it. Bring it out in front (z above ${z.toFixed(1)}), or give “${by}” matter: 'glass'.`,
  same: 'it looks like the shot before it: the same ground, the same size, the same place in the picture. Change two of the three.', leave: 'it has no leave: the cut after it is dead.', mute: 'the last shot says nothing: a name, a date, a place.',
};

/**
 * The shots of a film, in order, ready for film(): each knows how the one before it leaves. A line that has no things is a shot somebody
 * else makes: it is given back as it is. o.width, o.height: the film's. o.hex: its style, asked for a colour by its role. o.own: a person's own background and ink.
 */
export function stage(list, o = {}) {
  WIDE = (Number(o.width) || 1920) / (Number(o.height) || 1080); mine = o.own || null; if (o.hex) for (const r of ['a', 'b', 'c', 'd', 'ink', 'white', 'ground']) tones[r] = o.hex(r); list = [...list]; const plans = [];
  const next = (i) => (list[i + 1] && list[i + 1].things ? list[i + 1] : null);
  const of = (i, seconds) => { if (seconds && list[i].seconds !== seconds) { list[i] = { ...list[i], seconds }; plans[i] = null; } if (!plans[i]) { plans[i] = plan(list[i], i, list); plans[i].place = places[i]; } return plans[i]; }; const places = placesOf(list);
  return list.map((s, i) => (!s.things ? s : { ...s, name: s.name || String(i + 1), enter: 'cut', draw: (g, t, x) => picture(of(i, x && x.seconds), g, t), heights: (t) => heights(of(i), timeOf(of(i), t)), marked: (t) => marksAt(of(i), timeOf(of(i), t)), wall: () => { const P = of(i); return P.big[0] && P.big[0].best && { ...P.big[0].best, z: P.wallZ }; }, check: (x) => faults(of(i, x && x.seconds), list[i], list[i - 1], next(i), i === list.length - 1) }));
}

/** The width and the height that points take of the picture: nothing for what is beside it, above it or behind the eye. */
function taken(c, points) {
  const at = points.map((p) => seen(c, p)).filter((p) => p[2] > 0.05); if (!at.length) return [0, 0]; const over = (j, most) => { const v = at.map((p) => p[j]); return Math.max(0, Math.min(most, Math.max(...v)) - Math.max(-most, Math.min(...v))); }; const w = over(0, WIDE / 2); const h = over(1, 0.5); return w && h ? [w, h] : [0, 0];
}

/** How much of the picture each named thing takes at the moment t, all its forms together: its height, or its width when it is long. */
function heights(P, t) {
  const c = P.camera(t); const r = P.things(t); const high = {};
  for (const [key, forms] of Array.isArray(r) ? [['things', r]] : Object.entries(r)) { const [w, h] = taken(c, flat(forms).filter((f) => f.kind !== 'cut').flatMap(corners)); high[key] = Math.max(h, w / WIDE * 0.7); } return high;
}

/** What a person would not see or read in a shot: worked out from the scene, without looking at the picture. One line a fault. */
function faults(P, s, before, after, last) {
  const out_ = []; const step = 0.1;
  const count = (w, points, from) => { let read = 0; const why = { cut: 0, hidden: 0 }; for (let t = from; t < P.S; t += step) { const c = P.camera(t); const f = flat(P.things(t)); let off = 0; let hid = 0; for (const p of points) { const [x, y, z] = seen(c, p); if (z < 0.05 || Math.abs(x) > WIDE / 2 || Math.abs(y) > 0.5) off += 1; else if (f.some((k) => veil(k, c.eye)(p))) hid += 1; } if (off / points.length > 0.06) why.cut += step; else if (hid / points.length > 0.12) why.hidden += step; else read += step; } const must = need(w.say); if (read < must - step || why.cut > (last ? 0 : 0.35) + 0.45 || why.hidden > 0.6) out_.push(say.read(w.say, read, must, why.cut, why.hidden)); };
  const grid = (x, y, z, w, h) => Array.from({ length: 20 }, (_, k) => [x + w * ((k % 10 + 0.5) / 10 - 0.5), y + h * (k < 10 ? -0.25 : 0.25), z]);
  for (const t of [0.05, 0.35, 0.6, 0.85]) { const r = P.things(t * P.S); for (const [key, forms] of Array.isArray(r) ? [['things', r]] : Object.entries(r)) for (const f of flat(forms)) if (!(f.kind in KIND) || (f.matter && !(f.matter in MATTER))) return [say.word(f, key)]; else if (![...f.at, ...f.size, ...(f.turn || f.q || [0])].every(Number.isFinite)) return [say.number(f, key, t * P.S)]; else if (f.pose && f.name && !POSES[f.name]?.includes(f.pose)) out_.push(say.pose(f, key)); }
  for (const b of P.big) { if (b.fault) { out_.push(b.fault); continue; } const { cx, cy, wide, high, m } = b.best; count(b.w, m.lines.flatMap((y) => Array.from({ length: 10 }, (_, k) => [cx + wide * ((k + 0.5) / 10 - 0.5), cy + high * (0.5 - y), P.wallZ])), b.at + 0.2); }
  for (const { w, f, up: high } of P.stand) count(w, grid(f.at[0], f.at[1], f.at[2] + f.size[2], f.size[0] * 2, high), (w.at ?? 0.1) + 0.3);
  for (const w of P.captions) { const read = P.S - (w.at ?? 0.6) - 0.3; if (read < need(w.say) - 0.05) out_.push(say.line(w.say, read, need(w.say))); }
  for (const m of marksOf(P)) {
    const all = P.things(P.S / 2); if (!['arrow', 'circle'].includes(m.as) || !Array.from({ length: 20 }, (_, i) => P.things(P.S * i / 20)).some((r) => flat(r[m.on]).length)) { out_.push(say.mark({ on: m.on, as: m.as }, Array.isArray(all) ? ['things: { name: [ … ] }'] : Object.keys(all))); continue; }
    let lost = 0; for (let t = m.at + 0.05; t < P.S; t += step) { const b = where(P, t, m.on); const r = P.things(t); const mid = b && inside(flat(r[m.on]).flatMap(corners)).mid; if (!b || Math.abs(b.x) > WIDE / 2 || Math.abs(b.y) > 0.5 || Object.entries(r).some(([key, x]) => key !== m.on && flat(x).some((f) => !f.clear && !MATTER[f.matter]?.clear && veil(f, P.camera(t).eye)(mid)))) lost += step; } if (lost > 0.45) out_.push(say.lost(m.on, lost));
  }
  const most = Math.max(...[0.05, 0.35, 0.6, 0.85].map((p) => flat(P.things(p * P.S)).length)) + P.stand.length; if (most > MAX) out_.push(say.forms(most));
  const unlike = (of) => Math.max(...[0.05, 0.35, 0.6, 0.85].map((p) => new Set(flat(P.things(p * P.S)).map(of).filter(Boolean)).size)); const figs = unlike((f) => f.fig); if (figs > FIGS) out_.push(say.figs(figs)); const prints = unlike((f) => f.kind === 'box' && f.print !== undefined && typeof f.print !== 'number' && printKey(f)); if (prints > PRINTS) out_.push(say.prints(prints));
  for (const w of P.words) if (shine(w) && (w.on === 'caption' || lin(P.stand.find((x) => x.w === w)?.f.color || P.studio.ink).reduce((a, v) => a + v) < 0.3)) out_.push(say.dull(w.say));   // the light of a dark letter is a dark light
  const many = P.words.filter((w) => w.on !== 'caption').length; if (many > 2) out_.push(say.many(many));
  let bare = 0; for (let t = Math.max(0.2, P.from); t < P.S - 0.3; t += step) { const c = P.camera(t); const r = P.things(t); const there = [...(Array.isArray(r) ? [r] : Object.values(r)).map(flat), ...P.stand.filter((x) => t > (x.w.at ?? 0.1) + 0.15).map((x) => [x.f])].some((all) => Math.max(...taken(c, all.flatMap(corners))) > 0.045); if (!there) bare += step; }
  if (bare > 0.45) out_.push(say.bare(bare));
  const sunk = {}; let group_ = 0; const tall_ = {}; const kept = {}; for (let t = 0.1; t < P.S - 0.1; t += step) { const r = P.things(t); for (const [key, forms] of Array.isArray(r) ? [['things', r]] : Object.entries(r)) { const all = flat(forms).filter((f) => f.kind !== 'cut'); for (const f of all) if (f.kind === 'figure' && f.name === 'person') { const foot = f.at[1] - f.size[1]; if (foot < -0.06 * f.size[1] * 2 && foot > -1.4 * f.size[1]) { sunk[key] = (sunk[key] || 0) + step; break; } } }
    if (!Array.isArray(r) && !flat(r).some((f) => f.kind === 'cut')) { const by = Object.entries(r).flatMap(([key, forms]) => flat(forms).map((f) => ({ key, f }))); for (const key of Object.keys(r)) { const own = by.filter((x) => x.key === key); if (!own.length || kept[key] === false) continue; const round = own.map((x) => by.find((y) => y.key !== key && shut(x.f, y.f))); kept[key] = round.every(Boolean) && round[0]; } }
    for (const [key, v] of Object.entries(heights(P, t))) tall_[key] = Math.max(tall_[key] || 0, v); const [w, h] = taken(P.camera(t), flat(r).filter((f) => f.kind !== 'cut').flatMap(corners)); group_ = Math.max(group_, h, w / WIDE * 0.7); }
  for (const [key, v] of Object.entries(sunk)) if (v > 0.15) out_.push(say.sunk(key, v)); for (const [key, v] of Object.entries(kept)) if (v) out_.push(say.shut(key, v.key, inside(corners(v.f)).hi[2])); const all = Object.entries(tall_); if (all.length && group_ < 0.42 && Math.max(...all.map((x) => x[1])) < 0.28) out_.push(say.tiny(all.sort((a, b) => b[1] - a[1])[0]));
  if (before && before.things && before.ground === s.ground && (before.size || 'medium') === (s.size || 'medium') && (before.to || before.size || 'medium') === (s.to || s.size || 'medium') && (before.side || 'center') === (s.side || 'center') && (before.from || '') === (s.from || '')) out_.push(say.same);
  if (after && !s.leave) out_.push(say.leave); if (last && !P.words.length) out_.push(say.mute);
  return [...new Set(out_)];
}

/** The same part several times round a middle, like blades, petals, spokes or numbers on a dial. The part is described pointing up from the middle, which is 0, 0, 0; `turn` degrees turns them all. */
export function around(n, part, { at = [0, 0, 0], turn = 0, axis = 'z' } = {}) { const a = { x: 0, y: 1, z: 2 }[axis]; const list = [].concat(part); return Array.from({ length: n }, (_, i) => { const r = Array.isArray(turn) ? [...turn] : [0, 0, 0]; r[a] = (Array.isArray(turn) ? turn[a] : turn) + 360 * i / n; return group(list, { at, turn: r }); }).flat(); }
