// @ts-nocheck — a renderer: its numbers are a shader's.
// lol-matter.mjs — matter, light and movement for a film (FILM_CRAFT_PLAN). A picture is a list of forms, balls, boxes, tubes, letters,
// drawn by one shader that follows each ray of light: melted forms, chrome that reflects them, glass that bends what is behind it, soft
// shadows, then the lens (what is out of focus, what shines). Everything is a function of the moment asked for, in any order.
// The films of LOL Motion do not call it: they say what is there, and lol-stage.mjs places the camera, the words and the light.
import { figure, relief, topOf, CELL } from './lol-figures.mjs';
import { refusal } from './lol-shapes.mjs';
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, p) => a + (b - a) * p;

// ---------------------------------------------------------------- movement: the twelve principles as verbs
/** How far from `from` to `to`, 0 to 1. An end that comes before its start would run backwards: it is how long it lasts, as in `spring`. */
const way = (t, from, to) => clamp((t - from) / (to > from ? to - from : Math.max(to, 0.001)));
/** 0 before `from`, 1 after `to`; fast then slow, as a thing pushed once. */
export const out = (t, from, to, n = 3) => 1 - (1 - way(t, from, to)) ** n;
export const into = (t, from, to, n = 3) => way(t, from, to) ** n;
export const both = (t, from, to, n = 3) => { const p = way(t, from, to); return p < 0.5 ? 0.5 * (2 * p) ** n : 1 - 0.5 * (2 - 2 * p) ** n; };
/** Goes to 1 and past it, then settles: what is soft or loose. `bounce` 0 to 0.9, `seconds` until it is still. */
export function spring(t, from, seconds = 0.8, bounce = 0.35) {
  const x = t - from; if (x <= 0) return 0; const z = 1 - bounce; const w = 5.2 / (seconds * Math.max(z, 0.12)); const d = w * Math.sqrt(Math.max(1e-4, 1 - z * z));
  return z >= 0.999 ? 1 - Math.exp(-w * x) * (1 + w * x) : 1 - Math.exp(-z * w * x) * (Math.cos(d * x) + (z * w / d) * Math.sin(d * x));
}
/** A step back before the jump: 0, then below 0, then 1. */
export function wind(t, from, to, back = 0.18, share = 0.4) { if (to <= from) to += from; const m = from + (to - from) * share; return t < m ? -back * both(t, from, m, 2) : mix(-back, 1, out(t, m, to, 3)); }
/** A thing let go at `from`, `height` above the ground: its height, and how flat (under 1) or long (over 1) it is. `rest`: how much of its speed it keeps. */
export function fall(t, from, height, { g = 22, rest = 0.42, soft = 0.4 } = {}) {
  let x = t - from; if (x <= 0) return { y: height, tall: 1, hit: 0, v: 0 };
  let v = 0; let h = height; let at = from; let first = 0; let n = 0; let last = -1;
  for (; n < 6; n += 1) {
    const T = n ? 2 * v / g : Math.sqrt(2 * h / g); if (x < T) break; x -= T; at += T; last = at; if (!first) first = at; v = (n ? v : g * T) * rest; if (v < 0.5) { v = 0; break; }
  }
  const y = n === 0 ? h - g * x * x / 2 : v ? Math.max(0, v * x - g * x * x / 2) : 0; const speed = n === 0 ? g * x : v ? v - g * x : 0;
  const since = last < 0 ? 9 : t - last; const force = last < 0 ? 0 : soft * (0.6 ** Math.max(0, n - 1));
  return { y, v: speed, hit: first, tall: 1 + Math.min(0.38, Math.abs(speed) * 0.03) * (n < 6 && y > 0.02 ? 1 : 0) - force * Math.exp(-since * 9) * Math.cos(since * 19) };
}
/** The volume stays: what loses in height gains in width. */
export const squash = (size, tall) => [size[0] / Math.sqrt(tall), size[1] * tall, size[2] / Math.sqrt(tall)];
/** A small life in what stands still: three slow waves that never meet. */
export const breathe = (t, seed = 0) => (Math.sin(t * 1.31 + seed * 4.1) + Math.sin(t * 0.83 + seed * 1.7) * 0.7 + Math.sin(t * 2.17 + seed * 2.9) * 0.3) / 2;

