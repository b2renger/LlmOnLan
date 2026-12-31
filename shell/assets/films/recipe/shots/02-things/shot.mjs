import { prog, mix, box } from '/lol-motion.mjs';
import { jar } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    const cam = { x: mix(900, 1010, prog(t, 0, s.seconds, 'inOut')), zoom: 1.03 };
    k.camera(g, cam, 0.5, () => { k.shape(g, box(-300, -300, 2600, 1240), 'c', { flat: true, depth: 0 }); });
    k.camera(g, cam, 1, () => k.shape(g, box(-300, 870, 2600, 500), 'ink', { depth: 1.5 }));
    const land = (i) => mix(-900, 0, prog(t, -0.3 + i * 0.32, 0.35 + i * 0.32, 'back')); const x = (i) => 330 + i * 420;
    k.camera(g, cam, 1, () => ['a', 'b', 'd', 'a'].forEach((color, i) => k.at(g, { x: x(i), y: 880 + land(i), scale: 1.55, turn: (1 - prog(t, 0.2 + i * 0.32, 0.8 + i * 0.32)) * (i % 2 ? 0.12 : -0.12) }, () => jar(k, g, { color, full: mix(0.35, [1, 0.9, 0.95, 1][i], prog(t, 0.4 + i * 0.32, 1.6 + i * 0.32)) }))));
    k.title(g, 'You need', { x: 110, y: 70, size: 130, width: 1600, height: 150, color: 'ink', show: prog(t, 0.1, 0.8) });
    k.camera(g, cam, 1, () => {
      const on = (i) => ({ x: x(i), y: 612 + land(i), size: 68, width: 335, height: 170, align: 'center', color: 'ink', show: prog(t, 0.45 + i * 0.32, 0.9 + i * 0.32) });
      k.text(g, 'Flour\n250 g', on(0)); k.text(g, 'Sugar\n120 g', on(1)); k.text(g, 'Butter\n100 g', on(2)); k.text(g, 'Fruit\n4 apples', on(3));
    });
  },
});
