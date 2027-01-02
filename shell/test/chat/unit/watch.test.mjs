// @ts-check
// The Watch box without a camera (docs/plans/COMPUTER_SENSES_PLAN.md): what was seen as names and numbers (graph/watch.mjs),
// and the loop from ● Start to the end (graph/parts/watch.mjs) with a camera, an eye and a clock that are pretend. The real
// camera door and the page around it: chat-harness/scenarios/k55-watch.mjs.
import assert from 'node:assert/strict';
import { namedOf, valueOfSeen, eventOfSeen, THINGS, WATCH_JOBS } from '../../../renderer/chat/graph/watch.mjs';
import { watch, watchPart, viewFrom } from '../../../renderer/chat/graph/parts/watch.mjs';
import { climbOf, CLIMB_MAX } from '../../chat-harness/scenarios/k56-watch-real.mjs';

/** 21 points of a hand in a row, or 33 of a body. @param {number} n @param {(i: number) => number[]} at */
const row = (n, at) => Array.from({ length: n }, (_, i) => at(i));

/** Everything the loop touches, written down in order. `stopAt`: the signal goes when that line is written.
 * @param {{stopAt?: string, pictures?: number, answer?: (n: number) => any, load?: any, camera?: () => any}} [w] */
function world(w = {}) {
  const ac = new AbortController();
  /** @type {string[]} */ const log = [];
  /** @type {any[]} */ const snaps = [];
  let n = 0;
  let open = 0;
  const note = (/** @type {string} */ s) => { log.push(s); if (s === w.stopAt) ac.abort(); };
  const later = (/** @type {any} */ v) => new Promise((r) => setTimeout(() => r(v), 1));
  const o = {
    signal: ac.signal,
    files: async (/** @type {any} */ percent) => { note('files'); percent(50); return later([new Uint8Array(1)]); },
    eye: () => {
      note('eye');
      return {
        load: async () => { note('load'); return later(w.load || { on: 'CPU', asked: [] }); },
        see: async (/** @type {any} */ f, /** @type {number} */ at) => { note(`see ${f.n} at ${at}`); return later(w.answer ? w.answer(f.n) : { seen: [], ms: 5, asked: [] }); },
        close: () => log.push('eye closed'),
      };
    },
    camera: async () => {
      note('camera');
      if (w.camera) return w.camera();
      open++;
      return later({ next: async () => (n >= (w.pictures || 3) ? null : { n: ++n, close: () => log.push(`picture ${n} dropped`) }), close: () => { open--; log.push('camera closed'); } });
    },
    seen: () => 1,
    change: (/** @type {any} */ p) => snaps.push(p),
    now: () => 1000,                      // a clock that stands still: the models still get one that goes forward
  };
  return { o, log, snaps, ac, opened: () => open };
}

