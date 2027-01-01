// @ts-check
// The two graphs that look through the camera (docs/plans/COMPUTER_SENSES_PLAN.md step 5): what their own code works out, run
// here as the boxes carry it. Count what is on the table: the names, what is left out, the drawing, the last minute. The pose
// game: each figure is itself and no other one, near or far, in a mirror or not, and an arm that is not seen is never right.
import assert from 'node:assert/strict';
import { templateById } from '../../../renderer/chat/computer/tutorial/registry.mjs';
import { sanitizeSvg } from '../../../renderer/chat/design/svg-sanitize.mjs';
import { namedOf, valueOfSeen, eventOfSeen, THINGS } from '../../../renderer/chat/graph/watch.mjs';

const partOf = (/** @type {string} */ id, /** @type {string} */ part) => /** @type {any} */ (templateById(id)).doc.parts.find((/** @type {any} */ p) => p.id === part);
const program = (/** @type {string} */ part) => /** @type {(inputs: any) => any} */ (new Function('inputs', partOf('count-on-a-table', part).settings.code));
const thing = (/** @type {string} */ what, /** @type {number} */ number) => ({ what, ...(number ? { number } : {}), x: 0.1, y: 0.1, w: 0.1, h: 0.1 });

/** A sketch's own code, with the few words of p5 it uses while it listens. `hear` gives it an event at a time. */
function sketch(/** @type {string} */ source, /** @type {string} */ names) {
  /** @type {any} */ let hear;
  let clock = 0;
  const made = new Function('lol', 'millis', 'max', `${source}\nreturn { ${names} };`)({ on: (/** @type {string} */ _t, /** @type {any} */ f) => { hear = f; } }, () => clock, Math.max);
  return { ...made, hear: (/** @type {any} */ e, /** @type {number} */ at = clock) => { clock = at; hear(e); } };
}
const game = () => sketch(partOf('pose-game', 'g_game').settings.source, 'POSES, limbsOf, comparePoses, CLOSE, mine: () => mine');

/** The points of somebody who holds these directions, as Watch gives them: parts of the picture, 0 to 1, in a mirror.
 * @param {number[]} limbs @param {{size?: number, x?: number, y?: number, width?: number, height?: number, mirror?: boolean}} [o] */
function body(limbs, o = {}) {
  const { size = 100, x = 320, y = 160, width = 640, height = 480, mirror = true } = o;
  /** @type {Record<string, {x: number, y: number}>} */ const p = {};
  const put = (/** @type {string} */ name, /** @type {number[]} */ [px, py]) => { p[name] = { x: px / width, y: py / height }; return [px, py]; };
  const go = (/** @type {number[]} */ [px, py], /** @type {number} */ side, /** @type {number} */ angle, /** @type {number} */ long) => [px + side * Math.sin(angle * Math.PI / 180) * long * size, py + Math.cos(angle * Math.PI / 180) * long * size];
  for (const [name, side, arm, leg] of /** @type {[string, number, number, number][]} */ ([['left', mirror ? -1 : 1, 0, 4], ['right', mirror ? 1 : -1, 2, 5]])) {
    const elbow = put(`${name}_elbow`, go(put(`${name}_shoulder`, [x + side * 0.3 * size, y]), side, limbs[arm], 0.5));
    put(`${name}_wrist`, go(elbow, side, limbs[arm + 1], 0.45));
    put(`${name}_ankle`, go(put(`${name}_hip`, [x + side * 0.2 * size, y + 0.9 * size]), side, limbs[leg] === undefined ? 4 : limbs[leg], 1));
  }
  return { points: p, width, height };
}

