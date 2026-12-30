// La date en gros plan : calendrier et horloge géants, lettres cloutées.
import { prog, mix } from '/lol-motion.mjs';

export default (k) => ({
  draw(g, t, s) {
    const cam = { zoom: mix(1.12, 1.02, prog(t, 0, s.seconds, 'linear')) }; // léger recul pour tout montrer
    k.set(g, 'cercle', { cam });
    k.camera(g, cam, 1, () => {
      k.put(g, 'calendar', { x: 320, size: 640, show: prog(t, 0.1, 0.6) });
      k.put(g, 'clock', { x: 800, size: 430, show: prog(t, 0.3, 0.8) });
    });
    const a = k.title(g, 'Samedi\n18 avril', { x: 90, y: 120, size: 110, show: prog(t, 0.5, 1.1) });
    k.title(g, 'à 20 h', { x: 90, y: a.bottom + 40, size: 76, color: 'a', show: prog(t, 1.3, 1.8) });
  },
});