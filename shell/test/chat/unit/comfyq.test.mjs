// @ts-check
// COMFYQ_PLAN step 2 (app/comfyq.mjs): with Generate on, a LOL Vibe message is answered from ComfyQ's own data through
// the farm: the models, numbered; a number gives that model's guide. Another machine's words never become a link, a
// picture or formatting in the chat.
import assert from 'node:assert/strict';
import { escapeMd, listMarkdown, pickOf, guideMarkdown, selfUrlOf, install, planFor, stateText, pageOf } from '../../../renderer/chat/app/comfyq.mjs';
import { parseBlocks } from '../../../renderer/chat/render/md-block.mjs';
import { parseInline } from '../../../renderer/chat/render/md-inline.mjs';
import { capsFromBridge } from '../../../renderer/chat/net/farm.mjs';
import { EV } from '../../../renderer/chat/core/events.mjs';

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
    assert.ok(text.includes('**Make a picture**\n1. **Make a picture, slower but finer** — Write a detailed description\\. (on AN\\-ONE, a job takes about 39 s, busy now)'), text);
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
    assert.ok(md.startsWith('**Edit a picture, slower but finer** on AN\\-ONE · Edit a picture · a job takes about 70 s'), md.split('\n')[0]);
    assert.deepEqual(linksIn(md).map((n) => n.href), ['https://docs.example/prompting'], 'the https guide is the one link');
    const give = md.slice(md.indexOf('**What to give, in this order**'));
    assert.ok(give.includes('1. Picture to edit: a picture, required') && give.includes('2. What to change: text, required') && give.includes('3. A clip: a video, optional'), give);
    assert.ok(md.includes('From LOL Vibe you can give the text and pictures.'), 'the required inputs are text and a picture');
    assert.ok(md.includes('Steps: 50'), 'a setting with its default');
    assert.ok(md.includes('To generate: attach the pictures above, if any, and write your prompt as a message.') && md.includes('**Your next message books a real job on AN\\-ONE**') && md.includes('write “list”'), 'how to generate, that the next message books a real job, and how to go back');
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
      assert.match(await answer('t3', 'x', caps), /ComfyQ plugin is off/);
      mode = 'down';
      assert.match(await answer('t3', 'x', caps), /did not answer about ComfyQ \(connect ECONNREFUSED\)/);
      assert.match(await answer('t3', 'x', { ...caps, selfUrl: null }), /ComfyQ plugin is off/);
    } finally { globalThis.fetch = was; }
  });

  test('comfyq step 3: a message gives the chosen model its prompt and pictures in ComfyQ\'s order, or says what is missing', () => {
    assert.deepEqual(planFor(guide, ' a red top ', 1), { prompt: { key: 'prompt', text: 'a red top' }, pictures: [{ key: 'image', index: 0 }], settings: {}, error: null });
    assert.match(planFor(guide, '', 1).error, /needs a prompt/);
    assert.match(planFor(guide, 'x', 0).error, /needs 1 picture\(s\)/);
    const two = { ...guide, inputs: [{ key: 'opt', type: 'image', required: false }, { key: 'req', type: 'image', required: true }, { key: 'p', type: 'textarea', required: true }] };
    assert.deepEqual(planFor(two, 'p', 2).pictures, [{ key: 'req', index: 0 }, { key: 'opt', index: 1 }], 'the required picture first');
    assert.match(planFor({ ...guide, inputs: [{ key: 'v', type: 'video', required: true }] }, 'x', 0).error, /needs a video/);
    // 2026-12-22, the owner on a real machine: the picture-to-video model's guide (its inputs as the farm gave them,
    // the defaults cut) answered "This model needs text, which LOL Vibe cannot send yet": its required settings (a
    // choice and numbers, each with ComfyQ's default) were counted as inputs to give.
    const i2v = { ...guide, title: 'Start or end on your picture', inputs: [
      { key: 'minimaxh3imagetovideo_prompt_105_104', type: 'textarea', label: 'Prompt', required: true, default: 'For the target video…' },
      { key: 'loadimage_image_136', type: 'image', label: 'First frame — optional', required: false, default: null },
      { key: 'loadimage_image_300', type: 'image', label: 'Last frame — optional', required: false, default: null },
      { key: 'resolutionselector_aspect_ratio_143', type: 'select', label: 'Shape of the video', required: true, default: '16:9 (Widescreen)', options: ['1:1 (Square)', '16:9 (Widescreen)'] },
      { key: 'resolutionselector_megapixels_143', type: 'number', label: 'Size in megapixels', required: true, default: 0.4 },
      { key: 'primitivefloat_value_105_111', type: 'number', label: 'Duration in seconds', required: true, default: 5 },
      { key: 'basicscheduler_steps_105_9', type: 'number', label: 'Steps', required: true, default: 8 },
      { key: 'randomnoise_noise_seed_105_15', type: 'number', label: 'Seed', required: true, default: 793369680225544 },
    ] };
    const plan = planFor(i2v, 'a cat turns to the lens', 0, () => 0.5);
    assert.equal(plan.error, null, 'a prompt alone is enough');
    assert.deepEqual(plan.prompt, { key: 'minimaxh3imagetovideo_prompt_105_104', text: 'a cat turns to the lens' });
    assert.deepEqual(plan.settings, { resolutionselector_aspect_ratio_143: '16:9 (Widescreen)', resolutionselector_megapixels_143: 0.4,
      primitivefloat_value_105_111: 5, basicscheduler_steps_105_9: 8, randomnoise_noise_seed_105_15: 2147483647 }, 'the defaults sent, the seed drawn afresh');
    assert.notEqual(planFor(i2v, 'x', 0, () => 0.1).settings.randomnoise_noise_seed_105_15, plan.settings.randomnoise_noise_seed_105_15, 'two jobs, two seeds');
    assert.deepEqual(planFor(i2v, 'x', 1).pictures, [{ key: 'loadimage_image_136', index: 0 }], 'one picture: the first frame');
    const md = guideMarkdown(i2v);
    assert.ok(md.includes('From LOL Vibe you can give the text and pictures.') && !md.includes('cannot send'), md);
    const give = md.slice(md.indexOf('**What to give, in this order**'), md.indexOf('**Settings**'));
    assert.ok(give.includes('1. Prompt: text, required') && give.includes('3. Last frame — optional: a picture, optional') && !give.includes('Seed'), give);
    assert.ok(md.includes('Shape of the video: 16:9 \\(Widescreen\\)') && md.includes('Steps: 8'), 'the settings with their defaults');
    assert.match(planFor({ ...guide, inputs: [{ key: 'm', type: 'select', label: 'Mode', required: true, default: null }] }, 'x', 0).error, /needs a choice/, 'a required choice with no default');
    const head = '**T** on M: booked.';
    assert.match(stateText(head, { status: 'scheduled', ahead: 2, startsAt: 5e12 }, 0), /Waiting: 2 job\(s\) ahead, starts about/);
    assert.match(stateText(head, { status: 'scheduled', ahead: 0 }), /next in line/);
    assert.match(stateText(head, { status: 'processing', progress: { done: 12, total: 50 } }), /Running \(24 %\)\./);
    assert.match(stateText(head, { status: 'failed', error: 'out of [memory](http://x)' }), /It failed: out of \\\[memory\\\]/);
    assert.match(stateText(head, { error: 'No such job' }), /lost track of the job/);
  });

  test('comfyq step 3: generating through the farm: pictures up, the job booked, its place said, followed until its result is kept with the chat; cancel', async () => {
    /** @type {any[]} */ const added = [];
    /** @type {any[]} */ const kept = [];
    const app = { registry: { add: (/** @type {any} */ _s, /** @type {any} */ item) => added.push(item) }, SLOTS: { COMPOSER_ACTIONS: 'a', PART_RENDERERS: 'p' },
      repo: { putAttachment: async (/** @type {any} */ a) => { kept.push(a); return `att-${kept.length}`; } } };
    install(app, { followMs: 5 });
    const caps = capsFromBridge({ openaiBaseUrl: 'http://10.0.0.5:4000/v1', host: '10.0.0.5', httpPort: 41997, apiKey: 'pw', comfyq: { machines: 1, models: 2 } });
    /** @type {{url: string, method: string, auth: any, body: any}[]} */ const calls = [];
    let polls = 0; let cancelled = false;
    const was = globalThis.fetch;
    globalThis.fetch = /** @type {any} */ (async (/** @type {string} */ url, /** @type {any} */ init = {}) => {
      calls.push({ url, method: init.method || 'GET', auth: init.headers && init.headers.authorization, body: init.body });
      const j = (/** @type {any} */ o, status = 200) => ({ status, json: async () => o, blob: async () => new Blob(['PNG'], { type: 'image/png' }) });
      if (url.endsWith('/lol/comfyq')) return j({ machines });
      if (url.includes('/lol/comfyq/guide')) return j(guide);
      if (url.includes('/lol/comfyq/upload')) return j({ ok: true, file: 'comfyq_session__1__llmonlan.png' });
      if (url.endsWith('/lol/comfyq/book')) return j({ ok: true, job: 'job-1' });
      if (url.endsWith('/lol/comfyq/cancel')) { cancelled = true; return j({ ok: true }); }
      if (url.includes('/lol/comfyq/job')) { polls++; if (cancelled) return j({ status: 'cancelled' }); return j(polls < 3 ? { status: 'scheduled', ahead: 1, startsAt: Date.now() + 60000 } : { status: 'completed', outputs: [{ kind: 'image', mime: 'image/png', file: 'out/a.png' }, { kind: 'model3d', file: 'out/b.glb' }] }); }
      if (url.includes('/lol/comfyq/output')) return j(null);
      return j({}, 404);
    });
    try {
      const answer = /** @type {any} */ (app).comfyq.answer;
      await answer('g', 'hello', caps);
      await answer('g', '1', caps);   // the list's first: the picture model, whose guide is `guide`
      /** @type {any[]} */ const updates = [];
      const update = async (/** @type {string} */ content, /** @type {any} */ parts) => { updates.push({ content, parts }); };
      const png = 'data:image/png;base64,' + Buffer.from('PICTURE').toString('base64');
      const first = await answer('g', 'make her top red', caps, { draft: { text: 'make her top red', parts: [{ type: 'image', dataUrl: png }] }, update });
      assert.match(first, /^\*\*Edit a picture, slower but finer\*\* on AN\\-ONE: booked\.\n\nWaiting: 1 job\(s\) ahead, starts about/);
      const up = calls.find((c) => c.url.includes('/upload'));
      assert.deepEqual([up.method, up.auth, Buffer.from(up.body).toString()], ['POST', 'Bearer pw', 'PICTURE'], 'the picture\'s bytes, with the farm\'s password');
      const book = JSON.parse(calls.find((c) => c.url.endsWith('/book')).body);
      assert.deepEqual(book, { machine: '192.0.2.5:3000', model: 'image_edit', prompt: 'make her top red', params: { prompt: 'make her top red', image: 'comfyq_session__1__llmonlan.png' } });
      for (let i = 0; i < 100 && !updates.some((u) => u.parts); i++) await new Promise((r) => setTimeout(r, 10));
      const last = updates[updates.length - 1];
      assert.ok(last.content.includes('Done in about') && last.content.includes('A result LOL Vibe does not show (model3d)'), last.content);
      assert.deepEqual(last.parts, [{ type: 'image', attId: 'att-1' }], 'the picture kept with the chat, as the reply\'s part');
      assert.deepEqual([kept[0].threadId, kept[0].name, kept[0].mime], ['g', 'a.png', 'image/png']);
      assert.match(await answer('g', 'cancel', caps), /No job of this chat is waiting or running/, 'done: nothing to cancel');
      assert.match(await answer('g', 'list', caps), /^\*\*ComfyQ on this network:\*\*/, '"list": the models again, the chosen one set aside');
      assert.match(await answer('g', 'a cat', caps), /^\*\*ComfyQ on this network:\*\*/, 'and a message no longer books');
      await answer('g', '1', caps);
      // A job still waiting: "cancel" asks the farm.
      polls = -1000;
      await answer('g', 'again', caps, { draft: { text: 'again', parts: [{ type: 'image', dataUrl: png }] }, update });
      assert.match(await answer('g', 'Cancel', caps), /Asked AN\\-ONE to cancel it/);
      assert.deepEqual(JSON.parse(calls.filter((c) => c.url.endsWith('/cancel')).pop().body), { machine: '192.0.2.5:3000', job: 'job-1' });
      // Its follow ends with ComfyQ's "cancelled", before the stub goes (no poll may reach a real address).
      for (let i = 0; i < 200 && !updates.some((u) => /Cancelled\./.test(u.content)); i++) await new Promise((r) => setTimeout(r, 10));
      assert.ok(updates.some((u) => /Cancelled\./.test(u.content)), 'the reply says it was cancelled');
      const n = calls.length;
      await new Promise((r) => setTimeout(r, 50));
      assert.equal(calls.length, n, 'nothing polls after a job ended');
      assert.ok(added.some((x) => x.type === 'comfyq-media'), 'a renderer for a video or a sound');
    } finally { globalThis.fetch = was; }
  });

  test('comfyq (review 2026-12-24): a followed job outlives failed answers; a minute of them cancels it and says so; nothing is written into a chat deleted meanwhile; jobs ahead are counted', async () => {
    // M2: one failed poll ended the follow (the result never reached the chat) and left the job running: the farm's one
    // job per address then refused this computer's next for up to an hour. L1: a job ending after its chat was deleted
    // wrote its result back, kept with no chat. M5: "next in line" while jobs were ahead.
    const machinesOne = [{ key: '192.0.2.5:3000', name: 'AN-ONE', models: [{ id: 'krea', title: 'Krea', kind: 't2i', seconds: 40 }] }];
    const krea = { machine: 'AN-ONE', model: 'krea', title: 'Krea', kind: 't2i', inputs: [{ key: 'text', type: 'textarea', required: true }] };
    const caps = capsFromBridge({ openaiBaseUrl: 'http://10.0.0.5:4000/v1', host: '10.0.0.5', httpPort: 41997, apiKey: 'pw', comfyq: { machines: 1, models: 1 } });
    const was = globalThis.fetch;
    /** One booking followed to its end. `polls`: each poll's answer in turn (a number: that failed status), the last repeats. */
    async function run(/** @type {any[]} */ polls, /** @type {boolean} */ chatThere, step = 10_000, cancelOk = true, blobSize = 0) {
      let t = 0; let n = 0;
      /** @type {any[]} */ const kept = []; /** @type {any[]} */ const updates = []; /** @type {string[]} */ const asked = [];
      const app = { registry: { add: () => {} }, SLOTS: { COMPOSER_ACTIONS: 'a', PART_RENDERERS: 'p' },
        repo: { putAttachment: async (/** @type {any} */ a) => { kept.push(a); return 'att-1'; }, getThread: async () => (chatThere ? { id: 'g' } : null) } };
      install(app, { followMs: 1, now: () => t });
      globalThis.fetch = /** @type {any} */ (async (/** @type {string} */ url) => {
        asked.push(new URL(url).pathname);
        const j = (/** @type {any} */ o, status = 200) => ({ status, json: async () => o, blob: async () => (blobSize ? { size: blobSize, type: 'image/png' } : new Blob(['PNG'], { type: 'image/png' })) });
        if (url.endsWith('/lol/comfyq')) return j({ machines: machinesOne });
        if (url.includes('/lol/comfyq/guide')) return j(krea);
        if (url.endsWith('/lol/comfyq/book')) return j({ ok: true, job: 'job-1' });
        if (url.endsWith('/lol/comfyq/cancel')) return cancelOk ? j({ ok: true }) : j({ ok: false, error: 'No such job of yours on this farm.' }, 400);
        if (url.includes('/lol/comfyq/job')) { const a = polls[Math.min(n++, polls.length - 1)]; t += step; return typeof a === 'number' ? j({ error: 'ComfyQ does not know this job (any more).' }, a) : j(a); }
        if (url.includes('/lol/comfyq/output')) return j(null);
        return j({}, 404);
      });
      const answer = /** @type {any} */ (app).comfyq.answer;
      await answer('g', 'hi', caps); await answer('g', '1', caps);
      await answer('g', 'a red bicycle', caps, { draft: { text: 'a red bicycle', parts: [] }, update: async (/** @type {string} */ content, /** @type {any} */ parts) => { updates.push({ content, parts }); } });
      for (let i = 0; i < 300 && !(updates.length && (updates[updates.length - 1].parts || /Cancelled\.|lost track|Done in|stopped following/.test(updates[updates.length - 1].content) || asked.includes('/lol/comfyq/cancel'))); i++) await new Promise((r) => setTimeout(r, 2));
      await new Promise((r) => setTimeout(r, 20));
      return { kept, updates, asked, t };
    }
    try {
      const DONE = { status: 'completed', outputs: [{ kind: 'image', mime: 'image/png', file: 'out/a.png' }] };
      const blip = await run([{ status: 'scheduled', ahead: 0 }, { status: 'processing' }, 503, 404, DONE], true);
      const last = blip.updates[blip.updates.length - 1];
      assert.deepEqual([last && last.parts, blip.asked.includes('/lol/comfyq/cancel')], [[{ type: 'image', attId: 'att-1' }], false], 'two failed answers, then done: the result reaches the chat');
      const lost = await run([{ status: 'scheduled', ahead: 0 }, { status: 'processing' }, 503], true);
      const said = lost.updates[lost.updates.length - 1];
      // The farm's reason is another machine's words, escaped as markdown (escapeMd): its brackets and stop carry a backslash.
      assert.match(said.content, /LOL Vibe lost track of the job \(ComfyQ does not know this job \\\(any more\\\)\\\.\) for a minute, so it asked AN\\-ONE to take it out of the queue/);
      assert.equal(lost.asked.filter((p) => p === '/lol/comfyq/cancel').length, 1, 'its job cancelled, once');
      assert.ok(lost.t >= 60_000 && lost.t <= 90_000, `after about a minute of failed answers (${lost.t} ms)`);
      const gone = await run([{ status: 'scheduled', ahead: 0 }, { status: 'scheduled', ahead: 0 }, DONE], false);
      assert.deepEqual([gone.kept.length, gone.updates.filter((u) => u.parts).length], [0, 0], 'the chat was deleted: its result is not kept, the reply not rewritten');
      assert.equal(gone.asked.filter((p) => p === '/lol/comfyq/cancel').length, 1, 'and its waiting job is taken out of the queue (left there, the farm refused the person\'s next job)');
      assert.ok(!gone.asked.includes('/lol/comfyq/output'), 'nothing fetched for a deleted chat');
      const still = await run([{ status: 'scheduled', ahead: 0 }, { status: 'processing' }, 503], true, 10_000, false);
      assert.match(still.updates[still.updates.length - 1].content, /for a minute, and AN\\-ONE could not be asked to take it out of the queue: it may still run; look on ComfyQ’s own page \(192/);
      // L4: a job still waiting after an hour: the follow ends and says so, with where to look (L3).
      const hour = await run([{ status: 'scheduled', ahead: 9 }], true, 10 * 60_000);
      assert.match(hour.updates[hour.updates.length - 1].content, /LOL Vibe stopped following this job after an hour: it may still wait or run on AN\\-ONE; look on ComfyQ’s own page \(192\\\.0\\\.2\\\.5:5173, in a browser\)\./);
      assert.ok(!hour.asked.includes('/lol/comfyq/cancel'), 'a job waiting an hour is not cancelled');
      // A result over 50 MB stays on ComfyQ (ComfyQ step 3 hardened, RESULT_MAX): LOL Vibe keeps a result with the chat,
      // in the person's data folder, and never fetches one that big (night n° 48: no test failed with the cap removed).
      const big = await run([{ status: 'processing' }, { status: 'completed', outputs: [{ kind: 'image', mime: 'image/png', file: 'out/big.png', bytes: 60 * 1048576 }] }], true);
      const bigSaid = big.updates[big.updates.length - 1];
      assert.deepEqual([big.kept.length, big.asked.includes('/lol/comfyq/output')], [0, false], 'over 50 MB: never fetched, never kept');
      assert.ok(bigSaid && bigSaid.content.includes('A result of over 50 MB stays on AN\\-ONE: open it from ComfyQ’s own page'), bigSaid && bigSaid.content);
      // The same when ComfyQ did not say its size: the blob fetched is measured before it is kept (night n° 48).
      const undeclared = await run([{ status: 'processing' }, { status: 'completed', outputs: [{ kind: 'image', mime: 'image/png', file: 'out/big.png' }] }], true, 10_000, true, 60 * 1048576);
      const undeclaredSaid = undeclared.updates[undeclared.updates.length - 1];
      assert.deepEqual([undeclared.kept.length, undeclared.asked.includes('/lol/comfyq/output')], [0, true], 'no size said: fetched, measured, not kept');
      assert.ok(undeclaredSaid && undeclaredSaid.content.includes('A result of over 50 MB stays on AN\\-ONE'), undeclaredSaid && undeclaredSaid.content);
    } finally { globalThis.fetch = was; }
    const now = Date.now();
    assert.match(stateText('H', { status: 'scheduled', ahead: 3, startsAt: now - 60_000 }, now), /Waiting: 3 job\(s\) ahead\. Write/, 'its start time passed: still 3 ahead');
    assert.match(stateText('H', { status: 'scheduled', ahead: 3, startsAt: null }, now), /Waiting: 3 job\(s\) ahead\. Write/, 'no start time: still 3 ahead');
    assert.match(stateText('H', { status: 'scheduled', ahead: 0 }, now), /next in line/);
  });

  test('comfyq (review 2026-12-24 L3): a sentence that sends a person to ComfyQ\'s own page says where it is, as text', () => {
    assert.equal(pageOf('192.0.2.5:3000'), ' (192\\.0\\.2\\.5:5173, in a browser)');
    assert.deepEqual([pageOf('[x](http://evil)'), pageOf(''), pageOf(null), pageOf('a b:3000')], ['', '', '', ''], 'no address, no words of it');
    const video = { ...guide, key: '192.0.2.5:3000', inputs: [{ key: 'v', type: 'video', label: 'Clip', required: true }, { key: 'n', type: 'number', label: 'Steps', required: false, default: 8 }] };
    const md = guideMarkdown(video);
    assert.ok(md.includes('which LOL Vibe cannot send yet: use it from ComfyQ’s own page (192\\.0\\.2\\.5:5173, in a browser).'), md);
    assert.ok(md.includes('change them on ComfyQ’s own page (192\\.0\\.2\\.5:5173, in a browser))'), md);
    assert.ok(linksIn(md).every((l) => /^https:/.test(String(l.href || l.url || ''))), 'the address is no link');
    assert.ok(!/\{page\}/.test(guideMarkdown(guide) + planFor(video, 'x', 0).error + stateText('H', { error: 'gone' })), 'no placeholder left, with or without a key');
  });

  test('comfyq (review 2026-12-24 L10): "cancel" in a chat with no job, while another chat\'s job waits, says where it is', async () => {
    // The farm lets one job wait or run per computer, and refused a second booking with "… or write cancel": written in
    // the other chat, "cancel" answered "No job of this chat is waiting or running".
    const app = { registry: { add: () => {} }, SLOTS: { COMPOSER_ACTIONS: 'a', PART_RENDERERS: 'p' }, repo: { putAttachment: async () => 'att-1', getThread: async () => ({ id: 'x' }) } };
    install(app, { followMs: 1 });
    const caps = capsFromBridge({ openaiBaseUrl: 'http://10.0.0.5:4000/v1', host: '10.0.0.5', httpPort: 41997, apiKey: 'pw', comfyq: { machines: 1, models: 1 } });
    let cancelled = false;
    const was = globalThis.fetch;
    globalThis.fetch = /** @type {any} */ (async (/** @type {string} */ url) => {
      const j = (/** @type {any} */ o, status = 200) => ({ status, json: async () => o });
      if (url.endsWith('/lol/comfyq')) return j({ machines: [{ key: '192.0.2.5:3000', name: 'AN-ONE', models: [{ id: 'krea', title: 'Krea', kind: 't2i' }] }] });
      if (url.includes('/lol/comfyq/guide')) return j({ machine: 'AN-ONE', model: 'krea', title: 'Krea', kind: 't2i', inputs: [{ key: 'text', type: 'textarea', required: true }] });
      if (url.endsWith('/lol/comfyq/book')) return j({ ok: true, job: 'job-1' });
      if (url.endsWith('/lol/comfyq/cancel')) { cancelled = true; return j({ ok: true }); }
      if (url.includes('/lol/comfyq/job')) return j(cancelled ? { status: 'cancelled' } : { status: 'scheduled', ahead: 1 });
      return j({}, 404);
    });
    try {
      const answer = /** @type {any} */ (app).comfyq.answer;
      await answer('a', 'hi', caps); await answer('a', '1', caps);
      await answer('a', 'a red bicycle', caps, { draft: { text: 'a red bicycle', parts: [] }, update: async () => {} });
      assert.match(await answer('b', 'cancel', caps), /^No job of this chat is waiting or running; one of another chat is: write “cancel” there\.$/);
      assert.match(await answer('a', 'cancel', caps), /Asked AN\\-ONE to cancel it/);
      for (let i = 0; i < 100 && cancelled; i++) await new Promise((r) => setTimeout(r, 5));
      await new Promise((r) => setTimeout(r, 30));
    } finally { globalThis.fetch = was; }
  });

  test('comfyq (review 2026-12-24 L13): a picture the farm answers 429 (two at a time, farm-wide) is sent again', async () => {
    const app = { registry: { add: () => {} }, SLOTS: { COMPOSER_ACTIONS: 'a', PART_RENDERERS: 'p' }, repo: { putAttachment: async () => 'att-1', getThread: async () => ({ id: 'x' }) } };
    install(app, { followMs: 1, retryMs: 1 });
    const caps = capsFromBridge({ openaiBaseUrl: 'http://10.0.0.5:4000/v1', host: '10.0.0.5', httpPort: 41997, apiKey: 'pw', comfyq: { machines: 1, models: 1 } });
    let uploads = 0; let cancelled = false;
    const was = globalThis.fetch;
    globalThis.fetch = /** @type {any} */ (async (/** @type {string} */ url) => {
      const j = (/** @type {any} */ o, status = 200) => ({ status, json: async () => o });
      if (url.endsWith('/lol/comfyq')) return j({ machines });
      if (url.includes('/lol/comfyq/guide')) return j(guide);
      if (url.includes('/lol/comfyq/upload')) { uploads++; return uploads <= 2 ? j({ ok: false, error: 'Two pictures are being sent to ComfyQ already: try again in a moment.' }, 429) : j({ ok: true, file: 'lol/up.png' }); }
      if (url.endsWith('/lol/comfyq/book')) return j({ ok: true, job: 'job-1' });
      if (url.endsWith('/lol/comfyq/cancel')) { cancelled = true; return j({ ok: true }); }
      if (url.includes('/lol/comfyq/job')) return j(cancelled ? { status: 'cancelled' } : { status: 'scheduled', ahead: 0 });
      return j({}, 404);
    });
    try {
      const answer = /** @type {any} */ (app).comfyq.answer;
      await answer('g', 'hi', caps); await answer('g', '1', caps);   // the edit model (its guide needs a picture)
      const png = 'data:image/png;base64,' + Buffer.from('PICTURE').toString('base64');
      const first = await answer('g', 'make her top red', caps, { draft: { text: 'make her top red', parts: [{ type: 'image', dataUrl: png }] }, update: async () => {} });
      assert.match(first, /booked\./, first);
      assert.equal(uploads, 3, 'two refusals, then sent');
      await answer('g', 'cancel', caps);
      await new Promise((r) => setTimeout(r, 30));
    } finally { globalThis.fetch = was; }
  });

  test('comfyq (COMFYQ_FOLLOW_PLAN): a job is followed again after the app restarts, by the farm that booked it: its result, "cancel", an hour passed, a reply deleted', async () => {
    // LOL Vibe followed a job in memory only: quit while it waited (the end of a lesson, an update), and the reply stayed
    // on "Waiting" for good, its result never in the chat.
    const caps = { ...capsFromBridge({ openaiBaseUrl: 'http://10.0.0.5:4000/v1', host: '10.0.0.5', httpPort: 41997, apiKey: 'pw', comfyq: { machines: 1, models: 1 } }), id: 'farm-a' };
    const was = globalThis.fetch;
    let t = 1_000_000; /** @type {any} */ let job = { status: 'scheduled', ahead: 2 }; /** @type {string[]} */ let asked = [];
    globalThis.fetch = /** @type {any} */ (async (/** @type {string} */ url) => {
      asked.push(new URL(url).pathname);
      const j = (/** @type {any} */ o, status = 200) => ({ status, json: async () => o, blob: async () => new Blob(['PNG'], { type: 'image/png' }) });
      if (url.endsWith('/lol/comfyq')) return j({ machines: [{ key: '192.0.2.5:3000', name: 'AN-ONE', models: [{ id: 'krea', title: 'Krea', kind: 't2i' }] }] });
      if (url.includes('/lol/comfyq/guide')) return j({ machine: 'AN-ONE', model: 'krea', title: 'Krea', kind: 't2i', inputs: [{ key: 'text', type: 'textarea', required: true }] });
      if (url.endsWith('/lol/comfyq/book')) return j({ ok: true, job: 'job-1' });
      if (url.endsWith('/lol/comfyq/cancel')) { job = { status: 'cancelled' }; return j({ ok: true }); }
      if (url.includes('/lol/comfyq/job')) return j(job);
      if (url.includes('/lol/comfyq/output')) return j(null);
      return j({}, 404);
    });
    const DONE = { status: 'completed', outputs: [{ kind: 'image', mime: 'image/png', file: 'out/a.png' }] };
    const wait = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
    /** What a quit leaves on disk. */
    const disk = { kv: /** @type {any} */ ({}), rows: /** @type {any[]} */ ([]) };
    /** A start of the app on that disk. `dead` stands for the quit: nothing it still does is written, and its loop's hour is up at once. */
    const start = () => {
      /** @type {any} */ const on = {}; const life = { dead: false, n: 0 };
      const app = /** @type {any} */ ({ registry: { add: () => {} }, SLOTS: { COMPOSER_ACTIONS: 'a', PART_RENDERERS: 'p' }, now: () => t, state: { threadId: null },
        bus: { on: (/** @type {string} */ ev, /** @type {any} */ f) => { on[ev] = f; } },
        repo: { ready: Promise.resolve(), mode: 'idb', putAttachment: async () => 'att-1', getThread: async () => ({ id: 'g' }), getMessages: async () => structuredClone(disk.rows),
          finalize: async (/** @type {any} */ m) => { if (!life.dead) disk.rows = [structuredClone(m)]; },
          kvGet: async (/** @type {string} */ k, /** @type {any} */ d) => structuredClone(disk.kv[k] ?? d), kvSet: async (/** @type {string} */ k, /** @type {any} */ v) => { if (!life.dead) disk.kv[k] = structuredClone(v); } } });
      install(app, { followMs: 1, now: () => (life.dead ? t + (life.n += 3600e3) : t) });
      return { app, life, tick: (/** @type {any} */ c) => on[EV.FARM_TICK]({ caps: c }) };
    };
    /** Book a job in a first life of the app, then quit it; `reply`: what the reply held on disk. */
    const bookAndQuit = async (reply = {}) => {
      job = { status: 'scheduled', ahead: 2 }; asked = []; disk.kv = {}; disk.rows = [];
      const a = start(); const row = { id: 'm1', threadId: 'g', role: 'assistant', status: 'local', content: '', ...reply };
      await a.app.comfyq.answer('g', 'hi', caps); await a.app.comfyq.answer('g', '1', caps);
      const text = await a.app.comfyq.answer('g', 'a red bicycle', caps, { draft: { text: 'a red bicycle', parts: [] }, row, update: async () => {} });
      disk.rows = [{ ...row, content: text }];
      a.life.dead = true; await wait(10); asked = [];
      return text;
    };
    const until = async (/** @type {() => boolean} */ f) => { for (let i = 0; i < 300 && !f(); i++) await wait(5); };
    const jobs = () => (disk.kv['comfyq:jobs'] || []).length;
    try {
      assert.match(await bookAndQuit({ status: 'interrupted', error: { kind: 'x' } }), /Waiting: 2 job/);
      assert.equal(jobs(), 1, 'the job is on disk once booked');
      assert.ok(!JSON.stringify(disk.kv).includes('red bicycle'), 'without the prompt');
      const b = start();
      b.tick({ ...caps, id: 'farm-b' }); await wait(20);
      assert.equal(asked.length, 0, 'another farm is active: it did not book this job, and is not asked');
      t += 30_000; b.tick(caps); b.tick(caps); await until(() => asked.length > 0);
      job = DONE; t += 30_000; await until(() => !!(disk.rows[0].parts));
      assert.deepEqual([disk.rows[0].parts, disk.rows[0].status, disk.rows[0].error], [[{ type: 'image', attId: 'att-1' }], 'local', null], 'its result is in the reply');
      assert.match(disk.rows[0].content, /Krea\*\* on AN\\-ONE: booked\.\n\nDone in about 60 s\./, 'timed from its booking');
      await wait(10); assert.equal(jobs(), 0, 'and it is followed no more');
      assert.equal(asked.filter((p) => p === '/lol/comfyq/output').length, 1, 'two farm ticks, one follow');
      // Ended while the app was closed, hours ago: the first look brings it, and no time is invented.
      await bookAndQuit(); job = DONE; t += 10 * 3600e3;
      start().tick(caps); await until(() => !!(disk.rows[0].parts));
      assert.match(disk.rows[0].content, /Done while LlmOnLan was closed\./);
      // Still waiting after hours: said, not followed for ever.
      await bookAndQuit(); t += 10 * 3600e3;
      start().tick(caps); await until(() => /stopped following/.test(disk.rows[0].content));
      assert.match(disk.rows[0].content, /stopped following this job after an hour/);
      // "cancel" in its chat, after the restart.
      await bookAndQuit(); const c = start(); c.tick(caps); await until(() => asked.length > 0);
      assert.match(await c.app.comfyq.answer('g', 'cancel', caps), /Asked AN\\-ONE to cancel it/);
      await until(() => /Cancelled\./.test(disk.rows[0].content)); assert.match(disk.rows[0].content, /Cancelled\./);
      // Its reply deleted meanwhile: dropped, and nothing asked.
      await bookAndQuit(); disk.rows = []; start().tick(caps); await until(() => jobs() === 0);
      assert.deepEqual([jobs(), asked.length], [0, 0]);
    } finally { globalThis.fetch = was; }
  });
};
