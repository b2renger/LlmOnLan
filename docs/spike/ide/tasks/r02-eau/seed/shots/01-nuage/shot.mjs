import { prog, mix } from '/lol-motion.mjs';
import { goutte } from '../../look.mjs';

export default (k) => ({
  draw(g, t, s) {
    const cam = { x: mix(920, 1010, prog(t, 0, s.seconds, 'inOut')), zoom: 1.06 };
    k.set(g, 'paysage', { cam });                                        // le lieu : montagnes, ciel, nuages déjà là
    k.camera(g, cam, 1, () => {
      k.put(g, 'cloud', { x: 760, y: 430, size: 400 });                  // le gros nuage héros
      const p = prog(t, 2.2, s.seconds, 'in');                           // la goutte se détache et tombe
      k.put(g, goutte, {
        x: mix(760, 880, p),
        y: mix(470, 1150, p),
        size: 90,
        show: prog(t, 1.8, 2.3),
      });
    });
    k.front(g, 'paysage', { cam });
    k.title(g, 'De la pluie\nau robinet.', { x: 110, y: 80, size: 130, color: 'a', show: prog(t, 0.3, 1.0), gone: prog(t, 3.2, 3.8) });
  },
});