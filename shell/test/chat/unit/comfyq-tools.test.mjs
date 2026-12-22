// @ts-check
// ComfyQ in Open WebUI by a tool call (src/main/comfyqTools.ts, COMFYQ_PLAN step 4), against the COMPILED main modules:
// its own MCP server at /comfyq on the Computer's listener (bearer, loopback Host), its five tools answered through a
// stand-in farm's relay, a model's required settings sent with their defaults (the seed drawn afresh), a picture result
// handed to Open WebUI as an MCP image, a video kept in the data folder and served under a signed link only. Its own
// entry in Open WebUI's TOOL_SERVER_CONNECTIONS: shell-main.test.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const BUILD = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'build', 'main');

// The picture-to-video model's inputs as the owner's farm gave them (2026-12-22, defaults cut).
const GUIDE = {
  machine: 'AN-4090-2', model: 'video_i2v', title: 'Start or end on your picture', kind: 'i2v', seconds: 58, summary: 'A video from a prompt.',
  guides: [{ tip: 'Bind each picture to its time.', url: 'https://docs.example/guide' }, { tip: 'x', url: 'javascript:alert(1)' }],
  inputs: [
    { key: 'minimaxh3imagetovideo_prompt_105_104', type: 'textarea', label: 'Prompt', required: true, default: 'For the target video…' },
    { key: 'loadimage_image_136', type: 'image', label: 'First frame — optional', required: false, default: null },
    { key: 'resolutionselector_aspect_ratio_143', type: 'select', label: 'Shape of the video', required: true, default: '16:9 (Widescreen)', options: ['1:1 (Square)', '16:9 (Widescreen)'] },
    { key: 'primitivefloat_value_105_111', type: 'number', label: 'Duration in seconds', required: true, default: 5 },
    { key: 'randomnoise_noise_seed_105_15', type: 'number', label: 'Seed', required: true, default: 793369680225544 },
  ],
};
const MACHINE = '10.10.17.47:3000';

