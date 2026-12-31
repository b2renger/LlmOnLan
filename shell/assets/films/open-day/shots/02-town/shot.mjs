import { prog, mix } from '/lol-motion.mjs';
import { fly } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    const cam = { x: mix(760, 1560, prog(t, 0, s.seconds, 'inOut')), y: mix(560, 590, prog(t, 0, s.seconds, 'inOut')), zoom: 1.12 };
    k.set(g, 'ville', { cam });
    k.camera(g, cam, 1, () => {
      k.put(g, 'bus', { x: mix(1500, 1050, prog(t, 0, s.seconds, 'linear')), size: 200, y: 985 });
      fly(k, g, 'M0 760 C420 460 640 760 960 640 C1260 520 1400 800 1760 560 C1980 420 2100 470 2300 380', prog(t, -0.7, s.seconds + 0.8, 'linear'), { size: 210, trail: 'white' });
    });
    k.title(g, 'Saturday 13 March', { x: 110, y: 85, size: 136, width: 1190, height: 170, show: prog(t, 0.5, 1.4) });
  },
});
