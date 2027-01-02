// TEACH_A_MODEL_PLAN step 3, the measure: pictures of ten things to teach by example, some alike, and of five that were never taught.
//   <electron> docs/spike/runs/drawn/el.cjs docs/spike/runs/teach/things.mjs <out folder> <set: 1 to tune on, 2 to score on>
// Writes <thing>-<teach|here|away>-<n>.jpg, 640 by 480, and things.json. `teach`: what a person shows, in one place, turning it. `here`: new pictures in
// that same place. `away`: another table, another wall, another light, nearer or farther. A thing never taught has no `teach`.
const fs = require('fs');
const R = 0xd9482b, B = 0x2f5fa8, W = 0xf4f1ea, K = 0x26262b, Y = 0xe6b52c, GREY = 0x9b9ea3;
const SETS = {
  1: {
    taught: { 'red cup': ['cup', R], 'red cup, white band': ['cup', R, { band: W }], 'blue cup': ['cup', B], 'white bowl': ['bowl'], 'white plate': ['plate'], 'green bottle': ['bottle'], 'brown bottle': ['bottle', 0x5b2a1c], 'blue book': ['book'], 'red book': ['book', 0xc8412b], orange: ['orange'] },
    never: { banana: ['banana'], scissors: ['scissors'], laptop: ['laptop'], 'yellow cup': ['cup', Y], nothing: null },
  },
  2: {
    taught: { 'white cup': ['cup', W], 'white cup, black band': ['cup', W, { band: K }], 'yellow cup': ['cup', Y], 'red bowl': ['bowl', 0xc23a22], 'blue bottle': ['bottle', 0x2b5f9e], 'green book': ['book', 0x4e6b43], scissors: ['scissors'], banana: ['banana'], 'grey print, tall': ['vase', GREY, [0.34, 0.5, 0.2, 0.34, 1.5]], 'grey print, wide': ['vase', GREY, [0.42, 0.72, 0.5, 0.62, 0.95]] },
    never: { 'grey print, knot': ['knot', GREY], orange: ['orange'], plate: ['plate'], 'black cup': ['cup', K], nothing: null },
  },
};
const PLACES = [[['#a9744a', 0xcfc8ba], ['#8b8f94', 0xb7c3cf]], [['#c9b79a', 0xdfe6ea], ['#5b4636', 0x8f9a86]]];

export default async ([out, set]) => {
  const { stage, thing, save, truth } = await import('../drawn/scene3d.mjs'); const T = window.THREE;
  const mat = (c) => new T.MeshStandardMaterial({ color: c, roughness: 0.75, side: T.DoubleSide });
  thing.vase = (c, [foot, belly, neck, lip, tall]) => { const g = new T.Group(), curve = new T.SplineCurve([[0.01, 0.02], [foot, 0.02], [belly, tall * 0.35], [neck, tall * 0.75], [lip, tall]].map(([x, y]) => new T.Vector2(x, y))); g.add(new T.Mesh(new T.LatheGeometry(curve.getPoints(40), 7), mat(c))); g.children[0].material.flatShading = true; g.traverse((m) => { m.castShadow = true; }); return g; };
  thing.knot = (c) => { const g = new T.Group(), m = new T.Mesh(new T.TorusKnotGeometry(0.42, 0.13, 120, 14, 2, 3), mat(c)); m.position.y = 0.62; m.castShadow = true; g.add(m); return g; };
  fs.mkdirSync(out, { recursive: true });
  let s = Number(set) * 7919 + 17; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, between = (a, b) => a + r() * (b - a);
  const { taught, never } = SETS[set], list = [];
  for (const [where, [table, wall]] of PLACES[set - 1].entries()) {
    const st = stage({ w: 640, h: 480, table, wall, fov: 40 }), sun = st.scene.children.find((x) => x.isDirectionalLight);
    for (const [name, what] of Object.entries({ ...taught, ...never })) for (const kind of where ? ['away'] : name in taught ? ['teach', 'here'] : ['here']) for (let n = 0; n < (kind === 'teach' ? 20 : 15); n++) {
      const g = what && thing[what[0]](what[1], what[2]), up = between(0.35, 1.05), round = between(-0.5, 0.5), far = where ? between(3, 6.5) : between(3.2, 5);
      if (g) { g.rotation.y = between(0, 6.28); g.position.set(between(-0.5, 0.5), 0, between(-0.4, 0.4)); st.scene.add(g); }
      st.cam.position.set(far * Math.sin(round) * Math.cos(up), 0.4 + far * Math.sin(up), far * Math.cos(round) * Math.cos(up)); st.cam.lookAt(0, 0.45, 0);
      sun.position.set(where ? between(1, 5) : -4, 7, where ? between(-2, 4) : 4); st.renderer.toneMappingExposure = where ? between(0.5, 1.3) : between(0.9, 1.1);
      const file = `${name.replace(/\W+/g, '-')}-${kind}-${String(n).padStart(2, '0')}.jpg`; save(st.draw(), `${out}/${file}`, 0.85);
      list.push({ file, name, kind, taught: name in taught, ...(g ? { box: truth(g, st.cam) } : {}) }); if (g) st.scene.remove(g);
    }
    st.renderer.dispose(); st.renderer.forceContextLoss();
  }
  fs.writeFileSync(`${out}/things.json`, JSON.stringify(list)); console.log(`${list.length} pictures, set ${set}`);
};
