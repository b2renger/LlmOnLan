import { prog, mix } from '/lol-motion.mjs';
import { lina, sam, noor } from '../../look.mjs';

export default (k) => ({
  draw(g, t, s) {
    // Plus près : Lina rejoint la table de Sam et Noor.
    const cam = { x: mix(950, 1000, prog(t, 0, s.seconds, 'inOut')), zoom: 1.18 };
    k.set(g, 'atelier', { cam });
    k.camera(g, cam, 1, () => {
      k.put(g, 'desk', { x: 980, size: 260 });
      k.put(g, lina, {
        x: mix(430, 640, prog(t, 0.3, 1.4, 'inOut')),
        size: 700, pose: t < 1.2 ? 'walk' : 'stand',
      });
      k.put(g, sam, { x: 1300, size: 700, pose: 'type' });
      k.put(g, noor, { x: 1580, size: 700, pose: 'wave', show: prog(t, 0.6, 1.1) });
    });
    k.front(g, 'atelier', { cam });
    k.title(g, 'Ici,\non crée ensemble.', { x: 110, y: 80, size: 120, show: prog(t, 0.8, 1.5) });
  },
});