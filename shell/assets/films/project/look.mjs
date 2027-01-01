import { group } from '/lol-stage.mjs';
/** The thing: a foot, a ring that stands on it, a light in its middle. `apart`: how far the parts are from their place. */
export const thing = ({ at = [0, 0, 0], turn = 0, on = 1, size = 1, foot = 0, ring = 0, light = 0, spin = 0 } = {}) => group([
  { kind: 'disc', at: [0, 0.06 - foot * 0.5, 0], size: [0.42, 0.06, 0.42], round: 0.03, color: 'c', matter: 'brushed' },
  { kind: 'ring', at: [0, 0.68 + ring * 1.5, 0], size: [0.5, 0, 0.065], turn: [spin, 0, 0], matter: 'chrome' },
  { kind: 'ball', at: [light * 1.6, 0.68 + Math.abs(light) * 0.3, 0], size: [0.23, 0.23, 0.23], color: on > 0.1 ? '#ffe2ae' : 'white', matter: 'clay', glow: 2.2 * on },
], { at, turn: [0, turn, 0], size });
