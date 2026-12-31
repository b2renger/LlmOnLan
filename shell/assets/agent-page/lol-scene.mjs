// @ts-nocheck — three.js comes without its types.
// The 3D shots of a film (LOL_MOTION_PLAN step 7a): things that stand on their foot, turns about an edge, falls, lights that show, and a
// camera that finds by itself the place from which its subject is whole from the first picture to the last. A shot's file says:
//
//   import { space } from '/lol-scene.mjs';
//   export default (k) => space((w) => { w.light('day'); const b = w.ball('ball', 1); w.drop(b, 0.5, 2); w.camera([b]); });
//
// `space` gives what every shot gives, draw(g, t, s): the film's passages, its titles, what a person did by hand and the .mp4 know
// nothing of 3D. A scene is a function of time: pose(t) puts every thing where it is at t, in any order. The words were written for
// Blender first (docs/spike/runs/motion/lol3d.py), then for three.js; what they are worth is in docs/spike/RESULTS.md.
// three.js is the project's own copy, vendor/three/ (src/main/studio.ts puts it there the first time a page asks).

import { refusal, rests } from './lol-shapes.mjs';

const FR = typeof document !== 'undefined' && /^fr/i.test(document.documentElement.lang || navigator.language || '');
const say = FR ? {
  none3d: 'cette fenêtre ne sait pas dessiner en 3D (WebGL) : fais ce plan en dessin.', line: (n) => `, ligne ${n}`,
  colour: (n) => `« ${n} » n'est pas une couleur : '#rrggbb', ou a, b, c, d, ink, white, ground, celles du film.`,
  camera: 'la scène n\'a pas de caméra : finis par w.camera([…]) ou w.fly([…]).', nothing: 'la scène est vide.',
  through: (n, t) => `la caméra traverse « ${n} » juste avant ${t}.`, out: (n, t) => `« ${n} » est hors de l'image à ${t}.`,
  hidden: (n, by) => `« ${n} » est caché par « ${by} » presque tout le temps : regarde d'un autre côté (front montre en entier une rangée le long de X, right une rangée le long de Y).`,
  half: (l) => `${l} : posé à la moitié de sa hauteur, donc en l'air. foot est le milieu du DESSOUS, là où la chose est posée, pas son centre.`,
  begins: (n, at, to) => `« ${n} » est posé en ${at}, mais hop() le fait partir de ${to} : il y est dès le début du plan. Mets d'abord sa propre place dans la liste.`,
  lands: (l) => `${l} : tombe et s'arrête en l'air, rien n'est dessous. Regarde où est posé ce qui doit les recevoir (le foot d'un mot est son milieu, pas sa première lettre).`,
  none: (t) => `rien du sujet n'est dans l'image à ${t}.`, small: (n) => `le sujet est petit : ${n} % de l'image au plus.`,
  black: 'la dernière image est noire : plus de lumière.', flat: 'tout a le même ton, le sujet ne se détache pas de ce qui est derrière : change une couleur ou la lumière.', burnt: 'les images sont brûlées, toutes blanches : moins de lumière.',
} : {
  none3d: 'this window cannot draw in 3D (WebGL): make this shot as a drawing.', line: (n) => `, line ${n}`,
  colour: (n) => `“${n}” is not a colour: '#rrggbb', or a, b, c, d, ink, white, ground, the film's own.`,
  camera: 'the scene has no camera: end with w.camera([…]) or w.fly([…]).', nothing: 'the scene has no thing.',
  through: (n, t) => `the camera goes through “${n}” just before ${t}.`, out: (n, t) => `“${n}” is out of the picture at ${t}.`,
  hidden: (n, by) => `“${n}” is hidden behind “${by}” most of the time: look from another side (front sees a row along X whole, right sees a row along Y whole).`,
  half: (l) => `${l}: placed at half its height, so it hangs above the ground. foot is the middle of the UNDERSIDE, where the thing stands, not its centre.`,
  begins: (n, at, to) => `“${n}” is put at ${at}, but hop() starts it at ${to}: it is there from the beginning of the shot. Give its own place first in the list.`,
  lands: (l) => `${l}: falls and stops in the air, nothing is under it. Look where the thing that should receive it stands (the foot of a word is its middle, not its first letter).`,
  none: (t) => `nothing of the subject is in the picture at ${t}.`, small: (n) => `the subject is small: ${n} % of the picture at most.`,
  black: 'the last picture is black: more light.', flat: 'everything has the same tone, the subject cannot be told from what is behind it: change a colour or the light.', burnt: 'the pictures are burnt white: less light.',
};

