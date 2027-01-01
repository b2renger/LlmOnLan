import { prog, mix, circle } from '/lol-motion.mjs';
import { fly } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    const go = prog(t, 0, s.seconds, 'inOut');
    const cam = { x: mix(1010, 940, go), y: mix(560, 535, go), zoom: mix(1.14, 1, go), turn: mix(-0.05, 0, go) };
    k.set(g, 'rayons', { cam, x: 1390, y: 500 });
    k.camera(g, cam, 1, () => {
      k.shape(g, circle(1390, 520, mix(310, 400, prog(t, 0, 1, 'back'))), 'a');
      k.shape(g, circle(1390, 520, mix(140, 215, prog(t, 0.15, 1.1, 'back'))), 'c');
      fly(k, g, 'M-200 900 C500 1040 900 900 1300 960 C1860 1010 1960 420 1540 240 C1180 90 910 420 1140 640 C1350 830 1720 700 2210 90', prog(t, -0.55, s.seconds + 0.1, 'inOut'), { size: 230 });
    });
    k.title(g, 'Open\nday', { x: 110, y: 190, size: 330, width: 750, height: 660, show: prog(t, 0.1, 1.1) });
  },
});
