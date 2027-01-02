// @ts-check
// Printed tags and a picture of one's own, as a Watch box names them (docs/plans/TEACH_A_MODEL_PLAN.md steps 1 and 2), and the sheet
// of tags to print. How well they are FOUND is measured on drawn films, by docs/spike/runs/teach/score.mjs.
import assert from 'node:assert/strict';
import { namedOf, valueOfSeen, anglesOf } from '../../../renderer/chat/graph/watch.mjs';
import { tagCells, tagSheet } from '../../../renderer/chat/graph/tag-sheet.mjs';

const mul = (/** @type {number[]} */ a, /** @type {number[]} */ b) => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]));
const about = { x: (/** @type {number} */ a) => [1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a)], y: (/** @type {number} */ a) => [Math.cos(a), 0, Math.sin(a), 0, 1, 0, -Math.sin(a), 0, Math.cos(a)], z: (/** @type {number} */ a) => [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1] };
/** What eye.js says of a sheet turned so: three.js's rotation.set(-nod, swing, -turn, 'YXZ'), with y and z the other way. */
const turned = (/** @type {number} */ turn, /** @type {number} */ nod, /** @type {number} */ swing) => {
  const r = Math.PI / 180, m = mul(mul(about.y(swing * r), about.x(-nod * r)), about.z(-turn * r));
  return mul([1, 0, 0, 0, -1, 0, 0, 0, -1], m);
};
const FACING = [1, 0, 0, 0, -1, 0, 0, 0, -1];

/** @param {(name: string, fn: () => any) => void} test */
export default (test) => {
  test('tags: the three angles are 0 when it faces the camera, and come back as they were given; a mirror turns two of them', () => {
    assert.deepEqual(anglesOf(FACING, false), { turn: 0, nod: 0, swing: 0 });
    for (const [turn, nod, swing] of [[30, 0, 0], [0, 40, 0], [0, 0, -50], [-120, 25, 35], [170, -60, 10]]) {
      assert.deepEqual(anglesOf(turned(turn, nod, swing), false), { turn, nod, swing });
      assert.deepEqual(anglesOf(turned(turn, nod, swing), true), { turn: 0 - turn, nod, swing: 0 - swing });
    }
    // In words, from a point of the sheet: the top of one that nods is farther from the camera, and so is the right side of one that swings.
    const away = (/** @type {number[]} */ R, /** @type {number} */ x, /** @type {number} */ y) => R[6] * x + R[7] * y;
    assert.ok(away(turned(0, 40, 0), 0, 1) > 0.5 && away(turned(0, 0, 40), 1, 0) > 0.5, 'away');
    // And one turned a quarter as a clock's hands go has its top on the right of the picture.
    assert.ok(turned(90, 0, 0)[1] > 0.99, 'its "up" points right');
  });

  test('tags: a tag in names, its distance in cm, the same in a mirror; tag 0 keeps its number', () => {
    const seen = [{ id: 0, corners: [[0.2, 0.4], [0.3, 0.4], [0.3, 0.6], [0.2, 0.6]], R: FACING, t: [-2, 0.5, 12] }];
    const [f] = valueOfSeen('tags', namedOf('tags', seen, { size: 5 })).found;
    assert.deepEqual(f, { what: 'tag', number: 0, x: 0.2, y: 0.4, w: 0.1, h: 0.2, points: { top_left: { x: 0.2, y: 0.4 }, top_right: { x: 0.3, y: 0.4 }, bottom_right: { x: 0.3, y: 0.6 }, bottom_left: { x: 0.2, y: 0.6 } }, turn: 0, nod: 0, swing: 0, cm: { x: -10, y: 2.5, away: 60 } });
    const [m] = namedOf('tags', seen, { size: 10, mirror: true });
    assert.deepEqual([m.x, m.points && m.points.top_left.x, m.cm], [0.7, 0.8, { x: 20, y: 5, away: 120 }]);
  });

  test('tags: a picture has its corners and angles, and no distance: nobody said how large it is', () => {
    const [f] = valueOfSeen('picture', namedOf('picture', [{ corners: [[0.2, 0.1], [0.5, 0.1], [0.5, 0.9], [0.2, 0.9]], R: FACING, t: [0, 0, 2], sure: 0.9 }])).found;
    assert.deepEqual(Object.keys(f), ['what', 'x', 'y', 'w', 'h', 'points', 'turn', 'nod', 'swing']);
    assert.equal(f.what, 'picture');
  });

  test('tags: the sheet holds twelve different tags with a black edge, at 5 cm, in a PDF whose own table is right', () => {
    const all = Array.from({ length: 12 }, (_, i) => tagCells(i + 1));
    for (const c of all) assert.ok(c[0].every(Boolean) && c[7].every(Boolean) && c.every((r) => r[0] && r[7]), 'a black edge all round');
    // Any two differ in 11 cells at least, whichever way one is turned: the family's own promise, lost by a wrong digit.
    const quarter = (/** @type {boolean[][]} */ c) => c.map((r, y) => r.map((_, x) => c[7 - x][y]));
    all.forEach((a, i) => all.forEach((b, j) => { let t = b; for (let k = 0; k < 4; k++) { if (i !== j || k) assert.ok(a.flat().filter((v, n) => v !== t.flat()[n]).length >= 11, `tags ${i + 1} and ${j + 1}`); t = quarter(t); } }));
    const pdf = tagSheet();
    assert.ok(/^[\x0a\x20-\x7e]*$/.test(pdf), 'ASCII: a letter is a byte');
    const at = [...pdf.matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    at.forEach((a, i) => assert.ok(pdf.startsWith(`${i + 1} 0 obj`, a), `object ${i + 1} is where the table says`));
    assert.equal(Number((/startxref\n(\d+)/.exec(pdf) || [])[1]), pdf.indexOf('xref\n0 6'));
    // The black top edge of a tag is one piece, 5 cm by 5/8 cm: 141.732 points by 17.717.
    assert.equal(pdf.split(' 141.732 17.717 re').length - 1, 24, 'the top and the bottom edge of twelve tags');
  });
};
