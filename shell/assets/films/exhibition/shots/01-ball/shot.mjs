import { out, breathe } from '/lol-stage.mjs';
import { chrome } from '../../look.mjs';
export default (k) => ({
  ground: 'night', mirror: 0.35, size: 'close', to: 'medium', from: 'right low', leave: 'left',
  words: [{ say: 'Shapes of light', on: 'wall', at: 1.1, glow: 1 }],
  things: (t) => ({
    ring: { kind: 'ring', at: [0.2, 0.92, 0], size: [0.8, 0, 0.11], turn: [0, 34 + 4 * breathe(t, 1), 0], color: 'a', matter: 'lacquer', glow: 0.5 * out(t, 0.8, 1.6) },
    ball: chrome(-1.1 + 1.45 * out(t, -0.5, 1.6), 0.36, 0.36, 0.55),
  }),
});