// ---------------------------------------------------------------- forms
/** The film's colours by their role (a, b, c, d, ink, white, ground), filled in by the stage. */
export const tones = {};
/** The moment of the shot being asked for: what lives by itself in a figure goes by it. */
export const clock = { t: 0 };
export const tone = (c) => tones[c] || c;
export const lin = (c) => { c = String(tone(c)); if (/^#[0-9a-f]{3}$/i.test(c)) c = c.replace(/[0-9a-f]/gi, '$&$&'); if (!/^#[0-9a-f]{6}$/i.test(c)) throw new Error(`color: '${c}' ? '#rrggbb', a, b, c, d, ink, white, ground.`); const n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); };
/** A size given short is completed: a ball by its radius, a tube, a disc or a cone by its radius and its half height. */
/** A form as it was meant: without a place it is at the middle, a single number of degrees turns it flat to us, a short size is completed. */
/** The figures that are lights: they throw no shadow. */ const SHINES = new Set(['sun', 'moon']);
/** How far a form melts: never more than two and a half times its own size, or five small beads become one big pear. */
export const melds = (f) => Math.min(f.meld || 0, 2.5 * Math.max(...whole(f)));
export const sound = (f) => { if (SHINES.has(f.name) && f.glow === undefined) f = { ...f, glow: 1 }; if (f.name === 'bulb' && f.on === undefined) f = { ...f, on: (f.glow || 0) > 0.4 ? 1 : 0 }; const at = [0, 1, 2].map((i) => (Array.isArray(f.at) ? f.at[i] : 0) ?? 0); const turn = typeof f.turn === 'number' ? [0, 0, f.turn] : f.turn; const T = turn ? { turn: [0, 1, 2].map((i) => turn[i] ?? 0) } : {}; if (f.kind === 'figure' && !f.fig) { const fig = figure({ ...f, at }, tones, clock.t); const b = (f.high ?? (f.size ? 2 * whole(f)[1] : 1)) / 2; const up = f.middle ? [0, 0, 0] : qrot(f.q || quat(T.turn || [0, 0, 0]), [0, b, 0]); return { ...f, ...T, fig, at: at.map((x, i) => x + up[i]), size: [b * fig.asp, b, b * Math.max(1, fig.asp) * CELL.PAD * topOf(fig, edt) * (f.thick ?? 1)] }; } return { ...f, at, ...T, size: whole(f) }; };
export const whole = (f) => { const [a, b, c] = [].concat(f.size ?? 0.3); return f.kind === 'ring' ? [a, 0, c ?? b ?? a * 0.08] : [a, b ?? a, c ?? a]; };
export const KIND = { ball: 0, box: 1, tube: 2, ring: 3, disc: 4, cut: 5, cone: 6, figure: 7 };
export const MATTER = {
  lacquer: { metal: 0, rough: 0.06 }, clay: { metal: 0, rough: 0.75 }, chrome: { metal: 1, rough: 0.03 }, brushed: { metal: 1, rough: 0.32 },
  glass: { metal: 0, rough: 0.02, clear: 1 }, paper: { metal: 0, rough: 0.95 }, rubber: { metal: 0, rough: 0.4 }, water: { metal: 0, rough: 0.03, clear: 0.5 },
};
export const quat = ([x = 0, y = 0, z = 0]) => { const r = Math.PI / 360; const [a, b, c, d, e, f] = [Math.cos(x * r), Math.sin(x * r), Math.cos(y * r), Math.sin(y * r), Math.cos(z * r), Math.sin(z * r)]; return [b * c * e - a * d * f, a * d * e + b * c * f, a * c * f - b * d * e, a * c * e + b * d * f]; };
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qrot = (q, v) => { const [x, y, z, w] = q; const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]; return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]; };
/** A thing made of forms, moved, turned and stretched as one. */
export function group(forms, { at = [0, 0, 0], turn = [0, 0, 0], tall = 1, size = 1 } = {}) {
  at = sound({ at }).at; const q = quat(typeof turn === 'number' ? [0, 0, turn] : turn); const w = size / Math.sqrt(tall); const h = size * tall;
  return [].concat(forms).flat(3).filter((f) => f && f.kind).map(sound).map((f) => { const p = qrot(q, [f.at[0] * w, f.at[1] * h, f.at[2] * w]); return { ...f, at: [p[0] + at[0], p[1] + at[1], p[2] + at[2]], q: qmul(q, f.q || quat(f.turn || [0, 0, 0])), size: [f.size[0] * w, f.size[1] * h, f.size[2] * w], round: (f.round || 0) * Math.min(w, h), corner: (f.corner || 0) * Math.min(w, h), meld: (f.meld || 0) * size }; });
}
/** One thing becomes another: form by form, each a little after the one before. Both in one list, melt([a, b], p), is the same said otherwise: it drew the two together from start to end, and said nothing. */
export function melt(a, b, p, { late = 0.35, meld = 0.35 } = {}) {
  if (typeof b === 'number' && Array.isArray(a) && a.length === 2) return melt(a[0], a[1], b, p);
  a = [].concat(a).flat(3).filter((f) => f && f.kind).map(sound); b = [].concat(b).flat(3).filter((f) => f && f.kind).map(sound); if (!a.length || !b.length) return a.length ? a : b;
  // A figure's outline does not bend into another: what was there gathers into one place, and the new thing grows out of it.
  if ([...a, ...b].some((f) => f.kind === 'figure')) {
    p = clamp(p); if (p <= 0) return a; if (p >= 1) return b; const mid = (l) => [0, 1, 2].map((j) => { const v = l.map((f) => f.at[j]); return (Math.min(...v) + Math.max(...v)) / 2; }); const A = mid(a); const B = mid(b); const at = A.map((v, j) => mix(v, B[j], both(p, 0, 0.8)));
    const put = (l, from, s) => (s < 0.03 ? [] : l.map((f) => ({ ...f, at: f.at.map((v, j) => at[j] + (v - from[j]) * s), size: f.size.map((v) => v * s), round: (f.round || 0) * s, corner: (f.corner || 0) * s, meld: (f.meld || 0) * s }))); const q = clamp((p - 0.4) / 0.6);
    return [...put(a, A, 1 - into(p, 0, 0.62, 2)), ...put(b, B, q ? out(q, 0, 1) + 0.16 * Math.sin(Math.PI * q) * q : 0)];
  }
  const n = Math.max(a.length, b.length);
  return Array.from({ length: n }, (_, i) => {
    const x = a[i % a.length]; const y = b[i % b.length]; const d = n > 1 ? late * i / (n - 1) : 0; const e = clamp((p - d) / (1 - late)); const k = e * e * (3 - 2 * e);
    const l = (u, v, h = k) => u.map((c, j) => mix(c, v[j], h)); const dye = clamp((k - 0.4) / 0.2);   /* the colour changes at once, in the middle: two colours half mixed are a grey lump */ const qa = x.q || quat(x.turn || []); let qb = y.q || quat(y.turn || []); if (qa.reduce((s, c, j) => s + c * qb[j], 0) < 0) qb = qb.map((c) => -c); const q = l(qa, qb); const m = Math.hypot(...q);
    const A = { ...MATTER.lacquer, ...x }; const B = { ...MATTER.lacquer, ...y };
    return { ...(k > 0.5 ? y : x), kind: k > 0.5 ? y.kind : x.kind, at: l(x.at, y.at), size: l(x.size, y.size), round: mix(A.round || 0, B.round || 0, k), corner: k > 0.5 ? mix((y.corner || 0) * 0.2, y.corner || 0, (k - 0.5) * 2) : x.corner || 0, q: q.map((c) => c / m), rgb: l(x.rgb || lin(x.color || '#cccccc'), y.rgb || lin(y.color || '#cccccc'), dye), metal: mix(A.metal, B.metal, k), rough: mix(A.rough, B.rough, k), glow: mix(A.glow || 0, B.glow || 0, k), clear: mix(A.clear || 0, B.clear || 0, k), meld: mix(A.meld || 0, B.meld || 0, k) + meld * Math.sin(Math.PI * clamp(p)) };
  });
}

