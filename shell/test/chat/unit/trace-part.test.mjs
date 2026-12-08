// @ts-check
// SVG_TRACE_PLAN step 2 in Node: the Trace box and its one door (net/trace.mjs). Only `fetch` is a double: it answers
// as the farm's gate does (farm/src/svg.js, tested against a fake vLLM in farm/test/run.js), NDJSON included.

import assert from 'node:assert/strict';

import { tracePicture, closeGroups, TRACE_MAX_BYTES } from '../../../renderer/chat/net/trace.mjs';
import { tracePart, bytesOf, cleanTrace, TRACE_KINDS } from '../../../renderer/chat/graph/parts/trace.mjs';
import { t } from '../../../renderer/chat/core/i18n.mjs';

const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><g id="bars"><rect width="4" height="9" fill="#2e75b6"/></g><text x="1" y="9">Sept.</text></svg>';

/** A fetch double: `answer(url, init)` → {status, lines?: object[], json?: object}; every call recorded. */
function fakeFetch(answer) {
  /** @type {any[]} */ const calls = [];
  const fn = async (/** @type {string} */ url, /** @type {any} */ init) => {
    calls.push({ url, init });
    if (init && init.signal && init.signal.aborted) throw new DOMException('aborted', 'AbortError');
    const a = await answer(url, init);
    if (a.throws) throw new Error(a.throws);
    if (a.json) return new Response(JSON.stringify(a.json), { status: a.status, headers: { 'content-type': 'application/json' } });
    const enc = new TextEncoder();
    const body = new ReadableStream({
      async start(c) {
        for (const l of a.lines || []) {
          if (a.hang && init.signal) await new Promise((r) => init.signal.addEventListener('abort', r, { once: true }));
          if (init.signal && init.signal.aborted) { c.error(new DOMException('aborted', 'AbortError')); return; }
          c.enqueue(enc.encode(JSON.stringify(l) + '\n'));
        }
        c.close();
      },
    });
    return new Response(body, { status: a.status || 200, headers: { 'content-type': 'application/x-ndjson' } });
  };
  return { fn, calls };
}
/** Run with globalThis.fetch replaced. @param {any} f @param {() => Promise<any>} go */
async function withFetch(f, go) {
  const was = globalThis.fetch;
  globalThis.fetch = /** @type {any} */ (f.fn);
  try { return await go(); } finally { globalThis.fetch = was; }
}
const png = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
const dataUrl = `data:image/png;base64,${Buffer.from(png).toString('base64')}`;

