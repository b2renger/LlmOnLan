// @ts-check
// Open WebUI's own image making and editing, answered with ComfyQ (src/main/comfyqImages.ts, OWUI_IMAGE_EDIT_PLAN, the
// owner 2026-12-23), against the COMPILED main modules: the model picked; Open WebUI's request read as it sends it (its
// multipart edit, its JSON generation); one job through a stand-in farm's relay (the pictures up, the booking, its state
// followed, its pictures back as b64_json); our own job cancelled when Open WebUI stops waiting or the wait runs out;
// the listener's route (bearer, the OpenAI error shape, a dropped request seen). Open WebUI's env for it: shell-main.test.
// The real Open WebUI against it: docs/spike/runs/owui_image_edit_spike.js.
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const BUILD = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'build', 'main');

/** Open WebUI's edit as it posts it (routers/images.py: aiohttp FormData, the pictures as `image[]`, or `image` for one). */
async function multipart(/** @type {Record<string, string>} */ fields, /** @type {{ bytes: Buffer, type: string, name: string }[]} */ pictures, field = 'image[]') {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  for (const p of pictures) fd.append(field, new Blob([new Uint8Array(p.bytes)], { type: p.type }), p.name);
  const r = new Request('http://x/', { method: 'POST', body: fd });
  return { body: Buffer.from(await r.arrayBuffer()), type: String(r.headers.get('content-type')) };
}
const PNG = Buffer.from([137, 80, 78, 71, 1, 2, 3]);
const OUT = Buffer.from([137, 80, 78, 71, 9, 9]);
const EDIT_GUIDE = { title: 'Flux edit', inputs: [{ key: 'prompt', type: 'textarea', required: true }, { key: 'image', type: 'image', required: true }, { key: 'seed', type: 'number', required: true, default: 1 }] };
const T2I_GUIDE = { title: 'Krea', inputs: [{ key: 'text', type: 'textarea', required: true }] };

/** A stand-in farm relay: `job` answers each poll in turn (the last one repeats); a number there is a failed answer with
 * that status (the farm's 404 when ComfyQ did not answer in time). `editGuide`: the edit model's guide. */
function relay(/** @type {any[]} */ asked, /** @type {any[]} */ job, /** @type {any} */ editGuide = EDIT_GUIDE, cancelOk = true) {
  let polls = 0;
  return async (/** @type {string} */ url, /** @type {any} */ init = {}) => {
    const u = new URL(url);
    const raw = init.body instanceof Uint8Array;
    asked.push({ path: u.pathname, q: Object.fromEntries(u.searchParams), auth: init.headers && init.headers.authorization, type: init.headers && init.headers['content-type'], body: init.body == null ? null : raw ? Buffer.from(init.body) : JSON.parse(init.body) });
    const j = (/** @type {number} */ status, /** @type {any} */ o) => ({ status, json: async () => o });
    if (u.pathname === '/lol/comfyq') return j(200, { machines: [{ key: 'm:3000', name: 'AN-A6000', models: [{ id: 'flux_edit', kind: 'image-edit', title: 'Flux edit', seconds: 20 }, { id: 'krea', kind: 't2i', title: 'Krea', seconds: 10 }, { id: 'clip', kind: 'i2v' }] }] });
    if (u.pathname === '/lol/comfyq/guide') return j(200, u.searchParams.get('model') === 'krea' ? T2I_GUIDE : editGuide);
    if (u.pathname === '/lol/comfyq/upload') return j(200, { ok: true, file: 'lol/up-1.png' });
    if (u.pathname === '/lol/comfyq/book') return j(200, { ok: true, job: 'job-7' });
    if (u.pathname === '/lol/comfyq/job') { const a = job[Math.min(polls++, job.length - 1)]; return typeof a === 'number' ? j(a, { error: 'ComfyQ does not know this job (any more).' }) : j(200, a); }
    if (u.pathname === '/lol/comfyq/output') return { status: 200, arrayBuffer: async () => OUT.buffer.slice(OUT.byteOffset, OUT.byteOffset + OUT.length) };
    if (u.pathname === '/lol/comfyq/cancel') return cancelOk ? j(200, { ok: true }) : j(400, { ok: false, error: 'No such job of yours on this farm.' });
    return j(404, { error: 'no route' });
  };
}
const DONE = { status: 'completed', outputs: [{ kind: 'image', file: 'out/e.png' }, { kind: 'video', file: 'out/x.mp4' }] };
const FARM = () => ({ self: 'http://10.0.0.5:41997', key: 'farm-pass' });