// ---------------------------------------------------------------- letters and drawings as solid forms: the distance to their outline
export function edt(f, n, m) {
  const long = Math.max(n, m); const l = new Float32Array(long); const v = new Int32Array(long); const z = new Float32Array(long + 1);
  const pass = (at, step, len) => { let k = -1; let any = false; for (let q = 0; q < len; q += 1) { l[q] = f[at + q * step]; if (l[q]) any = true; } if (!any) return;
    for (let q = 0; q < len; q += 1) { const a = l[q]; if (a >= 1e20) continue; let s = -1e20; while (k >= 0) { const p = v[k]; s = ((a + q * q) - (l[p] + p * p)) / (2 * q - 2 * p); if (s > z[k]) break; k -= 1; } if (k < 0) s = -1e20; k += 1; v[k] = q; z[k] = s; } if (k < 0) return;
    const last = k; k = 0; for (let q = 0; q < len; q += 1) { while (k < last && z[k + 1] < q) k += 1; const p = v[k]; f[at + q * step] = (q - p) ** 2 + l[p]; } };
  for (let x = 0; x < n; x += 1) pass(x, n, m); for (let y = 0; y < m; y += 1) pass(y * n, 1, n);
  return f;
}
const CW = 1024; const CH = 256;   // a cell of the letters' picture; four of them
const CUTS = new Float32Array(CW * CH * 8).fill(1); let cutsNew = true; const cells = [];
/** Letters, or any drawing, cut out: `cell` for a form of kind 'cut'. `paint(g, w, h)` draws in white. Gives half its width when it is 1 high. */
export function cut(cell, paint) {
  const k = 2; const c = document.createElement('canvas'); c.width = CW * k; c.height = CH * k; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.scale(k, k); paint(g, CW, CH);
  const a = g.getImageData(0, 0, CW * k, CH * k).data; const N = CW * k * CH * k; const i = new Float32Array(N); const o = new Float32Array(N);
  for (let j = 0; j < N; j += 1) { const v = a[j * 4 + 3] / 255; const e = 0.5 - v; i[j] = v >= 1 ? 0 : v <= 0 ? 1e20 : Math.max(0, e) ** 2; o[j] = v <= 0 ? 0 : v >= 1 ? 1e20 : Math.max(0, -e) ** 2; }
  edt(i, CW * k, CH * k); edt(o, CW * k, CH * k);
  for (let y = 0; y < CH; y += 1) for (let x = 0; x < CW; x += 1) { let s = 0; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const j = (y * k + v) * CW * k + x * k + u; s += Math.sqrt(i[j]) - Math.sqrt(o[j]); } CUTS[(cell * CH + y) * CW + x] = s / 4 / k / CH * 2; }
  cutsNew = true;
}
/** Six printed pictures, for a form's `print`, a canvas each: one that moves is sent to the card alone. */
const PR = 1024; const prints = []; const printsNew = new Set();
export function print(cell, paint, wide = 1, high = 1) { const w = Math.round(PR * Math.min(1, wide / high)); const h = Math.round(PR * Math.min(1, high / wide)); const c = prints[cell] || (prints[cell] = document.createElement('canvas')); c.width = c.height = PR; const g = c.getContext('2d'); g.scale(PR / w, PR / h); paint(g, w, h); printsNew.add(cell); }
/** What is written or drawn on the wall behind, in white on nothing. */
const walls = {};
export function wall(name, paint) { const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#fff'; paint(g, 2048, 1024); walls[name] = { c, g, tex: null }; }
/** Paints a wall again: a word whose letters are still coming. */
export function rewall(name, paint) { const w = walls[name]; w.g.clearRect(0, 0, 2048, 1024); paint(w.g, 2048, 1024); w.old = true; }

// ---------------------------------------------------------------- the picture
/** The most forms one picture holds, letters included. */
export const MAX = 22; const V = 6;
const VS = '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}';
const FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
out vec4 O;
uniform vec4 F[${MAX * V}]; uniform int N; uniform float RAD[${MAX}]; uniform float DIM[${MAX}]; uniform int LIT, CUTS, CLR; uniform float soft; uniform vec4 bound; uniform vec2 res; uniform vec2 jit; uniform int aa;
uniform vec3 eye, right, up, ahead; uniform float lens;
uniform sampler2D cuts, prints, wallT, figs, figC;
uniform vec3 floorC, wallC, inkC; uniform float wallZ, mirror, wallH, wallY, wallX, ink, shine; uniform vec4 pool, pane, big, wash0, wash1; uniform vec3 paneAt, paneIn, paneOut, bigC; uniform vec3 ambient; uniform vec4 wave; uniform vec4 ripple; bool said=true;
uniform vec4 LD[4]; uniform vec4 LU[4]; uniform vec4 LC[4]; uniform vec3 sky0, sky1; uniform vec3 key; uniform float keyI; uniform vec3 keyC; uniform float hard;
uniform vec4 lamp; uniform vec3 lampC; uniform float lift; uniform vec3 face;
vec3 ri(vec4 q, vec3 v){ return v + 2.0*cross(-q.xyz, cross(-q.xyz, v) + q.w*v); }
float bx(vec3 p, vec3 b, float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float form(int i, vec3 p){
  vec4 a=F[i*${V}], b=F[i*${V}+1], q=F[i*${V}+2], e=F[i*${V}+5]; vec3 l=ri(q,p-a.xyz); int k=int(a.w+.5);
  if(k==0){ float k0=length(l/b.xyz), k1=length(l/(b.xyz*b.xyz)); return k0<.001?-min(b.x,min(b.y,b.z)):k0*(k0-1.)/k1; }
  if(k==1&&e.z>0.){ vec2 q2=abs(l.xy)-b.xy+e.z; if(e.y!=0.){ l.z-=e.y*l.x*l.x; } float d2=length(max(q2,0.))+min(max(q2.x,q2.y),0.)-e.z; vec2 w=vec2(d2,abs(l.z)-b.z)+b.w; return (min(max(w.x,w.y),0.)+length(max(w,0.))-b.w)*(e.y!=0.?.8:1.); }
  if(k==1){ if(e.y!=0.){ float u=(b.y-l.y); l.z-=e.y*u*u; return bx(l,b.xyz,b.w)*.8; } return bx(l,b.xyz,b.w); }
  if(k==2){ l.y-=clamp(l.y,-b.y,b.y); return length(l)-b.x; }
  if(k==3){ vec2 w=vec2(length(l.xy)-b.x,l.z); return length(w)-b.z; }
  if(k==4){ vec2 d=abs(vec2(length(l.xz),l.y))-vec2(b.x,b.y)+b.w; return min(max(d.x,d.y),0.)+length(max(d,0.))-b.w; }
  if(k==6){ float h=b.y; vec2 w=vec2(length(l.xz),l.y); vec2 k1=vec2(b.z,h), k2=vec2(b.z-b.x,2.*h); vec2 ca=vec2(w.x-min(w.x,(w.y<0.)?b.x:b.z),abs(w.y)-h); vec2 cb=w-k1+k2*clamp(dot(k1-w,k2)/dot(k2,k2),0.,1.); float s=(cb.x<0.&&ca.y<0.)?-1.:1.; return s*sqrt(min(dot(ca,ca),dot(cb,cb)))-b.w; }
  // a figure: b its half width, half height and half depth; e.x its cell, e.z its width over its height as it was drawn
  if(k==7){ vec2 C=b.xy*1.08*max(vec2(1.),vec2(1./e.z,e.z)); vec2 uv=vec2(l.x,-l.y)/(2.*C)+.5; vec2 cl=clamp(uv,.004,.996); int c=int(F[i*${V}+5].x+.5); vec4 T=textureLod(figs,(cl+vec2(float(c%4),float(c/4)))*vec2(.25,.5),0.); float u=min(C.x,C.y); float d2=T.r*u; float o=length((uv-cl)*2.*C); if(o>0.) d2=length(vec2(max(d2,0.),o)); float z=abs(l.z); vec2 w=vec2(d2,max((z-T.g*b.z)/sqrt(1.+T.b*T.b),z-b.z)); float d=(min(max(w.x,w.y),0.)+length(max(w,0.)))*.85;
    // what is turned on a lathe: the distance to its outline, taken at the distance to its axis
    if(e.w<5.){ float a=e.w*b.x; uv=vec2(a+length(vec2(l.x-a,l.z)),-l.y)/(2.*C)+.5; cl=clamp(uv,.026,.974);   /* the blurred edge of the cell is not read */ float r=textureLod(figs,(cl+vec2(float(c%4),float(c/4)))*vec2(.25,.5),0.).a*u; o=length((uv-cl)*2.*C); d=min(d,(o>0.?length(vec2(max(r,0.),o)):r)*.95); } return d; }
  // letters: b.y half their height, b.z half their depth; e.z where one of them gives way under a weight, e.w how much
  float s=b.y; vec3 m=l/s; if(e.w!=0.){ float g=exp(-pow((m.x-e.z)/.34,2.)); float t=1.-e.w*g; m.y=(m.y+.72)/t-.72; m.x=e.z+(m.x-e.z)*mix(1.,sqrt(max(t,.2)),g); }
  vec2 uv=vec2(m.x/8.+.5,.5-m.y*.5); vec2 cl=clamp(uv,vec2(.004,.02),vec2(.996,.98)); float d2=texture(cuts,vec2(cl.x,(e.z*0.+cl.y+F[i*${V}+5].x)*.125)).r+length((uv-cl)*vec2(8.,2.));
  vec2 w=vec2(d2*s, abs(l.z)-b.z)+b.w; return (min(max(w.x,w.y),0.)+length(max(w,0.))-b.w)*.8;
}
float sm(float a,float b,float k){ if(k<=0.) return min(a,b); float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*h*k*(1./6.); }
// Which forms a ray, a cone round it, or the neighbourhood of a point can meet: a bit each. Each step measures those alone: half the time for the heaviest pictures (2026-12-31).
// What a ray does not meet: a shadow goes past what shines, and a thing does not mirror the letters that stand before it.
int on=-1; int skip=0; float shy=0.;
void along(vec3 o,vec3 d,float cone){ on=0; for(int i=0;i<N;i++){ if((skip>>i&1)==1) continue; vec3 a=F[i*${V}].xyz-o; float b=max(dot(a,d),0.); float r=RAD[i]+soft+.03+cone*(b+RAD[i]); a-=d*b; if(dot(a,a)<r*r) on|=1<<i; } }
void near(vec3 p,float far){ on=0; for(int i=0;i<N;i++){ if((skip>>i&1)==1) continue; vec3 a=F[i*${V}].xyz-p; float r=RAD[i]+soft+far; if(dot(a,a)<r*r) on|=1<<i; } }
float map(vec3 p){ float d=1e5; for(int i=0;i<N;i++) if((on>>i&1)==1) d=sm(d,form(i,p)+shy*DIM[i],F[i*${V}+4].w); return d; }
// (a loop, so that the card's program holds one copy of the distance and not four: it is built twice as fast)
vec3 nrm(vec3 p,float e){ vec3 s=vec3(0.); for(int i=min(N,0);i<4;i++){ vec3 k=.5773*(2.*vec3((((i+3)>>1)&1),((i>>1)&1),(i&1))-1.); s+=k*map(p+k*e); } return normalize(s); }
vec2 sph(vec3 ro,vec3 rd){ vec3 o=ro-bound.xyz; float b=dot(o,rd),c=dot(o,o)-bound.w*bound.w,h=b*b-c; if(h<0.) return vec2(-1.); h=sqrt(h); return vec2(max(-b-h,0.),-b+h); }
float march(vec3 ro,vec3 rd,int n,float px){ vec2 s=sph(ro,rd); if(s.y<=0.) return -1.; along(ro,rd,0.); if(on==0) return -1.; float t=s.x; for(int i=0;i<n;i++){ float d=map(ro+rd*t); if(d<px*t+.0004) return t; t+=d; if(t>s.y) return -1.; } return map(ro+rd*t)<.02?t:-1.; }
struct M { vec3 c; float metal, rough, glow, clear, core; };
M matter(vec3 p){ M m; vec3 c=vec3(0.); vec4 e=vec4(0.); float s=0., core=0.; for(int i=0;i<N;i++){ if((skip>>i&1)==1) continue; float d=max(form(i,p),0.); float k=clamp(F[i*${V}+4].w*.4,.004,.09); float w=exp(-d/k*6.); vec3 a=F[i*${V}+3].rgb; float pr=F[i*${V}+5].x; int kd=int(F[i*${V}].w+.5);
    if(kd==1&&pr>=0.){ vec4 A=F[i*${V}],B=F[i*${V}+1]; vec3 l=ri(F[i*${V}+2],p-A.xyz); if(l.z>-B.z*.5+F[i*${V}+5].y*(B.y-l.y)*(B.y-l.y)){ vec2 uv=clamp(vec2(l.x/B.x,-l.y/B.y)*.5+.5,.003,.997); int q=int(pr+.5); vec4 T=textureLod(prints,(uv+vec2(float(q%2),float(q/2)))/vec2(2.,3.),0.); a=pow(T.rgb,vec3(2.2)); } }
    if(kd==7&&F[i*${V}+5].y>0.){ vec3 l=ri(F[i*${V}+2],p-F[i*${V}].xyz); float as=F[i*${V}+5].z; vec2 C=F[i*${V}+1].xy*1.08*max(vec2(1.),vec2(1./as,as)); float ax=F[i*${V}+5].w; if(ax<5.){ ax*=F[i*${V}+1].x; float r=length(vec2(l.x-ax,l.z)); l.x=ax+(l.x-ax)*(.95+.05*abs(l.z)/max(r,1e-4)); }   /* seen from the side, its colour is taken a little inside its outline */ vec2 uv=clamp(vec2(l.x,-l.y)/(2.*C)+.5,.003,.997); int q=int(pr+.5); a=pow(textureLod(figC,(uv+vec2(float(q%4),float(q/4)))*vec2(.25,.5),0.).rgb,vec3(2.2)); }
    float mid_=1.; if(F[i*${V}+4].x>0.&&(kd==1||kd==4)){ vec3 v=max(1.-pow(abs(ri(F[i*${V}+2],p-F[i*${V}].xyz))/F[i*${V}+1].xyz,vec3(2.)),0.); if(kd==4){ vec3 l=ri(F[i*${V}+2],p-F[i*${V}].xyz); v.x=max(1.-dot(l.xz,l.xz)/(F[i*${V}+1].x*F[i*${V}+1].x),0.); mid_=min(v.x+v.y,1.); } else mid_=min(v.x*v.y+v.y*v.z+v.z*v.x,1.); }
    core+=mid_*w; c+=a*w; e+=vec4(F[i*${V}+3].w,F[i*${V}+4].xyz)*w; s+=w; } c/=s; e/=s; m.core=core/s; m.c=c; m.metal=e.x; m.rough=e.y; m.glow=e.z*mix(1.,smoothstep(.02,.2,dot(c,vec3(.4))),step(.5,e.z)); m.clear=e.w; return m; }
vec3 env(vec3 d,float r){ vec3 c=mix(sky0,sky1,smoothstep(-.35-r,.6+r,d.y))+face*pow(max(d.z,0.),1.5)*(.3+.7*smoothstep(-.5,.7,d.y+.35*d.x)); for(int i=0;i<4;i++){ if(LC[i].w<=0.) continue; vec3 z=LD[i].xyz; float a=dot(d,z); if(a<=0.02) continue; vec3 u=LU[i].xyz; vec3 v=cross(z,u); vec2 q=vec2(dot(d,v),dot(d,u))/a; vec2 h=vec2(LD[i].w,LU[i].w); float s=.03+r*1.1; vec2 g=smoothstep(h+s,h-s,abs(q)); float f=1.-.45*clamp(dot(q/h,q/h)*.5,0.,1.); c+=LC[i].rgb*LC[i].w*g.x*g.y*f/(1.+r*r*3.); } return c; }
// (a clear thing keeps a third of the light: where it stands in the way, the shadow is measured again without it)
float shade(vec3 p,vec3 l,float k){ vec2 s=sph(p,l); if(s.y<=0.) return 1.; int was=skip; float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453),all=1.; for(int w=0;w<2;w++){ skip=was|LIT|(w==0?0:CLR); along(p,l,1./k); skip=was; float r=1.; if(on!=0){ shy=1.; float t=max(s.x,.02)+.03*j; for(int i=0;i<40;i++){ float d=map(p+l*t); r=min(r,k*d/t); t+=clamp(d*(.5+.2*j),.02,.3); if(r<.005||t>s.y) break; } shy=0.; r=clamp(r,0.,1.); r=r*r*(3.-2.*r); } if(w==1) return mix(all,r,.62); if(CLR==0||r>.99) return r; all=r; } return all; }
float occ(vec3 p,vec3 n){ int was=skip; skip|=LIT|CLR; near(p,1.6); skip=was; if(on==0) return 1.; shy=1.; float a=0.,w=1.; for(int i=1;i<=5;i++){ float h=.05*float(i)*float(i)*.6+.02; a+=max(h-map(p+n*h),0.)*w; w*=.62; } shy=0.; return clamp(1.-1.5*a,0.,1.); }
// The light of a window, thrown along the main light: pane = on or not, half its width, half its height, how soft; what it does to the light inside it and beside it
vec3 panes(vec3 p){ if(pane.x<=0.) return vec3(1.); vec3 u=normalize(cross(vec3(0.,1.,0.),key)), v=cross(key,u), q=p-paneAt; vec2 a=vec2(dot(q,u),dot(q,v)); float s=pane.w, b=.045*pane.y; vec2 o=smoothstep(pane.yz+s,pane.yz-s,abs(a)); return mix(paneOut,paneIn,o.x*o.y*smoothstep(b-s*.5,b+s,abs(a.x))*smoothstep(b-s*.5,b+s,abs(abs(a.y)-pane.z*.34))); }
// A large shape on the wall, a thin panel in front of it: big = its middle, its half width, 1 a disc, 2 an arch that stands on the floor
vec3 panel(vec3 p,vec3 base){ if(big.w<=0.) return base; vec2 d=p.xy-big.xy, e=d-vec2(.05,-.06)*big.z; if(big.w>1.5){ d.y=max(d.y,0.); e.y=max(e.y,0.); } float r=length(d)-big.z, w=.012*big.z; base*=1.-.3*smoothstep(.13*big.z,-.02*big.z,length(e)-big.z)*step(0.,r); vec3 c=bigC*(1.+.22*smoothstep(.02*big.z,0.,-r)*clamp(dot(normalize(d+1e-4),vec2(-.55,.83)),0.,1.)); return mix(c,base,smoothstep(-w,w,r)); }
vec3 washes(vec3 p){ vec3 a=(p-vec3(pool.x-pool.w*1.15,.1,wallZ))/pool.w, b=(p-vec3(pool.x+pool.w*1.25,pool.w*.55,wallZ))/pool.w; return wash0.rgb*wash0.w*exp(-dot(a,a)*1.3)+wash1.rgb*wash1.w*exp(-dot(b,b)*1.1); }
vec3 ground(vec3 p,vec3 n,bool isWall,bool full){ vec3 base=isWall?wallC:floorC; float k=smoothstep(wallZ+2.2,wallZ,p.z), said_=0.; base=mix(floorC,wallC,isWall?1.:k); if(isWall) base=panel(p,base);
  if(isWall&&said){ vec2 uv=vec2((p.x-wallX)/(wallH*2.)+.5,1.-(p.y-wallY)/wallH); if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.) said_=texture(wallT,uv).a*ink; base=mix(base,inkC,said_); }
  float q=length((p-pool.xyz)*vec3(1.,.8,1.))/pool.w; vec3 li=ambient+keyC*keyI/(1.+q*q*q*q)*1.0; float w=1.; if(wave.w>0.){ float d=length(p.xy-wave.xy*vec2(1.,1.)-vec2(0.))+abs(p.z-wallZ)*.0; w=smoothstep(wave.z,wave.z-wave.w,length(vec2(p.x-wave.x,isWall?p.y+(-wallZ):-p.z))); } li*=w;
  float sh=1.,ao=1.; if(full){ sh=shade(p+n*.01,key,hard); vec2 b=vec2(length(p-bound.xyz)-bound.w,0.); ao=b.x<.6?mix(occ(p,n),1.,smoothstep(.15,.6,b.x)):1.; } vec3 c=base*(li*mix(vec3(1.),vec3(sh),.72)*ao)*mix(panes(p),vec3(1.),said_)+(base+.05)*washes(p)*(1.-said_)*ao*mix(1.,sh,.35)+inkC*said_*shine*.6; if(lamp.w>0.){ vec3 L=lamp.xyz-p; float d=length(L); c+=(base+.03)*lampC*lamp.w*max(dot(n,L/d),0.)/(1.+d*d)*(full?shade(p+n*.01,L/d,10.):1.); } return c; }
