import { prog, mix } from '/lol-motion.mjs';
import { lina, sam } from '../../look.mjs';

export default (k) => ({
  draw(g, t, s) {
    // Fin immobile : Lina et Sam côte à côte, un cœur entre eux.
    const cam = { x: 960, y: 580, zoom: mix(1.14, 1.0, prog(t, 0, 1.8, 'inOut')) };
    k.set(g, 'cercle', { cam, x: 960 });
    k.camera(g, cam, 1, () => {
      k.put(g, lina, { x: 700, size: 820, pose: t < 2 ? 'wave' : 'stand' });
      k.put(g, sam, { x: 1230, size: 820, pose: 'cheer' });
      k.put(g, 'heart', { x: 965, y: 330, size: 140, show: prog(t, 0.7, 1.2) });
    });
    k.title(g, 'Bienvenue.', { x: 960, y: 110, size: 180, align: 'center', show: prog(t, 0.4, 1.1) });
  },
});