export default async (test) => {
  const I = require(path.join(BUILD, 'comfyqImages.js'));
  const M = require(path.join(BUILD, 'mcp.js'));

  test('comfyq images: the model of the right kind, a free machine first, then the quickest', () => {
    const machines = [
      { key: 'a:3000', name: 'A', models: [{ id: 'edit_slow', kind: 'image-edit', seconds: 90 }, { id: 't2i', kind: 't2i', seconds: 20, busy: true }] },
      { key: 'b:3000', name: 'B', models: [{ id: 'edit_fast', kind: 'image-edit', seconds: 30, busy: true }, { id: 'krea', kind: 't2i', title: 'Krea 2', seconds: 40 }] },
    ];
    assert.deepEqual(I.pickModel(machines, 'image-edit'), { machine: 'a:3000', name: 'A', model: 'edit_slow', title: 'edit_slow' }, 'a free machine before a quick one');
    assert.deepEqual(I.pickModel(machines, 't2i'), { machine: 'b:3000', name: 'B', model: 'krea', title: 'Krea 2' });
    assert.equal(I.pickModel(machines, 'i2v'), null);
    assert.equal(I.pickModel(null, 't2i'), null);
  });

  test('comfyq images: Open WebUI\'s requests read as it sends them (its multipart edit, image or image[]; its JSON generation)', async () => {
    const m = await multipart({ model: 'comfyq-edit', prompt: ' orange sky ', response_format: 'b64_json' }, [{ bytes: PNG, type: 'image/png', name: 'a.png' }]);
    const r = await I.readRequest('edits', m.body, m.type);
    assert.deepEqual([r.error, r.prompt, r.pictures.length, r.pictures[0].mime, r.pictures[0].bytes.equals(PNG)], [null, 'orange sky', 1, 'image/png', true]);
    const one = await multipart({ prompt: 'x' }, [{ bytes: PNG, type: 'image/jpeg', name: 'a.jpg' }], 'image');
    assert.equal((await I.readRequest('edits', one.body, one.type)).pictures[0].mime, 'image/jpeg', 'one picture comes as `image`');
    const gif = await multipart({ prompt: 'x' }, [{ bytes: PNG, type: 'image/gif', name: 'a.gif' }]);
    assert.match((await I.readRequest('edits', gif.body, gif.type)).error, /PNG, JPEG or WebP/);
    const none = await multipart({ prompt: 'x' }, []);
    assert.match((await I.readRequest('edits', none.body, none.type)).error, /no picture/);
    assert.deepEqual(await I.readRequest('generations', Buffer.from(JSON.stringify({ model: 'comfyq-picture', prompt: ' a red bicycle ', size: '512x512' })), 'application/json'), { prompt: 'a red bicycle', pictures: [], error: null });
    assert.match((await I.readRequest('generations', Buffer.from('{'), 'application/json')).error, /not JSON/);
  });

  test('comfyq images: an edit is one ComfyQ job through the farm (the picture up, the booking, its state followed, its picture back); a generation too', async () => {
    /** @type {any[]} */ const asked = [];
    const images = I.makeComfyqImages({ farm: FARM, fetch: relay(asked, [{ status: 'processing', progress: { done: 1, total: 4 } }, DONE]), sleep: async () => {}, now: () => 1_700_000_000_000, random: () => 0.5 });
    const m = await multipart({ model: 'comfyq-edit', prompt: 'make the sky orange' }, [{ bytes: PNG, type: 'image/png', name: 'a.png' }]);
    const a = await images.handle('edits', m.body, m.type);
    assert.equal(a.status, 200, JSON.stringify(a.json));
    assert.deepEqual(a.json, { created: 1_700_000_000, data: [{ b64_json: OUT.toString('base64') }] }, 'its pictures only, as b64_json');
    const up = asked.find((x) => x.path === '/lol/comfyq/upload');
    assert.deepEqual([up.q.machine, up.auth, up.type, up.body.equals(PNG)], ['m:3000', 'Bearer farm-pass', 'image/png', true], 'the picture, byte for byte, to the picked machine');
    const book = asked.find((x) => x.path === '/lol/comfyq/book');
    assert.deepEqual(book.body, { machine: 'm:3000', model: 'flux_edit', prompt: 'make the sky orange', params: { seed: 2147483647, prompt: 'make the sky orange', image: 'lol/up-1.png' } }, 'the uploaded picture in its picture input');
    assert.ok(!asked.some((x) => x.path === '/lol/comfyq/cancel'), 'a job that finished is not cancelled');

    asked.length = 0;
    const gen = I.makeComfyqImages({ farm: FARM, fetch: relay(asked, [DONE]), sleep: async () => {}, now: () => 1_700_000_000_000, random: () => 0.5 });
    const g = await gen.handle('generations', Buffer.from(JSON.stringify({ model: 'comfyq-picture', prompt: 'a red bicycle', n: 1, size: '512x512' })), 'application/json');
    assert.equal(g.status, 200);
    assert.ok(!asked.some((x) => x.path === '/lol/comfyq/upload'), 'nothing to upload');
    assert.deepEqual(asked.find((x) => x.path === '/lol/comfyq/book').body, { machine: 'm:3000', model: 'krea', prompt: 'a red bicycle', params: { text: 'a red bicycle' } });
  });

  test('comfyq images: our own job is cancelled when Open WebUI stops waiting, or when ComfyQ has not finished in 280 s; failures say why, in OpenAI\'s shape', async () => {
    const m = await multipart({ prompt: 'x' }, [{ bytes: PNG, type: 'image/png', name: 'a.png' }]);
    /** @type {any[]} */ let asked = [];
    let gone = false;
    const waits = I.makeComfyqImages({ farm: FARM, fetch: relay(asked, [{ status: 'scheduled', ahead: 3 }]), sleep: async () => { gone = true; }, now: () => 0 });
    const dropped = await waits.handle('edits', m.body, m.type, () => gone);
    assert.equal(dropped.status, 499);
    assert.deepEqual(asked.filter((x) => x.path === '/lol/comfyq/cancel').map((x) => x.body), [{ machine: 'm:3000', job: 'job-7' }], 'its own job, once');

    asked = []; let t = 0;
    const slow = I.makeComfyqImages({ farm: FARM, fetch: relay(asked, [{ status: 'scheduled', ahead: 3 }]), sleep: async () => { t += 60_000; }, now: () => t });
    const late = await slow.handle('edits', m.body, m.type);
    assert.equal(late.status, 504);
    assert.match(late.json.error.message, /^Waiting in ComfyQ's queue: 3 job\(s\) ahead\. ComfyQ did not finish within 4 minutes, so the job was taken out of its queue: try again in a few minutes\.$/);
    assert.equal(asked.filter((x) => x.path === '/lol/comfyq/cancel').length, 1);

    // The owner, 2026-12-23 15:20: on Open WebUI 0.14.3 and later (no limit of their own) the answer follows ComfyQ's queue.
    assert.deepEqual(['0.14.0', '0.13.3', '0.14.3', '0.15.0', '1.0.0', null, 'dev'].map(I.imagesWaitMs), [280_000, 280_000, 1_800_000, 1_800_000, 1_800_000, 280_000, 280_000]);
    asked = []; t = 0;
    const queued = [...Array(8).fill({ status: 'scheduled', ahead: 3 }), DONE];
    const follows = await I.makeComfyqImages({ farm: FARM, fetch: relay(asked, queued), sleep: async () => { t += 60_000; }, now: () => t, waitMs: () => I.imagesWaitMs('0.14.3') }).handle('edits', m.body, m.type);
    assert.deepEqual([follows.status, asked.filter((x) => x.path === '/lol/comfyq/cancel').length], [200, 0], 'eight minutes in the queue, then done: not cancelled on 0.14.3');
    const failed = await I.makeComfyqImages({ farm: FARM, fetch: relay([], [{ status: 'failed', error: 'out of memory' }]), sleep: async () => {} }).handle('edits', m.body, m.type);
    assert.deepEqual([failed.status, failed.json.error.message], [502, 'Flux edit on AN-A6000: It failed: out of memory.']);
    assert.deepEqual((await I.makeComfyqImages({ farm: () => null }).handle('edits', m.body, m.type)).json, { error: { message: 'No farm is connected, so ComfyQ cannot be reached: the person connects to a farm, then asks again.', type: 'comfyq' } });
    const off = async () => ({ status: 404, json: async () => ({ error: 'ComfyQ is off on this farm.' }) });
    assert.match((await I.makeComfyqImages({ farm: FARM, fetch: off }).handle('edits', m.body, m.type)).json.error.message, /its ComfyQ plugin is off.*Whoever runs the farm switches that plugin on/);
    const noEdit = async (/** @type {string} */ url) => ({ status: 200, json: async () => (new URL(url).pathname === '/lol/comfyq' ? { machines: [{ key: 'k:1', models: [{ id: 'krea', kind: 't2i' }] }] } : {}) });
    assert.deepEqual(Object.values(await I.makeComfyqImages({ farm: FARM, fetch: noEdit }).handle('edits', m.body, m.type)), [503, { error: { message: 'No ComfyQ machine on this network edits pictures right now.', type: 'comfyq' } }]);
  });

  test('comfyq images: failed answers about our job are waited through; a minute of them gives it up and cancels it (review 2026-12-24 M1)', async () => {
    // One failed poll ended the request and left our job running uncancelled: its picture lost, and the farm's one job per
    // address refused this computer's next job for up to an hour.
    const m = await multipart({ prompt: 'x' }, [{ bytes: PNG, type: 'image/png', name: 'a.png' }]);
    /** @type {any[]} */ let asked = []; let t = 0;
    const blip = await I.makeComfyqImages({ farm: FARM, fetch: relay(asked, [{ status: 'processing' }, 404, 503, DONE]), sleep: async () => { t += 2000; }, now: () => t }).handle('edits', m.body, m.type);
    assert.deepEqual([blip.status, asked.filter((x) => x.path === '/lol/comfyq/cancel').length], [200, 0], 'two failed answers, then done: the picture comes back');
    asked = []; t = 0;
    const lost = await I.makeComfyqImages({ farm: FARM, fetch: relay(asked, [{ status: 'processing' }, 404]), sleep: async () => { t += 2000; }, now: () => t }).handle('edits', m.body, m.type);
    assert.equal(lost.status, 502);
    assert.match(lost.json.error.message, /^The farm lost track of the job \(ComfyQ does not know this job \(any more\)\.\)\. It did not answer for 60 s, so the job was taken out of ComfyQ's queue: try again in a few minutes\.$/);
    assert.deepEqual(asked.filter((x) => x.path === '/lol/comfyq/cancel').map((x) => x.body), [{ machine: 'm:3000', job: 'job-7' }], 'our job cancelled, once');
    assert.ok(t >= I.FAIL_MS && t < I.FAIL_MS + 10_000, `given up after about a minute of failed answers (${t} ms)`);
    // A cancel the farm refused (after a restart it no longer knows the job; a slow machine times out) is said as such.
    t = 0;
    const still = await I.makeComfyqImages({ farm: FARM, fetch: relay([], [{ status: 'processing' }, 404], EDIT_GUIDE, false), sleep: async () => { t += 2000; }, now: () => t }).handle('edits', m.body, m.type);
    assert.match(still.json.error.message, /It did not answer for 60 s, and the job could not be taken out of ComfyQ's queue: it may still run there; try again later\.$/);
    let gone = false; t = 0;
    const left = await I.makeComfyqImages({ farm: FARM, fetch: relay([], [{ status: 'scheduled', ahead: 1 }], EDIT_GUIDE, false), sleep: async () => { gone = true; }, now: () => t }).handle('edits', m.body, m.type, () => gone);
    assert.deepEqual([left.status, left.json.error.message], [499, 'Open WebUI stopped waiting; the job could not be taken out of ComfyQ\'s queue: it may still run there.']);
    t = 0;
    const slow = await I.makeComfyqImages({ farm: FARM, fetch: relay([], [{ status: 'scheduled', ahead: 3 }], EDIT_GUIDE, false), sleep: async () => { t += 60_000; }, now: () => t }).handle('edits', m.body, m.type);
    assert.match(slow.json.error.message, /ComfyQ did not finish within 4 minutes, and the job could not be taken out of its queue: it may still run there; try again later\.$/);
  });

  test('comfyq images: what the model needs is checked before a picture leaves this computer (review 2026-12-24 M3)', async () => {
    const two = { title: 'Two refs', inputs: [{ key: 'prompt', type: 'textarea', required: true }, { key: 'a', type: 'image', required: true }, { key: 'b', type: 'image', required: true }] };
    const m = await multipart({ prompt: 'x' }, [{ bytes: PNG, type: 'image/png', name: 'a.png' }]);
    /** @type {any[]} */ const asked = [];
    const r = await I.makeComfyqImages({ farm: FARM, fetch: relay(asked, [DONE], two), sleep: async () => {} }).handle('edits', m.body, m.type);
    assert.deepEqual([r.status, r.json.error.message], [400, 'Flux edit on AN-A6000: This model needs 2 picture(s); 1 came.']);
    assert.deepEqual(asked.filter((x) => ['/lol/comfyq/upload', '/lol/comfyq/book'].includes(x.path)), [], 'no picture sent, nothing booked');
  });

  test('comfyq images: an upload the farm answers 429 (two pictures at a time, farm-wide) is tried again (review 2026-12-24 L13)', async () => {
    const m = await multipart({ prompt: 'x' }, [{ bytes: PNG, type: 'image/png', name: 'a.png' }]);
    /** @type {any[]} */ const asked = [];
    const busy = (/** @type {number} */ n) => { let refused = 0; const base = relay(asked, [DONE]); return async (/** @type {string} */ url, /** @type {any} */ init) => {
      if (new URL(url).pathname === '/lol/comfyq/upload' && refused < n) { refused++; asked.push({ path: '/lol/comfyq/upload', refused: true }); return { status: 429, json: async () => ({ ok: false, error: 'Two pictures are being sent to ComfyQ already: try again in a moment.' }) }; }
      return base(url, init);
    }; };
    const r = await I.makeComfyqImages({ farm: FARM, fetch: busy(2), sleep: async () => {}, random: () => 0 }).handle('edits', m.body, m.type);
    assert.deepEqual([r.status, asked.filter((x) => x.path === '/lol/comfyq/upload').length], [200, 3], 'two refusals, then sent: the edit comes back');
    const never = await I.makeComfyqImages({ farm: FARM, fetch: busy(99), sleep: async () => {}, random: () => 0 }).handle('edits', m.body, m.type);
    assert.deepEqual([never.status, never.json.error.message], [502, 'The picture did not reach ComfyQ (Two pictures are being sent to ComfyQ already: try again in a moment.).'], `after ${I.UPLOAD_TRIES} tries, said as before`);
    // The time spent sending again counts in the wait, from the request's arrival (Open WebUI 0.14.0 waits 300 s in all).
    /** @type {any[]} */ const slowAsked = []; let t = 0; let refused = 0;
    const base = relay(slowAsked, [{ status: 'scheduled', ahead: 3 }]);
    const slowUploads = async (/** @type {string} */ url, /** @type {any} */ init) => {
      if (new URL(url).pathname === '/lol/comfyq/upload' && refused < 5) { refused++; t += 20_000; return { status: 429, json: async () => ({ ok: false, error: 'busy' }) }; }
      return base(url, init);
    };
    const late = await I.makeComfyqImages({ farm: FARM, fetch: slowUploads, sleep: async () => { t += 10_000; }, now: () => t, random: () => 0 }).handle('edits', m.body, m.type);
    assert.equal(late.status, 504);
    assert.ok(t >= 280_000 && t < 300_000, `given up within Open WebUI's 300 s, the uploads' time counted (${t} ms)`);
  });

  test('comfyq images: the listener\'s route under /images/v1 (bearer, the two models, the request handed on, a dropped request seen)', async () => {
    /** @type {any[]} */ const seen = [];
    const images = {
      models: () => I.makeComfyqImages({ farm: () => null }).models(),
      handle: async (/** @type {string} */ op, /** @type {Buffer} */ body, /** @type {string} */ type, /** @type {() => boolean} */ gone) => {
        if (op === 'generations' && body.toString() === 'wait') { for (let i = 0; i < 200 && !gone(); i++) await new Promise((r) => setTimeout(r, 10)); seen.push({ op, gone: gone() }); return { status: 200, json: {} }; }
        seen.push({ op, body: body.toString(), type }); return { status: 200, json: { created: 1, data: [{ b64_json: 'AA==' }] } };
      },
    };
    const srv = await M.startMcpServer({ token: 'install-token', version: '0', tools: () => M.TOOLS, call: async () => ({ text: 'page' }), images }, 0);
    const base = `http://127.0.0.1:${srv.address().port}/images/v1`;
    const H = { authorization: 'Bearer install-token' };
    try {
      const refused = await fetch(`${base}/images/edits`, { method: 'POST', body: 'x' });
      assert.equal(refused.status, 401);
      assert.match((await refused.json()).error.message, /answers Open WebUI's Image switch only.*there is none to give/, 'OpenAI\'s error shape, in words a model passes on');
      assert.deepEqual((await (await fetch(`${base}/models`, { headers: H })).json()).data.map((/** @type {any} */ x) => x.id), ['comfyq-edit', 'comfyq-picture']);
      const r = await fetch(`${base}/images/edits`, { method: 'POST', headers: { ...H, 'content-type': 'multipart/form-data; boundary=b' }, body: 'the form' });
      assert.deepEqual([r.status, (await r.json()).data[0].b64_json], [200, 'AA==']);
      assert.deepEqual(seen.shift(), { op: 'edits', body: 'the form', type: 'multipart/form-data; boundary=b' });
      assert.equal((await fetch(`${base}/images/edits`, { headers: H })).status, 405, 'POST only');
      assert.equal((await fetch(`${base}/images/variations`, { method: 'POST', headers: H, body: 'x' })).status, 404, 'only the two routes Open WebUI uses');
      const ac = new AbortController();
      setTimeout(() => ac.abort(), 150);
      await fetch(`${base}/images/generations`, { method: 'POST', headers: H, body: 'wait', signal: ac.signal }).catch(() => null);
      for (let i = 0; i < 100 && !seen.length; i++) await new Promise((res) => setTimeout(res, 20));
      assert.deepEqual(seen.shift(), { op: 'generations', gone: true }, 'Open WebUI dropping the request is seen, so its job is cancelled');
    } finally { srv.close(); }
    const none = await M.startMcpServer({ token: 't', version: '0', tools: () => M.TOOLS, call: async () => ({ text: '' }) }, 0);
    try { assert.equal((await fetch(`http://127.0.0.1:${none.address().port}/images/v1/models`, { headers: { authorization: 'Bearer t' } })).status, 404, 'no images: no route'); } finally { none.close(); }
  });
};
