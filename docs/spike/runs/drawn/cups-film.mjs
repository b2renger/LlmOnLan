// The cup films (COMPUTER_SENSES_PLAN step 3): a table where the red cup is taken away and brought back ten times, each time
// somewhere else, turned, in a light that changed a little. While it is away, a cup of another colour sometimes takes its place.
// args: <out folder> <seed> (1: the film the follower was tuned on; 2: the one it is scored on). Writes f000.jpg… and film.json {frames: [{at, file, truth: [{id, box}]}], returns: [...]}.
const fs = require('fs');
export default async ([out, seed]) => {
  const { stage, thing, truth, save } = await import('./scene3d.mjs'); const T = window.THREE;
  fs.mkdirSync(out, { recursive: true });
  let s = Number(seed) * 7919 + 17; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; const between = (a, b) => a + r() * (b - a);
  const st = stage({ w: 640, h: 480, table: ['#a9744a', '#8b8f94', '#c9b79a'][Number(seed) % 3], wall: 0xcfc8ba, eye: [0, 4.6, 6.8], look: [0, 0.3, 0.2], fov: 40 });
  const skin = new T.MeshStandardMaterial({ color: 0xc98f6e, roughness: 0.65 });
  const cap = (a, b, rad) => { const d = new T.Vector3().subVectors(b, a); const g = new T.Mesh(new T.CapsuleGeometry(rad, d.length(), 8, 18), skin); g.position.copy(a).addScaledVector(d, 0.5); g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()); g.castShadow = true; return g; };
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const armOf = () => { const g = new T.Group(); g.add(cap(V(0.1, 0.55, 0.62), V(0.5, 0.9, 3.4), 0.26)); const p = new T.Mesh(new T.SphereGeometry(0.34, 24, 18), skin); p.scale.set(1, 1.05, 0.6); p.position.set(0.05, 0.52, 0.5); g.add(p); for (let k = 0; k < 4; k++) g.add(cap(V(-0.3, 0.3 + k * 0.15, 0.42), V(-0.5, 0.3 + k * 0.15, 0.05), 0.07)); return g; };
  // what never moves: a blue cup, a book, a plate
  st.put([['cup', -2.5, -0.9, 2.4, 0x2f5fa8], ['book', 2.6, -1.5, 0.25], ['plate', 2.5, 1.0]]);
  const spots = [[-1.2, 0.9], [0.1, -0.2], [0.9, 1.3], [-0.6, -1.4], [-2.6, 1.0], [0.8, -1.3], [-0.2, 1.6], [-1.3, -0.2]];
  const OTHER = [0xe2b53a, 0xf2efe6, 0x3f8a57, 0x2b2b30, 0x7a4fa0];
  const red = thing.cup(0xc8452b, { band: 0xf2efe6 }); st.scene.add(red);
  let at = 0, n = 0, light = 1; const frames = [], returns = [];
  const here = new Map([['red', red]]);
  const shot = (times = 1) => {
    st.renderer.toneMappingExposure = light * between(0.985, 1.015); st.cam.position.x = between(-0.01, 0.01);
    const file = `f${String(n++).padStart(3, '0')}.jpg`; save(st.draw(), `${out}/${file}`, 0.85);
    const tr = [...here].map(([id, g]) => ({ id, ...truth(g, st.cam) }));
    for (let k = 0; k < times; k++) { frames.push({ at, file, truth: tr }); at += 200; }
  };
  const put = (g, [x, z], turn) => { g.position.set(x + between(-0.15, 0.15), 0, z + between(-0.15, 0.15)); g.rotation.set(0, turn, 0); };
  const move = (id, g, from, to, turn, coming) => {        // four pictures, held by an arm
    const arm = armOf(); st.scene.add(arm); if (coming) { st.scene.add(g); here.set(id, g); }
    for (const k of coming ? [0.45, 0.68, 0.86, 1] : [0.12, 0.35, 0.6, 0.85]) {
      g.position.lerpVectors(from, to, k); g.position.y = Math.sin(Math.PI * Math.min(1, k)) * 0.7; g.rotation.set(0.12 * Math.sin(k * 3), turn, 0.1 * Math.sin(k * 3)); arm.position.copy(g.position); shot();
    }
    st.scene.remove(arm); if (!coming) { st.scene.remove(g); here.delete(id); }
  };
  const outside = () => V(between(-1.5, 2.5), 0, 5.2);
  let spot = 1; put(red, spots[spot], 0.6); shot(3); shot(3); shot(2);
  for (let trip = 0; trip < 10; trip++) {
    const was = red.position.clone();
    move('red', red, was, outside(), red.rotation.y, false); shot(3);
    let other = null, id = '';
    if ([2, 4, 7].includes(trip)) {                          // another cup, put exactly where the red one was
      id = `other${trip}`; other = thing.cup(OTHER[(trip + Number(seed)) % OTHER.length]); move(id, other, outside(), was, between(0, 6), true); shot(3); shot(3);
    } else shot([4, 12, 30][trip % 3]);                      // away for one, three or seven seconds
    let next = spot; while (next === spot) next = Math.floor(r() * spots.length); spot = next;
    light = between(0.86, 1.14);
    const to = V(spots[spot][0] + between(-0.15, 0.15), 0, spots[spot][1] + between(-0.15, 0.15));
    move('red', red, outside(), to, between(0, 6.28), true); red.position.copy(to); red.position.y = 0; red.rotation.x = red.rotation.z = 0;
    const from = frames.length; shot(4); shot(4); shot(3); returns.push({ trip, from, to: frames.length, other: id || null });
    if (other) { move(id, other, other.position.clone(), outside(), other.rotation.y, false); shot(3); }
  }
  fs.writeFileSync(`${out}/film.json`, JSON.stringify({ frames, returns }));
  console.log(`${n} pictures, ${frames.length} frames, ${(at / 1000).toFixed(0)} s`);
};
