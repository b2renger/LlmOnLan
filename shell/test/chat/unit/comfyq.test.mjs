// @ts-check
// COMFYQ_PLAN step 2 (app/comfyq.mjs): with Generate on, a LOL Vibe message is answered from ComfyQ's own data through
// the farm: the models, numbered; a number gives that model's guide. Another machine's words never become a link, a
// picture or formatting in the chat.
import assert from 'node:assert/strict';
import { escapeMd, listMarkdown, pickOf, guideMarkdown, selfUrlOf, install } from '../../../renderer/chat/app/comfyq.mjs';
import { parseBlocks } from '../../../renderer/chat/render/md-block.mjs';
import { parseInline } from '../../../renderer/chat/render/md-inline.mjs';
import { capsFromBridge } from '../../../renderer/chat/net/farm.mjs';

/** Every node of a parsed markdown tree, the inline nodes of each block's text included (as the renderer parses
 * them). @param {any} n @param {any[]} out */
function walk(n, out = []) {
  if (Array.isArray(n)) { for (const x of n) walk(x, out); return out; }
  if (!n || typeof n !== 'object') return out;
  out.push(n);
  if (typeof n.text === 'string' && n.type !== 'text' && n.type !== 'code') walk(parseInline(n.text), out);
  for (const k of ['children', 'items', 'blocks', 'inlines', 'content', 'rows', 'cells']) if (n[k]) walk(n[k], out);
  return out;
}
const linksIn = (/** @type {string} */ md) => walk(parseBlocks(md)).filter((n) => n.type === 'link' || n.type === 'image');

const HOSTILE = 'Nice [click](http://evil.example) ![x](http://evil.example/a.png) http://evil.example/raw **bold** <b>x</b> # head';
const machines = [
  { key: '192.0.2.5:3000', name: 'AN-ONE', models: [
    { id: 'audio_stable_audio_3_medium', title: 'Make music or sound effects', summary: '', kind: 'audio', seconds: 6, busy: false },
    { id: 'image_flux3_klein_t2i', title: 'Make a picture, slower but finer', summary: 'Write a detailed description.', kind: 't2i', seconds: 39, busy: true },
  ] },
  { key: '192.0.2.6:3000', name: 'AN-<b>TWO</b>', models: [{ id: 'evil', title: HOSTILE, summary: HOSTILE, kind: 'weird', seconds: null, busy: false }] },
];
const guide = {
  machine: 'AN-ONE', model: 'image_edit', title: 'Edit a picture, slower but finer', summary: 'Describe a change.', description: 'd'.repeat(700),
  kind: 'image-edit', seconds: 70,
  guides: [{ label: 'Prompting basics', url: 'https://docs.example/prompting', tip: 'Medium first, then the scene.' }, { label: 'Not a link', url: 'javascript:alert(1)', tip: HOSTILE }],
  inputs: [
    { key: 'image', type: 'image', label: 'Picture to edit', required: true, default: null },
    { key: 'prompt', type: 'textarea', label: 'What to change', required: true, default: 'In <ref_image_0>, red' },
    { key: 'clip', type: 'video', label: 'A clip', required: false, default: null },
    { key: 'steps', type: 'number', label: 'Steps', required: false, default: 50 },
  ],
};

