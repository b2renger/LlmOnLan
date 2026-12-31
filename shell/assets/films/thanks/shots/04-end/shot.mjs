import { prog, mix, rand, circle } from '/lol-motion.mjs';
import { full, HEART } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    full(k, g, 'c'); const beat = 1 + 0.05 * Math.max(0, Math.sin(t * 5.4)); const cam = { x: 960, y: 540, zoom: mix(1.22, 1, prog(t, 0, 1.6, 'inOut')), turn: mix(-0.03, 0.02, prog(t, 0, s.seconds, 'linear')) };
    k.camera(g, cam, 1, () => {
      for (let i = 0; i < 26; i += 1) { const x = rand(i) * 2300 - 190; const u = ((t * (0.16 + 0.1 * rand(i + 9)) + rand(i + 50)) % 1); k.shape(g, circle(x, mix(-120, 1220, u), 20 + 34 * rand(i + 80)), ['a', 'b', 'd', 'white'][i % 4], { depth: 0.7 }); }
      k.at(g, { x: 960, y: 520, scale: 3.5 * beat, show: prog(t, -0.3, 0.6) }, () => k.shape(g, HEART, 'a', { depth: 1.5 }));
    });
    k.at(g, { y: 490 - 540 }, () => k.title(g, 'See you\nnext year', { x: 960, size: 150, width: 570, height: 340, align: 'center', color: 'ink', show: prog(t, 0.6, 1.4) }));
  },
});
