import { out, both, breathe } from '/lol-stage.mjs';
export default (k) => ({
  ground: '#0f1c3d', mirror: 0.4, size: 'close', to: 'medium', from: 'left low', leave: 'up',
  words: [{ say: '3 April to 30 June', on: 'wall', at: 1.2, glow: 0.8 }],
  things: (t) => ({
    glass: [
      { kind: 'box', at: [-0.62, 0.5, 0], size: [0.26, 0.5, 0.14], round: 0.05, turn: [0, 18, 0], color: 'a', matter: 'glass' },
      { kind: 'box', at: [0.06, 0.74, 0], size: [0.24, 0.74, 0.14], round: 0.05, turn: [0, -12, 0], color: 'c', matter: 'glass' },
      { kind: 'box', at: [0.7, 0.4, 0], size: [0.28, 0.4, 0.14], round: 0.05, turn: [0, 22, 0], color: 'd', matter: 'glass' },
    ],
    light: { kind: 'ball', at: [-0.9 + 1.7 * both(t, 0.2, 2.6), 0.55 + 0.05 * breathe(t, 3), -0.62], size: [0.17, 0.17, 0.17], color: '#fff1c9', glow: 1.2 + 1.4 * out(t, 0.1, 1) },
  }),
});
