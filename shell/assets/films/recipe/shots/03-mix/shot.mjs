import { prog, mix, rand, circle, box } from '/lol-motion.mjs';
import { bowl, bowlBack } from '../../look.mjs';
const spoon = (k, g) => { k.shape(g, box(-20, -760, 40, 640, 18), 'c'); k.shape(g, circle(0, -80, 62, 92), 'c'); };
spoon.h = 760; spoon.w = 130;
export default (k) => ({
  draw(g, t, s) {
    const cam = { x: 960, y: mix(500, 560, prog(t, 0, s.seconds, 'inOut')), zoom: mix(1.12, 1, prog(t, 0, s.seconds, 'inOut')), turn: 0.03 * Math.sin(t * 1.6) };
    k.camera(g, cam, 0.4, () => k.shape(g, box(-600, -600, 3200, 2400), 'd', { flat: true, depth: 0 })); k.camera(g, cam, 0.7, () => k.shape(g, circle(1420, 560, 520), 'white', { flat: true, depth: 0.6 }));
    const a = t * 4.2; const at = { x: 1420, y: 1160, size: 780 };
    k.camera(g, cam, 1, () => {
      k.put(g, bowlBack, at);
      for (let i = 0; i < 12; i += 1) { const u = (t * 0.75 + rand(i)) % 1; const x = 1420 + (rand(i + 20) - 0.5) * 560; if (u < 0.98) k.shape(g, i % 3 ? circle(x, mix(-160, 520, u * u), 22 + rand(i + 9) * 16) : box(x - 24, mix(-160, 520, u * u), 48, 48, 8), ['a', 'c', 'white', 'b'][i % 4], { depth: 0.6 }); }
      k.put(g, spoon, { x: 1420 + Math.cos(a) * 270, y: 660 + Math.sin(a) * 60, size: 900, turn: 0.28 * Math.cos(a) + 0.12 });
      k.put(g, bowl, at);
    });
    k.title(g, 'Mix\ngently', { x: 110, y: 150, size: 180, width: 700, height: 420, color: 'white', show: prog(t, 0.2, 1.2) });
    k.title(g, 'two minutes', { x: 116, y: 850, size: 92, width: 700, height: 200, color: 'white', show: prog(t, 0.9, 1.6) });
  },
});
