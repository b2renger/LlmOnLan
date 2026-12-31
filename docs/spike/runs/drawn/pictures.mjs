// args: <out folder>
// Ten pictures of a table, drawn on the processor, with where each thing really is.
const fs = require('fs'); const path = require('path');
export default async ([dir]) => {
  const { stage, save, truth } = await import('./scene3d.mjs');
  const R = 0xd9482b, B = 0x2f5fa8, W = 0xf4f1ea, G = 0x3f8f5a, Y = 0xe6b52c, K = 0x26262b;
  const P = {
    'o01-three-cups': [{}, [['cup', -2.2, 0.6, 0.4, R], ['cup', 0.2, -0.6, 2.6, B], ['cup', 2.0, 0.9, -0.5, W], ['bowl', -0.6, 1.5], ['orange', 3.3, -0.3], ['book', -3.2, -1.2, 0.3], ['bottle', 1.6, -1.6]]],
    'o02-breakfast': [{ table: '#7a4a2a', wall: 0xdfe6ea }, [['plate', -0.4, 0.8], ['banana', -0.4, 0.7, 0.5, undefined, undefined, 0.1], ['cup', 1.6, 0.2, -0.4, Y], ['orange', -2.2, 0.2], ['orange', -2.9, 0.7], ['bottle', 2.9, -1.3, 0, 0xe8e2d0], ['bowl', 0.8, -1.4]]],
    'o03-crowd-of-cups': [{ eye: [0, 5.4, 6.2] }, [['cup', -3, -1, 0.3, R], ['cup', -1.8, -1.2, 1.2, W], ['cup', -0.6, -1, 2.2, B], ['cup', 0.7, -1.2, 0, G], ['cup', 2, -1, 1, Y], ['cup', -2.4, 0.8, 2, B], ['cup', -0.9, 0.9, 0.5, K], ['cup', 0.8, 0.7, 2.9, R], ['cup', 2.4, 0.9, -0.6, W]]],
    'o04-hidden-cup': [{ eye: [0, 3, 6.8] }, [['cup', 0.45, -0.9, 0.6, R], ['book', 0, 0.35, 0.1, 0x34506f], ['book', 0.05, 0.35, -0.08, 0x8c3b2e, undefined, 0.23], ['book', -0.02, 0.35, 0.2, 0x4e6b43, undefined, 0.46], ['cup', 2.6, 0.6, 0.4, B]]],
    'o05-desk': [{ table: '#c9b698', wall: 0xb7c3cf, eye: [0.5, 4.4, 6] }, [['laptop', 0, -0.4], ['cup', 2.3, 0.4, -0.4, W], ['scissors', -2.6, 0.9, 0.7], ['book', -2.7, -0.9, -0.2, 0x7b2f45], ['orange', 3.2, -0.8]]],
    'o06-two-red-things': [{ table: '#8d8a84' }, [['cup', -1.8, 0.5, 0.4, R], ['bowl', 0.7, 0.6, 0, 0xc23a22], ['cup', 2.8, 0.2, -0.4, B], ['book', -0.4, -1.4, 0.1, 0xc8412b]]],
    'o07-far': [{ eye: [0, 7.5, 12], fov: 46, table: '#a9744a' }, [['cup', -3.6, 1.8, 0.4, R], ['cup', 3.8, -1.8, 2, B], ['bottle', 0, -1.4], ['plate', 1.5, 1.4], ['scissors', -1.2, 1.2, 1.9]]],
    'o08-close': [{ eye: [0.4, 1.9, 3.1], look: [0.1, 0.45, 0] }, [['cup', 0, 0, 0.5, Y], ['orange', -1.3, 0.3], ['book', 1.6, -1.1, 0.7]]],
    'o09-dark': [{ light: 0.28, wall: 0x3a3f4a }, [['cup', -1.5, 0.4, 0.4, W], ['bottle', 0.4, -0.6, 0, 0x5b2a1c], ['bowl', 1.9, 0.6, 0, 0x6d7f93], ['orange', -2.9, -0.4]]],
    'o10-no-cup': [{ wall: 0xe6dfd0 }, [['plate', -1.6, 0.4], ['bowl', 1.4, 0.3], ['banana', 0, 1.6, 0.2], ['bottle', 2.9, -1.2], ['orange', -3, -0.8]]],
  };
  const out = {};
  for (const [name, [o, things]] of Object.entries(P)) {
    const s = stage(o); const gs = s.put(things); save(s.draw(), path.join(dir, `${name}.jpg`));
    out[name] = things.map((t, i) => ({ what: t[0], colour: t[4], ...truth(gs[i], s.cam) })); s.renderer.dispose(); s.renderer.forceContextLoss();
  }
  fs.writeFileSync(path.join(dir, 'truth.json'), JSON.stringify(out, null, 1));
};
