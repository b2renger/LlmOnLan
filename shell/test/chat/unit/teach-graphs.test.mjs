// @ts-check
// The two graphs of printed tags and of a picture to follow (docs/plans/TEACH_A_MODEL_PLAN.md): what their own sketches work out, run
// here as the boxes carry them. What is drawn and heard: chat-harness/scenarios/k81-follow-real.mjs.
import assert from 'node:assert/strict';
import table from '../../../renderer/chat/computer/templates/table-that-plays.mjs';
import poster from '../../../renderer/chat/computer/templates/poster-comes-alive.mjs';
import { namedOf, eventOfSeen } from '../../../renderer/chat/graph/watch.mjs';

/** A sketch's own code, with the few words of p5 it uses while it listens. */
function sketch(/** @type {any} */ template, /** @type {string} */ names) {
  /** @type {any} */ let hear;
  let clock = 0;
  const source = template.doc.parts.find((/** @type {any} */ p) => p.type === 'preview').settings.source;
  const made = new Function('lol', 'millis', 'sin', 'cos', 'abs', 'radians', 'constrain', 'loadImage', `${source}\nreturn { ${names} };`)(
    { on: (/** @type {string} */ _t, /** @type {any} */ f) => { hear = f; } }, () => clock, Math.sin, Math.cos, Math.abs, (/** @type {number} */ a) => a * Math.PI / 180, (/** @type {number} */ v, /** @type {number} */ a, /** @type {number} */ b) => Math.min(b, Math.max(a, v)), () => {});
  return { ...made, hear: (/** @type {any} */ e, /** @type {number} */ at = clock) => { clock = at; hear(e); }, wait: (/** @type {number} */ ms) => { clock += ms; } };
}
const size = { width: 1280, height: 720 };
/** What a ▶ Live sketch hears for a tag seen from the front at this place, turned clockwise. */
const tag = (/** @type {number} */ id, /** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ turn) => {
  const a = turn * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return { id, corners: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + (u * c - v * s) * 0.05, y + (u * s + v * c) * 0.09]), R: [c, s, 0, s, -c, 0, 0, 0, -1], t: [0, 0, 10] };
};

/** @param {(name: string, fn: () => any) => void} test */
export default (test) => {
  test('a table that plays: an example until the camera speaks; a tag stays for a short loss and then goes; higher is louder, turned is brighter', () => {
    const s = sketch(table, 'here, loudness, brightness, NOTES, COLOURS, table');
    assert.deepEqual(Object.keys(s.here()), ['1', '3', '5'], 'the example');
    assert.equal(s.NOTES.length, 12);
    assert.equal(s.COLOURS.length, 12, 'a colour for each tag of the sheet');
    const see = (/** @type {any[]} */ tags) => ({ ...eventOfSeen('tags', namedOf('tags', tags), size) });
    s.hear(see([tag(4, 0.3, 0.2, 90), tag(7, 0.6, 0.8, 0)]), 1000);
    assert.deepEqual(Object.keys(s.here()), ['4', '7']);
    assert.equal(s.here()[4].turn, 90, 'clockwise, as the sketch turns');
    assert.ok(s.loudness(s.here()[4]) > 2 * s.loudness(s.here()[7]), 'the one that is higher is louder');
    assert.ok(s.brightness(s.here()[4]) > 3 * s.brightness(s.here()[7]));
    s.hear(see([tag(7, 0.6, 0.8, 0)]), 1200);
    assert.deepEqual(Object.keys(s.here()), ['4', '7'], 'lost for a moment: it goes on');
    s.hear(see([tag(7, 0.6, 0.8, 0)]), 1400);
    assert.deepEqual(Object.keys(s.here()), ['7']);
    s.hear({ type: 'watch', job: 'hands', count: 1, found: [{ what: 'hand', x: 0, y: 0, w: 1, h: 1 }] });
    assert.deepEqual(Object.keys(s.here()), ['7'], 'another thing to look for changes nothing');
  });

  test('the poster that moves: the page is laid on the four corners, and its middle is where a camera sees it', () => {
    const { lay, CORNERS, hear } = sketch(poster, 'lay, CORNERS');
    // A sheet 1 by 1.4, tilted, three away from a camera: true places of its corners and of its middle.
    const seen = (/** @type {number} */ u, /** @type {number} */ v) => { const X = u - 0.5, Y = (v - 0.5) * 1.4, a = 0.8, z = 3 + X * Math.sin(a) + 0.4 * Y; return { x: 0.5 + X * Math.cos(a) / z, y: 0.5 + Y / z }; };
    const to = lay([seen(0, 0), seen(1, 0), seen(1, 1), seen(0, 1)]);
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 0.5], [0.25, 0.9]]) { const p = to(u, v), q = seen(u, v); assert.ok(Math.hypot(p.x - q.x, p.y - q.y) < 1e-9, `${u} ${v}`); }
    // Seen from the front it is not tilted at all: the same sum must hold.
    const flat = lay([{ x: 0.2, y: 0.1 }, { x: 0.6, y: 0.1 }, { x: 0.6, y: 0.9 }, { x: 0.2, y: 0.9 }])(0.5, 0.5);
    assert.ok(Math.hypot(flat.x - 0.4, flat.y - 0.5) < 1e-9);
    const [f] = namedOf('picture', [tag(0, 0.5, 0.5, 0)]);
    assert.deepEqual(Object.keys(f.points || {}), CORNERS, 'the sketch and the Watch box name the corners alike');
    hear({ type: 'watch', job: 'picture', found: [] });
  });
};