vec3 back(vec3 ro,vec3 rd,bool full,out float t){ float a=rd.y<-1e-4?-ro.y/rd.y:1e5; float b=rd.z<-1e-4?(wallZ-ro.z)/rd.z:1e5; t=min(a,b); if(t>200.) { return env(rd,.6); } vec3 p=ro+rd*t; bool w=b<a; vec3 n=w?vec3(0.,0.,1.):vec3(0.,1.,0.); return ground(p,n,w,full); }
vec3 surf(vec3 p,vec3 n,vec3 rd,M m,vec3 refl,bool full){ float nl=max(dot(n,key),0.); float sh=full?shade(p+n*.035,key,hard):1.; float ao=full?occ(p,n):.8; ao*=mix(.55,1.,smoothstep(0.,.5,p.y+.2*n.y));
  vec3 dif=m.c*(keyC*keyI*nl*sh*mix(vec3(1.),panes(p),.6)+ambient*lift*(.55+.45*n.y)*ao); for(int i=1;i<4;i++) dif+=m.c*LC[i].rgb*LC[i].w*LD[i].w*LU[i].w*pow(max(dot(n,LD[i].xyz)*.5+.5,0.),2.)*.35*ao; if(lamp.w>0.){ vec3 L=lamp.xyz-p; float d=length(L); dif+=m.c*lampC*lamp.w*max(dot(n,L/d)*.8+.2,0.)/(1.+d*d); }
  float f=pow(clamp(1.+dot(rd,n),0.,1.),5.); vec3 F0=mix(vec3(.055),m.c,m.metal); vec3 Fr=F0+(max(vec3(mix(.42,1.,m.metal)*(1.-m.rough)),F0)-F0)*f; dif/=1.+.5*m.glow*m.glow; vec3 c=dif*(1.-m.metal)*(1.-m.clear)+refl*Fr*mix(1.,ao,.6)*mix(mix(.12,1.,smoothstep(-.75,.05,n.y)),1.,m.metal)*(1.-m.rough*.75*(1.-m.metal)); if(m.glow<=0.) return c; float in_=sqrt(m.core)*pow(max(dot(n,-rd),0.),.6); return c+mix(m.c,pow(m.c,vec3(.55)),in_*in_*min(m.glow*.5,1.))*1.25*m.glow/(1.+.12*m.glow)*mix(.42,1.,in_); }
