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
    assert.match(T.paramsFor(edit, 'x', null).error, /needs a video, which cannot be given to it from this chat, whatever is switched on\..*they open http:\/\/10\.10\.17\.47:5173 in a browser, pick "Start or end on your picture"/, 'the page for people: ComfyQ answers a browser on :3000 with a 404');
    // OWUI_IMAGE_EDIT_PLAN (2026-12-23): an EDITING model points to generate_image, Open WebUI's Image switch; with the
    // pictures the images endpoint uploaded, they fill its picture inputs, the required ones first (LOL Vibe's order).
    const editImg = { ...GUIDE, kind: 'image-edit', machineKey: MACHINE, inputs: [{ key: 'ref', type: 'image', label: 'Reference', required: false }, { key: 'src', type: 'image', label: 'Picture', required: true }, { key: 'p', type: 'textarea', label: 'Prompt', required: true }] };
    assert.match(T.paramsFor(editImg, 'x', null).error, /^Not booked with this tool\. To change a picture of this chat .*call your own tool generate_image: .*image_urls.*If it answers that the tool is not found, Image is off in this chat: ask the person, once, to switch on Image/);
    // The owner, 2026-12-30: a picture for 3D sent to the switch, which only edits (comfyqImages.ts KINDS), eight messages long.
    const to3d = T.paramsFor({ ...editImg, kind: '3d', title: 'Turn a picture into 3D, fast' }, 'x', null).error;
    assert.match(to3d, /needs a picture, which cannot be given to it from this chat/); assert.ok(!/generate_image|switch on Image/.test(to3d), to3d);
    assert.deepEqual(T.paramsFor(editImg, ' orange sky ', null, () => 0, ['up/a.png']).params, { p: 'orange sky', src: 'up/a.png' });
    assert.deepEqual(T.paramsFor(editImg, 'x', null, () => 0, ['up/a.png', 'up/b.png']).params, { p: 'x', src: 'up/a.png', ref: 'up/b.png' });
    assert.match(T.paramsFor(editImg, 'x', null, () => 0, []).error, /needs 1 picture\(s\); 0 came/);
    assert.equal(T.paramsFor(GUIDE, 'x', null, () => 0, ['up/a.png']).params.loadimage_image_136, 'up/a.png', 'an optional picture input takes it too');
    assert.match(T.paramsFor({ inputs: [{ key: 'p', type: 'textarea', required: true }] }, 'x', null, () => 0, ['up/a.png']).error, /takes no picture/);
    assert.ok(T.INSTRUCTIONS.includes(T.IMAGE_SWITCH) && T.INSTRUCTIONS.endsWith('for prompts written by hand.'));
    assert.match(T.IMAGE_SWITCH, /once they have said what to change, .*for one ComfyQ made here the whole link that shows it, http:\/\/ included\. Call it without first looking whether you have it.*only its answer tells\..*at their next message call it again, whatever was said before/, 'asked to look, Qwen4 said it had none while it had it');
    assert.match(T.IMAGE_SWITCH, /That is a ComfyQ job like the others.*asked what made it, say ComfyQ/, 'the model said it was not (the owner, 2026-12-30): its answer holds only an address');
  });

  test('comfyq tools: a machine named as the model wrote it: its key, or its name (case, spaces) when one open machine has it', () => {
    const machines = [{ key: '10.10.17.47:3000', name: 'AN-4090-2' }, { key: '10.10.17.170:3000', name: 'AN-5090-2' }, { key: '10.0.0.9:3001', name: 'Twin' }, { key: '10.0.0.10:3000', name: 'twin' }];
    assert.equal(T.machineKey(machines, '10.10.17.170:3000'), '10.10.17.170:3000');
    assert.equal(T.machineKey(machines, ' an-4090-2 '), '10.10.17.47:3000');
    assert.equal(T.machineKey(machines, 'Twin'), null, 'two machines of one name: neither');
    assert.equal(T.machineKey(machines, 'AN-9999'), null);
    assert.equal(T.machineKey(null, 'AN-4090-2'), null);
    assert.equal(T.machineKey([{ key: 'k:1', name: '' }], ''), null, 'no name matches an empty one');
    // The model id as Qwen4 wrote it (night n° 44): the exact id, or the only one holding its letters in order.
    const models = [{ id: 'video_fastvideo_fasth3_i2v' }, { id: 'image_flux_t2i' }];
    assert.equal(T.modelId(models, 'image_flux_t2i'), 'image_flux_t2i');
    assert.equal(T.modelId(models, 'video_fast'), 'video_fastvideo_fasth3_i2v');
    assert.equal(T.modelId(models, 'video_fasth3_i2v'), 'video_fastvideo_fasth3_i2v');
    assert.equal(T.modelId(models, 'i2v-fast-with-sound'), null, 'a letter the id lacks: no');
    assert.equal(T.modelId(models, 'fx'), null, 'too short to say');
    assert.equal(T.modelId([{ id: 'video_a_i2v' }, { id: 'video_b_i2v' }], 'video_i2v'), null, 'two ids hold it: neither');
    assert.equal(T.modelId(null, 'video_fast'), null);
  });

  test('comfyq tools: with no farm, or its ComfyQ plugin off, the answer says who does what next (the owner, 2026-12-30)', async () => {
    const make = (/** @type {any} */ farm) => T.makeComfyq({ farm: () => farm, resultsDir: () => os.tmpdir(), secret: 's', base: 'http://b', fetch: async () => new Response('{}', { status: 404 }) });
    const none = await make(null).call('list_models', {}); const off = await make({ self: 'http://farm', key: null }).call('list_models', {});
    assert.ok(none.isError && /the person connects to a farm, then asks again/.test(none.text), none.text);
    assert.ok(off.isError && /its ComfyQ plugin is off.*Whoever runs the farm switches that plugin on in the farm's panel; then the person asks again/.test(off.text), off.text);
  });
  test('comfyq tools: one missed answer is not a lost job; a minute of them is, and an unknown job is said at once', async () => {
    let t = 0; /** @type {any[]} */ let says = [];
    const make = () => T.makeComfyq({ farm: () => ({ self: 'http://farm', key: null }), resultsDir: () => os.tmpdir(), secret: 's', base: 'http://b', now: () => t, sleep: async (/** @type {number} */ ms) => { t += ms; }, fetch: async () => { const s = says.length > 1 ? says.shift() : says[0]; return { status: s.error ? 404 : 200, json: async () => s, headers: new Headers() }; } });
    const miss = { ok: false, error: 'ComfyQ: The operation was aborted due to timeout' }; const runs = { status: 'processing' };
    says = [runs, miss, miss, runs, miss, { status: 'completed', outputs: [] }];
    assert.equal((await make().call('get_result', { machine: 'a:1', job: 'j' })).text, 'Done.');
    says = [miss]; t = 0;
    const gone = await make().call('get_result', { machine: 'a:1', job: 'j' });
    assert.ok(gone.isError && /lost track of the job \(ComfyQ: The operation was aborted/.test(gone.text), gone.text); assert.ok(t >= 60_000 && t < 70_000, String(t));
    for (const error of ['No such job of yours on this farm.', 'ComfyQ does not know this job (any more).']) { says = [{ error }]; t = 0; assert.equal((await make().call('get_result', { machine: 'a:1', job: 'j' })).isError, true); assert.equal(t, 0, error); }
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
      const refused = await post('/comfyq', { jsonrpc: '2.0', id: 1, method: 'tools/list' }, {});
      assert.equal(refused.status, 401, 'the bearer, as the Computer\'s');
      // ...and said so a model passes on the right step (2026-12-23: Qwen4, the tool off, reached this address through
      // Blender's code tool and asked the owner for "an access token").
      assert.equal(refused.json.error, 'unauthorized');
      assert.match(refused.json.message, /Do not ask the person for a token or a key: there is none to give\. To use it, the person switches on the ComfyQ tool in this chat/);
      assert.match((await post('/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/list' }, {})).json.message, /switches on the LlmOnLan Computer tool/, 'the Computer\'s path names its own tool');
      const init = (await post('/comfyq', { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} })).json.result;
      assert.deepEqual([init.serverInfo.title, /list_models/.test(init.instructions), /no priority/.test(init.instructions)], ['ComfyQ', true, true]);
      assert.deepEqual((await post('/comfyq', { jsonrpc: '2.0', id: 2, method: 'tools/list' })).json.result.tools.map((/** @type {any} */ x) => x.name), ['list_models', 'model_guide', 'generate', 'get_result', 'cancel_job']);
      assert.ok(!(await post('/mcp', { jsonrpc: '2.0', id: 2, method: 'tools/list' })).json.result.tools.some((/** @type {any} */ x) => x.name === 'generate'), 'the Computer\'s server never books');

      const list = await call('list_models', {});
      assert.match(list.content[0].text, /machine "10\.10\.17\.47:3000" \(AN-4090-2\), model "video_i2v": Start or end on your picture\. It makes a video; a job takes about 58 s/);
      assert.match(list.content[0].text, /A machine's id is for these tools, not a page to open: to the person, give its name\./, 'Qwen4 gave people the :3000 address (9 times in 8 chats, 2026-12-30)');
      const guide = (await call('model_guide', { machine: MACHINE, model: 'video_i2v' })).content[0].text;
      assert.ok(guide.includes('Bind each picture to its time. (https://docs.example/guide)') && !guide.includes('javascript:'), 'an https guide link only');
      assert.ok(guide.endsWith('generate books a real job on AN-4090-2, with machine "10.10.17.47:3000" and model "video_i2v": ComfyQ keeps the prompt with the result and shows its start to this network while it runs.'), 'the exact machine and model to pass, last');
      assert.match(T.INSTRUCTIONS, /What is open now comes from list_models only: the LlmOnLan Computer's comfyq_models is ComfyQ's whole catalog/);
      assert.ok(guide.includes('- loadimage_image_136') === false && guide.includes('First frame — optional: image, optional: it works without') && guide.includes('resolutionselector_aspect_ratio_143: Shape of the video; default "16:9 (Widescreen)"'), guide);
      assert.equal((await call('model_guide', { machine: MACHINE, model: 'gone' })).content[0].text, '"gone" is not a model open on AN-4090-2 now: its models are "video_i2v" (list_models gives what is open now).');
      // Qwen4 wrote the machine's NAME, as list_models shows it beside the key (night n° 44): every call was refused.
      const before = asked.length;
      const byName = (await call('model_guide', { machine: ' an-4090-2 ', model: 'videoi2v' })).content[0].text;
      assert.ok(byName.includes('Bind each picture to its time.'), byName);
      assert.deepEqual(asked.slice(before).find((a) => a.path === '/lol/comfyq/guide').q, { machine: MACHINE, model: 'video_i2v' }, 'the relay is asked with the key and the id');
      const unknown = await call('generate', { machine: 'AN-9999', model: 'video_i2v', prompt: 'x' });
      assert.deepEqual([unknown.isError, unknown.content[0].text], [true, 'No ComfyQ machine "AN-9999" is open for bookings now: give machine as list_models writes it, e.g. "10.10.17.47:3000" (list_models gives what is open now).']);
      assert.ok(!asked.some((a) => a.path === '/lol/comfyq/book'), 'nothing booked for a machine nobody has');

      const booked = (await call('generate', { machine: 'AN-4090-2', model: 'video_i2v', prompt: 'a cat turns to the lens', settings: { primitivefloat_value_105_111: 3 } })).content[0].text;
      assert.match(booked, /^Booked: Start or end on your picture on AN-4090-2, job "job-1"\. Waiting in ComfyQ's queue: 2 job\(s\) ahead, starts about \d\d:\d\d(?:\s[AP]M)?\. Call get_result with machine "10\.10\.17\.47:3000" and job "job-1"/);
      const book = asked.find((a) => a.path === '/lol/comfyq/book');
      assert.deepEqual([book.auth, book.body.machine, book.body.model, book.body.prompt], ['Bearer farm-pass', MACHINE, 'video_i2v', 'a cat turns to the lens']);
      assert.deepEqual(book.body.params, { resolutionselector_aspect_ratio_143: '16:9 (Widescreen)', primitivefloat_value_105_111: 3, randomnoise_noise_seed_105_15: 1073741823, minimaxh3imagetovideo_prompt_105_104: 'a cat turns to the lens' }, 'the defaults, the setting asked, a fresh seed, the prompt');

      const first = await call('get_result', { machine: MACHINE, job: 'job-1' });
      assert.match(first.content[0].text, /Waiting in ComfyQ's queue: 2 job\(s\) ahead.*Call get_result again/, 'four minutes at most a call (Open WebUI waits 300 s)');
      const done = await call('get_result', { machine: MACHINE, job: 'job-1' });
      assert.equal(done.isError, false);
      assert.deepEqual(done.content.slice(1), [{ type: 'image', data: Buffer.from([137, 80, 78, 71]).toString('base64'), mimeType: 'image/png' }], 'the picture: an MCP image, so the model sees it');
      // ...and, as Open WebUI draws that item only inside the collapsed call (2026-12-23), kept and given as a Markdown
      // image for the answer, which Open WebUI draws (docs/spike/runs/owui_comfyq_check.js, its point 4).
      const pic = /The person cannot see the picture yet: start your answer with this line, as it is: !\[[^\]]*\]\((http:\/\/127\.0\.0\.1:PORT\/comfyq\/files\/[^)]+?\.png\?sig=[0-9a-f]{32})\)/.exec(done.content[0].text);
      assert.ok(pic, done.content[0].text);
      assert.match(done.content[0].text, /^Done\. 1 result\(s\) attached for you to see \(the person does not see them\)\. /, 'no "shown in the chat": in Open WebUI it was not');
      const picRel = pic[1].replace('http://127.0.0.1:PORT/comfyq/files/', '').split('?')[0];
      assert.deepEqual([...fs.readFileSync(path.join(dir, ...picRel.split('/')))], [137, 80, 78, 71], 'the picture kept in the data folder');
      const gotPic = await fetch(pic[1].replace('PORT', String(port)));
      assert.deepEqual([gotPic.status, gotPic.headers.get('content-type')], [200, 'image/png'], 'served under its signed link, no bearer');
      const link = /\]\((http:\/\/127\.0\.0\.1:PORT\/comfyq\/files\/[^)]+?\.mp4\?sig=[0-9a-f]{32})\)/.exec(done.content[0].text);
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


  test('comfyq tools: a model id matched loosely is said first in the booking (review 2026-12-24 L5)', async () => {
    // A closed model's id quoted from the Computer tool's catalog, its letters inside an open model's id: that model is
    // booked, and the answer now says so before anything else.
    const SDXL = { machine: 'AN-X', model: 'sdxl_turbo_t2i_and_i2i', title: 'SDXL Turbo', kind: 't2i', inputs: [{ key: 'p', type: 'textarea', label: 'Prompt', required: true }] };
    /** @type {any} */
    const fakeFetch = async (/** @type {string} */ url) => {
      const u = new URL(url);
      const j = (/** @type {number} */ status, /** @type {any} */ o) => ({ status, json: async () => o });
      if (u.pathname === '/lol/comfyq') return j(200, { machines: [{ key: 'k:3000', name: 'AN-X', models: [{ id: 'sdxl_turbo_t2i_and_i2i', kind: 't2i' }] }] });
      if (u.pathname === '/lol/comfyq/guide') return u.searchParams.get('model') === 'sdxl_turbo_t2i_and_i2i' ? j(200, SDXL) : j(404, { error: 'no' });
      if (u.pathname === '/lol/comfyq/book') return j(200, { ok: true, job: 'job-9' });
      if (u.pathname === '/lol/comfyq/job') return j(200, { status: 'scheduled', ahead: 0 });
      return j(404, { error: 'no route' });
    };
    const c = T.makeComfyq({ farm: () => ({ self: 'http://10.0.0.5:41997', key: null }), resultsDir: () => os.tmpdir(), secret: 's', base: 'http://127.0.0.1:1', fetch: fakeFetch, sleep: async () => {}, now: () => 0, random: () => 0 });
    const loose = await c.call('generate', { machine: 'k:3000', model: 'sdxl_t2i', prompt: 'a cat' });
    assert.match(loose.text, /^You wrote model "sdxl_t2i"; the open model it matches is "sdxl_turbo_t2i_and_i2i", and that is what was booked\. Booked: SDXL Turbo on AN-X, job "job-9"\./);
    const exact = await c.call('generate', { machine: 'k:3000', model: 'sdxl_turbo_t2i_and_i2i', prompt: 'a cat' });
    assert.match(exact.text, /^Booked: SDXL Turbo on AN-X/, 'the exact id: as before');
  });
};
