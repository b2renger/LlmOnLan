import { prog, mix, poly } from '/lol-motion.mjs';
import { other, burst, full, medal, shake, tail, tie } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    full(k, g, 'a'); const cam = { x: 960 + shake(t, 0.4), y: 540 + shake(t, 0.36, 10), zoom: mix(1.12, 1, prog(t, 0, s.seconds, 'linear')) };
    k.camera(g, cam, 1, () => {
      const slide = mix(-900, 0, prog(t, -0.2, 0.5)); g.save(); g.translate(slide, 0); k.shape(g, poly([[-400, -200], [1040, -200], [740, 1300], [-400, 1300]]), 'c'); g.beginPath(); g.moveTo(-400, -200); g.lineTo(1040, -200); g.lineTo(740, 1300); g.lineTo(-400, 1300); g.closePath(); g.clip();
      burst(k, g, 440, 480, 360, 'white', t); const free = prog(t, 1.3, 1.7, 'inOut'); const swing = 10 * Math.sin(t * 3) + (t > 1.3 ? 46 * Math.sin((t - 1.3) * 9) * Math.exp((1.3 - t) * 2.2) : 0); const head = { x: 385, y: 489, scale: 2.01 };
      k.at(g, head, () => tail(k, g, swing)); k.put(g, other, { x: 385, y: 1560, size: 1240, hand: [mix(84 + 5 * Math.sin(t * 16), 112, free), mix(-606, -222, free)] }); k.at(g, head, () => tie(k, g)); g.restore();
    });
    medal(k, g, 1590, 330, t, 'b');
    k.title(g, '2', { x: 1590, y: 185, size: 290, width: 300, align: 'center', color: 'white', show: prog(t, 0.2, 0.5) });
    k.title(g, 'Hair tied back', { x: 1820, y: 600, size: 190, width: 800, height: 410, align: 'right', show: prog(t, 0.6, 1.2) });
  },
});