// One look: what the eye meets, then a short queue of rays that all share one copy of the code: 0 the reflection, 1 what stands in the
// glass, 2 what stands behind it. ponytail: a glass behind another glass is not seen.
vec4 look(vec2 px){ vec2 u=(px-.5*res)/res.y; vec3 rd=normalize(ahead*lens+right*u.x+up*u.y); vec3 ro=eye; float t=march(ro,rd,110,.0006); if(rd.y<-1e-4&&t>-ro.y/rd.y) t=-1.; if(rd.z<-1e-4&&t>(wallZ-ro.z)/rd.z) t=-1.;
  bool hit=t>0.; vec3 c=vec3(0.),p=vec3(0.),n=vec3(0.,1.,0.),o=vec3(0.),d=vec3(0.),rf=vec3(0.),g=vec3(0.),i=rd,q=vec3(0.),nn=n; float dist,rr=.12,fr=0.,s=.03,ti=1e5; bool seen=false; M m;
  if(hit){ dist=t; p=ro+rd*t; n=nrm(p,.0012+t*.0004); m=matter(p); rr=m.rough; o=p+n*.01; d=reflect(rd,n); }
  else { float tb; c=back(ro,rd,true,tb); dist=min(tb,60.); if(mirror<=0.||rd.y>=0.||tb>=60.) return vec4(c,dist); p=ro+rd*tb; if(p.y>=.001) return vec4(c,dist);
    if(ripple.w>0.){ vec2 v=p.xz-ripple.xy; float r=length(v); float w=sin((r-ripple.z)*26.)*exp(-pow((r-ripple.z)*2.6,2.))*ripple.w; n=normalize(n+vec3(v.x/r,0.,v.y/r)*w); } o=p+n*.004; d=reflect(rd,n); fr=mirror+(1.-mirror)*pow(1.-max(dot(-rd,n),0.),5.)*mirror*1.5; }
  for(int k=0;k<3;k++){
    if(k==0){ if(hit&&rr>.5){ rf=env(d,rr); continue; } skip=hit?CUTS:0; said=false; }
    else if(!hit||m.clear<=.01) break;
    else if(k==1){ i=refract(rd,n,1./1.45); o=p; d=i; skip=CLR; }
    else { along(p,i,0.); for(int j=0;j<40;j++){ float x=-map(p+i*s); if(x<.001||s>ti) break; s+=max(x,.004); } if(s>=ti){ seen=true; break; } q=p+i*s; nn=-nrm(q,.002); d=refract(i,nn,1.45); if(dot(d,d)<.01) d=reflect(i,nn); o=q+d*.02; skip=CLR; }
    float h=march(o,d,k==0?44:64,k==0?.004:.0015); if(k>0&&((d.y<-1e-4&&h>-o.y/d.y)||(d.z<-1e-4&&h>(wallZ-o.z)/d.z))) h=-1.; vec3 x=vec3(0.);
    if(h>0.){ vec3 a=o+d*h; vec3 b=nrm(a,.003); M w=matter(a); x=surf(a,b,d,w,env(reflect(d,b),k==0?max(w.rough,rr):w.rough),false); }
    else if(k==0){ float tb; vec3 e=env(d,rr); vec3 y=back(o,d,false,tb); x=!hit?y+e*.05:d.y<0.&&tb<60.?mix(y,e,smoothstep(2.,14.,tb)*.7):e+(tb<60.?y*.25:vec3(0.)); }
    skip=0; said=true; if(k==0) rf=x; else { g=x; if(h>0.){ if(k==1) ti=h; else seen=true; } } }
  if(!hit) return vec4(mix(c,rf,clamp(fr,0.,1.)),dist);
  c=surf(p,n,rd,m,rf,true); if(m.clear<=.01) return vec4(c,dist);
  vec3 thick=exp(-(min(s,ti)*1.1+1.8*smoothstep(1.,.5,m.clear))*(1.-m.c))*mix(vec3(1.),m.c/max(max(m.c.r,max(m.c.g,m.c.b)),.001),.62*smoothstep(.5,1.,m.clear));   // green glass is green, however thin
  if(!seen) for(int k=0;k<3;k++){ vec3 v=refract(i,nn,1.42+float(k)*.03); said=dot(v,v)>=.01; if(!said) v=reflect(i,nn); float tb; vec3 b=back(q+v*.02,v,false,tb); said=true; g[k]=mix(b,env(v,.05),v.z>0.?1.:.12)[k]; }
  return vec4(c+g*thick*m.clear*(1.-pow(clamp(1.+dot(rd,n),0.,1.),4.)),dist); }
