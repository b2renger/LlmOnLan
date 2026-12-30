import { prog, mix } from '/lol-motion.mjs';
import { lina, sam, noor } from '../../look.mjs';

export default (k) => ({
  draw(g, t, s) {
    // Lina présente son tableau ; ses amis applaudissent.
    const cam = { x: mix(1040, 920, prog(t, 0, s.seconds, 'inOut')), zoom: 1.1 };
    k.set(g, 'atelier', { cam });
    k.camera(g, cam, 1, () => {
      k.put(g, 'board', { x: 620, size: 560 });
      k.put(g, lina, { x: 980, size: 600, pose: t < 1.4 ? 'point' : 'cheer' });
      k.put(g, sam, { x: 1300, size: 600, pose: 'cheer', show: prog(t, 0.4, 0.9) });
      k.put(g, noor, { x: 1560, size: 600, pose: 'hold', show: prog(t, 0.55, 1.05) });
    });
    k.front(g, 'atelier', { cam });
  },
});