/** @param {(name: string, fn: () => any) => void} test */
export default (test) => {
  test('watch: the long run\'s memory check reads the low points of a sawtooth: a leak fails, a collector\'s tooth does not', () => {
    // Ten minutes of objects on a graphics card, a reading every 30 s (2026-12-31).
    const read = [1337, 1728, 1734, 1532, 1454, 1452, 1398, 1322, 1704, 1606, 1477, 1436, 1422, 1324, 1713, 1667, 1601, 1539, 1704, 1761];
    assert.equal(climbOf(read), 2);
    const leak = (/** @type {number} */ mb) => climbOf(read.map((v, i) => v + mb * i));
    assert.ok(leak(30) >= CLIMB_MAX, `30 MB more at each reading: ${leak(30)}`);
    assert.equal(CLIMB_MAX, 200);
    assert.equal(climbOf([600, 610, 590, 605]), -10, 'a short run, and one that goes down');
  });

  test('watch: a hand in names, as in a mirror; a point out of the picture has no name', () => {
    const points = row(21, (i) => [i === 8 ? 1.2 : 0.2 + i * 0.01, 0.5 + i * 0.01, 0]);
    const [f] = namedOf('hands', [{ points: points.map((p) => p.slice(0, 2)), side: 'Right' }], { mirror: true });
    assert.equal(f.what, 'hand');
    assert.equal(f.side, 'right', 'a mirror does not change whose hand it is');
    assert.deepEqual(f.points && f.points.wrist, { x: 0.8, y: 0.5 });
    assert.equal(f.points && 'index_finger_tip' in f.points, false);
    assert.equal(f.dots && f.dots[8], null);
    assert.equal(f.x, 0.6);
    const [g] = namedOf('hands', [{ points: points.map((p) => p.slice(0, 2)), side: 'Right' }]);
    assert.deepEqual(g.points && g.points.wrist, { x: 0.2, y: 0.5 });
  });

  test('watch: a body\'s hidden points have no name; a face has nine and its mesh goes to the sketch only', () => {
    const [b] = namedOf('body', [{ points: row(33, (i) => [0.5 + i / 100, i / 40, i === 15 ? 0.2 : 0.9]) }]);
    assert.equal(Object.keys(b.points || {}).length, 32);
    assert.equal(b.points && b.points.left_wrist, undefined);
    const list = namedOf('face', [{ points: row(478, (i) => [0.3 + i / 2000, 0.4 + i / 2000]) }]);
    const v = valueOfSeen('face', list);
    assert.deepEqual(Object.keys(v.found[0]).sort(), ['h', 'points', 'w', 'what', 'x', 'y']);
    assert.equal(Object.keys(v.found[0].points || {}).length, 9);
    assert.ok(JSON.stringify(v).length < 600);
    const e = eventOfSeen('face', list, { width: 640, height: 480 });
    assert.equal(/** @type {any} */ (e.found[0]).dots.length, 478);
    assert.deepEqual([e.type, e.job, e.count, e.width, e.height], ['watch', 'face', 1, 640, 480]);
  });

  test('watch: an object is a name and a box; its colours stay in the box that watches', () => {
    assert.equal(THINGS.length, 80);
    assert.deepEqual([THINGS[0], THINGS[41], THINGS[79]], ['person', 'cup', 'toothbrush']);
    const list = namedOf('objects', [{ c: 41, score: 0.9, box: [0.1, 0.2, 0.3, 0.5], colours: [1] }], { mirror: true });
    assert.deepEqual(valueOfSeen('objects', list), { job: 'objects', count: 1, found: [{ what: 'cup', x: 0.7, y: 0.2, w: 0.2, h: 0.3 }] });
    assert.deepEqual(namedOf('objects', null), []);
    assert.deepEqual(namedOf('taste', [{ points: [] }]), []);
  });

  test('watch: the camera is opened last, one picture at a time, each dropped; the clock only goes forward', async () => {
    const w = world({ pictures: 2 });
    assert.equal(await watch(/** @type {any} */ (w.o)), '');
    assert.deepEqual(w.log, ['files', 'eye', 'load', 'camera', 'see 1 at 1000', 'picture 1 dropped', 'see 2 at 1001', 'picture 2 dropped', 'camera closed', 'eye closed']);
    assert.deepEqual(w.snaps.map((s) => s.state).filter(Boolean), ['getting', 'starting', 'on', 'on']);
    assert.deepEqual(w.snaps.filter((s) => s.camera).length, 1);
  });

  test('watch: a graphics card that refuses is said, not kept quiet', async () => {
    const w = world({ pictures: 1, load: { on: 'cpu', why: 'WebGPU is not supported', asked: [] } });
    await watch(/** @type {any} */ (w.o));
    assert.deepEqual(w.snaps.filter((s) => s.by).map((s) => [s.by, s.why]), [['cpu', 'WebGPU is not supported']]);
    const ok = world({ pictures: 1, load: { on: 'gpu', why: '', asked: [] } });
    await watch(/** @type {any} */ (ok.o));
    assert.deepEqual(ok.snaps.filter((s) => s.by).map((s) => [s.by, s.why]), [['gpu', '']]);
  });

  test('watch: Stop at any moment closes what was opened, opens nothing more, and says nothing', async () => {
    for (const stopAt of ['files', 'eye', 'load', 'camera', 'see 1 at 1000']) {
      const w = world({ stopAt });
      assert.equal(await watch(/** @type {any} */ (w.o)), '', stopAt);
      assert.equal(w.opened(), 0, `${stopAt}: no camera is left open`);
      if (['files', 'eye', 'load'].includes(stopAt)) assert.ok(!w.log.includes('camera'), `${stopAt}: the camera was not asked for`);
      if (w.log.includes('eye')) assert.ok(w.log.includes('eye closed'), `${stopAt}: the eye is closed`);
      assert.equal(w.log.filter((l) => l.startsWith('see')).length, stopAt.startsWith('see') ? 1 : 0);
      assert.equal(w.log.filter((l) => l.startsWith('see')).length, w.log.filter((l) => /^picture/.test(l)).length, `${stopAt}: no picture is held`);
    }
  });

  test('watch: a model that asks for the internet, one that breaks, one that does not start, no camera: a sentence, all closed', async () => {
    const cases = /** @type {[any, RegExp][]} */ ([
      [{ answer: () => ({ seen: [], asked: ['fetch'] }) }, /tried to reach the internet/],
      [{ load: { on: 'CPU', asked: ['fetch'] } }, /tried to reach the internet/],
      [{ answer: () => ({ error: 'no such picture', asked: [] }) }, /stopped looking: no such picture/],
      [{ answer: () => ({ error: 'no answer in time', timeout: true }) }, /took too long over one picture/],
      [{ load: { error: 'too old', asked: [] } }, /could not start it: too old/],
      [{ camera: () => { throw Object.assign(new Error('x'), { code: 'refused' }); } }, /camera was refused/],
      [{ camera: () => { throw Object.assign(new Error('x'), { code: 'no-device' }); } }, /No camera answered/],
    ]);
    for (const [o, says] of cases) {
      const w = world(o);
      assert.match(await watch(/** @type {any} */ (w.o)), says);
      assert.equal(w.opened(), 0);
      assert.ok(w.log.includes('eye closed'));
      assert.equal(w.log.filter((l) => l.startsWith('see')).length, w.log.filter((l) => /^picture/.test(l)).length);
    }
  });

  test('watch: a picture too empty to follow is refused before any camera; a weak one is not', async () => {
    const empty = world({ load: { on: 'cpu', why: '', asked: [], dots: [], trial: 0.25 } });
    assert.match(await watch(/** @type {any} */ (empty.o)), /too empty, or repeats itself\. The camera was not opened/);
    assert.deepEqual(empty.log, ['files', 'eye', 'load', 'eye closed']);
    const weak = world({ pictures: 1, load: { on: 'cpu', why: '', asked: [], dots: [], trial: 0.5 } });
    assert.equal(await watch(/** @type {any} */ (weak.o)), '');
    assert.ok(weak.log.includes('camera'));
  });

  test('watch: one tag held at 50 cm gives the camera\'s true angle; an angle no camera has is refused', () => {
    assert.equal(viewFrom(65, 50), 65);
    // The tag is as large in the picture as the true angle makes it: believing another one only changes the distance that is said.
    const said = (/** @type {number} */ real, /** @type {number} */ believed) => 50 * Math.tan(real * Math.PI / 360) / Math.tan(believed * Math.PI / 360);
    for (const real of [45, 60, 78, 95]) for (const believed of [65, 50]) assert.equal(viewFrom(believed, said(real, believed)), real);
    for (const away of [5, 400, NaN]) assert.equal(viewFrom(65, away), 0, `${away}`);
  });

  test('watch: a run never opens the camera; a file cannot choose another job', async () => {
    await assert.rejects(/** @type {any} */ (watchPart).run({ part: { id: 'w1', settings: {} } }), /only a person opens the camera/);
    assert.equal(watchPart.manual, true);
    assert.equal(watchPart.thinks, false);
    assert.deepEqual([...WATCH_JOBS], ['hands', 'body', 'face', 'objects', 'tags', 'picture']);
  });
};
