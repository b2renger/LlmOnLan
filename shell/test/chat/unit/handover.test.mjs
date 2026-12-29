// @ts-check
// PICTURE_TO_PAGE step 2 (projects/handover.mjs): a picture or an SVG pasted or dropped in a project chat becomes a file
// in the project's refs/ folder and a sentence in the message; a picture only for a model that sees pictures.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { refName, sentenceFor, seesPictures, chatModel, filesIn, handOver, handled, SVG_MAX, picturesInHtml, pasteParts, HTML_PICTURES_MAX, HTML_BYTES_MAX } from '../../../renderer/chat/projects/handover.mjs';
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
  // The owner's A37 run (2026-12-03): a picture copied from a Google Sheet in Chrome pasted nothing. Chrome puts it only
  // inside the HTML, as a data URL, with no image file and an empty text (read from this computer's clipboard).
  const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
  const sheetCell = `<span data-sheets-root="1"><img src="data:image/png;base64,${PNG}" width="120"></span>`;
  /** A clipboard as the paste event hands it over. @param {Record<string, string>} data @param {any[]} [files] */
  const clip = (data, files = []) => ({
    getData: (/** @type {string} */ type) => data[type] || '',
    items: files.map((f) => ({ kind: 'file', getAsFile: () => f })),
    files,
  });

  test('handover: a picture inside a paste\'s HTML (a Google Sheet cell, a web page) becomes a file; a web address never', async () => {
    const one = picturesInHtml(sheetCell);
    assert.equal(one.files.length, 1);
    assert.deepEqual([one.files[0].name, one.files[0].type], ['pasted-1.png', 'image/png']);
    assert.equal(Buffer.from(await one.files[0].arrayBuffer()).toString('base64'), PNG, 'the very bytes');
    assert.ok(handled(one.files[0]), 'a picture the hand-over takes');
    const mixed = picturesInHtml(`<img src='https://lh3.example.com/a.png'><img src="data:image/jpeg;base64,${PNG}"><img src="data:text/html;base64,PGI+">`);
    assert.deepEqual([mixed.files.map((f) => f.name), mixed.remote], [['pasted-1.jpg'], 1], 'a web address is counted, never fetched; only pictures');
    const svgIn = picturesInHtml(`<img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'%3E%3C/svg%3E">`);
    assert.deepEqual([svgIn.files[0].name, svgIn.files[0].type], ['pasted-1.svg', 'image/svg+xml'], 'an SVG data URL, not base64');
    const many = picturesInHtml(Array.from({ length: HTML_PICTURES_MAX + 3 }, () => `<img src="data:image/png;base64,${PNG}">`).join(''));
    assert.equal(many.files.length, HTML_PICTURES_MAX, 'capped in number');
    // And in bytes (night n° 49: with that cap removed, every test here passed): two SVGs of just over half the cap each.
    const half = `<img src="data:image/svg+xml,${'a'.repeat(HTML_BYTES_MAX / 2 + 1)}">`;
    assert.deepEqual(picturesInHtml(half + half).files.map((f) => f.size), [HTML_BYTES_MAX / 2 + 1], 'capped in bytes: the second one is past 40 MB together');
    assert.deepEqual(picturesInHtml('<img src="data:image/png;base64,@@@">').files, [], 'a broken data URL is skipped');
    assert.deepEqual(picturesInHtml('').files, []);
  });

  test('handover: a paste keeps its text and takes its real pictures; a picture that is only the copied text drawn is left out', () => {
    const fromSheet = pasteParts(clip({ 'text/html': sheetCell, 'text/plain': '' }));
    assert.deepEqual([fromSheet.files.length, fromSheet.text], [1, ''], 'the Sheet\'s picture cell: its picture');
    const withText = pasteParts(clip({ 'text/html': `<td>cinematic still</td><td>${sheetCell}</td>`, 'text/plain': 'cinematic still\t' }));
    assert.deepEqual([withText.files.length, withText.text], [1, 'cinematic still\t'], 'pictures and text: both, nothing lost');
    const office = pasteParts(clip({ 'text/html': '<table><td>A1</td><td>B1</td></table>', 'text/plain': 'A1\tB1' }, [pic('image.png')]));
    assert.deepEqual([office.files.length, office.text], [0, 'A1\tB1'], 'Office\'s drawing of the copied cells beside the text: the text alone');
    const shot = pasteParts(clip({}, [pic('image.png')]));
    assert.equal(shot.files.length, 1, 'a screenshot: a picture');
    const copied = pasteParts(clip({ 'text/html': '<img src="https://example.com/cat.png">' }, [pic('image.png')]));
    assert.equal(copied.files.length, 1, 'Chrome\'s Copy image: the file beside an <img> is the picture');
    const link = pasteParts(clip({ 'text/html': '<img src="https://example.com/cat.png">', 'text/plain': '' }));
    assert.deepEqual([link.files.length, link.remote], [0, 1], 'a picture only as a web address: counted, to say so');
    assert.deepEqual(pasteParts(clip({ 'text/plain': 'just text' })), { text: 'just text', files: [], remote: 0 }, 'text: the box\'s own paste');
    assert.deepEqual(pasteParts(null), { text: '', files: [], remote: 0 });
  });

  test('handover: privacy.md has the line for a picture or an SVG pasted in a project chat', () => {
    const privacy = fs.readFileSync(new URL('../../../../docs/context/privacy.md', import.meta.url), 'utf8');
    assert.match(privacy, /a picture or an SVG a person puts in a chat tied to a project with Shift \+ drop/);
  });
};
