// @ts-check
// The Classify box (ecosystem plan v2 §3.2): what counts as items, what Laya reads, how doubt is
// passed on, the no-Laya fallback, and the door's error table. The farm service itself is tested in
// farm/test/run.js and was measured against the real Laya (docs/research/ECOSYSTEM_RESEARCH_2026-09-27.md).
import assert from 'node:assert/strict';
import { classifyPart, itemsOf, stateOf, optionsOf, labelsFrom } from '../../../renderer/chat/graph/parts/classify.mjs';
import { classifyItems, readAnswers, itemCap, timeoutFor } from '../../../renderer/chat/net/classify.mjs';

const listValue = (items) => ({ kind: 'json', data: { stories: items } });
const app = (classify) => ({ farm: { get: () => ({ classify }) } });
const part = (settings = {}) => ({ id: 'c1', type: 'classify', settings: { question: 'What is it about?', options: 'ai\nscience\nbusiness', threshold: 0.6, ...settings } });

/** Run `fn` with the unit runner's DOM shim as `globalThis.document`. */
async function withDom(/** @type {() => any} */ fn) {
  const G = /** @type {any} */ (globalThis);
  const had = Object.prototype.hasOwnProperty.call(G, 'document');
  const prev = G.document;
  G.document = G.__chatTestDom.createDocument();
  try { return await fn(); } finally { if (had) G.document = prev; else delete G.document; }
}

/** Swap globalThis.fetch for one call. */
async function withFetch(impl, fn) {
  const saved = globalThis.fetch;
  /** @type {any} */ (globalThis).fetch = impl;
  try { return await fn(); } finally { globalThis.fetch = saved; }
}