export default (/** @type {any} */ test) => {
  test('comfyq: another machine\'s text is escaped: no link, no picture, no formatting, no bare address', () => {
    assert.equal(linksIn(HOSTILE).length, 3, 'the walk sees the link, the picture and the bare address where there are some');
    const md = escapeMd(HOSTILE);
    assert.deepEqual(linksIn(md), [], md);
    assert.ok(!/<b>|\*\*bold\*\*|http:\/\//.test(md.replace(/\\/g, '')) || !md.includes('http://'), 'no raw address left');
    assert.ok(md.includes('(a link)'.replace(/[()]/g, (c) => `\\${c}`)), 'a bare address is said, not linked');
  });

  test('comfyq: the list groups models by kind in a person\'s order, numbers them, and a number picks one', () => {
    const { text, shown } = listMarkdown(machines);
    assert.deepEqual(shown.map((x) => [x.n, x.model]), [[1, 'image_flux3_klein_t2i'], [2, 'audio_stable_audio_3_medium'], [3, 'evil']], 'pictures before sound, the unknown kind last');
    assert.ok(text.startsWith('**ComfyQ on this network:** 2 open for bookings, 3 to choose from.'));
    assert.ok(text.includes('**Make a picture**\n1. **Make a picture, slower but finer** — Write a detailed description\\. (on AN\\-ONE, about 39 s, busy now)'), text);
    assert.deepEqual(linksIn(text), [], 'a hostile title and machine name link nothing');
    assert.ok(!text.includes('<b>'), 'no HTML from another machine');
    assert.deepEqual(pickOf('2', shown), shown[1]);
    for (const s of ['#3', ' 3. ', 'number 3', 'n° 3']) assert.equal(pickOf(s, shown), shown[2], s);
    for (const s of ['4', '0', 'make a cat', '1 2', '', null]) assert.equal(pickOf(s, shown), null, String(s));
    assert.equal(listMarkdown([]).shown.length, 0);
    assert.match(listMarkdown([]).text, /No ComfyQ machine takes bookings/);
  });

  test('comfyq: a guide says what the model does, ComfyQ\'s prompt guides (https links only), what to give in order, and what LOL Vibe cannot send yet', () => {
    const md = guideMarkdown(guide);
    assert.ok(md.startsWith('**Edit a picture, slower but finer** on AN\\-ONE · Edit a picture · about 70 s'), md.split('\n')[0]);
    assert.deepEqual(linksIn(md).map((n) => n.href), ['https://docs.example/prompting'], 'the https guide is the one link');
    const give = md.slice(md.indexOf('**What to give, in this order**'));
    assert.ok(give.includes('1. Picture to edit: a picture, required') && give.includes('2. What to change: text, required') && give.includes('3. A clip: a video, optional'), give);
    assert.ok(md.includes('From LOL Vibe you can give the text and pictures.'), 'the required inputs are text and a picture');
    assert.ok(md.includes('Steps: 50'), 'a setting with its default');
    assert.ok(md.includes('Generating from LOL Vibe comes next'), 'step 3 is not built: said');
    const video = guideMarkdown({ ...guide, inputs: [{ key: 'v', type: 'video', label: 'Clip', required: true }, { key: 'a', type: 'audio', label: 'Song', required: true }] });
    assert.ok(video.includes('This model needs a video, a sound file, which LOL Vibe cannot send yet'), video);
  });

  test('comfyq: the farm\'s count and its own server reach the chat; Generate answers from the farm, never throws', async () => {
    const caps = capsFromBridge({ openaiBaseUrl: 'http://10.0.0.5:4000/v1', host: '10.0.0.5', httpPort: 41997, comfyq: { machines: 2, models: 5 } });
    assert.deepEqual([caps.comfyq, caps.selfUrl, selfUrlOf(caps)], [{ machines: 2, models: 5 }, 'http://10.0.0.5:41997', 'http://10.0.0.5:41997']);
    assert.equal(capsFromBridge({ openaiBaseUrl: 'http://a/v1', host: 'fe80::1', httpPort: 41997 }).selfUrl, 'http://[fe80::1]:41997');
    assert.equal(capsFromBridge({ openaiBaseUrl: 'http://a/v1', comfyq: { machines: '2', models: 5 } }).comfyq, null, 'a count is a number');
    // install(): the pill, and answer() with the farm stubbed.
    /** @type {any[]} */ const added = [];
    const app = { registry: { add: (/** @type {any} */ _slot, /** @type {any} */ item) => added.push(item) }, SLOTS: { COMPOSER_ACTIONS: 'composer.actions' } };
    install(app);
    const pill = added.find((x) => x.id === 'comfyq-generate');
    assert.equal(pill.visible(caps), true);
    assert.equal(pill.visible(capsFromBridge({ openaiBaseUrl: 'http://a/v1' })), false, 'no ComfyQ on the farm: no pill');
    assert.equal(/** @type {any} */ (app).comfyq.active(), false, 'off until pressed');
    const was = globalThis.fetch;
    /** @type {string[]} */ const asked = [];
    let mode = 'ok';
    globalThis.fetch = /** @type {any} */ (async (/** @type {string} */ url) => {
      asked.push(url);
      if (mode === 'down') throw new Error('connect ECONNREFUSED');
      if (mode === 'off') return { status: 404, json: async () => ({ error: 'ComfyQ is off on this farm.' }) };
      if (url.includes('/lol/comfyq/guide')) return { status: 200, json: async () => guide };
      return { status: 200, json: async () => ({ machines }) };
    });
    try {
      const answer = /** @type {any} */ (app).comfyq.answer;
      assert.match(await answer('t1', 'a cat in the snow', caps), /^\*\*ComfyQ on this network:\*\*/);
      assert.match(await answer('t1', '1', caps), /^\*\*Edit a picture, slower but finer\*\*/);
      assert.equal(asked[1], 'http://10.0.0.5:41997/lol/comfyq/guide?machine=192.0.2.5%3A3000&model=image_flux3_klein_t2i', 'the machine and model shown, nothing typed');
      assert.match(await answer('t2', '1', caps), /^\*\*ComfyQ on this network:\*\*/, 'another chat has seen no list: the list');
      mode = 'off';
      assert.match(await answer('t1', 'x', caps), /ComfyQ plugin is off/);
      mode = 'down';
      assert.match(await answer('t1', 'x', caps), /did not answer about ComfyQ \(connect ECONNREFUSED\)/);
      assert.match(await answer('t1', 'x', { ...caps, selfUrl: null }), /ComfyQ plugin is off/);
    } finally { globalThis.fetch = was; }
  });
};