/** One scene: its words, `pose(t)` and what is wrong with it. `aspect`: the film's width over its height; `hex`: the film's style, asked for a colour. */
export function stage(THREE, SECONDS, aspect = 16 / 9, hex = null, FPS = 25) {
  /** A colour of the film's palette by its name (a, b, c, d, ink, white, ground), or '#rrggbb'. */ const tone = (x) => { const v = hex && !/^(#|rgb)/.test(x) ? hex(x) : x; if (typeof v !== 'string' || !/^(#([0-9a-f]{3}|[0-9a-f]{6})$|rgb|hsl)/i.test(v) && !(v.toLowerCase() in THREE.Color.NAMES)) throw new Error(say.colour(x)); return v; };
  THREE.Object3D.DEFAULT_UP.set(0, 0, 1);
  const rad = THREE.MathUtils.degToRad, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), vec = (a) => (a?.isVector3 ? a.clone() : new THREE.Vector3(...a));
  const scene = new THREE.Scene(), tracks = [], keyed = new Map(); let cam = null, subject = [], floor = null, fly_ = false, free = false, sky = null, sun = null, n = 0;
  const pose = (t) => { for (const f of tracks) f(t); scene.updateMatrixWorld(true); };

  // ---- movement: one track for each property of each thing, its keys merged whoever wrote them
  const slope = (k, i, c) => { if (!i || i === k.length - 1) return 0; const a = (k[i].v[c] - k[i - 1].v[c]) / (k[i].t - k[i - 1].t || 1e-6), b = (k[i + 1].v[c] - k[i].v[c]) / (k[i + 1].t - k[i].t || 1e-6); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  function at(k, t) {
    if (t <= k[0].t) return k[0].v; if (t >= k.at(-1).t) return k.at(-1).v; let i = 0; while (k[i + 1].t <= t) i++; const a = k[i], b = k[i + 1], d = b.t - a.t, u = (t - a.t) / d;
    if (a.how === 'jump') return a.v; if (a.how === 'straight') return a.v.map((x, c) => x + (b.v[c] - x) * u);
    return a.v.map((x, c) => (2 * u ** 3 - 3 * u * u + 1) * x + (u ** 3 - 2 * u * u + u) * d * slope(k, i, c) + (3 * u * u - 2 * u ** 3) * b.v[c] + (u ** 3 - u * u) * d * slope(k, i + 1, c));
  }
  function key(ob, what, pairs, how, set) { const id = `${ob.uuid} ${what}`; let k = keyed.get(id); if (!k) { keyed.set(id, k = []); tracks.push((t) => set(at(k, t))); }
    for (const [t, v] of pairs) { if (!Number.isFinite(t) || v.some((x) => !Number.isFinite(x))) throw new Error(`a key of "${ob.name}" is not a number: t=${t}, value=${v}`); const old = k.find((x) => Math.abs(x.t - t) < 1e-6); if (old) Object.assign(old, { v, how }); else k.push({ t, v, how }); } k.sort((a, b) => a.t - b.t); pose(0); return ob; }
  const place = (ob, pairs, how) => key(ob, 'place', pairs.map(([t, p]) => [t, p.isVector3 ? p.toArray() : [...p]]), how, (v) => ob.position.fromArray(v));

  // ---- things: a handle at the foot, the shape under it
  const handle = (name, p = [0, 0, 0]) => { const h = new THREE.Group(); h.name = String(name); h.position.copy(vec(p)); scene.add(h); h.updateMatrixWorld(true); return h; };
  const paint = ({ color: named = '#cccccc', rough = 0.55, metal = 0, glow = 0, clear = 0 } = {}) => { const color = tone(named); return new THREE.MeshStandardMaterial({ transparent: clear > 0, opacity: 1 - clear, depthWrite: clear < .3, color, roughness: rough, metalness: metal, emissive: color, emissiveIntensity: glow, side: THREE.DoubleSide }); };
  function shape(name, geo, o = {}) { const h = handle(name, o.foot); const m = new THREE.Mesh(geo, paint(o)); m.name = h.name; m.castShadow = m.receiveShadow = !(o.clear > .3); geo.computeBoundingBox(); h.add(m); h.userData.tall = geo.boundingBox.max.z; h.updateMatrixWorld(true); return h; }
  const lathed = (profile, sides = 64) => { const g = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(Math.max(0, r), z)), sides); g.rotateX(Math.PI / 2); return g; };
  /** A turned outline with its hard corners kept: one band for each stretch, so a cylinder's edge is an edge. */
  const turned = (name, profile, o, smooth) => { let g = lathed(profile); if (!smooth) { g = g.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, nn = g.attributes.normal, a = new THREE.Vector3(); for (let i = 0; i < p.count; i += 3) { const zs = [0, 1, 2].map((k) => p.getZ(i + k)); const flat = Math.max(...zs) - Math.min(...zs) < 1e-6; if (flat) continue; const nz = nn.getZ(i); for (let k = 0; k < 3; k++) { a.set(p.getX(i + k), p.getY(i + k), 0); if (a.lengthSq() < 1e-12) a.set(p.getX(i) + p.getX(i + 1) + p.getX(i + 2), p.getY(i) + p.getY(i + 1) + p.getY(i + 2), 0); a.normalize().multiplyScalar(Math.sqrt(Math.max(0, 1 - nz * nz)) * Math.sign(a.x * nn.getX(i) + a.y * nn.getY(i) || 1)); nn.setXYZ(i + k, a.x, a.y, nz); } } } return shape(name, g, o); };
  const W = {};
  W.box = (name, [x, y, z], o) => shape(name, new THREE.BoxGeometry(x, y, z).translate(0, 0, z / 2), o);
  W.lathe = (name, profile, o) => turned(name, profile, o, true);
  W.cylinder = (name, radius, height, o = {}) => turned(name, [[0, 0], [radius, 0], [o.top ?? radius, height], [0, height]], o, false);
  W.ball = (name, radius, o) => shape(name, new THREE.SphereGeometry(radius, 64, 32).rotateX(Math.PI / 2).translate(0, 0, radius), o);
  W.rod = (name, a, b, radius, color, o = {}) => { a = vec(a); const d = vec(b).sub(a); const h = W.cylinder(name, radius, d.length(), { ...o, color: typeof color === 'string' ? color : color?.color, top: o.end ?? radius }); h.children[0].geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize())); h.children[0].geometry.computeBoundingBox(); h.position.copy(a); h.updateMatrixWorld(true); return h; };
  W.extrude = (name, outline, height, o) => shape(name, new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: height, bevelEnabled: false }), o);

  // ---- letters, traced from the computer's own font: no font file to carry
  const FONT = '700 200px "Segoe UI", "Helvetica Neue", Arial, sans-serif'; let ink = null; const pen = () => { if (!ink) ink = new OffscreenCanvas(4, 4).getContext('2d', { willReadFrequently: true }); ink.font = FONT; return ink; };
  const wide = (s) => { const m = pen().measureText(s); return [-m.actualBoundingBoxLeft, m.actualBoundingBoxRight]; }; const tall = () => pen().measureText('H').actualBoundingBoxAscent;
  function outlines(word) { const [lo, hi] = wide(word), w = Math.ceil(hi - lo) + 8, h = 300, y0 = 220, paper = pen(); paper.canvas.width = w; paper.canvas.height = h; paper.font = FONT; paper.fillStyle = '#fff'; paper.fillText(word, 4 - lo, y0); const px = paper.getImageData(0, 0, w, h).data, A = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : px[(y * w + x) * 4 + 3]) - 127.5, next = new Map();
    const T = { 1: ['l', 'b'], 2: ['b', 'r'], 3: ['l', 'r'], 4: ['r', 't'], 6: ['b', 't'], 7: ['l', 't'], 8: ['t', 'l'], 9: ['t', 'b'], 11: ['t', 'r'], 12: ['r', 'l'], 13: ['r', 'b'], 14: ['b', 'l'] };
    for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) { const tl = A(x, y), tr = A(x + 1, y), br = A(x + 1, y + 1), bl = A(x, y + 1), c = (bl > 0) | (br > 0) << 1 | (tr > 0) << 2 | (tl > 0) << 3; if (!c || c === 15) continue; const e = { l: [x, y + tl / (tl - bl), `v${x},${y}`], r: [x + 1, y + tr / (tr - br), `v${x + 1},${y}`], t: [x + tl / (tl - tr), y, `h${x},${y}`], b: [x + bl / (bl - br), y + 1, `h${x},${y + 1}`] };
      for (const [a, b] of c === 5 ? [['l', 't'], ['r', 'b']] : c === 10 ? [['t', 'r'], ['b', 'l']] : [T[c]]) next.set(e[a][2], [e[a], e[b][2]]); }
    const loops = []; while (next.size) { const loop = []; let k = next.keys().next().value; while (next.has(k)) { const [p, to] = next.get(k); next.delete(k); loop.push(new THREE.Vector2(p[0] - 4 + lo, y0 - p[1])); k = to; } const thin = loop.filter((p, i) => { const a = loop[(i + loop.length - 2) % loop.length], b = loop[(i + 2) % loop.length]; return i % 2 === 0 || Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / (a.distanceTo(b) || 1) > .12; }); if (thin.length > 3) loops.push(thin); }
    const area = (l) => Math.abs(THREE.ShapeUtils.area(l)), inside = (p, l) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if ((l[i].y > p.y) !== (l[j].y > p.y) && p.x < (l[j].x - l[i].x) * (p.y - l[i].y) / (l[j].y - l[i].y) + l[i].x) c = !c; return c; };
    const by = loops.sort((a, b) => area(b) - area(a)).map((l) => ({ l, up: null })); by.forEach((x, i) => { const over = by.slice(0, i).filter((y) => inside(x.l[0], y.l)); x.up = over.length % 2 ? over.at(-1) : null; }); return by.filter((x) => !x.up).map((x) => { const s = new THREE.Shape(x.l); s.holes = by.filter((y) => y.up === x).map((y) => new THREE.Path(y.l)); return s; }); }
  W.text = (name, word, height, o = {}) => { const k = height / tall(), depth = o.depth ?? height * .25, [lo, hi] = wide(word); const g = new THREE.ExtrudeGeometry(outlines(word), { depth: depth / k, bevelEnabled: true, bevelThickness: 2, bevelSize: 1.5, bevelSegments: 2 }); g.translate(-(lo + hi) / 2, 0, -depth / k / 2).scale(k, k, k).rotateX(Math.PI / 2); return shape(name, g, o); };
  W.letters = (word, height, o = {}) => { const k = height / tall(), [lo, hi] = wide(word), f = o.foot || [0, 0, 0]; return [...word].flatMap((ch, i) => { if (ch === ' ') return []; const [a, b] = wide(ch); const right = wide(word.slice(0, i + 1))[1]; return [W.text(`${ch}${i + 1}`, ch, height, { ...o, foot: [f[0] + (right - (b - a) / 2 - (lo + hi) / 2) * k, f[1], f[2]] })]; }); };
  W.adopt = (ob, o) => { if (typeof o === 'string') o = { color: o }; if (!ob.parent) scene.add(ob); ob.traverse((x) => { if (x.isMesh) { x.castShadow = x.receiveShadow = true; x.geometry.computeBoundingBox(); if (o) x.material = paint(o); } }); ob.updateMatrixWorld(true); const h = handle(ob.name || `thing ${++n}`, ob.getWorldPosition(new THREE.Vector3())); h.attach(ob); return h; };
  /** foot is a place of the parts (a hinge, a nail), or, when they were made round the origin and foot is away from them, where they are to stand. */
  W.group = (name, parts, o = {}) => { pose(0); parts = parts.flat(); const foot = vec((Array.isArray(o) ? o : o.foot) || [0, 0, 0]), c = corners(parts), b = new THREE.Box3().setFromPoints(c), m = b.getSize(new THREE.Vector3()).multiplyScalar(.25), home = c.length && b.min.x - m.x <= 0 && b.max.x + m.x >= 0 && b.min.y - m.y <= 0 && b.max.y + m.y >= 0 && (foot.x < b.min.x - m.x || foot.x > b.max.x + m.x || foot.y < b.min.y - m.y || foot.y > b.max.y + m.y); const h = handle(name, home ? [0, 0, 0] : foot); for (const p of parts) h.attach(p); h.position.copy(foot); h.updateMatrixWorld(true); return h; };
  W.ground = (color = '#8d8d92', z = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshStandardMaterial({ color: tone(color), roughness: .9 })); m.receiveShadow = true; m.position.z = z; m.name = 'ground'; scene.add(m); return floor = m; };

  // ---- the movements
  W.move = (ob, keys, how = 'smooth') => keys.length === 1 && keys[0][0] <= 0 && !keyed.has(`${ob.uuid} place`) ? (ob.position.copy(vec(keys[0][1])), ob.updateMatrixWorld(true), ob) : place(ob, keys.length === 1 ? [[0, ob.position.clone()], ...keys] : keys, how);
  W.size = (ob, keys, how = 'smooth') => key(ob, 'size', keys.map(([t, s]) => [t, (typeof s === 'number' ? [s, s, s] : s).map((x) => Math.max(1e-4, x))]), how, (v) => ob.scale.fromArray(v));
  W.appear = (ob, t, over = .3) => W.size(ob, [[0, 0], [t, 0], [t + over, 1]]);
  const WAYS = { around: 'Z', sideways: 'Y', forward: 'X', X: 'X', Y: 'Y', Z: 'Z' };
  W.turn = (ob, keys, way = 'around', about = 'middle', how = 'smooth') => {
    const axis = WAYS[way]; if (!axis) throw new Error(`turn(): the way is 'around', 'sideways' or 'forward', not ${JSON.stringify(way)}`); pose(0); const was = ob.scale.clone(); ob.scale.set(1, 1, 1); ob.updateMatrixWorld(true); let p;
    if (about === 'base') p = ob.getWorldPosition(new THREE.Vector3()); else if (about === 'middle') { const c = corners([ob]); p = c.length ? new THREE.Box3().setFromPoints(c).getCenter(new THREE.Vector3()) : ob.getWorldPosition(new THREE.Vector3()); } else p = vec(about);
    const kids = [...ob.children], pv = handle(`${ob.name} turn`, p); ob.attach(pv); for (const k of kids) pv.attach(k); ob.scale.copy(was); if (keys.length === 1) keys = keys[0][0] + .6 > SECONDS ? [[0, 0], keys[0]] : [[keys[0][0], 0], [keys[0][0] + .6, keys[0][1]]];      // one key near the end: it turns until then
    const base = pv.quaternion.clone(), a = new THREE.Vector3(+(axis === 'X'), +(axis === 'Y'), +(axis === 'Z')), q = new THREE.Quaternion(); key(pv, 'turn', keys.map(([t, d]) => [t, [d]]), how, ([d]) => pv.quaternion.copy(base).premultiply(q.setFromAxisAngle(a, rad(d)))); return ob; };
  const sampled = (ob, t0, t1, f) => { const k = Math.max(2, Math.round((t1 - t0) * FPS) + 1); return place(ob, Array.from({ length: k }, (_, i) => [t0 + (t1 - t0) * i / (k - 1), f(i / (k - 1))]), 'straight'); };
  const fell = [], jumps = [];      // what the check looks at
  W.hop = (ob, points, start, end, height = .4) => { const m = points.length - 1, own = ob.position.clone(); if (!keyed.has(`${ob.uuid} place`) && own.length() > 0 && own.distanceTo(vec(points[0])) > .5) jumps.push([ob.name, own, vec(points[0])]); return sampled(ob, start, end, (u) => { const i = Math.min(m - 1, Math.floor(u * m)), v = u * m - i, a = vec(points[i]), b = vec(points[i + 1]); const top = Math.max(a.z, b.z) + height - a.z, r = Math.sqrt(Math.max(1e-6, top)), d = Math.sqrt(Math.max(1e-6, top - (b.z - a.z))); const p = a.clone().lerp(b, v); p.z = a.z + top - (v * (r + d) - r) ** 2; return p; }); };
  W.drop = (ob, start, end, height = 3, rebound = .25) => { fell.push([ob, end]); const a = ob.position.clone(), w = [1, 2 * Math.sqrt(rebound), 2 * rebound], tot = w[0] + w[1] + w[2]; return sampled(ob, start, end, (k) => { const u = k * tot; const z = u <= 1 ? height * (1 - u * u) : u <= 1 + w[1] ? height * rebound * (1 - ((u - 1) / w[1] * 2 - 1) ** 2) : height * rebound ** 2 * (1 - ((u - 1 - w[1]) / w[2] * 2 - 1) ** 2); return a.clone().add(new THREE.Vector3(0, 0, Math.max(0, z))); }); };

  // ---- the light
  W.light = (kind = 'studio', { sky: behind = '' } = {}) => { const P = { studio: ['#e9ecf0', 2.4, '#ffffff', 3.4, [50, 35]], day: ['#a9cdf2', 2.2, '#fff3df', 4.2, [45, 40]], sunrise: ['#f3c4a4', 1.6, '#ffb072', 4.2, [74, 60]], night: ['#0a1330', .55, '#8fa8ff', .5, [50, 40]] }[kind]; if (!P) throw new Error(`light('${kind}') does not exist: studio, day, sunrise or night`);
    if (sky) scene.remove(sky, sun, sun.target); scene.background = new THREE.Color(behind ? tone(behind) : P[0]); sky = new THREE.HemisphereLight(kind === 'night' ? '#8295d8' : P[0], kind === 'night' ? '#10131f' : '#8b8378', P[1]); sky.position.set(0, 0, 1); sun = new THREE.DirectionalLight(P[2], P[3]); const [tilt, az] = P[4].map(rad); sun.userData.way = new THREE.Vector3(Math.sin(az) * Math.sin(tilt), -Math.cos(az) * Math.sin(tilt), Math.cos(tilt)); sun.castShadow = true; scene.add(sky, sun, sun.target); return sun; };
  W.lamp = (name, at, o = {}) => { const { toward, color = '#ffe2b0', power = 1, cone = 60 } = o; const tint = tone(color), l = toward ? new THREE.SpotLight(tint, 0, 0, rad(cone / 2), .4, 2) : new THREE.PointLight(tint, 0, 0, 2); l.name = name; l.position.copy(vec(at)); l.intensity = toward ? 4 * power * vec(toward).distanceToSquared(vec(at)) : 14 * power; l.userData.full = l.intensity; if (toward) { l.target.position.copy(vec(toward)); scene.add(l.target); } l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.002; l.shadow.normalBias = .02; scene.add(l); l.updateMatrixWorld(true); return l; };
  const meshes = (obs) => obs.flatMap((h) => { const r = []; h.traverse((x) => { if (x.isMesh) r.push(x); }); return r; });
  W.glow = (ob, strength = 4) => { for (const m of meshes([ob])) m.material.emissiveIntensity = strength; return ob; };
  W.dim = (ob, keys, how = 'smooth') => { if (ob.isLight) return key(ob, 'dim', keys.map(([t, v]) => [t, [v]]), how, ([v]) => { ob.intensity = ob.userData.full * v; }); const ms = meshes([ob]).map((m) => [m.material, m.material.emissiveIntensity || 4]); return key(ob, 'dim', keys.map(([t, v]) => [t, [v]]), how, ([v]) => { for (const [m, full] of ms) m.emissiveIntensity = full * v; }); };

  // ---- the camera, placed from where the subject is during the whole shot
  function corners(obs) { const out = [], s = new THREE.Vector3(); for (const m of meshes(obs)) { if (m.matrixWorld.getMaxScaleOnAxis() < .01) continue; const b = m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox); for (let i = 0; i < 8; i++) out.push(s.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).clone().applyMatrix4(m.matrixWorld)); } return out; }
  const during = (obs, k = 20) => { const p = []; for (let i = 0; i < k; i++) { pose(SECONDS * i / (k - 1)); p.push(...corners(obs)); } pose(0); return p; };
  const VIEWS = { front: [0, 14], 'three-quarter': [35, 25], 'left-three-quarter': [-35, 25], right: [90, 8], left: [-90, 8], back: [180, 8], above: [0, 60], top: [0, 89], low: [20, -2] };
  /** Half the picture, one metre away: the film's long side is the 36 mm of a camera's. */ const half = (lens) => (aspect >= 1 ? [18 / lens, 18 / lens / aspect] : [18 / lens * aspect, 18 / lens]);
  const lensed = (lens) => { cam = new THREE.PerspectiveCamera(2 * THREE.MathUtils.radToDeg(Math.atan(half(lens)[1])), aspect, .05, 4000); scene.add(cam); return cam; };
  W.camera = (what, view = 'three-quarter', o = {}) => { if (view && typeof view === 'object' && !Array.isArray(view)) { o = view; view = o.view || 'three-quarter'; } const { fill = .8, orbit = 0, push = null, slide = 0, lens = 40 } = o; subject = [what].flat(3).filter(Boolean); const pts = during(subject); if (!pts.length) throw new Error('camera(): the subject has no shape to look at'); if (!VIEWS[view] && !Array.isArray(view)) throw new Error(`camera(): there is no view '${view}': ${Object.keys(VIEWS).join(', ')}`);
    const [az, el] = Array.isArray(view) ? view : VIEWS[view], c = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3()), [tx, ty] = half(lens).map((x) => x * fill), e = rad(el), v = new THREE.Vector3();
    const axes = (a) => { a = rad(a); const f = new THREE.Vector3(-Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), -Math.sin(e)), r = new THREE.Vector3(Math.cos(a), Math.sin(a), 0); return [r, r.clone().cross(f), f]; };
    const far = (a) => { const [r, u, f] = axes(a); return Math.max(...pts.map((p) => { v.copy(p).sub(c); return Math.max(Math.abs(v.dot(r)) / tx, Math.abs(v.dot(u)) / ty) - v.dot(f); })); }; const all = () => Math.max(...Array.from({ length: 17 }, (_, k) => far(az + orbit * k / 16))); const mid = (x) => (Math.max(...x) + Math.min(...x)) / 2;
    if (!orbit) for (let i = 0; i < 6; i++) { const [r, u, f] = axes(az), d = far(az), on = (w) => mid(pts.map((p) => { v.copy(p).sub(c); return v.dot(w) / (d + v.dot(f)); })); const x = on(r), y = on(u); c.addScaledVector(r, x * d).addScaledVector(u, y * d); }
    else if (Math.abs(el) < 80) for (let i = 0; i < 4; i++) { const d = all(); c.z += mid(Array.from({ length: 17 }, (_, k) => axes(az + orbit * k / 16)).flatMap(([, u, f]) => pts.map((p) => { v.copy(p).sub(c); return v.dot(u) / (d + v.dot(f)); }))) * d / Math.cos(e); }
    const d = all(), lens_ = lensed(lens), look = new THREE.Vector3(); free = Boolean(push || slide);
    tracks.push((t) => { const u = clamp(t / SECONDS, 0, 1), s = u * u * (3 - 2 * u), [r, up, f] = axes(az + orbit * u), k = push ? push[0] + (push[1] - push[0]) * s : 1; look.copy(c); if (slide) look.addScaledVector(r, d * half(lens)[0] * slide * (2 * u - 1)); lens_.position.copy(look).addScaledVector(f, -d * k); if (floor && el < 0) lens_.position.z = Math.max(lens_.position.z, floor.position.z + .05); lens_.up.copy(up); lens_.lookAt(look); lens_.updateMatrixWorld(true); }); pose(0); return lens_; };
  W.fly = (keys, how = 'smooth', lens = 30) => { if (how && typeof how === 'object') ({ how = 'smooth', lens = 30 } = how); const c = lensed(lens), look = new THREE.Vector3(); fly_ = true; key(c, 'eye', keys.map(([t, p]) => [t, [...p]]), how, (v) => c.position.fromArray(v)); key(c, 'toward', keys.map(([t, , p]) => [t, [...p]]), how, (v) => { c.lookAt(look.fromArray(v)); c.updateMatrixWorld(true); }); return c; };

  // ---- once the program has run: the shadows cover what moves, the ground fades into the sky
  const things = () => scene.children.filter((o) => o !== floor && !o.isLight && !o.isCamera && meshes([o]).length);
  function finish(quality = 2048) { if (!cam) return; if (!sky) W.light(); const p = during(things(), 9); if (!p.length) return; const b = new THREE.Box3().setFromPoints(p), r = b.getSize(new THREE.Vector3()).length() / 2 * 1.15 + .1, c = b.getCenter(new THREE.Vector3()); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sun.userData.way, r * 3); Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: r * .5, far: r * 8 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.mapSize.set(quality, quality); sun.shadow.normalBias = r / quality * 4; sun.shadow.bias = -.0004; sun.shadow.radius = 5;
    const d = cam.position.distanceTo(c) + r; if (floor) scene.fog = new THREE.Fog(scene.background, d * 1.5, d * 9); }

  /** What a person would see at once, in words the agent can act on. `draw()` gives the pixels of a small picture as posed. */
  function faults(draw) { const bad = []; if (!cam) return [say.camera]; if (!things().length) return [say.nothing]; const N = 9, when = (i) => { const s = (SECONDS * i / (N - 1)).toFixed(1); return `${FR ? s.replace('.', ',') : s} s`; }, subj = subject.length ? subject : things(), gone = new Map(), hid = new Map(), none = [], ray = new THREE.Raycaster(), solid = () => scene.children.flatMap((o) => (o.isLight || o.isCamera ? [] : meshes([o]).filter((m) => !(m.material.opacity < .7)))), v = new THREE.Vector3(); let prev = null, X = [], Y = [];
    const blocked = (a, b) => { const d = b.clone().sub(a), l = d.length(); ray.set(a, d.normalize()); ray.far = l; return ray.intersectObjects(solid(), false).find((h) => h.object.matrixWorld.getMaxScaleOnAxis() > .01); };
    for (let i = 0; i < N; i++) { pose(SECONDS * i / (N - 1)); cam.updateMatrixWorld(true); const eye = cam.getWorldPosition(new THREE.Vector3()); if (prev && prev.distanceTo(eye) > .01) { const h = blocked(prev, eye); if (h) bad.push(say.through(h.object.name, when(i))); } prev = eye; let shown = 0;
      for (const h of subj) { const c = corners([h]); if (!c.length) continue; const q = c.map((p) => { v.copy(p).applyMatrix4(cam.matrixWorldInverse); const z = -v.z; v.applyMatrix4(cam.projectionMatrix); return [v.x, v.y, z]; }); const ins = q.filter(([x, y, z]) => z > 0 && Math.abs(x) <= 1.001 && Math.abs(y) <= 1.001).length / q.length; if (ins || (q.every((p) => p[2] > 0) && [0, 1].every((k) => Math.min(...q.map((p) => p[k])) < 1 && Math.max(...q.map((p) => p[k])) > -1))) shown++; for (const [x, y, z] of q) if (z > 0) { X.push(clamp(x, -1, 1)); Y.push(clamp(y, -1, 1)); }
        if (ins < .6) gone.set(h, [...(gone.get(h) || []), i]); else { const m = new THREE.Box3().setFromPoints(c).getCenter(new THREE.Vector3()), own = new Set(meshes([h])); let by = null; const seen = [m, ...c.map((p) => m.clone().lerp(p, .8))].some((p) => { const k = blocked(eye, p); if (!k || own.has(k.object)) return true; by = k.object.name; return false; }); if (!seen) hid.set(h, [...(hid.get(h) || []), by]); } } if (!shown) none.push(i); }
    if (!fly_ && !free) for (const [h, w] of [...gone].slice(0, 4)) bad.push(say.out(h.name, w.slice(0, 5).map(when).join(', '))); if (!fly_) for (const [h, w] of [...hid].slice(0, 3)) if (w.length > N / 2) bad.push(say.hidden(h.name, w[0]));
    pose(0); const gz = floor ? floor.position.z : 0, all = []; scene.traverse((o) => { if (o.userData.tall > .05) { const c = corners([o]); if (c.length) all.push([o, new THREE.Box3().setFromPoints(c)]); } }); const sunk = all.filter(([h, b]) => floor && Math.abs(b.min.z - h.userData.tall / 2 - gz) < .02 * h.userData.tall && !all.some(([k, d]) => k !== h && (Math.abs(d.max.z - b.min.z) < .03 || (d.min.z - gz < .03 && d.max.z >= b.min.z)) && d.min.x <= b.max.x && d.max.x >= b.min.x && d.min.y <= b.max.y && d.max.y >= b.min.y)).map(([h]) => `"${h.name}"`); if (sunk.length) bad.push(say.half(sunk.slice(0, 5).join(', ')));
    const spot = (p) => `[${p.toArray().map((x) => +x.toFixed(2)).join(', ')}]`; for (const [n, own, to] of jumps.slice(0, 3)) bad.push(say.begins(n, spot(own), spot(to)));
    // What falls lands on something: the ground, or a thing whose box is under the middle of its own.
    const air = fell.filter(([ob, end]) => { pose(Math.min(SECONDS, end)); const b = new THREE.Box3().setFromPoints(corners([ob])); if (b.isEmpty()) return false; const m = b.getCenter(new THREE.Vector3()), near = .05 * (b.max.z - b.min.z) + .03; const mine = new Set(); ob.traverse((x) => mine.add(x));
      return !(floor && Math.abs(b.min.z - gz) < near) && !meshes(scene.children.filter((x) => !x.isLight && !x.isCamera)).some((x) => { if (mine.has(x) || x === floor) return false; const d = new THREE.Box3().setFromObject(x); return d.min.z <= b.min.z + near && d.max.z >= b.min.z - near && m.x >= d.min.x && m.x <= d.max.x && m.y >= d.min.y && m.y <= d.max.y; }); }); pose(0);
    if (air.length && (floor || air.length < fell.length)) bad.push(say.lands(air.slice(0, 5).map(([ob]) => `"${ob.name}"`).join(', ')));
    const big = X.length ? Math.max(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)) / 2 : 0; if (none.length > 1) bad.push(say.none(none.map(when).join(', '))); else if (big < .25) bad.push(say.small(Math.round(big * 100)));
    const tones = [0, .5, 1].map((u) => { pose(SECONDS * u); const px = draw(), q = []; for (let i = 0; i < px.length; i += 4) q.push([px[i] / 255, px[i + 1] / 255, px[i + 2] / 255]); const med = [0, 1, 2].map((c) => q.map((x) => x[c]).sort((a, b) => a - b)[q.length >> 1]), l = q.map((x) => .21 * x[0] + .72 * x[1] + .07 * x[2]).sort((a, b) => a - b); return [l[l.length >> 1], l[Math.floor(l.length * .995)], q.filter((x) => Math.max(...x.map((y, c) => Math.abs(y - med[c]))) > .12).length / q.length]; }); if (tones[2][1] < .15) bad.push(say.black); else if (tones.every((t) => t[2] < .008)) bad.push(say.flat); else if (tones.every((t) => t[0] > .97)) bad.push(say.burnt); pose(0); return bad; }
  Object.assign(W, { THREE, SECONDS });
  return { words: W, scene, pose, finish, faults, get camera() { return cam; } };
}

