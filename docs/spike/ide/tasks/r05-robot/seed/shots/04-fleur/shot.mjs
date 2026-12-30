// Plan 4 — La fleur s'ouvre : la plante boit, se redresse, une grande fleur rose éclot.
import { prog, mix } from '/lol-motion.mjs';
import * as scenery from '../../look.mjs';

export default (k) => ({
  name: 'La fleur s\'ouvre',
  seconds: 4,
  draw(g, t) {
    const p = prog(t, 0.7, 3.2);                                 // elle boit, puis elle pousse
    const avance = prog(t, 0, 3.6, 'inOut');
    const cam = { x: mix(1330, 1360, avance), zoom: mix(1.45, 1.28, avance) };
    k.camera(g, cam, 1, () => {
      g.save();
      g.translate(960, 872);                                     // le sol du balcon en y=808
      if (p <= 0) {
        scenery.balconSec(k, g);                                 // encore flétrie un instant…
      } else {
        scenery.balconFleur(k, g, { bloom: p });                 // …puis elle se redresse et éclot
        g.save();
        g.translate(430, -400);                                  // au cœur de la fleur
        scenery.etincelles(k, g, { p: prog(t, 2.4, 3.1), t });   // les petites étincelles
        g.restore();
      }
      g.restore();
    });
  },
});