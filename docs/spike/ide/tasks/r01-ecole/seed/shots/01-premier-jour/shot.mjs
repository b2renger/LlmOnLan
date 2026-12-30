import { prog, mix } from '/lol-motion.mjs';
import { lina } from '../../look.mjs';

export default (k) => ({
  draw(g, t, s) {
    // Grand plan : la ville, l'école à droite, Lina qui marche de gauche.
    const cam = { x: mix(780, 1140, prog(t, 0, s.seconds, 'inOut')), zoom: 1.06 };
    k.set(g, 'ville', { cam });
    k.camera(g, cam, 1, () => {
      k.put(g, 'school', { x: 1500, size: 540 });
      k.put(g, lina, {
        x: mix(380, 960, prog(t, 0, 3.6, 'linear')),
        size: 470, pose: 'walk',
      });
    });
    k.front(g, 'ville', { cam });
    k.title(g, 'Premier jour.', { x: 110, y: 80, size: 150, show: prog(t, 0.5, 1.2), gone: prog(t, 3.0, 3.6) });
  },
});