// @ts-check
// The two graphs of printed tags and of a picture to follow (docs/plans/TEACH_A_MODEL_PLAN.md): what their own sketches work out, run
// here as the boxes carry them. What is drawn and heard: chat-harness/scenarios/k81-follow-real.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import table from '../../../renderer/chat/computer/templates/table-that-plays.mjs';
import poster from '../../../renderer/chat/computer/templates/poster-comes-alive.mjs';
import { namedOf, eventOfSeen } from '../../../renderer/chat/graph/watch.mjs';
import { leaving, lost } from '../../../renderer/chat/graph/outside.mjs';
import { toolOf } from '../../../renderer/chat/graph/publish.mjs';
import { specMap } from '../../../renderer/chat/graph/parts/index.mjs';
import { toText, fromText } from '../../../renderer/chat/graph/serialize.mjs';
import { docDelta } from '../../../renderer/chat/computer/devlog-format.mjs';
import { runTool } from '../../../renderer/chat/computer/mcp-tools.mjs';

const SHELL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const { SENSES } = createRequire(import.meta.url)(path.join(SHELL, 'build', 'main', 'senses.js'));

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
  test('offered whole or not at all: without an address for OpenCV no list, no help, no tutorial and no ready graph names a tag or a picture to follow', () => {
    const said = (/** @type {string} */ f, /** @type {RegExp} */ words) => words.test(fs.readFileSync(path.join(SHELL, 'renderer', f), 'utf8'));
    const places = [['chat/strings/palette.en.mjs', /printed tags/], ['chat/computer/examples/bring.mjs', /printed tags/i], ['chat/computer/tutorial/registry.mjs', /table-that-plays/], ['chat/computer/tutorial/registry.mjs', /poster-comes-alive/],
      ['docs/tutorials.mjs', /id: 'printed-tags'/], ['docs/tutorials.mjs', /id: 'my-picture'/]];
    const here = !!SENSES['opencv-4.14.0.js'];
    for (const [f, words] of /** @type {[string, RegExp][]} */ (places)) assert.equal(said(f, words), here, `${f} ${words}: ${here ? 'missing' : 'named too early'}`);
    // And no other file of the window speaks of them, but those that do the work and the box's own words.
    const own = ['chat/graph/eye.mjs', 'chat/graph/watch.mjs', 'chat/graph/tag-sheet.mjs', 'chat/graph/parts/watch.mjs', 'chat/sandbox/eye.js', 'chat/strings/parts-watch.en.mjs', 'chat/computer/templates/table-that-plays.mjs', 'chat/computer/templates/poster-comes-alive.mjs'];
    const spoken = fs.readdirSync(path.join(SHELL, 'renderer'), { recursive: true, encoding: 'utf8' }).map((f) => f.replace(/\\/g, '/'))
      .filter((f) => /\.(mjs|js|html)$/.test(f) && !f.includes('vendor') && !own.includes(f) && !places.some((p) => p[0] === f) && said(f, /opencv|printed tags?\b|tags to print|picture to follow/i));
    assert.deepEqual(spoken, []);
  });

  test('the picture given to a Watch box does not leave: not with an exported app, a published graph, the box\'s own numbers, the log, or an agent that reads the graph', async () => {
    const MINE = 'UE9TVEVS', dataUrl = `data:image/jpeg;base64,${MINE.repeat(500)}`, specs = specMap(), has = (/** @type {any} */ v) => JSON.stringify(v).includes(MINE);
    const doc = /** @type {any} */ ({ id: 'g', title: 'Mine', createdAt: 1, wires: [{ id: 'w', from: 'eye', to: 'say', port: 'in', label: '' }],
      parts: [{ id: 'eye', type: 'watch', x: 0, y: 0, settings: { job: 'picture', dataUrl, mirror: false } }, { id: 'say', type: 'code', x: 400, y: 0, settings: { code: 'return 1' } }],
      settings: { publish: { on: true, name: 'mine', what: 'says one', inputs: [], outputs: [{ part: 'say', name: 'answer' }] } } });
    assert.ok(has(doc), 'the graph itself holds it');
    assert.deepEqual(lost(doc, specs).map((x) => [x.part.id, x.stops]), [['eye', true]], 'the export says that this box stays');
    assert.ok(!has(leaving(doc, specs)) && !has(toolOf(doc, specs)), 'an exported app, and what a page of the LAN is told');
    assert.ok(!has(namedOf('picture', [tag(0, 0.5, 0.5, 0)])) && !has(eventOfSeen('picture', namedOf('picture', [tag(0, 0.5, 0.5, 0)]), size)), 'what goes on by the wire');
    const before = { ...doc, parts: [{ ...doc.parts[0], settings: { job: 'picture' } }, doc.parts[1]] }, delta = docDelta(before, doc);
    assert.deepEqual(Object.keys(delta.settings[0].changed), ['dataUrl', 'mirror']); assert.match(delta.settings[0].changed.dataUrl, /^\[image\/jpeg \d+ KB\]$/); assert.ok(!has(delta), 'Record log writes its kind and its size');
    const g = /** @type {any} */ (globalThis), was = g.window, comp = { docId: () => 'g', doc: () => doc, session: () => ({ specs }) };
    g.window = { LolComputer: { debug: { computer: comp, library: { rows: async () => [{ id: 'g', title: 'Mine' }], list: async () => [{ id: 'g', title: 'Mine' }] } } } };
    try { const told = await runTool('read_graph', {}); assert.match(JSON.stringify(told), /a picture, \d+ KB: it stays in the box/); assert.ok(!has(told), 'an agent is told that there is one'); } finally { g.window = was; }
  });

  test('a graph given as a file keeps the picture to follow and the size of the printed tags', () => {
    const specs = specMap(), dataUrl = `data:image/jpeg;base64,${'UE9TVEVS'.repeat(500)}`;
    const box = (/** @type {string} */ id, /** @type {any} */ settings) => ({ id, type: 'watch', x: 0, y: 0, w: 340, h: 480, settings });
    const mine = [{ job: 'picture', mirror: false, mm: 50, dataUrl }, { job: 'tags', mirror: true, mm: 80, dataUrl: '' }];
    let n = 0;
    const back = /** @type {any} */ (fromText(toText(/** @type {any} */ ({ id: 'g', title: 'Mine', wires: [], parts: mine.map((s, i) => box(`w${i}`, s)) }), { specs }), { specs, newId: () => `n${n++}` }));
    assert.deepEqual(back.doc.parts.map((/** @type {any} */ p) => p.settings), mine);
  });

  test('a table that plays: an example until the camera speaks; a tag stays for a short loss and then goes; higher is louder, turned is brighter', () => {
    const s = sketch(table, 'here, loudness, brightness, NOTES, COLOURS, table, place');
    assert.deepEqual(Object.keys(s.here()), ['1', '3', '5'], 'the example');
    assert.equal(s.NOTES.length, 12);
    assert.equal(s.COLOURS.length, 12, 'a colour for each tag of the sheet');
    assert.deepEqual(['1', '12', '13', '0'].map(s.place), [0, 11, 0, 11], 'a tag from another sheet has a note and a colour too, number 0 as well');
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
