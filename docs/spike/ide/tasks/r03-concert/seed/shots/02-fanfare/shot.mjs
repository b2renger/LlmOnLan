// Gros plan : les trois musiciens, un grand tambour devant, des notes autour.
import { prog, mix } from '/lol-motion.mjs';
import { fanfare, tambour } from '../../look.mjs';

export default (k) => ({
  draw(g, t, s) {
    const cam = { y: mix(1020, 900, prog(t, 0, s.seconds, 'inOut')), zoom: mix(1.02, 1.16, prog(t, 0, s.seconds, 'linear')) };
    k.set(g, 'rayons', { cam });
    k.camera(g, cam, 1, () => {
      const poses = ['wave', 'hold', 'cheer'];
      fanfare.forEach((p, i) => {                                        // arrives en cascade, restent
        k.put(g, p, {
          x: [230, 540, 850][i], y: 2050, size: [860, 1040, 860][i],
          pose: poses[i], show: prog(t, 0.15 + i * 0.15, 0.7 + i * 0.15),
        });
      });
      k.put(g, tambour, { x: 540, y: 2000, size: 380 });                 // le tambour, devant le musicien du centre
      for (let i = 0; i < 3; i++) {                                      // des notes dansent autour des têtes
        k.put(g, 'note', {
          x: [320, 540, 760][i] + 30 * Math.sin(t * 2.2 + i * 2),
          y: 880 + 22 * Math.cos(t * 1.7 + i), size: 66,
          show: prog(t, 1.4 + i * 0.25, 1.9 + i * 0.25),
        });
      }
    });
  },
});