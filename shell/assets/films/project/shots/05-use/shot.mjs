import { breathe } from '/lol-stage.mjs';
import { thing } from '../../look.mjs';
export default (k) => ({
  ground: '#b5503c', size: 'wide', to: 'medium', from: 'front', leave: 'up', set: 'window',
  words: [{ say: 'For a desk, a shelf, a window', on: 'caption', at: 1 }],
  things: (t) => ({
    table: [{ kind: 'box', at: [0.62, 0.74, 0], size: [0.72, 0.035, 0.4], round: 0.02, color: 'white', matter: 'clay' }, ...[0.05, 1.19].map((x) => ({ kind: 'tube', at: [x, 0.35, 0], size: [0.035, 0.33, 0.035], color: 'ink', matter: 'clay' }))],
    thing: thing({ at: [0.85, 0.775, 0], size: 0.62, turn: 14 * t, on: 0.55 }),
    somebody: { kind: 'figure', name: 'person', at: [-0.62, 0, 0.1], high: 1.42, pose: 'type', top: 'd', legs: 'ink', who: 5 },
    page: { kind: 'figure', name: 'laptop', at: [0.24, 0.775, 0.12], high: 0.3, turn: [0, -24 + breathe(t, 2), 0] },
  }),
});
