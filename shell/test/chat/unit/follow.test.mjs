// @ts-check
// "The same one again" (graph/follow.mjs; docs/plans/COMPUTER_SENSES_PLAN.md step 3). The Done when, "a cup taken away and
// brought back keeps its number, eight times out of ten", is scored on what the real model saw on a film of ours
// (fixtures/watch/cups.json says how it was made). The follower was tuned on ANOTHER film, never on this one.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createFollower, alike } from '../../../renderer/chat/graph/follow.mjs';
import { namedOf } from '../../../renderer/chat/graph/watch.mjs';

const film = JSON.parse(fs.readFileSync(new URL('../fixtures/watch/cups.json', import.meta.url), 'utf8'));

const shared = (/** @type {any} */ a, /** @type {any} */ b) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w <= 0 || h <= 0 ? 0 : w * h / (a.w * a.h + b.w * b.h - w * h);
};

const between = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ k) => a + (b - a) * k;
/** What was seen `k` of the way from one picture to the next: each thing goes in a straight line to the nearest of its name.
 * @param {any[]} a @param {any[]} b @param {number} k */
function amid(a, b, k) {
  const left = new Set(b);
  return a.map((t) => {
    const [far, to] = [...left].filter((u) => u.what === t.what).map((u) => /** @type {[number, any]} */ ([Math.hypot(t.x - u.x + (t.w - u.w) / 2, t.y - u.y + (t.h - u.h) / 2), u])).sort((p, q) => p[0] - q[0])[0] || [1, null];
    if (far > 0.25) return t;
    left.delete(to);
    return { ...t, ...Object.fromEntries(['x', 'y', 'w', 'h'].map((s) => [s, between(t[s], to[s], k)])), colours: t.colours && to.colours ? t.colours.map((/** @type {number} */ v, /** @type {number} */ i) => between(v, to.colours[i], k)) : t.colours };
  });
}

/** The film through a follower, looked at `perSec` times a second: the number each true cup carries (0: none yet), and when,
 * counted in the film's own pictures (five a second). @param {number} perSec @returns {{at: number, of: Record<string, number>}[]} */
function play(perSec) {
  const follow = createFollower();
  const pictures = film.frames.flatMap((/** @type {any} */ f) => {
    const seen = namedOf('objects', film.seen[f.p].map((/** @type {any} */ s) => ({ ...s, score: 1, colours: s.colours && Array.from({ length: 32 }, (_, i) => s.colours[i] || 0) })));
    return Array.from({ length: f.n }, () => ({ seen, truth: f.truth }));
  });
  /** @type {any[]} */ const rows = [];
  for (let n = 0; n * 5 / perSec <= pictures.length - 1; n++) {
    const at = n * 5 / perSec, i = Math.floor(at + 1e-9), k = Math.max(0, at - i);
    const a = pictures[i], b = pictures[i + 1] || a;
    const list = follow(k ? amid(a.seen, b.seen, k) : a.seen, at * 200);
    /** @type {Record<string, number>} */ const of = {};
    for (const [id, box] of Object.entries(/** @type {Record<string, number[]>} */ (a.truth))) {
      const [x, y, w, h] = box.map((v, j) => between(v, (b.truth[id] || box)[j], k));
      const best = list.map((t) => /** @type {[number, any]} */ ([shared(t, { x, y, w, h }), t])).sort((p, q) => q[0] - p[0])[0];
      if (best && best[0] > 0.45) of[id] = best[1].number || 0;
    }
    rows.push({ at, of });
  }
  return rows;
}

const RED = Array.from({ length: 32 }, (_, i) => (i === 2 ? 0.8 : i === 24 ? 0.2 : 0));
const BLUE = Array.from({ length: 32 }, (_, i) => (i === 17 ? 0.8 : i === 24 ? 0.2 : 0));
const thing = (/** @type {number} */ x, /** @type {any} */ colours, what = 'cup') => /** @type {any} */ ({ what, x, y: 0.5, w: 0.1, h: 0.1, colours });

