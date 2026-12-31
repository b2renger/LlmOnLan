import { spring, out, breathe } from '/lol-stage.mjs';
import { chrome } from '../../look.mjs';
export default (k) => ({
  ground: '#e7a92c', size: 'close', to: 'medium', from: 'front', set: 'plain',
  words: [{ say: 'Welcome', on: 'floor', at: 0.9, color: 'ink' }, { say: 'Thursday 3 April, 6 pm · Main gallery', on: 'caption', at: 1.5 }],
  things: (t) => ({
    ring: { kind: 'ring', at: [-0.2, 1.12 - 2 * (1 - spring(t, -0.2, 1.1, 0.45)), -1], size: [1.15, 0, 0.1], turn: [0, 16 * Math.sin(t * 0.9), 0], color: 'a', matter: 'lacquer' },
    one: { kind: 'figure', name: 'person', at: [-1.35, 0, 0], high: 1.45, pose: 'point', top: 'a', legs: 'ink', who: 2 },
    two: { kind: 'figure', name: 'person', at: [0.95, 0, -0.1], high: 1.5, pose: 'think', top: 'white', legs: 'b', who: 6, face: -1 },
    three: { kind: 'figure', name: 'person', at: [2.2 - 0.6 * out(t, -0.2, 1.6), 0, 0.1], high: 1.4, pose: t < 1.2 ? 'walk' : 'wave', top: 'b', legs: 'ink', who: 9, face: -1 },
    work: [{ kind: 'box', at: [-0.2, 0.3, 0], size: [0.3, 0.3, 0.3], round: 0.02, color: 'white', matter: 'clay' }, chrome(-0.2, 0.92 + 0.012 * breathe(t, 1), 0.32 * spring(t, -0.3, 0.7, 0.4) + 0.001)],
  }),
});
