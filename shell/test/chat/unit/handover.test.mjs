// @ts-check
// PICTURE_TO_PAGE step 2 (projects/handover.mjs): a picture or an SVG pasted or dropped in a project chat becomes a file
// in the project's refs/ folder and a sentence in the message; a picture only for a model that sees pictures.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { refName, sentenceFor, seesPictures, chatModel, filesIn, handOver, handled, SVG_MAX } from '../../../renderer/chat/projects/handover.mjs';
import { startAgentTurn } from '../../../renderer/chat/projects/agent.mjs';

const PREFIX = 'data:image/jpeg;base64,';
/** The intake's platform, faked as computer-intake.test.mjs fakes it: every picture encodes to 12 base64 chars. */
const env = {
  createImageBitmap: async (/** @type {any} */ f) => ({ width: f.w || 2000, height: f.h || 1000, close() {} }),
  OffscreenCanvas: class {
    /** @param {number} w @param {number} h */ constructor(w, h) { this.width = w; this.height = h; }
    getContext() { return { fillStyle: '', fillRect() {}, drawImage() {} }; }
    async convertToBlob() { return { n: 12 }; }
  },
  FileReader: class {
    /** @param {any} blob */ readAsDataURL(blob) { setTimeout(() => { /** @type {any} */ (this).result = PREFIX + 'Q'.repeat(blob.n); /** @type {any} */ (this).onload(); }, 0); }
  },
};
const pic = (name, type = 'image/png') => ({ name, type, size: 1000, w: 2400, h: 1200 });
const svg = (name, text = '<svg xmlns="http://www.w3.org/2000/svg"><text x="1" y="2">Hi</text></svg>') => ({ name, type: 'image/svg+xml', size: text.length, text: async () => text });

/** A projects door that records its writes. @param {string[]} [have] */
function door(have = []) {
  /** @type {any[]} */ const writes = [];
  return {
    writes,
    listFiles: async () => ({ ok: true, files: have.map((p) => ({ path: p, size: 1, mtime: 0 })) }),
    write: async (/** @type {string} */ id, /** @type {string} */ rel, /** @type {string} */ text) => { writes.push({ how: 'text', id, rel, text }); return { ok: true, size: text.length, mtime: 1 }; },
    writeBinary: async (/** @type {string} */ id, /** @type {string} */ rel, /** @type {string} */ b64) => { writes.push({ how: 'binary', id, rel, b64 }); return { ok: true, size: 9 }; },
  };
}

