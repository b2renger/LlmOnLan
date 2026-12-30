import { prog, mix } from '/lol-motion.mjs';
import { circle, box } from '/lol-motion.mjs';
import { goutte } from '../../look.mjs';

export default (k) => ({
  draw(g, t, s) {
    const cam = { x: mix(1000, 960, prog(t, 0, s.seconds, 'out')), zoom: mix(1.12, 1.04, prog(t, 0, s.seconds, 'out')) };
    k.set(g, 'cercle', { x: 1080, cam });                                // le disque de fond, en gros plan
    k.camera(g, cam, 1, () => {
      // le robinet : un tuyau courbé en encre, une poignée rouge
      k.line(g, 'M1320 60 L1320 400 Q1320 470 1250 470 L1110 470 Q1060 470 1060 520 L1060 560', 'ink', 44);
      k.line(g, 'M1260 160 L1380 160', 'ink', 18);
      k.shape(g, circle(1320, 150, 36), 'a');
      // la goutte d'abord, puis le filet qui pousse vers le bas
      k.put(g, goutte, { x: 1060, y: 615, size: mix(0, 55, prog(t, 0.1, 0.45)) });
      const h = mix(0, 210, prog(t, 0.45, 1.25));
      if (h > 1) k.shape(g, box(1044, 560, 32, h, 16), 'b');
      // le mug attend dessous
      k.put(g, 'mug', { x: 1060, y: 1010, size: 250 });
      // éclaboussures quand le filet touche le mug
      const sp = prog(t, 1.35, 1.8);
      if (sp > 0) {
        k.shape(g, circle(975, 745, 10 * sp), 'c');
        k.shape(g, circle(1150, 735, 12 * sp), 'c');
        k.shape(g, circle(940, 790, 8 * sp), 'c');
      }
    });
    // et plus rien ne bouge : on reste deux secondes sur le mug plein
  },
});