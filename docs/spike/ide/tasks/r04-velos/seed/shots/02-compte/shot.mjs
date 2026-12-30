import { prog, mix } from '/lol-motion.mjs';

// Le compte : quatre barres, de 120 à 31, qui racontent l'hiver qui approche.
export default (k) => ({
  draw(g, t, s) {
    const cam = { x: 540, y: mix(560, 520, prog(t, 0, s.seconds, 'linear')), zoom: mix(1.0, 1.14, prog(t, 0, s.seconds, 'linear')) };

    k.set(g, 'trame', { cam });
    k.camera(g, cam, 1, () => {
      k.bars(g, [['Sep', 120], ['Oct', 95], ['Nov', 60], ['Déc', 31]],
        { x: 170, y: 430, w: 740, h: 480, p: prog(t, 0.6, 2.8) });
    });

    k.title(g, 'Chaque mois,\nil y en a moins.', { x: 90, y: 80, size: 110, show: prog(t, 0.2, 0.9) });
  },
});