export default async (test) => {
  const M = require(path.join(BUILD, 'mcp.js'));
  const T = require(path.join(BUILD, 'comfyqTools.js'));
  // configBridge.js is NOT required here: it imports Electron, which shell-main.test stubs first (its ComfyQ entry is tested there).

  test('comfyq tools: settings with ComfyQ\'s defaults are sent, the seed drawn afresh; a setting is checked; a needed picture is refused with where to go', () => {
    const p = T.paramsFor(GUIDE, ' a cat turns ', null, () => 0.5);
    assert.equal(p.error, null);
    assert.deepEqual(p.params, { resolutionselector_aspect_ratio_143: '16:9 (Widescreen)', primitivefloat_value_105_111: 5, randomnoise_noise_seed_105_15: 2147483647, minimaxh3imagetovideo_prompt_105_104: 'a cat turns' });
    assert.equal(T.paramsFor(GUIDE, 'x', { primitivefloat_value_105_111: 8 }).params.primitivefloat_value_105_111, 8);
    assert.match(T.paramsFor(GUIDE, 'x', { resolutionselector_aspect_ratio_143: '7:3' }).error, /is one of: "1:1 \(Square\)", "16:9 \(Widescreen\)"/);
    assert.match(T.paramsFor(GUIDE, 'x', { primitivefloat_value_105_111: 'long' }).error, /is a number/);
    assert.match(T.paramsFor(GUIDE, 'x', { loadimage_image_136: 'a.png' }).error, /No setting "loadimage_image_136"/, 'a file is never a setting');
    assert.match(T.paramsFor(GUIDE, '  ', null).error, /needs a prompt/);
    const edit = { ...GUIDE, machineKey: MACHINE, inputs: [...GUIDE.inputs, { key: 'clip', type: 'video', label: 'Clip', required: true, default: null }] };
    assert.match(T.paramsFor(edit, 'x', null).error, /needs a video, which cannot be sent from Open WebUI: use it from LOL Vibe's Generate or from ComfyQ's own page \(http:\/\/10\.10\.17\.47:3000\)/);
  });

  test('comfyq tools: its own MCP server at /comfyq (bearer, loopback Host), list → guide → generate → result → a picture for Open WebUI and a video kept and linked', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-comfyq-tools-'));
    /** @type {any[]} */ const asked = [];
    let state = 'scheduled';
    const outputs = [{ kind: 'image', file: 'out/a.png', mime: 'image/png', bytes: 4 }, { kind: 'video', file: 'out/clip.mp4', mime: 'video/mp4', bytes: 6 }];
    /** @type {any} */
    const fakeFetch = async (/** @type {string} */ url, /** @type {any} */ init = {}) => {
      const u = new URL(url); asked.push({ path: u.pathname, q: Object.fromEntries(u.searchParams), body: init.body ? JSON.parse(init.body) : null, auth: init.headers && init.headers.authorization });
      const j = (/** @type {number} */ status, /** @type {any} */ o) => ({ status, json: async () => o, headers: new Headers({ 'content-type': 'application/json' }) });
      if (u.pathname === '/lol/comfyq') return j(200, { machines: [{ key: MACHINE, name: 'AN-4090-2', models: [{ id: 'video_i2v', title: 'Start or end on your picture', kind: 'i2v', seconds: 58, busy: false, summary: 'A video.' }] }] });
      if (u.pathname === '/lol/comfyq/guide') return u.searchParams.get('model') === 'video_i2v' ? j(200, GUIDE) : j(404, { error: 'That model is not open now.' });
      if (u.pathname === '/lol/comfyq/book') return j(200, { ok: true, job: 'job-1' });
      if (u.pathname === '/lol/comfyq/job') return j(200, state === 'completed' ? { status: 'completed', outputs } : { status: 'scheduled', ahead: 2, startsAt: Date.now() + 120e3 });
      if (u.pathname === '/lol/comfyq/output') {
        const bytes = u.searchParams.get('file') === 'out/a.png' ? Buffer.from([137, 80, 78, 71]) : Buffer.from('MP4MP4');
        return { status: 200, headers: new Headers({ 'content-type': u.searchParams.get('file') === 'out/a.png' ? 'image/png' : 'video/mp4' }), arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) };
      }
      return j(404, { error: 'no route' });
    };
    let t = 1_700_000_000_000;
    const comfyq = T.makeComfyq({ farm: () => ({ self: 'http://10.0.0.5:41997', key: 'farm-pass' }), resultsDir: () => dir, secret: 'install-token', base: 'http://127.0.0.1:PORT',
      fetch: fakeFetch, sleep: async () => { t += 60_000; if (t > 1_700_000_300_000) state = 'completed'; }, now: () => t, random: () => 0.25 });
    const srv = await M.startMcpServer({ token: 'install-token', version: '0', tools: () => M.TOOLS, call: async () => ({ text: 'page' }), comfyq }, 0);
    const port = srv.address().port;
    const post = async (/** @type {string} */ p, /** @type {any} */ body, /** @type {any} */ headers = { authorization: 'Bearer install-token' }) => {
      const r = await fetch(`http://127.0.0.1:${port}${p}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
      return { status: r.status, json: await r.json().catch(() => null) };
    };
    const call = async (/** @type {string} */ name, /** @type {any} */ args) => (await post('/comfyq', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })).json.result;
    try {
      assert.equal((await post('/comfyq', { jsonrpc: '2.0', id: 1, method: 'tools/list' }, {})).status, 401, 'the bearer, as the Computer\'s');
      const init = (await post('/comfyq', { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })).json.result;
      assert.deepEqual([init.serverInfo.title, /list_models/.test(init.instructions), /no priority/.test(init.instructions)], ['ComfyQ', true, true]);
      assert.deepEqual((await post('/comfyq', { jsonrpc: '2.0', id: 2, method: 'tools/list' })).json.result.tools.map((/** @type {any} */ x) => x.name), ['list_models', 'model_guide', 'generate', 'get_result', 'cancel_job']);
      assert.ok(!(await post('/mcp', { jsonrpc: '2.0', id: 2, method: 'tools/list' })).json.result.tools.some((/** @type {any} */ x) => x.name === 'generate'), 'the Computer\'s server never books');

      const list = await call('list_models', {});
      assert.match(list.content[0].text, /machine "10\.10\.17\.47:3000" \(AN-4090-2\), model "video_i2v": Start or end on your picture\. It makes a video, about 58 s/);
      const guide = (await call('model_guide', { machine: MACHINE, model: 'video_i2v' })).content[0].text;
      assert.ok(guide.includes('Bind each picture to its time. (https://docs.example/guide)') && !guide.includes('javascript:'), 'an https guide link only');
      assert.ok(guide.includes('- loadimage_image_136') === false && guide.includes('First frame — optional: image, optional: it works without') && guide.includes('resolutionselector_aspect_ratio_143: Shape of the video; default "16:9 (Widescreen)"'), guide);
      assert.match((await call('model_guide', { machine: MACHINE, model: 'gone' })).content[0].text, /That model is not open now\. \(list_models gives what is open now\)/);

      const booked = (await call('generate', { machine: MACHINE, model: 'video_i2v', prompt: 'a cat turns to the lens', settings: { primitivefloat_value_105_111: 3 } })).content[0].text;
      assert.match(booked, /^Booked: Start or end on your picture on AN-4090-2, job "job-1"\. Waiting in ComfyQ's queue: 2 job\(s\) ahead, starts about \d\d:\d\d\. Call get_result with machine "10\.10\.17\.47:3000" and job "job-1"/);
      const book = asked.find((a) => a.path === '/lol/comfyq/book');
      assert.deepEqual([book.auth, book.body.machine, book.body.model, book.body.prompt], ['Bearer farm-pass', MACHINE, 'video_i2v', 'a cat turns to the lens']);
      assert.deepEqual(book.body.params, { resolutionselector_aspect_ratio_143: '16:9 (Widescreen)', primitivefloat_value_105_111: 3, randomnoise_noise_seed_105_15: 1073741823, minimaxh3imagetovideo_prompt_105_104: 'a cat turns to the lens' }, 'the defaults, the setting asked, a fresh seed, the prompt');

      const first = await call('get_result', { machine: MACHINE, job: 'job-1' });
      assert.match(first.content[0].text, /Waiting in ComfyQ's queue: 2 job\(s\) ahead.*Call get_result again/, 'four minutes at most a call (Open WebUI waits 300 s)');
      const done = await call('get_result', { machine: MACHINE, job: 'job-1' });
      assert.equal(done.isError, false);
      assert.deepEqual(done.content.slice(1), [{ type: 'image', data: Buffer.from([137, 80, 78, 71]).toString('base64'), mimeType: 'image/png' }], 'the picture: an MCP image, which Open WebUI keeps and shows');
      const link = /\]\((http:\/\/127\.0\.0\.1:PORT\/comfyq\/files\/[^)]+)\)/.exec(done.content[0].text);
      assert.ok(link, done.content[0].text);
      const rel = link[1].replace('http://127.0.0.1:PORT/comfyq/files/', '').split('?')[0];
      assert.equal(fs.readFileSync(path.join(dir, ...rel.split('/')), 'utf8'), 'MP4MP4', 'the video kept in the data folder');
      const got = await fetch(link[1].replace('PORT', String(port)));
      assert.deepEqual([got.status, got.headers.get('content-type'), await got.text()], [200, 'video/mp4', 'MP4MP4'], 'served under its signed link, no bearer');
      assert.equal((await fetch(link[1].replace('PORT', String(port)).replace(/sig=.{4}/, 'sig=0000'))).status, 404, 'a wrong signature');
      assert.equal((await fetch(`http://127.0.0.1:${port}/comfyq/files/..%2F..%2Fsecret.txt?sig=${T.signOf('install-token', '../../secret.txt')}`)).status, 404, 'no path out of the folder');
      // fetch drops a Host header it is given: a rebound name's request, by http.request.
      const sigOk = link[1].split('sig=')[1];
      const hostStatus = await new Promise((resolve, reject) => {
        const r = http.request({ host: '127.0.0.1', port, path: `/comfyq/files/${rel}?sig=${sigOk}`, headers: { host: `evil.example:${port}` } }, (res) => { res.resume(); resolve(res.statusCode); });
        r.on('error', reject); r.end();
      });
      assert.equal(hostStatus, 403, 'the loopback Host, even with the right signature');
      assert.match((await call('cancel_job', { machine: MACHINE, job: 'job-1' })).content[0].text, /did not cancel it: no route/);
    } finally { srv.close(); fs.rmSync(dir, { recursive: true, force: true }); }
  });

};
