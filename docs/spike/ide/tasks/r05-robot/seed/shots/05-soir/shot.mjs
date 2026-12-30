// Plan 5 — Côte à côte : le soir, le robot et la fleur regardent la ville ensemble.
import { prog, mix } from '/lol-motion.mjs';
import * as scenery from '../../look.mjs';

export default (k) => ({
  name: 'Côte à côte',
  seconds: 4,
  draw(g, t) {
    const recule = prog(t, 0.2, 2.4, 'inOut');                   // la caméra s'éloigne
    const cam = { x: mix(1360, 960, recule), zoom: mix(1.45, 1, recule) };
    k.camera(g, cam, 1, () => {
      scenery.soleil(k, g, { x: 480, y: 470, r: 160 });          // le soleil bas derrière la rambarde
      g.save();
      g.translate(960, 872);                                     // le sol du balcon en y=808
      scenery.balconFleur(k, g, { bloom: 1 });                   // la grande fleur rose
      g.save();
      g.translate(180, -64);
      scenery.robotSujet(k, g, { t, marche: 0, regard: 1, main: { x: 118, y: -305 } }); // il saluote la fleur
      g.restore();
      g.save();
      g.translate(430, -400);                                   // au cœur de la fleur
      scenery.etincelles(k, g, { p: 0.55, t: t * 0.6 });        // une dernière étincelle nocturne
      g.restore();
      g.restore();
    });
    k.title(g, 'Côte à côte.', { x: 110, y: 80, size: 120, show: prog(t, 1.9, 2.6) });
  },
});