export default (/** @type {any} */ test) => {
  test('handover: a free name under refs/, the file\'s own made safe, never one already there', () => {
    assert.equal(refName('image.png', '.jpg', []), 'refs/image.jpg', 'a pasted screenshot');
    assert.equal(refName('image.png', '.jpg', ['refs/image.jpg', 'REFS/IMAGE-2.JPG']), 'refs/image-3.jpg', 'taken, whatever its case (Windows folds it)');
    assert.equal(refName('Écran d’accueil — v2.PNG', '.jpg', []), 'refs/ecran-d-accueil-v2.jpg');
    assert.equal(refName('../../secret', '.svg', []), 'refs/secret.svg', 'a name never climbs out of refs/');
    assert.equal(refName('', '.jpg', []), 'refs/picture.jpg');
    assert.equal(refName('Frame 12.svg', '.svg', []), 'refs/frame-12.svg');
  });

  test('handover: the sentence names the file and the tool that reads it', () => {
    assert.equal(sentenceFor('refs/image.jpg'), 'The picture is refs/image.jpg: read it with read_image.');
    assert.equal(sentenceFor('refs/frame.svg'), 'The design is refs/frame.svg, an SVG: read it with read.');
  });

  test('handover: a model sees pictures when the farm says so for its name or the model behind it, and no "no" says otherwise', () => {
    const farm = (/** @type {Record<string, string>} */ v, underlying = '') => ({
      cap: (/** @type {string} */ id, /** @type {string} */ name) => (name === 'vision' ? v[id] || 'unknown' : 'unknown'),
      modelInfo: (/** @type {string} */ id) => ({ id, underlying: underlying || null }),
    });
    assert.equal(seesPictures(farm({ 'qwen3.6': 'yes' }), 'qwen3.6'), true);
    assert.equal(seesPictures(farm({ 'Qwen/Qwen3.6': 'yes' }, 'Qwen/Qwen3.6'), 'assistant'), true, 'an alias, its model behind it');
    assert.equal(seesPictures(farm({ assistant: 'yes', 'x/blind': 'no' }, 'x/blind'), 'assistant'), false, 'a no wins');
    assert.equal(seesPictures(farm({}), 'qwen3.6'), false, 'nothing known: not promised');
    assert.equal(seesPictures(null, 'qwen3.6'), false);
    assert.equal(seesPictures(farm({ m: 'yes' }), ''), false);
    assert.equal(chatModel({ modelSource: 'user', model: 'mine' }, { defaultModel: 'def' }), 'mine');
    assert.equal(chatModel({ modelSource: 'default', model: 'old' }, { defaultModel: 'def' }), 'def', 'as the controller picks it');
  });

  test('handover: a paste or a drop gives its pictures and SVGs, once each; other files stay out', () => {
    const png = pic('a.png'); const s = svg('f.svg'); const txt = { name: 'n.txt', type: 'text/plain' };
    const item = (/** @type {any} */ f) => ({ kind: 'file', getAsFile: () => f });
    assert.deepEqual(filesIn({ items: [item(png), item(s), item(txt), item(png)] }), [png, s]);
    assert.deepEqual(filesIn({ items: [{ kind: 'string' }], files: [s] }), [s], 'a drop from a shell that fills only files');
    assert.deepEqual(filesIn({ items: [{ kind: 'string', getAsFile: () => null }] }), [], 'text: the box\'s own paste');
    assert.equal(handled({ name: 'frame.SVG', type: '' }), true, 'an SVG known by its name');
    assert.equal(handled({ name: 'shot', type: 'image/webp' }), true);
  });

  test('handover: a picture becomes refs/<name>.jpg through the intake, an SVG refs/<name>.svg as text, each named in turn', async () => {
    const d = door(['index.html', 'refs/image.jpg']);
    const out = await handOver(d, 'demo-abcd1234', [pic('image.png'), svg('Frame 1.svg'), { name: 'n.txt', type: 'text/plain' }], { sees: true, env });
    assert.deepEqual(out, { rels: ['refs/image-2.jpg', 'refs/frame-1.svg'], errors: [] });
    assert.deepEqual(d.writes.map((w) => [w.how, w.id, w.rel]), [['binary', 'demo-abcd1234', 'refs/image-2.jpg'], ['text', 'demo-abcd1234', 'refs/frame-1.svg']]);
    assert.equal(d.writes[0].b64, 'Q'.repeat(12), 'the intake\'s JPEG, without its data: prefix');
    assert.match(d.writes[1].text, /<text x="1" y="2">Hi<\/text>/, 'the SVG as it came');
    const two = await handOver(d, 'demo-abcd1234', [pic('image.png'), pic('image.png', 'image/jpeg')], { sees: true, env });
    assert.deepEqual(two.rels, ['refs/image-2.jpg', 'refs/image-3.jpg'], 'two pasted at once get two names');
  });

  test('handover: for a model that does not see pictures, a picture is refused in words and an SVG still goes in', async () => {
    const d = door();
    const out = await handOver(d, 'p-abcd1234', [pic('shot.png'), svg('f.svg')], { sees: false, env });
    assert.deepEqual(out.rels, ['refs/f.svg']);
    assert.equal(out.errors.length, 1);
    assert.match(out.errors[0], /does not see pictures/);
    assert.deepEqual(d.writes.map((w) => w.rel), ['refs/f.svg'], 'nothing written for the picture');
  });

  test('handover: a refusal from the project, or an SVG over 2 MB, is a sentence and writes nothing', async () => {
    const refusing = { ...door(), writeBinary: async () => ({ ok: false, code: 'E_SIZE', message: 'that file is too big to save here' }) };
    const out = await handOver(refusing, 'p-abcd1234', [pic('a.png')], { sees: true, env });
    assert.deepEqual(out, { rels: [], errors: ['The picture was not added to the project: that file is too big to save here.'] });
    const d = door();
    const big = { name: 'big.svg', type: 'image/svg+xml', size: SVG_MAX + 1, text: async () => 'x' };
    const out2 = await handOver(d, 'p-abcd1234', [big], { sees: true, env });
    assert.deepEqual(out2, { rels: [], errors: ['big.svg is over 2 MB, more than a project file may be.'] });
    assert.equal(d.writes.length, 0);
    const gone = await handOver({ ...door(), listFiles: async () => ({ ok: false, message: 'that project folder is gone' }) }, 'p-abcd1234', [pic('a.png')], { sees: true, env });
    assert.deepEqual(gone, { rels: [], errors: ['The picture was not added to the project: that project folder is gone.'] });
  });

  test('handover: the agent turn asks for picture input only when told the model sees pictures', async () => {
    /** @type {any[]} */ const asks = [];
    const fake = { prompt: async (/** @type {any} */ a) => { asks.push(a); return { ok: true }; } };
    startAgentTurn({ projectId: 'p-abcd1234', threadId: 't1', model: 'm', text: 'hi', vision: true, door: fake });
    startAgentTurn({ projectId: 'p-abcd1234', threadId: 't2', model: 'm', text: 'hi', door: fake });
    await new Promise((r) => setTimeout(r, 0));
    assert.deepEqual(asks.map((a) => a.vision), [true, undefined]);
  });

  // What the hand-over sends to the farm is in the privacy boundary: the owner's yes, 2026-12-01 09:05 (summary n° 23).
  test('handover: privacy.md has the line for a picture or an SVG pasted in a project chat', () => {
    const privacy = fs.readFileSync(new URL('../../../../docs/context/privacy.md', import.meta.url), 'utf8');
    assert.match(privacy, /a picture or an SVG a person pastes or drops in a chat tied to a project/);
  });
};
