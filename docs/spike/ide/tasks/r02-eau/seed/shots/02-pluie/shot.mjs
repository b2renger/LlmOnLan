import { prog, mix, rand } from '/lol-motion.mjs';
import { goutte } from '../../look.mjs';

export default (k) => ({
  draw(g, t, s) {
    const cam = { x: 960, zoom: mix(1.02, 1.18, prog(t, 0, s.seconds, 'linear')) };
    k.set(g, 'paysage', { cam });
    k.camera(g, cam, 1, () => {
      // la pluie : des traits bleus qui filent vers le bas, chacun son rythme
      for (let i = 0; i < 13; i++) {
        const x = rand(i) * 2300 - 190;
        const phase = (rand(i + 31) + t * (0.5 + 0.3 * rand(i + 71))) % 1;
        const y = phase * 1500 - 250;
        k.line(g, `M${x} ${y} l-18 70`, 'b', 8);
      }
      // la goutte traverse tout et plonge
      const p = prog(t, 0.15, 3.15, 'in');
      k.put(g, goutte, { x: mix(520, 940, p), y: mix(-60, 960, p), size: 110 });
      // la rivière arrive de dessous et l'avale
      const r = prog(t, 2.45, 3.3);
      const top = (y) => mix(1520, y, r);
      k.shape(g, `M-240 ${top(930)} C 160 ${top(870)} 560 ${top(960)} 960 ${top(905)} C 1360 ${top(860)} 1760 ${top(950)} 2160 ${top(900)} L2160 1600 L-240 1600 Z`, 'b');
    });
    k.front(g, 'paysage', { cam });
  },
});