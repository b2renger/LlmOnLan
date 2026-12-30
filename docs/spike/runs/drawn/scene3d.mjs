// A table with cups and other things, drawn with three.js on the processor. My own pictures and films.
const fs = require('fs');
const LIB = require('url').fileURLToPath(new URL('../../../../shell/renderer/chat/sandbox/lib/three.min.js', import.meta.url));
if (!window.THREE) (0, eval)(`(function(module,exports,define){${fs.readFileSync(LIB, 'utf8')}}).call(window, undefined, undefined, undefined)`);
const T = window.THREE;
const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.02, ...o });
const shade = (m) => { m.traverse((x) => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } }); return m; };
const lathe = (pts, m, seg = 64) => new T.Mesh(new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg), m);
function noise(w, h, base, spread, stripes) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, w, h);
  let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < (stripes || 900); i++) { g.fillStyle = `rgba(${r() > 0.5 ? '0,0,0' : '255,255,255'},${r() * spread})`; if (stripes) g.fillRect(0, r() * h, w, 1 + r() * 5); else g.fillRect(r() * w, r() * h, 2 + r() * 3, 2 + r() * 3); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
export const thing = {
  cup(color = 0xd9482b, o = {}) {
    const g = new T.Group(); const m = mat(color, { side: T.DoubleSide });
    g.add(lathe([[0, 0.02], [0.36, 0.02], [0.4, 0.06], [0.44, 0.5], [0.45, 0.95], [0.43, 1.0], [0.4, 0.96], [0.39, 0.5], [0.35, 0.12], [0, 0.1]], m));
    const h = new T.Mesh(new T.TorusGeometry(0.24, 0.055, 16, 40, Math.PI * 1.15), m); h.position.set(0.42, 0.52, 0); h.rotation.z = -Math.PI * 0.575; g.add(h);
    const tea = new T.Mesh(new T.CircleGeometry(0.39, 48), mat(0x3a1d0e, { roughness: 0.15 })); tea.rotation.x = -Math.PI / 2; tea.position.y = 0.82; g.add(tea);
    if (o.band) { const b = lathe([[0.442, 0.4], [0.45, 0.6]], mat(o.band, { side: T.DoubleSide })); b.scale.set(1.012, 1, 1.012); g.add(b); }
    return shade(g);
  },
  bowl(color = 0xe8e2d2) { return shade(lathe([[0, 0.03], [0.3, 0.03], [0.34, 0.08], [0.7, 0.45], [0.78, 0.62], [0.74, 0.62], [0.62, 0.4], [0.28, 0.14], [0, 0.12]], mat(color, { side: T.DoubleSide }))); },
  plate(color = 0xf2f0ea) { return shade(lathe([[0, 0.02], [0.6, 0.02], [0.95, 0.12], [0.98, 0.15], [0.94, 0.16], [0.6, 0.07], [0, 0.06]], mat(color, { side: T.DoubleSide }))); },
  bottle(color = 0x2f6b3c) { return shade(lathe([[0, 0], [0.3, 0], [0.33, 0.05], [0.33, 1.25], [0.28, 1.5], [0.13, 1.75], [0.12, 2.1], [0.15, 2.12], [0.15, 2.22], [0, 2.22]], mat(color, { roughness: 0.12, transparent: true, opacity: 0.88 }))); },
  book(color = 0x34506f) { const g = new T.Group(); const a = new T.Mesh(new T.BoxGeometry(1.5, 0.22, 1.05), mat(color)); a.position.y = 0.12; const p = new T.Mesh(new T.BoxGeometry(1.45, 0.17, 1.04), mat(0xf6f1e4)); p.position.set(0.045, 0.12, 0.02); g.add(a, p); return shade(g); },
  orange(color = 0xef8a1d) { const m = new T.Mesh(new T.SphereGeometry(0.33, 40, 32), mat(color, { roughness: 0.6, bumpMap: noise(256, 256, '#888', 0.4), bumpScale: 0.01 })); m.position.y = 0.33; const g = new T.Group(); g.add(m); return shade(g); },
  banana() { const g = new T.Group(); const c = new T.QuadraticBezierCurve3(new T.Vector3(-0.8, 0.16, 0), new T.Vector3(0, 0.16, 0.75), new T.Vector3(0.8, 0.16, 0)); const m = new T.Mesh(new T.TubeGeometry(c, 40, 0.15, 14), mat(0xf0cf3a)); g.add(m); for (const x of [-0.8, 0.8]) { const e = new T.Mesh(new T.ConeGeometry(0.14, 0.3, 14), mat(0x7a6322)); e.position.set(x * 1.1, 0.16, -0.1); e.rotation.z = x < 0 ? 1.4 : -1.4; g.add(e); } return shade(g); },
  scissors() { const g = new T.Group(); const s = mat(0xb9bec6, { metalness: 0.7, roughness: 0.25 }); for (const k of [-1, 1]) { const b = new T.Mesh(new T.BoxGeometry(1.1, 0.04, 0.12), s); b.position.set(0.5, 0.05 + k * 0.02, k * 0.09); b.rotation.y = k * 0.18; g.add(b); const r = new T.Mesh(new T.TorusGeometry(0.2, 0.05, 12, 30), mat(0x1d1d22)); r.rotation.x = Math.PI / 2; r.position.set(-0.28, 0.06, k * -0.2); g.add(r); } return shade(g); },
  laptop() { const g = new T.Group(); const b = new T.Mesh(new T.BoxGeometry(2.4, 0.08, 1.6), mat(0x9aa0a8, { metalness: 0.5 })); b.position.y = 0.05; const k = new T.Mesh(new T.PlaneGeometry(2.1, 0.8), mat(0x22242a)); k.rotation.x = -Math.PI / 2; k.position.set(0, 0.095, -0.2); const s = new T.Group(); const l = new T.Mesh(new T.BoxGeometry(2.4, 1.55, 0.06), mat(0x9aa0a8, { metalness: 0.5 })); l.position.y = 0.78; const d = new T.Mesh(new T.PlaneGeometry(2.24, 1.38), mat(0x2d62a8, { emissive: 0x1b4079 })); d.position.set(0, 0.78, 0.035); s.add(l, d); s.position.set(0, 0.08, -0.8); s.rotation.x = -0.25; g.add(b, k, s); return shade(g); },
};
/** things: [name, x, z, turn, colour, options, y] */
export function stage({ w = 960, h = 640, table = '#a9744a', wall = 0xcfc8ba, eye = [0, 4.2, 6.4], look = [0, 0.4, 0], fov = 42, light = 1 } = {}) {
  const renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.setSize(w, h, false); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = light;
  const scene = new T.Scene(); scene.background = new T.Color(wall);
  const cam = new T.PerspectiveCamera(fov, w / h, 0.1, 100); cam.position.set(...eye); cam.lookAt(...look);
  scene.add(new T.HemisphereLight(0xffffff, 0x8a7560, 1.5)); const sun = new T.DirectionalLight(0xfff1dc, 2.6); sun.position.set(-4, 7, 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 }); sun.shadow.radius = 5; sun.shadow.normalBias = 0.03; scene.add(sun);
  const tex = noise(1024, 1024, table, 0.09, 420); const top = new T.Mesh(new T.BoxGeometry(11, 0.3, 6.5), new T.MeshStandardMaterial({ map: tex, roughness: 0.55 })); top.position.y = -0.15; top.receiveShadow = true; scene.add(top);
  return { scene, cam, renderer, draw: () => { renderer.render(scene, cam); return renderer.domElement; }, put(list) { return list.map(([n, x, z, turn = 0, color, o, y = 0]) => { const g = thing[n](color, o); g.position.set(x, y, z); g.rotation.y = turn; scene.add(g); return g; }); } };
}
/** Where a thing really is in the picture: its points through the camera. */
export function truth(g, cam) {
  g.updateMatrixWorld(true); cam.updateMatrixWorld(true); let l = 1, t = 1, r = 0, b = 0; const v = new T.Vector3();
  g.traverse((m) => { if (!m.isMesh) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).project(cam); const x = (v.x + 1) / 2, y = (1 - v.y) / 2; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); } });
  const c = (n) => Math.min(1, Math.max(0, n)); return { x: c(l), y: c(t), w: c(r) - c(l), h: c(b) - c(t) };
}
export const save = (canvas, file, q = 0.92) => fs.writeFileSync(file, Buffer.from(canvas.toDataURL(file.endsWith('.png') ? 'image/png' : 'image/jpeg', q).split(',')[1], 'base64'));
export default async ([out]) => {
  const s = stage(); s.put([['cup', -2.2, 0.6, 0.4, 0xd9482b], ['cup', 0.2, -0.6, 2.6, 0x2f5fa8], ['cup', 2.0, 0.9, -0.5, 0xf4f1ea], ['bowl', -0.6, 1.5, 0], ['orange', 3.3, -0.3], ['book', -3.2, -1.2, 0.3], ['bottle', 1.6, -1.6]]);
  save(s.draw(), out);
};
