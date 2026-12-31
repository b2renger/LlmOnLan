import { prog, mix, rand } from '/lol-motion.mjs';
import { envelope, full, HEART } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    const go = prog(t, 0, s.seconds, 'inOut'); const cam = { x: 960, y: mix(640, 540, go), zoom: mix(1.28, 1, go) }; const open = prog(t, 0.7, 1.3, 'inOut'); const drop = mix(-700, 0, prog(t, -0.5, 0.5, 'back'));
    k.camera(g, cam, 0.4, () => { for (let i = 0; i < 11; i += 1) k.at(g, { x: i * 210 - 60, y: 260 + 620 * rand(i + 60) - 40 * t, scale: 0.5 + 0.7 * rand(i + 70), turn: 0.3 * Math.sin(t + i) }, () => k.shape(g, HEART, 'white', { soft: 0.3 })); });
    k.camera(g, cam, 1, () => {
      k.put(g, (kk, gg) => envelope(kk, gg, { open, inside: () => { for (let i = 0; i < 9; i += 1) { const p = prog(t, 1.1 + i * 0.08, 2.8 + i * 0.08); if (p <= 0) continue; const x = (i - 4) * 105 * p; const y = -170 - 250 * p * (0.4 + 0.6 * rand(i + 11)) - (i % 2) * 50 * p + 8 * Math.sin(t * 2 + i); k.at(gg, { x, y, scale: (0.22 + 0.24 * rand(i + 30)) * Math.min(1, p * 3), turn: (rand(i) - 0.5) * 0.7 }, () => k.shape(gg, HEART, ['a', 'b', 'd', 'a'][i % 4], { depth: 0.8 })); } } }), { x: 960, y: mix(830, 1030, prog(t, 0.6, 1.4, 'inOut')) + drop, size: 400, turn: 0.02 * Math.sin(t * 2) });
    });
    k.title(g, 'Thank you', { x: 960, y: 60, size: 230, width: 1500, height: 250, align: 'center', color: 'ink', show: prog(t, 1.2, 2.1) });
  },
});
