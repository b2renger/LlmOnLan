// @ts-check
// DROP_TO_MESSAGE_PLAN (app/pictures.mjs): a picture dropped or pasted goes with the message; Shift, or the project's
// button, into the project's refs/; a request carries at most 4 pictures, newest first, and none for a blind model.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { routeFiles, fitPictures, pictureVerdict, modelLabel, PICTURES_MAX } from '../../../renderer/chat/app/pictures.mjs';
import { draftFromPath, toOpenAIBody } from '../../../renderer/chat/net/request.mjs';

const pic = (/** @type {string} */ name) => ({ name, type: 'image/png', size: 10 });
const svg = (/** @type {string} */ name) => ({ name, type: 'image/svg+xml', size: 10 });

/** A farm whose catalogue says `verdicts` (by id), with `assistant` standing for `Qwen3.6 35B-A3B · NVFP4`. */
const farmOf = (/** @type {Record<string, string>} */ verdicts) => ({
  cap: (/** @type {string} */ id) => verdicts[id] || 'unknown',
  modelInfo: (/** @type {string} */ id) => (id === 'assistant' ? { id, underlying: 'Qwen3.6 35B-A3B · NVFP4' } : null),
});

export default (/** @type {any} */ test) => {
  test('pictures: a drop without Shift sends pictures with the message; an SVG goes to the project, or is explained in a plain chat', () => {
    const files = [pic('a.png'), svg('logo.svg'), pic('b.png')];
    const plain = routeFiles({ shift: false, project: false }, files);
    assert.deepEqual(plain.toMessage.map((f) => f.name), ['a.png', 'b.png']);
    assert.deepEqual(plain.toProject, []);
    assert.equal(plain.svgPlain, true);
    assert.equal(plain.needsProject, false);
    const proj = routeFiles({ shift: false, project: true }, files);
    assert.deepEqual(proj.toMessage.map((f) => f.name), ['a.png', 'b.png'], 'the owner\'s answer 2: the message only');
    assert.deepEqual(proj.toProject.map((f) => f.name), ['logo.svg']);
    assert.equal(proj.svgPlain, false);
  });

  test('pictures: Shift (or the project\'s button) puts everything in the project; in a plain chat it says a project is needed', () => {
    const files = [pic('a.png'), svg('logo.svg')];
    const proj = routeFiles({ shift: true, project: true }, files);
    assert.deepEqual(proj.toProject.map((f) => f.name), ['a.png', 'logo.svg']);
    assert.deepEqual(proj.toMessage, []);
    const plain = routeFiles({ shift: true, project: false }, files);
    assert.deepEqual(plain.toProject, []);
    assert.deepEqual(plain.toMessage, [], 'never quietly sent to the model when the person asked for the project');
    assert.equal(plain.needsProject, true);
  });

  test('pictures: a request keeps the 4 newest pictures; older ones, and all for a blind model, become "[a picture]"', () => {
    const msgs = () => [
      { role: 'user', blocks: [{ type: 'text', text: 'one' }, { type: 'image', attId: 'p1' }, { type: 'image', attId: 'p2' }] },
      { role: 'assistant', blocks: [{ type: 'text', text: 'ok' }] },
      { role: 'user', blocks: [{ type: 'image', attId: 'p3' }, { type: 'image', attId: 'p4' }] },
      { role: 'user', blocks: [{ type: 'text', text: 'three' }, { type: 'image', attId: 'p5' }, { type: 'image', attId: 'p6' }] },
    ];
    const m = msgs();
    const kept = fitPictures(m, true);
    assert.equal(PICTURES_MAX, 4);
    assert.deepEqual(kept.map((b) => b.attId).sort(), ['p3', 'p4', 'p5', 'p6']);
    assert.deepEqual(m[0].blocks.map((b) => b.type === 'image' ? b.attId : b.text), ['one', '[a picture]', '[a picture]']);
    assert.deepEqual(m[3].blocks.map((b) => b.type === 'image' ? b.attId : b.text), ['three', 'p5', 'p6']);
    assert.equal(m[1].blocks[0].text, 'ok', 'a message with no picture is untouched');
    const blind = msgs();
    assert.deepEqual(fitPictures(blind, false), []);
    assert.ok(blind.every((x) => x.blocks.every((b) => b.type === 'text')), 'a model that does not see: words only, no 400');
  });

  test('pictures: what the farm says decides, for the chat\'s name and the model behind it; the notice names both', () => {
    assert.equal(pictureVerdict(farmOf({ assistant: 'yes' }), 'assistant'), 'yes');
    assert.equal(pictureVerdict(farmOf({ 'Qwen3.6 35B-A3B · NVFP4': 'yes' }), 'assistant'), 'yes', 'the model behind the alias');
    assert.equal(pictureVerdict(farmOf({ assistant: 'yes', 'Qwen3.6 35B-A3B · NVFP4': 'no' }), 'assistant'), 'no', 'a no wins');
    assert.equal(pictureVerdict(farmOf({}), 'assistant'), 'unknown', '"we could not ask" is not "it cannot see"');
    assert.equal(pictureVerdict(farmOf({ assistant: 'yes' }), ''), 'unknown');
    assert.equal(modelLabel(farmOf({}), 'assistant'), 'assistant: Qwen3.6 35B-A3B · NVFP4', 'the owner: "assistant" alone says nothing');
    assert.equal(modelLabel(farmOf({}), 'gemma4:12b'), 'gemma4:12b');
    assert.equal(modelLabel(farmOf({}), ''), 'none chosen');
  });

  test('pictures: a user message\'s pictures become image blocks of its request, and the farm gets image_url parts', () => {
    const path = [
      { id: 'u1', role: 'user', status: 'done', content: 'what is this?', parts: [{ type: 'text', text: 'what is this?' }, { type: 'image', attId: 'a1' }] },
      { id: 'u2', role: 'user', status: 'done', content: '', parts: [{ type: 'image', dataUrl: 'data:image/jpeg;base64,QUJD', name: 'x.jpg' }] },
      { id: 'u3', role: 'user', status: 'done', content: 'plain' },
    ];
    const req = draftFromPath(/** @type {any} */ (path));
    assert.deepEqual(req.messages[0].blocks.map((/** @type {any} */ b) => b.type), ['text', 'image']);
    assert.equal(req.messages[0].blocks[1].attId, 'a1');
    assert.equal(req.messages[1].blocks[0].dataUrl, 'data:image/jpeg;base64,QUJD', 'a draft\'s chip carries its bytes');
    assert.deepEqual(req.messages[2].blocks.map((/** @type {any} */ b) => b.type), ['text']);
    /** @type {any} */ const body = toOpenAIBody(req);
    assert.deepEqual(body.messages[1].content, [{ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,QUJD' } }]);
    assert.equal(body.messages[2].content, 'plain', 'a message with no picture stays a string');
  });

  test('pictures: privacy.md has the two lines the owner approved (2026-12-08)', () => {
    const privacy = fs.readFileSync(new URL('../../../../docs/context/privacy.md', import.meta.url), 'utf8');
    assert.match(privacy, /a picture a person drops, pastes or picks in a LOL Vibe chat goes to the farm's model with that message/);
    assert.match(privacy, /lol-studio\/dsh\/attachments/);
  });
};
