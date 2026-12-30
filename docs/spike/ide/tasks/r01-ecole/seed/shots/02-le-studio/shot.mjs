import { prog, mix } from '/lol-motion.mjs';
import { lina, sam } from '../../look.mjs';

export default (k) => ({
  draw(g, t, s) {
    // Plan moyen : Lina hésite dans le studio, Sam lui fait signe.
    const cam = { x: mix(940, 1060, prog(t, 0, s.seconds, 'inOut')), zoom: mix(1.05, 1.18, prog(t, 0, 3.5, 'linear')) };
    k.set(g, 'atelier', { cam });
    k.camera(g, cam, 1, () => {
      k.put(g, 'plant', { x: 420, size: 220 });
      k.put(g, lina, { x: 860, size: 640, pose: t < 1.2 ? 'think' : 'stand' });
      k.put(g, sam, { x: 1330, size: 640, pose: 'wave', show: prog(t, 0.5, 1.0) });
    });
    k.front(g, 'atelier', { cam });
  },
});