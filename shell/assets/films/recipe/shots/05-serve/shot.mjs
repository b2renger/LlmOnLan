import { prog, mix, rand, circle } from '/lol-motion.mjs';
import { kitchen, dish, steam } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    const go = prog(t, 0, s.seconds, 'inOut'); const cam = { x: 960, y: mix(630, 540, go), zoom: mix(1.25, 1, go) };
    kitchen(k, g, cam, { top: 830 }); const up = prog(t, 0.35, 1.5, 'back');
    k.camera(g, cam, 1, () => {
      k.put(g, dish, { x: 960, y: 1010, size: 620, up: up * 260 }); if (up > 0.3) k.put(g, steam, { x: 960, y: 520, size: 340, t });
      for (let i = 0; i < 16; i += 1) { const p = prog(t, 0.6 + rand(i) * 0.4, 1.9 + rand(i) * 0.6); const a = -Math.PI * (0.08 + 0.84 * rand(i + 40)); const r = 760 * p; if (p > 0 && p < 1) k.shape(g, circle(960 + Math.cos(a) * r * 1.25, 850 + Math.sin(a) * r, 20 + 14 * rand(i + 9)), ['a', 'b', 'white', 'd'][i % 4], { depth: 0.6 }); }
    });
    k.title(g, 'Enjoy!', { x: 110, y: 110, size: 250, width: 700, height: 300, color: 'white', show: prog(t, 0.9, 1.8) });
  },
});
