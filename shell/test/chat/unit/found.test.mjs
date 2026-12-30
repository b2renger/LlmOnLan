// @ts-check
// COMPUTER_SENSES_PLAN step 1, "Where is it?": the model's sides out of 1000 become boxes a sketch can multiply, the preset
// carries the rules in its system message, and one picture at a time is asked for.
import assert from 'node:assert/strict';
import { FOUND_SCHEMA, foundOf, foundIn, drawFound } from '../../../renderer/chat/graph/found.mjs';
import { creativePresets, presetOf } from '../../../renderer/chat/graph/parts/creative.mjs';
import { instruction } from '../../../renderer/chat/graph/parts/instruction.mjs';
import { planFor, SYSTEM } from '../../../renderer/chat/graph/bind.mjs';
import { valueOf } from '../../../renderer/chat/graph/values.mjs';

const where = /** @type {any} */ (creativePresets().find((p) => p.id === 'where-is-it'));
const picture = () => valueOf('image', { dataUrl: 'data:image/png;base64,AAAA', name: 'a.png' });
const settings = (/** @type {any} */ more = {}) => ({ .../** @type {any} */ (instruction).defaults(), ...where.settings, ...more });

/** Runs the box with a farm that answers `answer`; returns the value and what was sent.
 * @param {any[]} pictures @param {any} answer @param {any} [more] */
async function run(pictures, answer, more) {
  /** @type {any[]} */ const sent = [];
  const ask = { json: async (/** @type {any} */ call) => { sent.push(call); return { ok: true, value: answer }; } };
  const value = await /** @type {any} */ (instruction).run({ part: { id: 'w', type: 'ask', settings: settings(more) }, inputs: { in: pictures }, labels: { in: pictures.map(() => '') }, ask, app: null });
  return { value, sent };
}

export default (/** @type {any} */ test) => {
  test('found: sides out of 1000 become parts of the picture, turned, clamped, and never empty', () => {
    assert.deepEqual(foundOf({ found: [{ what: ' cup ', left: 100, top: 250, right: 300, bottom: 500 }] }), { count: 1, found: [{ what: 'cup', x: 0.1, y: 0.25, w: 0.2, h: 0.25 }] });
    assert.deepEqual(foundOf({ found: [{ what: 'cup', left: 300, top: 500, right: 100, bottom: 250 }] }).found[0], { what: 'cup', x: 0.1, y: 0.25, w: 0.2, h: 0.25 }, 'the wrong way round');
    assert.deepEqual(foundOf({ found: [{ what: 'cup', left: -20, top: 900, right: 100, bottom: 1200 }] }).found[0], { what: 'cup', x: 0, y: 0.9, w: 0.1, h: 0.1 }, 'past the edge');
    assert.deepEqual(foundOf({ found: [{ what: 'cup', left: 10, top: 10, right: 10, bottom: 90 }, { what: 'cup' }, null] }), { count: 0, found: [] }, 'a box with no surface, or none');
    for (const nothing of [null, undefined, 'text', {}, { found: 'cup' }]) assert.deepEqual(foundOf(nothing), { count: 0, found: [] });
  });

  test('found: only a list of boxes is one', () => {
    assert.deepEqual(foundIn({ count: 0, found: [] }), []);
    assert.equal(/** @type {any} */ (foundIn(foundOf({ found: [{ what: 'a', left: 0, top: 0, right: 9, bottom: 9 }] }))).length, 1);
    for (const other of [null, [], 'x', { found: [{ what: 'cup' }] }, { found: [null] }, { items: [] }]) assert.equal(foundIn(other), null);
  });

  test('found: the names stay inside the picture, over the box, or in it at the top edge', () => {
    /** @type {any[]} */ const rects = [];
    /** @type {string[]} */ const words = [];
    const g = { save() {}, restore() {}, strokeRect() {}, measureText: (/** @type {string} */ s) => ({ width: s.length * 10 }), fillRect: (/** @type {any[]} */ ...r) => rects.push(r), fillText: (/** @type {string} */ s) => words.push(s) };
    drawFound(g, 400, 300, [{ what: 'cup', x: 0.95, y: 0.5, w: 0.05, h: 0.1 }, { what: 'cup', number: 2, x: 0, y: 0, w: 0.5, h: 0.5 }], { line: 'a', ink: 'b' });
    assert.deepEqual(words, ['cup', 'cup 2']);
    assert.ok(rects[0][0] + rects[0][2] <= 400 && rects[0][1] < 150, 'at the right edge it is pushed back in, above its box');
    assert.equal(rects[1][1], 0, 'nothing above the top edge');
  });

  test('Where is it?: the instruction is only what to look for; the rules ride the system message; any words keep the title', () => {
    assert.equal(presetOf({ type: 'ask', settings: settings({ instruction: 'les tasses' }) }), 'where-is-it');
    const plan = planFor({ part: { id: 'w', settings: settings() }, bind: { params: [], unused: [], unwired: [] } });
    assert.ok(plan.assembled.prompt.endsWith('the cups'));
    assert.ok(String(plan.assembled.system).startsWith(SYSTEM) && /0 to 1000/.test(String(plan.assembled.system)));
    const plain = planFor({ part: { id: 'w', settings: settings({ schema: '{"type":"object"}' }) }, bind: { params: [], unused: [], unwired: [] } });
    assert.ok(!/0 to 1000/.test(String(plain.assembled.system)), 'any other JSON answer is asked for as before');
    assert.deepEqual(JSON.parse(FOUND_SCHEMA).properties.found.items.required, ['what', 'left', 'top', 'right', 'bottom']);
  });

  test('Where is it?: one picture is sent, and the boxes come out as parts of it; none is an answer', async () => {
    const { value, sent } = await run([picture()], { found: [{ what: 'cup', left: 0, top: 500, right: 250, bottom: 1000 }] });
    assert.equal(sent.length, 1);
    assert.equal(sent[0].images.length, 1);
    assert.deepEqual(value, valueOf('json', { count: 1, found: [{ what: 'cup', x: 0, y: 0.5, w: 0.25, h: 0.5 }] }));
    assert.deepEqual((await run([picture()], { found: [] })).value.data, { count: 0, found: [] });
    const other = await run([picture()], { a: 1 }, { schema: '{"type":"object"}' });
    assert.deepEqual(other.value.data, { a: 1 }, 'another JSON answer is handed on as it is');
  });

  test('Where is it?: no picture, or two, is refused before anything is asked', async () => {
    await assert.rejects(run([], { found: [] }), /Wire a picture/);
    await assert.rejects(run([picture(), picture()], { found: [] }), /one picture at a time, and 2 arrived/);
  });
};