/** @param {(name: string, fn: () => any) => void} test */
export default (test) => {
  // A processor looks four or five times a second, a graphics card up to fifty. Between two pictures of the film, which was
  // seen at five, the boxes are drawn in a straight line (a real model at fifty was not tried).
  for (const perSec of [4, 5, 15, 25, 50]) test(`follow: a cup taken away and brought back keeps its number, at least eight times out of ten, on a film looked at ${perSec} times a second`, () => {
    const rows = play(perSec);
    const during = (/** @type {number} */ a, /** @type {number} */ b) => rows.filter((r) => r.at > a - 1e-6 && r.at < b + 1e-6).map((r) => r.of);
    const mine = /** @type {any} */ (during(0, 7).at(-1)).red;
    assert.ok(mine > 0, 'the red cup had a number before it left');
    let kept = 0, strict = 0, from = 0;
    for (const [, to] of film.returns) {
      const trip = during(from, to - 1);
      const back = /** @type {any} */ (trip.at(-1)).red === mine;
      // Strict: and no other cup carried that number meanwhile, not even for one picture in the hand that brings it.
      const taken = trip.some((r) => Object.entries(r).some(([id, n]) => id !== 'red' && n === mine));
      kept += back ? 1 : 0;
      strict += back && !taken ? 1 : 0;
      // A cup of another colour, put down in its place, never has its number.
      for (const r of during(to - 4, to - 1)) for (const [id, n] of Object.entries(r)) assert.ok(id === 'red' || n !== mine, `${id} at rest has the red cup's number`);
      from = to;
    }
    assert.equal(film.returns.length, 10);
    assert.ok(kept === 10 && strict >= 8, `kept ${kept} of 10, and ${strict} with no other cup ever carrying its number`);
  });

  test('follow: position first: a thing that moves keeps its number; a new one gets the next', () => {
    const follow = createFollower();
    let out = [];
    for (let i = 0; i < 14; i++) out = follow([thing(0.1 + Math.max(0, i - 3) * 0.05, RED), ...(i > 3 ? [thing(0.9, BLUE)] : [])], i * 200);
    assert.deepEqual(out.map((t) => t.number), [1, 2]);
  });

  test('follow: a number comes after three pictures, not one: a mistake of the model has none', () => {
    const follow = createFollower();
    assert.equal(follow([thing(0.1, RED)], 0)[0].number, undefined);
    follow([], 200);
    assert.equal(follow([thing(0.8, RED)], 2000)[0].number, undefined);
    follow([thing(0.8, RED)], 2200);
    assert.equal(follow([thing(0.8, RED)], 2400)[0].number, 1);
  });

  test('follow: a person is known by place only: gone for two seconds, the next one is a new number', () => {
    const follow = createFollower();
    let out = [];
    for (let i = 0; i < 5; i++) out = follow([thing(0.5, null, 'person')], i * 200);
    assert.equal(out[0].number, 1);
    for (let i = 0; i < 5; i++) out = follow([thing(0.5, null, 'person')], 3000 + i * 200);
    assert.equal(out[0].number, 2, 'nothing about the first person was kept to know them by');
  });

  test('follow: what it loses: another colour is another thing, and a second follower knows nothing of the first', () => {
    const run = (/** @type {any} */ f, /** @type {number[]} */ c, /** @type {number} */ at) => { let o = []; for (let i = 0; i < 5; i++) o = f([thing(0.5, c)], at + i * 200); return o[0].number; };
    const follow = createFollower();
    assert.equal(run(follow, RED, 0), 1);
    assert.equal(run(follow, BLUE, 5000), 2);
    assert.equal(run(follow, RED, 10000), 1);
    assert.equal(run(createFollower(), BLUE, 0), 1);
    assert.ok(alike(RED, RED) > 0.99 && alike(RED, BLUE) < 0.3);
  });
};