/** One for every 3D shot of the page: a browser gives a page few of them. */ let gl = null;
function renderer(THREE) {
  if (gl) return gl;
  const canvas = document.createElement('canvas'); const refused = refusal(canvas); try { gl = new THREE.WebGLRenderer({ antialias: true, canvas }); } catch { throw refused() || new Error(say.none3d); }
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.NeutralToneMapping;
  return gl;
}

/** A shot in 3D. `build(w)` makes the scene with the words of `w`; `over(g, t, s)` draws on the picture: a title. */
export function space(build, { over = null } = {}) {
  /** The scene, made at the first picture: its length and its shape are the film's. */ let made = null;
  const scene = (s) => {
    if (!made) made = (async () => {
      const THREE = await import(new URL('./vendor/three/three.module.js', import.meta.url).href); renderer(THREE);
      const S = stage(THREE, s.seconds, s.width / s.height, s.hex);
      try { await build(S.words); } catch (e) { const at = /shot\.mjs[^:\s]*:(\d+)/.exec(String(e && e.stack)); throw new Error(`${(e && e.message) || e}${at ? say.line(at[1]) : ''}`); }
      if (!S.camera) throw new Error(say.camera);
      S.finish(); return S;
    })();
    return made;
  };
  const picture = (S, w, h) => { if (gl.getContext().isContextLost()) throw rests(); const c = gl.domElement; if (c.width !== w || c.height !== h) gl.setSize(w, h, false); gl.render(S.scene, S.camera); return c; };
  return {
    async draw(g, t, s) {
      const S = await scene(s); S.pose(Math.min(t, s.seconds)); g.drawImage(picture(S, s.width, s.height), 0, 0);
      if (over) await over(g, t, s);
    },
    /** What the film's check cannot see in the pixels: a thing cut, hidden or in the air, a camera in a wall. */
    async check(s) {
      const S = await scene(s); const k = 160 / Math.max(s.width, s.height); const c = new OffscreenCanvas(Math.round(s.width * k), Math.round(s.height * k)); const g = c.getContext('2d', { willReadFrequently: true });
      return S.faults(() => { g.drawImage(picture(S, s.width, s.height), 0, 0, c.width, c.height); return g.getImageData(0, 0, c.width, c.height).data; });
    },
  };
}
