// @ts-check
// The two graphs that look through the camera (docs/plans/COMPUTER_SENSES_PLAN.md step 5): what their own code works out, run
// here as the boxes carry it. Count what is on the table: the names, what is left out, the last minute. The pose
// game: each figure is itself and no other one, near or far, in a mirror or not, and an arm that is not seen is never right.
import assert from 'node:assert/strict';
import { templateById } from '../../../renderer/chat/computer/tutorial/registry.mjs';
import { namedOf, valueOfSeen, eventOfSeen, THINGS } from '../../../renderer/chat/graph/watch.mjs';

const partOf = (/** @type {string} */ id, /** @type {string} */ part) => /** @type {any} */ (templateById(id)).doc.parts.find((/** @type {any} */ p) => p.id === part);
const thing = (/** @type {string} */ what, /** @type {number} */ number) => ({ what, ...(number ? { number } : {}), x: 0.1, y: 0.1, w: 0.1, h: 0.1 });

/** A sketch's own code, with the few words of p5 it uses while it listens. `hear` gives it an event at a time. */
function sketch(/** @type {string} */ source, /** @type {string} */ names) {
  /** @type {any} */ let hear;
  let clock = 0;
  const made = new Function('lol', 'millis', `${source}\nreturn { ${names} };`)({ on: (/** @type {string} */ _t, /** @type {any} */ f) => { hear = f; } }, () => clock);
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

/** The table as the box after the Code box gets it. @param {string} md @returns {Record<string, number>} */
const table = (md) => Object.fromEntries(md.split('\n').slice(2).map((l) => l.split('|').map((c) => c.trim())).map(([, name, n]) => [name, Number(n)]));

export default (/** @type {any} */ test) => {
  test('count on a table: by name, without the people, the table, and what was seen for an instant; nothing before the camera', () => {
    const count = /** @type {(inputs: any) => string} */ (/** @type {any} */ (new Function('inputs', partOf('count-on-a-table', 't_count').settings.code)));
    const none = 'Nothing I know. Put a cup down.';
    assert.equal(count({ in: [] }), none, 'Run all before Start');
    assert.equal(count({ in: [{ job: 'objects', count: 0, found: [] }] }), none);
    const found = [thing('cup', 1), thing('book', 1), thing('cup', 2), thing('cup', 0), thing('person', 1), thing('dining table', 1)];
    const said = count({ in: [{ job: 'objects', count: 6, found }] });
    assert.deepEqual(table(said), { cup: 2, book: 1 });
    assert.ok(said.indexOf('book') < said.indexOf('cup'), 'by name, so that no line jumps');
    // What the eye says, through Watch's own shape, before the follower has given a number: nothing yet.
    const seen = valueOfSeen('objects', namedOf('objects', [{ c: THINGS.indexOf('cup'), box: [0.1, 0.1, 0.2, 0.2], score: 0.9 }]));
    assert.equal(count({ in: [seen] }), none);
    for (const what of ['person', 'dining table', 'cup', 'bottle', 'book', 'scissors', 'keyboard', 'mouse', 'laptop', 'cell phone', 'bowl', 'spoon', 'apple', 'banana', 'clock', 'vase']) assert.ok(THINGS.includes(what), `${what} is a name it knows`);
    for (const what of ['pen', 'pencil', 'paper']) assert.ok(!THINGS.includes(what), `${what} is not, as the note says`);
  });

  test('count on a table: the sketch remembers the last minute and the most at once, and one bad picture is not a change', () => {
    const s = sketch(partOf('count-on-a-table', 't_drawing').settings.source, 'now: () => now(steps), most: () => mostOf(steps), steps: () => steps, started: () => started, EXAMPLE, mostOf');
    const see = (/** @type {Record<string, number>} */ on, /** @type {number} */ at) => s.hear({ type: 'watch', job: 'objects', found: [...Object.entries(on).flatMap(([what, n]) => Array.from({ length: n }, (_, i) => thing(what, i + 1))), thing('person', 1), thing('book', 0)] }, at);
    assert.equal(s.started(), false, 'the example, until the camera speaks');
    assert.deepEqual(s.mostOf(s.EXAMPLE), { book: 1, cup: 4, scissors: 1 });
    for (let at = 0; at <= 1000; at += 100) see({ cup: 3 }, at);
    assert.deepEqual([s.now(), s.most()], [{ cup: 3 }, { cup: 3 }]);
    see({ cup: 5 }, 1100); see({ cup: 3 }, 1200); see({}, 1300); see({ cup: 3, vase: 1 }, 1400); see({ cup: 3 }, 2500);
    assert.deepEqual([s.now(), s.most(), s.steps().length], [{ cup: 3 }, { cup: 3 }, 1], 'five cups for a picture, none for another, a vase for a third: mistakes');
    // A thing that comes and goes in every other picture does not hold back the others.
    for (let at = 3000; at <= 3600; at += 100) see({ cup: 1, book: 1, ...(at % 200 ? { vase: 1 } : {}) }, at);
    assert.deepEqual([s.now(), s.most()], [{ cup: 1, book: 1 }, { cup: 3, book: 1 }], 'two are taken away, a book is put down: the most stays');
    s.hear({ type: 'watch', job: 'objects', count: 0, width: 0, height: 0, found: [], ended: true }, 3700);
    assert.deepEqual([s.now(), s.most()], [{}, { cup: 3, book: 1 }], 'Stop');
    for (let i = 0; i < 300; i += 1) see({ cup: i % 2 }, 5000 + i * 600);
    assert.ok(s.steps().length <= 102 && !s.most().book, `a minute is kept, not the whole lesson: ${s.steps().length} steps, ${JSON.stringify(s.most())}`);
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

  // What the real body model read through the graph on 2027-01-01, on shaded figures we drew (a slim and a broad build, each limb
  // about ten degrees off): left arm, left forearm, right arm, right forearm, the two legs. The last two stars have easy legs.
  const READ = /** @type {Record<string, number[][]>} */ ({
    'The cactus': [[76, -175, 98, 168, 3, 2], [78, -174, 96, 173, 5, 4], [95, 168, 79, -177, 3, 2], [96, 170, 80, -173, 5, 4]],
    'One arm up': [[160, -178, 22, -2, 3, 4], [156, -178, 23, 0, 4, 5], [178, 168, 6, 11, 3, 5], [175, 165, 9, 10, 4, 4]],
    'The big T': [[77, 96, 97, 87, 4, 2], [76, 99, 98, 83, 5, 4], [96, 80, 79, 97, 3, 3], [98, 79, 80, 99, 5, 4]],
    'Arms up': [[158, 180, 176, 168, 3, 3], [153, 179, 173, 167, 5, 4], [178, 163, 155, -178, 4, 2], [176, 160, 151, -172, 4, 4]],
    'The letter L': [[164, -180, 92, 87, 4, 3], [156, -175, 95, 84, 5, 5], [179, 165, 77, 97, 4, 3], [178, 163, 77, 99, 5, 5]],
    'The star': [[117, 136, 132, 125, 28, 45], [115, 139, 132, 126, 30, 45], [133, 122, 117, 137, 45, 28], [134, 121, 117, 139, 46, 29], [122, 132, 126, 129, 19, 22], [120, 135, 127, 129, 21, 23]],
  });
  test('the pose game: what the real model reads of somebody ten degrees off wins that pose and no other, standing or arms only', () => {
    const { POSES, comparePoses, CLOSE } = game();
    assert.deepEqual(POSES.map((/** @type {any} */ p) => p.name).sort(), Object.keys(READ).sort(), 'a new figure is read by the real model first');
    for (const [name, all] of Object.entries(READ)) for (const mine of all) for (const p of POSES) for (const legs of [6, 4]) {
      assert.equal(comparePoses(mine, p.limbs.slice(0, legs)).every((/** @type {number} */ c) => c >= CLOSE), p.name === name, `${mine} for ${p.name}, ${legs === 4 ? 'arms only' : 'with the legs'}`);
    }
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
