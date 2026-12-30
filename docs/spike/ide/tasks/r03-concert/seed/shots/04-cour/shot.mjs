// L'affiche finale : l'école, la fanfare qui fait signe, tout ce qu'il faut retenir.
import { prog, mix } from '/lol-motion.mjs';
import { fanfare } from '../../look.mjs';

export default (k) => ({
  draw(g, t, s) {
    const cam = { zoom: mix(1.1, 1.06, prog(t, 0, 2, 'linear')) };       // la caméra tient fini : on reste
    k.set(g, 'ville', { cam });
    k.camera(g, cam, 1, () => {
      k.put(g, 'school', { x: 300, size: 520 });                         // présente dès t = 0
      const poses = ['wave', 'cheer', 'wave'];
      fanfare.forEach((p, i) => {                                        // ils arrivent en cascade et font signe
        k.put(g, p, { x: [640, 800, 950][i], size: 380, pose: poses[i], show: prog(t, 0.2 + i * 0.2, 0.7 + i * 0.2) });
      });
      for (let i = 0; i < 3; i++) {                                      // quelques notes autour d'eux
        k.put(g, 'note', {
          x: [600, 800, 980][i] + 24 * Math.sin(t * 2 + i * 2),
          y: 1250 - i * 90 + 18 * Math.cos(t * 1.6 + i), size: 58,
          show: prog(t, 0.9 + i * 0.2, 1.3 + i * 0.2),
        });
      }
    });
    k.front(g, 'ville', { cam });
    const a = k.title(g, 'Concert de\nla fanfare', { x: 90, y: 150, size: 120, show: prog(t, 0.2, 0.7) });
    const b = k.title(g, 'Samedi 18 avril', { x: 90, y: a.bottom + 40, size: 78, color: 'b', show: prog(t, 0.7, 1.2) });
    k.title(g, '20 h, dans la cour !', { x: 90, y: b.bottom + 30, size: 78, color: 'a', show: prog(t, 1.2, 1.7) });
  },
});