export default (test) => {
  test('classify: items from a list, an object holding a list, or lines; ids kept or numbered', () => {
    assert.deepEqual(itemsOf(['a', 'b']).map((r) => r.id), [1, 2]);
    assert.deepEqual(itemsOf({ source: 'x', stories: [{ id: 7, title: 't' }] }).map((r) => r.id), [7]);
    assert.deepEqual(itemsOf('one\n\n two \n').map((r) => r.item), ['one', 'two']);
    assert.deepEqual(itemsOf(42), []);
    assert.equal(stateOf({ title: 'A story', points: 3 }), 'A story', 'a title is what Laya reads, not the numbers');
    assert.deepEqual(stateOf({ a: 1 }), { a: 1 });
    assert.deepEqual(optionsOf('AI, Science\nai\n'), ['ai', 'science'], 'trimmed, lowercased, unique');
  });

  test('classify: below the threshold is unsure; a missing answer is unsure; the ids line up', () => {
    const out = labelsFrom([{ id: 1 }, { id: 2 }, { id: 3 }], [
      { choice: 'ai', confidence: 0.91 }, { choice: 'science', confidence: 0.52 }, { choice: null, confidence: 0.99 },
    ], 0.6, 120);
    assert.deepEqual(out.labels.map((l) => [l.id, l.label, l.sure]), [[1, 'ai', true], [2, 'science', false], [3, null, false]]);
    assert.deepEqual(out.unsure, [2, 3]);
    assert.equal(out.by, 'laya');
  });

  test('classify: with no Laya on the farm nothing is sent and every item is passed on as unsure', async () => {
    let calls = 0;
    const v = await withFetch(async () => { calls++; return new Response('{}'); }, () => classifyPart.run(/** @type {any} */ ({
      part: part(), inputs: { items: [listValue([{ id: 1, title: 'x' }, { id: 2, title: 'y' }])] }, app: app(null), signal: new AbortController().signal,
    })));
    assert.equal(calls, 0, 'nothing leaves the laptop');
    assert.equal(v.data.by, 'none');
    assert.deepEqual(v.data.unsure, [1, 2]);
  });

  test('classify: one POST with the key, the titles and the options; answers become labels', async () => {
    /** @type {any} */ let seen = null;
    const v = await withFetch(async (url, init) => {
      seen = { url: String(url), auth: init.headers.Authorization, body: JSON.parse(init.body) };
      return new Response(JSON.stringify({ answers: [{ choice: 'ai', confidence: 0.8 }, { choice: 'business', confidence: 0.4 }], ms: 400, model: 'laya' }),
        { status: 200, headers: { 'content-type': 'application/json' } });
    }, () => classifyPart.run(/** @type {any} */ ({
      part: part(), inputs: { items: [listValue([{ id: 1, title: 'LLMs' }, { id: 2, title: 'Rates' }])], options: [{ kind: 'text', data: 'ai\nbusiness' }] },
      app: app({ url: 'http://farm:8891', key: 'kk' }), signal: new AbortController().signal,
    })));
    assert.equal(seen.url, 'http://farm:8891/classify');
    assert.equal(seen.auth, 'Bearer kk');
    assert.deepEqual(seen.body, { items: ['LLMs', 'Rates'], question: { instructions: 'What is it about?', options: ['ai', 'business'] } }, 'the wired options win over the box\'s own');
    assert.deepEqual(v.data.labels.map((l) => [l.label, l.sure]), [['ai', true], ['business', false]]);
  });

  // The owner's J21 (2026-11-27): a Text box's lines on `items`, nothing on `options`, the options TYPED in the box as
  // "sports,\npolitics,\nbusiness" (trailing commas). The typed options are used; the owner's failure was a wire on the
  // `options` dot (the middle one), which replaces them and leaves `items` empty.
  test('classify: a Text box on items and options typed in the box with commas: the typed options are sent', async () => {
    const lines = 'Le PSG bat Marseille 3-1\nParliament votes the budget\nLe Sénat rejette la réforme\nShares fall 8%\nA runner wins the marathon';
    /** @type {any} */ let seen = null;
    const answer = (choice) => ({ choice, confidence: 0.9 });
    const v = await withFetch(async (_url, init) => {
      seen = JSON.parse(init.body);
      return new Response(JSON.stringify({ answers: ['sports', 'politics', 'politics', 'business', 'sports'].map(answer), ms: 485, model: 'qwen3.6-35b-a3b' }),
        { status: 200, headers: { 'content-type': 'application/json' } });
    }, () => classifyPart.run(/** @type {any} */ ({
      part: part({ question: 'What is each item mainly about?', options: 'sports,\npolitics,\nbusiness' }),
      inputs: { items: [{ kind: 'text', data: lines }] },
      app: app({ url: 'http://farm:8891', key: 'kk' }), signal: new AbortController().signal,
    })));
    assert.equal(seen.items.length, 5, 'every line is an item');
    assert.deepEqual(seen.question.options, ['sports', 'politics', 'business'], 'the typed options, commas dropped');
    assert.deepEqual(v.data.labels.map((l) => l.label), ['sports', 'politics', 'politics', 'business', 'sports']);
    // The same box with the Text box on `options` instead (the owner's first wiring): nothing on items, refused.
    await assert.rejects(() => classifyPart.run(/** @type {any} */ ({
      part: part({ options: 'sports\npolitics\nbusiness' }), inputs: { options: [{ kind: 'text', data: lines }] },
      app: app({ url: 'http://farm:8891', key: 'kk' }), signal: new AbortController().signal,
    })), /Nothing to classify/);
  });

  // COMPUTER_DOTS_PLAN (the owner's J21, 2026-11-27): each dot has a row, named; a field a wire replaces says so and
  // cannot be typed into, and what was typed comes back when the wire is unplugged. The canvas tells the box who is
  // wired into a dot (PartCtx.wiredFrom); a ctx without it (a box example, the drawer) leaves the fields alone.
  test('COMPUTER_DOTS classify: each dot has a named row; a wired field says where it comes from and gives the typed text back', async () => {
    assert.deepEqual(classifyPart.inputs.map((/** @type {any} */ p) => [p.name, typeof p.row]),
      [['items', 'string'], ['question', 'string'], ['options', 'string']], 'every dot names its row');
    await withDom(async () => {
      const p = part({ question: 'What is it about?', options: 'sports\npolitics' });
      /** @type {Record<string, string[]>} */ let wired = {};
      const ctx = { app: {}, part: p, update() {}, commit() {}, wiredFrom: (/** @type {string} */ port) => wired[port] || [] };
      const host = document.createElement('div');
      const inst = classifyPart.render(host, p, /** @type {any} */ (ctx));
      for (const sel of classifyPart.inputs.map((/** @type {any} */ i) => i.row)) assert.ok(host.querySelector(sel), `the row ${sel} is drawn`);
      const names = host.querySelectorAll('.graph-port-name').map((/** @type {any} */ n) => n.textContent);
      assert.deepEqual(names, ['Items', 'Question', 'Options'], 'each row starts with its dot\'s name');
      const q = host.querySelector('.graph-classify-q');
      const opts = host.querySelector('.graph-classify-opts');
      const items = host.querySelector('.graph-classify-items');
      assert.equal(opts.readOnly, false);
      assert.equal(opts.value, 'sports\npolitics');
      assert.match(items.textContent, /Wire a list/, 'the items row says what to wire');

      wired = { options: ['Text'] };
      inst.update(p);
      assert.equal(opts.readOnly, true, 'a wired field cannot be typed into');
      assert.equal(opts.value, '', 'it shows no typed text');
      assert.match(opts.placeholder, /From the wire: “Text”/, 'it names the box the wire comes from');
      assert.ok(opts.classList.contains('graph-from-wire'), 'and it is dimmed');
      assert.equal(q.readOnly, false, 'the other fields are untouched');
      assert.equal(p.settings.options, 'sports\npolitics', 'the typed options stay in the settings');

      wired = {};
      inst.update(p);
      assert.equal(opts.readOnly, false, 'unplugged: typing again');
      assert.equal(opts.value, 'sports\npolitics', 'and the typed options come back');
      assert.ok(!opts.classList.contains('graph-from-wire'));

      // The items row names its source, then what a run read from it.
      wired = { items: ['Text'] };
      inst.update(p);
      assert.match(items.textContent, /From the wire: “Text”/);
      await withFetch(async () => new Response(JSON.stringify({ answers: [1, 2, 3].map(() => ({ choice: 'sports', confidence: 0.9 })), ms: 30, model: 'laya' }),
        { status: 200, headers: { 'content-type': 'application/json' } }), () => classifyPart.run(/** @type {any} */ ({
        part: p, inputs: { items: [{ kind: 'text', data: 'a\nb\nc' }] }, app: app({ url: 'http://farm:8891', key: 'kk' }), signal: new AbortController().signal,
      })));
      inst.update(p);
      assert.match(items.textContent, /From the wire: “Text”/, 'the count waits for the runner to mark the box done');
      /** @type {any} */ (p).state = 'done';
      inst.update(p);
      assert.match(items.textContent, /3 items, from “Text”/, 'after a run: how many it read, and from where');

      // A question wire that brought its own options (＋ → Think → Write a Laya question) replaces the typed options too:
      // after such a run the Options field says so, as long as that wire is there.
      wired = { items: ['Text'], question: ['Write a Laya question'] };
      await withFetch(async () => new Response(JSON.stringify({ answers: [1, 2, 3].map(() => ({ choice: 'ai', confidence: 0.9 })), ms: 30, model: 'laya' }),
        { status: 200, headers: { 'content-type': 'application/json' } }), () => classifyPart.run(/** @type {any} */ ({
        part: p, inputs: { items: [{ kind: 'text', data: 'a\nb\nc' }], question: [{ kind: 'json', data: { question: 'Topic?', options: ['ai', 'art'] } }] },
        app: app({ url: 'http://farm:8891', key: 'kk' }), signal: new AbortController().signal,
      })));
      inst.update(p);
      assert.equal(q.readOnly, true, 'the question comes from its wire');
      assert.equal(opts.readOnly, true, 'and so do the options it brought');
      assert.match(opts.placeholder, /“Write a Laya question”/);
      wired = { items: ['Text'] };
      inst.update(p);
      assert.equal(opts.readOnly, false, 'that wire unplugged: the typed options are back');

      // No wiredFrom on the ctx (a box example's own ctx): unknown, so nothing is dimmed.
      const host2 = document.createElement('div');
      classifyPart.render(host2, { ...part(), id: 'c2' }, /** @type {any} */ ({ app: {}, update() {}, commit() {} }));
      assert.equal(host2.querySelector('.graph-classify-opts').readOnly, false);
    });
  });

  // CLASSIFY_VLLM_PLAN (2026-11-27): the farm's own vLLM answers when it serves Qwen3.6 or Qwen3.8, and its reply's
  // `model` says so; the box's output and its status line name who answered instead of always "Laya".
  test('classify: the output names who answered, Laya or the farm\'s model (CLASSIFY_VLLM_PLAN)', async () => {
    const reply = (model) => withFetch(async () => new Response(JSON.stringify({ answers: [{ choice: 'ai', confidence: 0.8 }], ms: 40, model }),
      { status: 200, headers: { 'content-type': 'application/json' } }), () => classifyPart.run(/** @type {any} */ ({
      part: part(), inputs: { items: [listValue([{ id: 1, title: 'LLMs' }])] }, app: app({ url: 'http://farm:8891', key: 'kk' }), signal: new AbortController().signal,
    })));
    assert.equal((await reply('qwen3.6-35b-a3b')).data.by, 'qwen3.6-35b-a3b');
    assert.equal((await reply('convaiinnovations/laya')).data.by, 'laya', "Laya's own id still reads 'laya'");
    assert.equal(labelsFrom([{ id: 1 }], null, 0.6, 0, 'qwen3.6-35b-a3b').by, 'none', 'no answers: none, whoever was asked');
    const fs = await import('node:fs');
    const src = fs.readFileSync(new URL('../../../renderer/chat/graph/parts/classify.mjs', import.meta.url), 'utf8');
    assert.ok(src.includes("const who = value.by === 'laya' ? 'Laya' : t('parts.classifyByModel', { model: value.by });") && /classifyStatus', \{[^}]*who \}/.test(src), 'the status line names who answered');
    const strings = fs.readFileSync(new URL('../../../renderer/chat/strings/parts-classify.en.mjs', import.meta.url), 'utf8');
    assert.ok(strings.includes("classifyStatus: '{n} items · {unsure} unsure (below {thr}) · {sec} s · {who}'"));
  });

  test('classify: a busy or warming farm is "not now" (the run puts the box back); other failures are the box\'s', async () => {
    const run = (status, headers = {}) => withFetch(async () => new Response('{}', { status, headers }), () => classifyPart.run(/** @type {any} */ ({
      part: part(), inputs: { items: [listValue([{ title: 'x' }])] }, app: app({ url: 'http://farm:8891', key: 'kk' }), signal: new AbortController().signal,
    })));
    await assert.rejects(run(429, { 'retry-after': '2' }), (e) => /** @type {any} */ (e).reason === 'busy');
    await assert.rejects(run(503), (e) => /** @type {any} */ (e).reason === 'busy');
    await assert.rejects(run(401), (e) => /** @type {any} */ (e).reason === 'part' && /key/.test(/** @type {any} */ (e).message));
    await assert.rejects(run(500), (e) => /** @type {any} */ (e).reason === 'part');
  });

  test('classify: bad options or no items are refused before anything is sent', async () => {
    const base = { app: app({ url: 'http://farm:8891', key: 'kk' }), signal: new AbortController().signal };
    await assert.rejects(classifyPart.run(/** @type {any} */ ({ ...base, part: part({ options: 'only' }), inputs: { items: [listValue([{ title: 'x' }])] } })), /2 and 20/);
    await assert.rejects(classifyPart.run(/** @type {any} */ ({ ...base, part: part(), inputs: {} })), /Nothing to classify/);
  });

  test('classify: the cap is the farm\'s own (review 2026-11-29 L14): 300 items go to a farm that takes 500; past its cap, or 200 on a farm that does not say, refused before anything is sent', async () => {
    const rows = (n) => listValue(Array.from({ length: n }, (_, i) => ({ id: i + 1, title: `t${i}` })));
    let sent = 0;
    const answer = async (_url, init) => {
      const n = JSON.parse(init.body).items.length; sent += n;
      return new Response(JSON.stringify({ answers: Array.from({ length: n }, () => ({ choice: 'ai', confidence: 0.9 })), ms: 1 }),
        { status: 200, headers: { 'content-type': 'application/json' } });
    };
    const run = (n, svc) => withFetch(answer, () => classifyPart.run(/** @type {any} */ ({
      part: part(), inputs: { items: [rows(n)] }, app: app(svc), signal: new AbortController().signal,
    })));
    const v = await run(300, { url: 'http://farm:8891', key: 'kk', maxItems: 500 });
    assert.deepEqual([sent, v.data.labels.length], [300, 300], 'a farm set to 500 takes 300');
    await assert.rejects(run(501, { url: 'http://farm:8891', key: 'kk', maxItems: 500 }), /at most 500/);
    await assert.rejects(run(201, { url: 'http://farm:8891', key: 'kk' }), /at most 200/, 'a farm of farm-v0.0.56 or older: 200, as it takes');
    assert.equal(sent, 300, 'the refusals sent nothing');
    assert.deepEqual([itemCap(null), itemCap({ maxItems: 0 }), itemCap({ maxItems: '900' }), itemCap({ maxItems: 900 })], [200, 200, 200, 900]);
    // As long per item as 2 minutes gave 200: 1000 items on a CPU farm (166 ms each, measured) are not cut at 2 minutes.
    assert.deepEqual([timeoutFor(1), timeoutFor(200), timeoutFor(1000)], [120000, 120000, 600000]);
    const door = (await import('node:fs')).readFileSync(new URL('../../../renderer/chat/net/classify.mjs', import.meta.url), 'utf8');
    assert.ok(door.includes('Number(o.timeoutMs) || timeoutFor(Array.isArray(o.items) ? o.items.length : 0)'), 'the door gives a call that long');
    const agent = (await import('node:fs')).readFileSync(new URL('../../../renderer/chat/graph/parts/agent.mjs', import.meta.url), 'utf8');
    assert.ok(agent.includes("if (items.length > itemCap(svc)) return { ok: false, error: t('parts.classifyTooMany', { n: items.length, max: itemCap(svc) }) };"), 'the Agent box\'s laya tool takes the same cap');
  });

  test('classify door: the contract is checked, a wrong count is not an answer', async () => {
    assert.equal(readAnswers({ answers: [{ choice: 'a', confidence: 0.5 }] }, 2), null);
    assert.deepEqual(readAnswers({ answers: [{ choice: 'a', confidence: '0.5' }] }, 1), [{ choice: 'a', confidence: 0.5 }]);
    const out = await classifyItems({ url: '', key: null, items: ['x'], instructions: 'q', options: ['a', 'b'] });
    assert.equal(/** @type {any} */ (out).code, 'no-classify');
  });
};
