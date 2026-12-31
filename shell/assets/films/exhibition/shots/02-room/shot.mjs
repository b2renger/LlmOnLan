import { spring, breathe, around } from '/lol-stage.mjs';
import { chrome, plinth } from '../../look.mjs';
export default (k) => ({
  ground: 'day', size: 'medium', to: 'medium', turn: 24, from: 'left', leave: 'in',
  words: [{ say: 'Twenty works, ten artists', on: 'caption', at: 1.1 }],
  things: (t) => {
    const h = [0.56, 0.86, 0.36].map((x, i) => x * spring(t, -0.25 + i * 0.22, 0.9, 0.35)); const turn = 26 * t;
    return {
      left: [plinth(-0.95, h[0]), { kind: 'cone', at: [-0.95, h[0] + 0.34, 0], size: [0.26, 0.34, 0.01], round: 0.03, turn: [0, turn, 0], color: 'c', matter: 'clay' }],
      middle: [plinth(0, h[1]), chrome(0, h[1] + 0.3 + 0.01 * breathe(t, 2), 0.3)],
      right: [plinth(0.95, h[2]), ...around(5, { kind: 'box', at: [0, 0.27, 0], size: [0.07, 0.2, 0.07], round: 0.03, color: 'a', matter: 'lacquer' }, { at: [0.95, h[2] + 0.5, 0], turn: turn * 1.4 })],
    };
  },
});
