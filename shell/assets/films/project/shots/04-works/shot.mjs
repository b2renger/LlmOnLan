import { out, breathe } from '/lol-stage.mjs';
import { thing } from '../../look.mjs';
export default (k) => ({
  ground: 'night', mirror: 0.35, size: 'macro', to: 'medium', from: 'right low', leave: 'out',
  words: [{ say: 'It works', on: 'wall', at: 1.2, glow: 1 }],
  things: (t) => { const flick = t < 0.35 ? 0 : t < 0.45 ? 0.7 : t < 0.6 ? 0.1 : out(t, 0.6, 1.1); return { thing: thing({ on: flick, turn: -26 + 9 * t + breathe(t, 1) }) }; },
});