void main(){ vec4 s=vec4(0.); for(int i=0;i<aa;i++){ vec2 j=aa==1?jit:fract(vec2(.5)+vec2(.7548777,.5698403)*float(i))-.5+jit; s+=look(gl_FragCoord.xy+j); } O=s/float(aa); }`;
const HEAD = '#version 300 es\nprecision highp float; precision highp sampler2D; out vec4 O; uniform vec2 res; uniform sampler2D a, b, c;\n';
const DOWN = `${HEAD}uniform float cutoff; void main(){ vec2 u=gl_FragCoord.xy/res; vec2 p=1./vec2(textureSize(a,0)); vec4 s=vec4(0.); for(int x=-1;x<=2;x++)for(int y=-1;y<=2;y++) s+=min(texture(a,u+(vec2(x,y)-.5)*p),vec4(24.)); s/=16.; float l=max(s.r,max(s.g,s.b)); O=vec4(s.rgb*smoothstep(cutoff,cutoff+.8,l),1.); }`;
const BLUR = `${HEAD}uniform vec2 dir; void main(){ vec2 u=gl_FragCoord.xy/res; vec4 s=vec4(0.); float w=0.; for(int i=-14;i<=14;i++){ float g=exp(-float(i*i)/72.); s+=texture(a,u+dir*float(i)/res)*g; w+=g; } O=s/w; }`;
const DOF = `${HEAD}uniform float focus, open; float coc(float d){ return clamp(abs(d-focus)/d*open,0.,1.)*.022; } void main(){ vec2 u=gl_FragCoord.xy/res; vec4 m=texture(a,u); float r=coc(m.a); vec3 s=m.rgb; float w=1.; float as=res.x/res.y; float R=r; for(int i=0;i<16;i++){ float an=float(i)*2.39996; vec2 o=vec2(cos(an),sin(an)*as)*sqrt((float(i)+.5)/16.)*.022; float k=coc(texture(a,u+o).a); if(k>=length(o/vec2(1.,as))*.8) R=max(R,k); } if(R<.0006){ O=m; return; } for(int i=1;i<56;i++){ float f=sqrt(float(i)/56.); float an=float(i)*2.39996; vec2 o=vec2(cos(an),sin(an)*as)*f; vec4 q=texture(a,u+o*R); float k=coc(q.a); if(q.a>m.a) k=min(k,max(r,.0004)*1.6); float rr=f*R; float g=smoothstep(rr*.85-.0006,rr*.85+.0006,k); s+=q.rgb*g*(1.+max(q.r,max(q.g,q.b))*.15); w+=g*(1.+max(q.r,max(q.g,q.b))*.15); } O=vec4(s/w,m.a); }`;
const FINISH = `${HEAD}uniform float bloom, edge, fringe, grain, seed, expo; uniform vec4 leak; uniform vec3 leakC; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031+seed); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 u=gl_FragCoord.xy/res; vec2 d=u-.5; float r=dot(d,d); vec2 o=d*r*fringe; vec3 s=vec3(texture(a,u+o).r,texture(a,u).g,texture(a,u-o).b); s+=(texture(b,u).rgb*.55+texture(c,u).rgb*.6)*bloom; if(leak.w>0.){ float l=length((u-leak.xy)*vec2(res.x/res.y,1.)); s+=leakC*leak.w*exp(-l*l/(leak.z*leak.z)); } s*=expo*(1.-edge*smoothstep(.08,.62,r));
 float m=max(s.r,max(s.g,s.b)); float k=m<.72?m:.72+.28*(1.-exp(-(m-.72)/.55)); s*=k/max(m,1e-4); s=mix(s,vec3(k),smoothstep(1.4,6.,m)*.75); s=mix(s*12.92,1.055*pow(max(s,0.),vec3(1./2.4))-.055,step(.0031308,s)); float g=(h(gl_FragCoord.xy)+h(gl_FragCoord.xy+17.3)-1.); s+=g*grain*(.35+.65*(1.-abs(k*2.-1.))); O=vec4(clamp(s,0.,1.),1.); }`;

/** How the picture is wanted, said by lol-motion.mjs: 'film' whole, 'draft' for the eye of the check, 'play' as large as this computer can keep up with. `ms`: what a million points cost it, measured. */
const pace = globalThis.lolPace = globalThis.lolPace || { want: 'film', ms: 0 };
const STEPS = [1, 0.75, 0.5, 0.35, 0.25];
const sizeFor = (W, H) => (pace.want === 'draft' ? 0.5 : pace.want === 'play' ? STEPS.find((k) => pace.ms * W * H * k * k / 1e6 < 30) || 0.25 : 1);

/** `ours`: a sentence of ours alone, which a chart may say too: it hides every other error, that would quote a cell of the table (lol-chart.mjs ▸ chartShot). */
const blind = () => Object.assign(new Error(/^fr/i.test(document.documentElement.lang || navigator.language || '') ? 'cette fenêtre ne sait pas dessiner la matière et la lumière (WebGL 2) : prends un autre style, puis refais ce plan.' : 'this window cannot draw matter and light (WebGL 2): take another style, then make this shot again.'), { ours: true });
let G = null;
function gpu() {
  if (G) return G; const c = document.createElement('canvas'); const refused = refusal(c); const gl = c.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }); if (!gl) throw refused() || blind();
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw blind();
  const make = (fs) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; return { p, at: (n) => (u[n] === undefined ? (u[n] = gl.getUniformLocation(p, n)) : u[n]) }; };
  c.addEventListener('webglcontextlost', () => { G = null; placed.length = 0; cutsNew = true; prints.forEach((_, k) => printsNew.add(k)); for (const w of Object.values(walls)) w.tex = null; });   // a card that was reset draws the next picture anew
  gl.bindVertexArray(gl.createVertexArray()); G = { c, gl, main: make(FS), down: make(DOWN), blur: make(BLUR), dof: make(DOF), end: make(FINISH), rt: {}, tex: {} };
  const tex = (unit) => { const x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, x); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return x; };
  G.tex.figs = tex(8); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, CELL.N * 4, CELL.N * 2, 0, gl.RGBA, gl.FLOAT, null); G.tex.figC = tex(9); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, CELL.PAINT * 4, CELL.PAINT * 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  G.newTex = tex; G.tex.cuts = tex(5); G.tex.prints = tex(6); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); G.tex.none = tex(7); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  return G;
}
/** The cell of each figure of this picture; eight at most, the one shown longest ago gives its place. */
const placed = [];
function cellOf(fig, busy) {
  let i = placed.findIndex((p) => p && p.fig === fig); if (i < 0) { i = placed.length < 8 ? placed.length : placed.map((p, j) => [busy.has(j) ? 1e18 : p.at, j]).sort((a, b) => a[0] - b[0])[0][1]; relief(fig, edt); const { gl } = G; const x = i % 4; const y = Math.floor(i / 4);
    gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, G.tex.figs); gl.texSubImage2D(gl.TEXTURE_2D, 0, x * CELL.N, y * CELL.N, CELL.N, CELL.N, gl.RGBA, gl.FLOAT, fig.data); gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, G.tex.figC); gl.texSubImage2D(gl.TEXTURE_2D, 0, x * CELL.PAINT, y * CELL.PAINT, gl.RGBA, gl.UNSIGNED_BYTE, fig.paint); }
  placed[i] = { fig, at: performance.now() }; busy.add(i); return i;
}
/** Is this point, taken from the middle of a figure, in its body? By the same relief as the picture. */
export function within(f, [x, y, z]) {
  const { data, asp, axis } = relief(f.fig, edt); const [w, h, d] = f.size; const { N, PAD } = CELL; const C = [w * PAD * Math.max(1, 1 / asp), h * PAD * Math.max(1, asp)];
  const at = (u) => { const i = Math.round((u / C[0] / 2 + 0.5) * N); const j = Math.round((0.5 - y / C[1] / 2) * N); return i < 0 || j < 0 || i >= N || j >= N ? -1 : (j * N + i) * 4; }; const a = at(x); if (a >= 0 && data[a] < 0 && Math.abs(z) < data[a + 1] * d) return true;
  const b = axis < 9 ? at(axis * w + Math.hypot(x - axis * w, z)) : -1; return b >= 0 && data[b + 3] < 0;
}
function target(name, w, h) { const { gl, rt } = G; let r = rt[name]; if (r && r.w === w && r.h === h) return r; if (r) { gl.deleteTexture(r.t); gl.deleteFramebuffer(r.f); } const t = G.newTex(4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); r = rt[name] = { t, f, w, h }; return r; }
export const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); }; export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** Studios: where the lights are. A light: [from where, half its width, half its height, colour, strength]. */
export const STUDIO = {
  night: { sky: ['#050608', '#14161d'], face: '#8791a6', lights: [[[-0.5, 0.9, 0.55], 0.5, 0.35, '#fff1dc', 5], [[1, 0.25, 0.1], 0.14, 1.1, '#7aa8ff', 3.2], [[-1, 0.1, -0.35], 0.1, 0.9, '#ff7a4a', 2.6], [[0.1, 0.2, -1], 1.2, 0.12, '#ffffff', 1.2]], ambient: '#1a1d26', lift: 5, key: 1.5, floor: '#2a2f3c', wall: '#1b1f2a', ink: '#f4efe6' },
  day: { sky: ['#6f6a64', '#cfcbc4'], lights: [[[-0.55, 0.85, 0.5], 0.55, 0.55, '#fffaf0', 5.5], [[1, 0.35, 0.25], 0.18, 0.9, '#dfe9ff', 3.4], [[-1, 0.1, 0.1], 0.35, 1, '#26221e', 0.0], [[0.2, 0.15, 1], 0.5, 0.06, '#ffffff', 2.4]], ambient: '#b4b1ac', key: 0.74, floor: '#f1ede5', wall: '#f1ede5', ink: '#16130f' },
};
/**
 * A picture of forms, with matter and light, on `g`. eye, target, lens (1 wide, 2.4 long), focus (metres), open (0 sharp to 1).
 */
export function matter(g, o) {
  const { gl, c } = gpu(); const W = g.canvas.width; const H = g.canvas.height; const first = !pace.ms && !o.scale; if (first) { pace.ms = 1; matter(g, { ...o, scale: 0.12 }); matter(g, { ...o, scale: 0.12 }); } const started = performance.now(); const scale = o.scale || sizeFor(W, H); const w = Math.round(W * scale); const h = Math.round(H * scale);
  const s = { ...STUDIO.day, ...(typeof o.studio === 'string' ? STUDIO[o.studio] : o.studio) }; const forms = o.forms || [];
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  if (cutsNew) { gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, G.tex.cuts); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, CW, CH * 8, 0, gl.RED, gl.FLOAT, CUTS); cutsNew = false; }
  if (printsNew.size) { gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, G.tex.prints); if (!G.sheet) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, PR * 2, PR * 3, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); G.sheet = true; } for (const k of printsNew) gl.texSubImage2D(gl.TEXTURE_2D, 0, (k % 2) * PR, Math.floor(k / 2) * PR, gl.RGBA, gl.UNSIGNED_BYTE, prints[k]); printsNew.clear(); }
  gl.activeTexture(gl.TEXTURE7); const wl = o.wall && walls[o.wall.name || o.wall]; if (wl && (!wl.tex || wl.old)) { if (wl.tex) gl.bindTexture(gl.TEXTURE_2D, wl.tex); else wl.tex = G.newTex(7); wl.old = false; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, wl.c); } gl.bindTexture(gl.TEXTURE_2D, wl ? wl.tex : G.tex.none);
  const P = G.main; gl.useProgram(P.p); const u = (n, ...v) => gl[`uniform${v.length}f`](P.at(n), ...v); const ui = (n, v) => gl.uniform1i(P.at(n), v);
  const RS = []; const DIM = []; let LIT = 0; let CUTM = 0; let CLR = 0; const reach = (m) => Math.max(...RS.map(([p, r]) => Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2]) + r)); const d = new Float32Array(MAX * V * 4); let lo = [1e9, 1e9, 1e9]; let hi = [-1e9, -1e9, -1e9]; const n = Math.min(MAX, forms.length); const busy = new Set();
  for (let i = 0; i < n; i += 1) {
    const f = { ...MATTER[forms[i].matter || (forms[i].name === 'person' ? 'clay' : 'lacquer')], ...forms[i] }; if (f.clear && f.glow > 1) f.clear *= clamp(2 - f.glow);   /* glass that shines is a lamp: it is seen through another glass */ const k = i * V * 4; const q = f.q || quat(f.turn || [0, 0, 0]); const rgb = f.rgb || lin(f.color || (f.clear && f.draw && f.draw[0] && f.draw[0][1]) || '#cccccc'); const sz = whole(f);
    d.set([...f.at, KIND[f.kind] ?? 0, ...sz, f.round || 0, ...q, ...rgb, f.metal || 0, f.rough ?? 0.1, f.glow || 0, f.clear || 0, melds(f), f.kind === 'figure' ? cellOf(f.fig, busy) : f.kind === 'cut' ? f.cell || 0 : f.print ?? -1, f.kind === 'figure' ? (f.metal || f.clear ? 0 : 1) : f.bend || 0, f.kind === 'figure' ? f.fig.asp : f.corner || (f.press ? f.press[0] : 0), f.kind === 'figure' ? f.fig.axis : f.press ? f.press[1] : 0], k);
    const R = f.kind === 'cut' ? Math.hypot(sz[1] * (f.half || 4), sz[1], sz[2]) : f.kind === 'ring' ? sz[0] + sz[2] : f.kind === 'tube' ? sz[0] + sz[1] : f.kind === 'ball' ? Math.max(...sz) : Math.hypot(sz[0], sz[1], sz[2]) + Math.abs(f.bend || 0) * 4 * sz[1] * sz[1];
    const lit = f.glow || 0; const thin = f.kind === 'ring' || f.kind === 'cut' || f.kind === 'figure' ? sz[2] : f.kind === 'tube' ? sz[0] : Math.min(...sz); if (lit >= 1) LIT |= 1 << i; DIM.push(clamp((lit - 0.1) / 0.9) * thin * 1.4); if (f.kind === 'cut') CUTM |= 1 << i; if (f.clear > 0.01) CLR |= 1 << i;
    RS.push([f.at, R]); lo = lo.map((x, j) => Math.min(x, f.at[j] - R)); hi = hi.map((x, j) => Math.max(x, f.at[j] + R));
  }
  gl.uniform4fv(P.at('F'), d); ui('N', n); if (n) { gl.uniform1fv(P.at('RAD'), RS.map((x) => x[1])); gl.uniform1fv(P.at('DIM'), DIM); } ui('LIT', LIT); ui('CUTS', CUTM); ui('CLR', CLR); u('soft', Math.max(0, ...forms.slice(0, n).map(melds))); const mid = n ? lo.map((x, j) => (x + hi[j]) / 2) : [0, -99, 0]; u('bound', ...mid, n ? reach(mid) + 0.05 : 0.01);
  const eye = o.eye; const ahead = norm(o.target.map((x, j) => x - eye[j])); const roll = (o.roll || 0) * Math.PI / 180; let right = norm(cross(ahead, [0, 1, 0])); let up = cross(right, ahead); [right, up] = [right.map((x, j) => x * Math.cos(roll) + up[j] * Math.sin(roll)), up.map((x, j) => x * Math.cos(roll) - right[j] * Math.sin(roll))];
  u('eye', ...eye); u('right', ...right); u('up', ...up); u('ahead', ...ahead); u('lens', o.lens || 1.5); u('res', w, h); u('jit', 0, 0); ui('aa', o.aa || 1); ui('cuts', 5); ui('prints', 6); ui('wallT', 7); ui('figs', 8); ui('figC', 9);
  u('floorC', ...lin(s.floor)); u('wallC', ...lin(s.wall)); u('inkC', ...lin(s.ink)); u('ink', o.wall ? o.wall.ink ?? 1 : 0); u('shine', o.wall?.glow || 0); u('wallZ', o.wall?.z ?? s.wallZ ?? -3); u('wallH', o.wall?.high ?? 3); u('wallY', o.wall?.y ?? 0); u('wallX', o.wall?.x ?? 0); u('mirror', s.mirror || 0);
  const dim = o.light ?? 1; const pool = o.pool || [0, 0, 0, 3.4]; u('pool', ...pool); u('ambient', ...lin(s.ambient).map((x) => x * (o.ambient ?? dim))); u('wave', ...(o.wave || [0, 0, 0, 0])); u('ripple', ...(o.ripple || [0, 0, 0, 0]));
  const LD = []; const LU = []; const LC = []; for (let i = 0; i < 4; i += 1) { const l = s.lights[i] || [[0, 1, 0], 0.1, 0.1, '#000000', 0]; const z = norm(l[0]); const v = norm(cross([0, 1, 0.001], z)); const y = cross(z, v); LD.push(...z, l[1]); LU.push(...y, l[2]); LC.push(...lin(l[3]), l[4] * (l[5] ?? 1) * (i || o.lit === undefined ? dim : o.lit)); }
  gl.uniform4fv(P.at('LD'), LD); gl.uniform4fv(P.at('LU'), LU); gl.uniform4fv(P.at('LC'), LC); u('sky0', ...lin(s.sky[0]).map((x) => x * dim)); u('sky1', ...lin(s.sky[1]).map((x) => x * dim)); u('key', ...norm(s.lights[0][0])); u('keyI', s.key * dim); u('keyC', ...lin(s.lights[0][3])); u('face', ...lin(s.face || '#000000').map((x) => x * dim)); u('hard', s.hard || 7); u('lift', s.lift || 1);
  u('pane', ...(o.pane || [0, 1, 1, 0.1])); u('paneAt', ...(o.paneAt || [0, 0, 0])); u('paneIn', ...(o.paneIn || [1, 1, 1])); u('paneOut', ...(o.paneOut || [1, 1, 1])); u('big', ...(o.shape || [0, 0, 1, 0])); u('bigC', ...lin(o.shapeColor || '#ffffff')); for (const i of [0, 1]) { const x = (o.wash || [])[i]; u(`wash${i}`, ...(x ? [...lin(x[0]), x[1]] : [0, 0, 0, 0])); }
  u('lamp', ...(o.lamp || [0, 0, 0, 0])); u('lampC', ...lin(o.lampColor || '#ffd9a0'));
  const draw = (to) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, to ? to.w : w, to ? to.h : h); gl.drawArrays(gl.TRIANGLES, 0, 3); }; const use = (p, to, t, set = {}) => { gl.useProgram(p.p); ['a', 'b', 'c'].forEach((k, i) => { if (!t[i]) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t[i].t); gl.uniform1i(p.at(k), i); }); gl.uniform2f(p.at('res'), to ? to.w : w, to ? to.h : h); for (const [k, v] of Object.entries(set)) { const l = [].concat(v); gl[`uniform${l.length}f`](p.at(k), ...l); } draw(to); };
  let A = target('a', w, h); const bands = Math.min(24, Math.ceil(pace.ms * w * h / 1e6 / 250)); if (bands > 1) { gl.enable(gl.SCISSOR_TEST); for (let i = 0; i < bands; i += 1) { const y = Math.floor(h * i / bands); gl.scissor(0, y, w, Math.floor(h * (i + 1) / bands) - y); draw(A); gl.readPixels(0, y, 1, 1, gl.RGBA, gl.FLOAT, new Float32Array(4)); } gl.disable(gl.SCISSOR_TEST); } else draw(A); if (o.open) { const B = target('b', w, h); use(G.dof, B, [A], { focus: o.focus || Math.hypot(...o.target.map((x, j) => x - eye[j])), open: o.open }); A = B; }
  const q = (k) => [Math.max(2, Math.round(w / k)), Math.max(2, Math.round(h / k))]; const S1 = target('s1', ...q(4)); const S2 = target('s2', ...q(4)); const L1 = target('l1', ...q(16)); const L2 = target('l2', ...q(16)); const cutoff = o.cutoff ?? 1.2;   /* what a studio lights is under it: only what shines has a halo */
  use(G.down, S1, [A], { cutoff }); use(G.blur, S2, [S1], { dir: [1, 0] }); use(G.blur, S1, [S2], { dir: [0, 1] }); use(G.down, L1, [S1], { cutoff: 0 }); use(G.blur, L2, [L1], { dir: [1, 0] }); use(G.blur, L1, [L2], { dir: [0, 1] });
  use(G.end, null, [A, S1, L1], { bloom: o.bloom ?? 0.8, edge: o.edge ?? 0.5, fringe: o.fringe ?? 0.008, grain: o.grain ?? 0.035, seed: (Math.floor((o.t || 0) * 30 + 1e-6) * 0.2377) % 1, expo: o.exposure ?? 1, leak: o.leak || [0, 0, 1, 0], leakC: lin(o.leakColor || '#ff5a2a') });
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); const cost = (performance.now() - started) / (w * h / 1e6); if (!first) pace.ms = o.scale === 0.12 ? cost : mix(pace.ms, cost, 0.25);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, W, H); g.restore();
}
