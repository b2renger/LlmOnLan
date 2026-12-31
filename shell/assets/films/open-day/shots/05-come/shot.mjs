import { prog, mix } from '/lol-motion.mjs';
import { fly, full } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    full(k, g, 'a');
    const cam = { x: 960, y: mix(600, 540, prog(t, 0, 1.8, 'inOut')), zoom: mix(1.12, 1, prog(t, 0, s.seconds, 'inOut')) };
    k.camera(g, cam, 1, () => {
      fly(k, g, 'M-150 640 C300 480 620 560 960 540 C1300 520 1640 470 1700 330 C1740 200 1560 190 1580 320 C1600 440 1900 420 2160 300', prog(t, 0.1, s.seconds + 0.3, 'inOut'), { size: 170, trail: 'white' });
      k.put(g, 'crowd', { x: 960, y: 1190, size: 620, n: 18, rows: 2, w: 1960, p: prog(t, -0.6, 1.2, 'linear') });
    });
    k.title(g, 'See you there!', { x: 960, y: 70, size: 230, width: 1700, align: 'center', color: 'white', show: prog(t, 0.3, 1.2) });
    k.title(g, '12 Garden Street', { x: 960, y: 330, size: 96, width: 1500, align: 'center', color: 'c', show: prog(t, 0.5, 1.2) });
  },
});
