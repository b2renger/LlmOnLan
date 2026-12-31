import { prog, mix, poly } from '/lol-motion.mjs';
import { chief, burst, full, medal, shake, hop } from '../../look.mjs';
export default (k) => ({
  draw(g, t, s) {
    full(k, g, 'b'); const cam = { x: 960 + shake(t, 0.4), y: 540 + shake(t, 0.36, 10), zoom: mix(1, 1.12, prog(t, 0, s.seconds, 'linear')) };
    k.camera(g, cam, 1, () => {
      const slide = mix(900, 0, prog(t, -0.2, 0.5)); g.save(); g.translate(slide, 0); const half = poly([[1180, -200], [2300, -200], [2300, 1300], [880, 1300]]); k.shape(g, half, 'c'); g.beginPath(); g.moveTo(1180, -200); g.lineTo(2300, -200); g.lineTo(2300, 1300); g.lineTo(880, 1300); g.closePath(); g.clip();
      burst(k, g, 1480, 480, 380, 'white', t); k.put(g, chief, { x: 1450, y: 1560 - 70 * hop(t, 1.2), size: 1240, pose: t < 1.25 ? 'stand' : 'cheer' }); g.restore();
    });
    medal(k, g, 310, 330, t, 'a');
    k.title(g, '1', { x: 310, y: 185, size: 290, width: 300, align: 'center', color: 'white', show: prog(t, 0.2, 0.5) });
    k.title(g, 'Glasses on', { x: 110, y: 600, size: 190, width: 880, show: prog(t, 0.6, 1.2) });
  },
});