export default (test) => {
  test('the door: the picture as its own bytes, its type and the kind; the SVG back, the progress said on the way', async () => {
    const f = fakeFetch(() => ({ status: 200, lines: [{ waiting: 1 }, { tokens: 5 }, { tokens: 9 }, { svg: SVG, tokens: 12, seconds: 1.3, kind: 'photo' }] }));
    /** @type {any[]} */ const seen = [];
    const out = await withFetch(f, () => tracePicture({ url: 'http://farm:8895/', key: 'k', bytes: png, mime: 'image/png', kind: 'photo', onProgress: (p) => seen.push(p) }));
    assert.deepEqual(out, { svg: SVG, tokens: 12, seconds: 1.3 });
    assert.equal(f.calls[0].url, 'http://farm:8895/trace?kind=photo');
    assert.equal(f.calls[0].init.method, 'POST');
    assert.deepEqual([f.calls[0].init.headers.Authorization, f.calls[0].init.headers['Content-Type']], ['Bearer k', 'image/png']);
    assert.equal(f.calls[0].init.body, png, 'the bytes as they are: no base64, no JSON around them');
    assert.deepEqual(seen, [{ tokens: undefined, waiting: 1 }, { tokens: 5, waiting: undefined }, { tokens: 9, waiting: undefined }]);
    await withFetch(f, () => tracePicture({ url: 'http://farm:8895', key: null, bytes: png, mime: 'image/png' }));
    assert.equal(f.calls[1].url, 'http://farm:8895/trace?kind=drawing', 'a drawing unless said');
    assert.ok(!('Authorization' in f.calls[1].init.headers), 'no key, no header');
  });

  test('the door: every answer has its code; nothing sent without a tracer or past 20 MB', async () => {
    for (const [status, code] of [[401, 'unauthorized'], [429, 'busy'], [413, 'too-big'], [415, 'not-picture'], [503, 'warming'], [500, 'farm']]) {
      const f = fakeFetch(() => ({ status, json: { error: 'x' } }));
      const out = /** @type {any} */ (await withFetch(f, () => tracePicture({ url: 'http://f', key: 'k', bytes: png, mime: 'image/png' })));
      assert.equal(out.code, code, `HTTP ${status}`);
    }
    for (const [last, code] of [[{ error: 'the model repeated itself', code: 'loop' }, 'loop'], [{ error: 'too long', code: 'long' }, 'long'], [{ error: 'cut', code: 'incomplete' }, 'incomplete'], [{ error: 'boom', code: 'engine' }, 'farm'], [{ tokens: 3 }, 'farm']]) {
      const f = fakeFetch(() => ({ status: 200, lines: [{ tokens: 1 }, last] }));
      const out = /** @type {any} */ (await withFetch(f, () => tracePicture({ url: 'http://f', key: 'k', bytes: png, mime: 'image/png' })));
      assert.equal(out.code, code, JSON.stringify(last));
    }
    const f = fakeFetch(() => ({ throws: 'connection refused' }));
    assert.equal(/** @type {any} */ (await withFetch(f, () => tracePicture({ url: 'http://f', key: 'k', bytes: png, mime: 'image/png' }))).code, 'network');
    const none = fakeFetch(() => ({ status: 200, lines: [] }));
    assert.equal(/** @type {any} */ (await withFetch(none, () => tracePicture({ url: '', key: 'k', bytes: png, mime: 'image/png' }))).code, 'no-trace');
    assert.equal(/** @type {any} */ (await withFetch(none, () => tracePicture({ url: 'http://f', key: 'k', bytes: new Uint8Array(TRACE_MAX_BYTES + 1), mime: 'image/png' }))).code, 'too-big');
    assert.equal(none.calls.length, 0, 'neither was sent');
  });

  test('the door: Stop and the time limit end it, each said as such', async () => {
    const f = fakeFetch(() => ({ status: 200, hang: true, lines: [{ tokens: 1 }, { svg: SVG }] }));
    const ac = new AbortController();
    const p = withFetch(f, () => tracePicture({ url: 'http://f', key: 'k', bytes: png, mime: 'image/png', signal: ac.signal }));
    setTimeout(() => ac.abort(), 30);
    assert.equal(/** @type {any} */ (await p).code, 'aborted');
    const slow = fakeFetch(() => ({ status: 200, hang: true, lines: [{ tokens: 1 }] }));
    assert.equal(/** @type {any} */ (await withFetch(slow, () => tracePicture({ url: 'http://f', key: 'k', bytes: png, mime: 'image/png', timeoutMs: 40 }))).code, 'timeout');
  });

  test('what comes back is made safe: a group left open closed, a script and an outside link removed, a non-SVG refused', () => {
    const open = '<svg xmlns="http://www.w3.org/2000/svg"><g id="house"><g id="tree"><rect width="1" height="1"/></g></svg>';
    assert.equal(closeGroups(open), '<svg xmlns="http://www.w3.org/2000/svg"><g id="house"><g id="tree"><rect width="1" height="1"/></g></g></svg>');
    assert.equal(closeGroups(SVG), SVG, 'a whole one is left as it is');
    assert.equal(closeGroups('<svg><g/><g></g></svg>'), '<svg><g/><g></g></svg>', 'a self-closed group is no open one');
    const fixed = cleanTrace(open);
    assert.ok(fixed.ok && /<g id="tree">/.test(/** @type {any} */ (fixed).svg));
    const hostile = cleanTrace('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><a href="https://example.com/x"><rect width="1" height="1"/></a><image href="https://example.com/p.png"/></svg>');
    assert.ok(hostile.ok);
    assert.doesNotMatch(/** @type {any} */ (hostile).svg, /script|example\.com/);
    assert.equal(cleanTrace('<html><body>no</body></html>').ok, false);
    assert.equal(cleanTrace('<svg><g>cut').ok, false);
  });

  test('a data URL read back into its bytes and type', () => {
    const b = bytesOf(dataUrl);
    assert.ok(b);
    assert.equal(/** @type {any} */ (b).mime, 'image/png');
    assert.deepEqual([.../** @type {any} */ (b).bytes], [...png]);
    assert.equal(bytesOf('not a url'), null);
    assert.equal(bytesOf('data:image/svg+xml,%3Csvg%2F%3E')?.mime, 'image/svg+xml');
  });

  test('the box: an Image in, the SVG out with its format; its kind passed on; each refusal in a sentence', async () => {
    assert.deepEqual(TRACE_KINDS, ['drawing', 'photo']);
    assert.deepEqual(tracePart.inputs.map((i) => [i.name, i.accepts]), [['in', ['image']]]);
    assert.equal(tracePart.output, 'text');
    assert.deepEqual(tracePart.defaults(), { kind: 'drawing' });
    const app = (/** @type {any} */ caps) => ({ farm: { get: () => caps } });
    const image = { kind: 'image', data: { dataUrl, name: 'chart.png' } };
    const run = (/** @type {any} */ o) => tracePart.run(/** @type {any} */ ({ part: { id: 'p1', type: 'trace', settings: o.settings || { kind: 'drawing' } }, inputs: { in: o.inputs }, app: o.app, signal: o.signal }));
    const f = fakeFetch(() => ({ status: 200, lines: [{ tokens: 4 }, { svg: SVG, tokens: 12, seconds: 1.3 }] }));
    const out = await withFetch(f, () => run({ inputs: [image], app: app({ present: true, trace: { url: 'http://farm:8895', key: 'k' } }), settings: { kind: 'photo' } }));
    assert.equal(out.kind, 'text'); assert.equal(out.format, 'svg');
    assert.match(out.data, /^<svg[^>]*>/); assert.match(out.data, /Sept\./);
    assert.equal(f.calls[0].url, 'http://farm:8895/trace?kind=photo');
    assert.equal(f.calls[0].init.headers['Content-Type'], 'image/png');
    // Refusals, each with its reason (busy yields: the run pauses and Run all carries on).
    const fails = async (/** @type {any} */ o) => { try { await run(o); } catch (e) { return /** @type {any} */ (e); } assert.fail('expected a refusal'); };
    let e = await fails({ inputs: [], app: app({ present: true, trace: { url: 'http://f', key: 'k' } }) });
    assert.deepEqual([e.message, e.reason], [t('parts.traceEmpty'), 'empty']);
    e = await fails({ inputs: [{ kind: 'text', data: 'hi' }], app: app({ present: true, trace: { url: 'http://f', key: 'k' } }) });
    assert.equal(e.reason, 'invalid');
    e = await fails({ inputs: [image], app: app({ present: true, trace: null }) });
    assert.equal(e.message, t('parts.traceNoTracer'));
    // Switched on in the panel but not running (no room on the GPU, HUMAN_TESTS T1): said as such, not "not offered".
    e = await fails({ inputs: [image], app: app({ present: true, trace: null, traceOn: true }) });
    assert.equal(e.message, t('parts.traceNotRunning'));
    e = await fails({ inputs: [image], app: app({ present: false }) });
    assert.equal(e.message, t('parts.traceNoFarm'));
    const busy = fakeFetch(() => ({ status: 429, json: { error: 'busy' } }));
    e = await withFetch(busy, () => fails({ inputs: [image], app: app({ present: true, trace: { url: 'http://f', key: 'k' } }) }));
    assert.deepEqual([e.message, e.reason], [t('parts.traceErrBusy'), 'busy']);
    const loop = fakeFetch(() => ({ status: 200, lines: [{ error: 'the model repeated itself', code: 'loop' }] }));
    e = await withFetch(loop, () => fails({ inputs: [image], app: app({ present: true, trace: { url: 'http://f', key: 'k' } }) }));
    assert.deepEqual([e.message, e.reason], [t('parts.traceErrLoop'), 'part']);
    const junk = fakeFetch(() => ({ status: 200, lines: [{ svg: '<html>no</html>', tokens: 1, seconds: 0 }] }));
    e = await withFetch(junk, () => fails({ inputs: [image], app: app({ present: true, trace: { url: 'http://f', key: 'k' } }) }));
    assert.match(e.message, /not an SVG that can be used/);
  });
};
