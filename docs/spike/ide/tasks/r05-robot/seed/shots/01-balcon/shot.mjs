// Plan 1 — Le balcon oublié : grand plan qui s'approche doucement du pot flétri.
import { prog, mix } from '/lol-motion.mjs';
import * as scenery from '../../look.mjs';

export default (k) => ({
  name: 'Le balcon oublié',
  seconds: 4,
  draw(g, t) {
    const p = prog(t, 0.4, 3.6, 'inOut');                       // la caméra avance
    const cam = { x: mix(960, 1330, p), zoom: mix(1, 1.5, p) };
    k.camera(g, cam, 1, () => {
      g.save();
      g.translate(960, 872);                                    // le sol du balcon en y=808
      scenery.balconSec(k, g);                                  // la plante pendoue dans son pot
      g.restore();
    });
    k.title(g, 'Le balcon oublié.', { x: 110, y: 80, size: 120, show: prog(t, 0.5, 1.2), gone: prog(t, 2.8, 3.4) });
  },
});