export default (/** @type {any} */ test) => {
  test('count on a table: by name, without the people, the table, and what was seen for an instant; nothing before the camera', () => {
    const count = program('t_count');
    assert.deepEqual(count({ in: [] }), {}, 'Run all before Start');
    assert.deepEqual(count({ in: [{ job: 'objects', count: 0, found: [] }] }), {});
    const found = [thing('cup', 1), thing('book', 1), thing('cup', 2), thing('cup', 0), thing('person', 1), thing('dining table', 1)];
    assert.deepEqual(count({ in: [{ job: 'objects', count: 6, found }] }), { cup: 2, book: 1 });
    // What the eye says, through Watch's own shape, before the follower has given a number: nothing yet.
    const seen = valueOfSeen('objects', namedOf('objects', [{ c: THINGS.indexOf('cup'), box: [0.1, 0.1, 0.2, 0.2], score: 0.9 }]));
    assert.deepEqual(count({ in: [seen] }), {});
    for (const what of ['person', 'dining table', 'cup', 'bottle', 'book', 'scissors', 'keyboard', 'mouse', 'laptop', 'cell phone', 'bowl', 'spoon', 'apple', 'banana', 'clock', 'vase']) assert.ok(THINGS.includes(what), `${what} is a name it knows`);
    for (const what of ['pen', 'pencil', 'paper']) assert.ok(!THINGS.includes(what), `${what} is not, as the note says`);
  });

  test('count on a table: one square for each thing, in an order that does not move, a picture the box accepts', () => {
    const draw = program('t_draw');
    const squares = (/** @type {string} */ svg) => (svg.match(/<rect x=/g) || []).length;
    const svg = draw({ in: [{ cup: 3, book: 1, zebra: 1 }] });
    assert.equal(squares(svg), 5);
    assert.ok(svg.indexOf('>book<') < svg.indexOf('>cup<') && svg.indexOf('>cup<') < svg.indexOf('>zebra<'));
    assert.match(svg, />5<\/text>/, 'the total');
    for (const s of [svg, draw({ in: [] }), draw({ in: [Object.fromEntries(THINGS.map((n) => [n, 12]))] })]) { const r = sanitizeSvg(s); assert.ok(r.ok, r.error); assert.deepEqual(r.removed || [], []); }
    assert.match(draw({ in: [{}] }), /Put a cup down/);
    assert.equal(squares(draw({ in: [{ cup: 30 }] })), 9, 'a long line stops, the number says the rest');
    assert.match(draw({ in: [Object.fromEntries(THINGS.slice(0, 9).map((n) => [n, 1]))] }), /and 2 more names/);
    // The still example is this same code's drawing.
    assert.equal(partOf('count-on-a-table', 't_chart').settings.source, draw({ in: [{ book: 1, cup: 3, scissors: 2 }] }).replace('On the table now', 'On the table, for example'));
  });

  test('count on a table: the last minute keeps the most at once, and one bad picture is not a change', () => {
    const s = sketch(partOf('count-on-a-table', 't_minute').settings.source, 'now: () => now, most: () => most, steps: () => steps, started: () => started');
    const see = (/** @type {number} */ n, /** @type {number} */ at) => s.hear({ type: 'watch', job: 'objects', found: [...Array.from({ length: n }, (_, i) => thing('cup', i + 1)), thing('person', 1), thing('book', 0)] }, at);
    assert.equal(s.started(), false, 'the example, until the camera speaks');
    for (let at = 0; at <= 1000; at += 100) see(3, at);
    assert.deepEqual([s.now(), s.most()], [3, 3]);
    see(5, 1100); see(3, 1200); see(0, 1300); see(3, 1400); see(3, 2500);
    assert.deepEqual([s.now(), s.most(), s.steps().length], [3, 3, 1], 'two pictures of five cups, and one of none, are mistakes');
    for (let at = 3000; at <= 3600; at += 100) see(1, at);
    assert.deepEqual([s.now(), s.most()], [1, 3], 'two are taken away: the most stays');
    s.hear({ type: 'watch', job: 'objects', count: 0, width: 0, height: 0, found: [], ended: true }, 3700);
    assert.deepEqual([s.now(), s.most()], [0, 3], 'Stop');
    for (let i = 0; i < 300; i += 1) see(i % 2, 5000 + i * 600);
    assert.ok(s.steps().length < 120, `a minute is kept, not the whole lesson: ${s.steps().length}`);
  });

  test('the pose game: each figure is right for itself, and wrong for every other one', () => {
    const { POSES, comparePoses, CLOSE } = game();
    assert.equal(POSES.length, 6);
    const right = (/** @type {any[]} */ mine, /** @type {number[]} */ target) => comparePoses(mine, target).every((/** @type {number} */ c) => c >= CLOSE);
    for (const a of POSES) for (const b of POSES) for (const legs of [6, 4]) {
      const whole = a.limbs.length === 6 ? a.limbs : [...a.limbs, 4, 4];
      assert.equal(right(whole, b.limbs.slice(0, legs)), a === b, `${a.name} held for ${b.name}, ${legs === 4 ? 'arms only' : 'with the legs'}`);
    }
    const star = POSES.find((/** @type {any} */ p) => p.name === 'The star').limbs;
    assert.equal(right([...star.slice(0, 4), 4, 4], star), false, 'the star wants the legs apart');
    assert.equal(right([10, 5, 10, 5, 3, 3], star), false);
    for (const p of POSES) assert.equal(right([10, 5, 10, 5, 3, 3], p.limbs), false, `standing still is not ${p.name}`);
  });

  test('the pose game: the same pose near or far, tall or small, in a wide picture, in a mirror or not', () => {
    const { POSES, limbsOf, comparePoses, CLOSE } = game();
    for (const pose of POSES) {
      for (const o of [{}, { size: 40, x: 90, y: 60 }, { size: 180, x: 400, y: 200 }, { width: 1280, height: 720 }, { width: 480, height: 640 }, { mirror: false }]) {
        const b = body(pose.limbs, o);
        const mine = limbsOf(b.points, b.width, b.height);
        pose.limbs.forEach((/** @type {number} */ want, /** @type {number} */ i) => assert.ok(Math.cos((mine[i] - want) * Math.PI / 180) > 0.9999, `${pose.name} ${JSON.stringify(o)}: limb ${i} is ${mine[i]}, not ${want}`));
        assert.ok(comparePoses(mine, pose.limbs).every((/** @type {number} */ c) => c > 0.99));
      }
    }
    // 30 degrees is close, 45 is not; an arm that goes past the top is as near on the other side.
    const close = (/** @type {number} */ a, /** @type {number} */ b) => comparePoses([a], [b])[0] >= CLOSE;
    assert.deepEqual([close(70, 90), close(45, 90), close(-175, 175), close(-10, 10), close(-90, 90)], [true, false, true, true, false]);
  });

  test('the pose game: an arm that is not seen is never right, the legs can be out of the picture, and nobody is nobody', () => {
    const g = game();
    const b = body([90, 90, 90, 90]);
    delete b.points.left_wrist;
    const mine = g.limbsOf(b.points, b.width, b.height);
    assert.equal(mine[1], null);
    assert.deepEqual(g.comparePoses(mine, [90, 90, 90, 90]).map(Math.round), [1, 0, 1, 1]);
    for (const n of ['left_ankle', 'right_ankle']) delete b.points[n];
    assert.deepEqual(g.limbsOf(b.points, b.width, b.height).slice(4), [null, null]);
    assert.equal(g.limbsOf({}, 640, 480), null);
    // What the box really sends: a person, no one, a hand when the box looks for hands, the end.
    const dots = Array.from({ length: 33 }, (_, i) => [0.5 + i / 100, 0.2 + i / 50, 0.9]);
    g.hear(eventOfSeen('body', namedOf('body', [{ points: dots }], { mirror: true }), { width: 640, height: 480 }));
    assert.equal(g.mine().length, 6);
    g.hear(eventOfSeen('body', [], { width: 640, height: 480 }));
    assert.equal(g.mine(), null);
    g.hear({ type: 'watch', job: 'hands', width: 640, height: 480, found: [{ what: 'hand', points: { wrist: { x: 0, y: 0 } } }] });
    assert.equal(g.mine(), null);
    g.hear({ type: 'watch', job: 'body', count: 0, width: 0, height: 0, found: [], ended: true });
    assert.equal(g.mine(), null);
  });
};
