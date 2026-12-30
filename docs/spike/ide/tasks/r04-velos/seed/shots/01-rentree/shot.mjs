import { prog, mix } from '/lol-motion.mjs';
import { noha } from '../../look.mjs';

// Septembre : la file de vélos arrive devant l'école, le compteur grimpe à 120.
export default (k) => ({
  draw(g, t, s) {
    const voyage = prog(t, 0.3, 3.8, 'inOut');
    const cam = { x: mix(500, 620, voyage), zoom: mix(1.02, 1.12, prog(t, 0.3, 3.8, 'linear')) };

    k.set(g, 'ville', { cam });
    k.camera(g, cam, 1, () => {
      // L'école tient le tiers droit ; les mots restent libres à gauche.
      k.put(g, 'school', { x: 830, size: 460 });
      k.put(g, 'tree', { x: 430, size: 250 });
      k.put(g, 'tree', { x: 160, size: 190 });
      // Une file de vélos arrive de gauche et se range devant l'école.
      for (let i = 0; i < 4; i++) {
        const place = prog(t, 0.5 + i * 0.35, 3.2, 'out');
        k.put(g, 'bike', { x: mix(-160 - i * 60, 560 + i * 120, place), size: 150 });
      }
      // Noha marche derrière les vélos, vers l'école.
      k.put(g, noha, { x: mix(-80, 470, prog(t, 0.7, 3.4, 'out')), size: 260, pose: 'walk' });
    });
    k.front(g, 'ville', { cam });

    const n = Math.round(mix(0, 120, prog(t, 0.8, 2.8, 'out')));
    k.title(g, 'Septembre', { x: 90, y: 70, size: 130, show: prog(t, 0.2, 0.8) });
    k.text(g, `${n} vélos par mois`, { x: 94, y: 250, show: prog(t, 0.6, 1.1), gone: prog(t, 3.4, 3.9) });
  },
});