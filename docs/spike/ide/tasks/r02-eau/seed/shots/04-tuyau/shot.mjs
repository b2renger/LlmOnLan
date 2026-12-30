import { prog, mix, circle, box } from '/lol-motion.mjs';
import { goutte } from '../../look.mjs';

export default (k) => ({
  draw(g, t, s) {
    const cam = { x: 960, zoom: mix(1.12, 1.26, prog(t, 0, s.seconds, 'linear')) }; // on entre de plus en plus dans le tuyau
    k.camera(g, cam, 1, () => {
      // la terre autour, en papier découpé
      k.shape(g, box(-900, -700, 3800, 2500, 0), 'hair1');
      // le tuyau : une clairière claire traversante, coudes sombres
      k.shape(g, box(-900, 380, 3800, 380, 40), 'white');
      k.line(g, 'M-900 380 L2900 380', 'ink', 16);
      k.line(g, 'M-900 760 L2900 760', 'ink', 16);
      // les nervures du tuyau défilent
      for (let i = 0; i < 14; i++) {
        const x = -650 + i * 260;
        k.line(g, `M${x} 396 L${x} 744`, 'ink', 8);
      }
      // la lumière de la sortie grandit au bout du tuyau
      const glow = prog(t, 2.3, 3.8);
      if (glow > 0) k.shape(g, circle(1590, 570, mix(46, 150, glow)), 'c');
      // la goutte avance, un petit bond par-ci
      const px = mix(240, 1470, prog(t, 0.3, 3.5, 'inOut'));
      k.put(g, goutte, { x: px, y: 745 - Math.abs(Math.sin(t * 6)) * 16, size: 100 });
    });
  },
});