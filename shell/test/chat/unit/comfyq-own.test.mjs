// @ts-check
// Open WebUI's ComfyQ tool answered by ComfyQ's own MCP server (src/main/comfyqOwn.ts, COMFYQ_HANDOVER_PLAN), against the
// COMPILED main modules: a stand-in ComfyQ on loopback that speaks as its docs/mcp.md says, a stand-in farm that lists
// it. What must hold: every booking is LlmOnLan's whatever the model writes; no name and no upload is offered to it; a
// picture comes back as a line for the answer; the machine is the one that answered last, the next one when it is gone;
// a farm whose operator switched ComfyQ off offers nothing.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const BUILD = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'build', 'main');
const PNG = Buffer.from([137, 80, 78, 71, 1, 2, 3]).toString('base64');
// ComfyQ's own words and schemas (ComfyQ 5d47a01, server/mcp/tools.js), the parts this module reads.
const WORDS = 'ComfyQ makes pictures. To make something: 1. comfyq_list_cards to see what each machine offers now; 2. comfyq_card_guide for the chosen card; 3. ask the person for their name (it is shown on the queue) and for what the guide lists; 4. comfyq_generate; 5. comfyq_job until it is done. Files the person attaches (pictures, videos, sounds) are sent by their own tool with comfyq_upload, which answers with a reference to pass in "files". A result of an earlier job can feed the next one.';
const obj = (/** @type {any} */ properties, /** @type {string[]} */ required) => ({ type: 'object', properties, required });
const S = { type: 'string' };
const TOOLS = [
  { name: 'comfyq_list_cards', description: 'The cards.', inputSchema: obj({ kind: S }, []) },
  { name: 'comfyq_card_guide', description: 'A guide.', inputSchema: obj({ card: S }, ['card']) },
  { name: 'comfyq_upload', description: 'For a program.', inputSchema: obj({ card: S, filename: S, data_base64: S }, ['card', 'filename', 'data_base64']) },
  { name: 'comfyq_generate', description: 'Books a job on a card, under the person\'s name, in the next free place.', inputSchema: obj({ card: S, name: S, prompt: S, files: { type: 'object', description: 'Input key → file reference ("upload:…" from comfyq_upload, or "job:<job>#<n>")' } }, ['card', 'name']) },
  { name: 'comfyq_job', description: 'Where a job is.', inputSchema: obj({ job: S }, ['job']) },
  { name: 'comfyq_cancel', description: 'Cancels a job.', inputSchema: obj({ job: S, name: S }, ['job', 'name']) },
];

/** A ComfyQ machine: what it was asked, in `calls`; `as` changes how it answers (locked, another server). */
async function machine(/** @type {any} */ as = {}) {
  /** @type {any[]} */ const calls = [];
  const srv = http.createServer((req, res) => {
    let s = ''; req.on('data', (d) => { s += d; }); req.on('end', () => {
      const send = (/** @type {number} */ st, /** @type {any} */ b) => { res.writeHead(st, { 'content-type': 'application/json' }); res.end(JSON.stringify(b)); };
      if (as.locked) return send(401, { jsonrpc: '2.0', error: { code: -32001, message: 'needs its access password' }, id: null });
      const m = JSON.parse(s); const ok = (/** @type {any} */ result) => send(200, { jsonrpc: '2.0', id: m.id, result });
      if (m.method === 'initialize') return ok({ protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: as.name || 'comfyq', version: '1.0.0' }, instructions: WORDS });
      if (m.method === 'tools/list') return ok({ tools: TOOLS });
      const { name, arguments: a } = m.params; calls.push({ name, a });
      if (as.says && as.says(name, a)) return ok(as.says(name, a));
      const text = (/** @type {any} */ o, /** @type {any[]} */ more = []) => ok({ content: [{ type: 'text', text: typeof o === 'string' ? o : JSON.stringify(o, null, 1) }, ...more] });
      if (name === 'comfyq_card_guide') return text({ title: 'Flux', howToBook: 'comfyq_generate with: card, name (the person\'s), prompt, files {input key: reference}.' });
      if (name === 'comfyq_generate') return text({ job: 'abc-123@f9097458', name: a.name, status: 'scheduled', ahead: 1, next: 'Waiting in line. Call comfyq_job with wait_seconds to follow it.' });
      if (name === 'comfyq_job') return text({ job: 'abc-123@f9097458', status: 'completed', results: [{ n: 1, kind: 'image', file: 'a.png', link: 'http://m/images/a.png', reuse: 'job:abc-123#1', shown: 'in the chat' }, { n: 2, kind: 'video', file: 'v.mp4', link: 'http://m/images/v.mp4' }], next: 'Done. Pictures and sounds show in the chat.' }, [{ type: 'image', data: PNG, mimeType: 'image/png' }]);
      return text({ machines: [], cards: [] });
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', () => r(null)));
  const at = `127.0.0.1:${/** @type {any} */ (srv.address()).port}`;
  return { at, calls, close: () => { srv.closeAllConnections(); srv.close(); } };
}

export default async (/** @type {any} */ test) => {
  const M = require(path.join(BUILD, 'mcp.js'));
  const O = require(path.join(BUILD, 'comfyqOwn.js'));
  const T = require(path.join(BUILD, 'comfyqTools.js'));

  /** The listener as main starts it: a farm that lists `keys` (null: its ComfyQ plugin is off). */
  async function listener(/** @type {string[]|null} */ keys, /** @type {string|null} */ kept = null) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-comfyq-own-'));
    const farm = http.createServer((_q, res) => { state.asked += 1; res.writeHead(state.keys ? 200 : 404, { 'content-type': 'application/json' }); res.end(JSON.stringify({ machines: (state.keys || []).map((key) => ({ key, name: 'x', models: [] })) })); });
    await new Promise((r) => farm.listen(0, '127.0.0.1', () => r(null)));
    const state = { keys, kept, t: 1_800_000_000_000, asked: 0 };
    const deps = { farm: () => ({ self: `http://127.0.0.1:${/** @type {any} */ (farm.address()).port}`, key: null }), resultsDir: () => dir, secret: 'install-token', base: 'http://127.0.0.1:PORT', now: () => state.t, kept: () => state.kept, keep: (/** @type {string} */ a) => { state.kept = a; } };
    const srv = await M.startMcpServer({ token: 'tk', version: '0', tools: () => M.TOOLS, call: async () => ({ text: 'page' }), comfyq: { ...T.makeComfyq(deps), ...O.makeComfyqOwn(deps) } }, 0);
    const port = srv.address().port;
    const ask = async (/** @type {string} */ method, /** @type {any} */ params = {}) => (await (await fetch(`http://127.0.0.1:${port}/comfyq`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer tk' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json()).result;
    return { state, dir, port, ask, call: (/** @type {string} */ name, /** @type {any} */ args = {}) => ask('tools/call', { name, arguments: args }), close: () => { srv.close(); farm.closeAllConnections(); farm.close(); fs.rmSync(dir, { recursive: true, force: true }); } };
  }

  test('comfyq own: every booking is LlmOnLan\'s, whatever name the model writes; no name and no upload is offered to it', async () => {
    const m = await machine(); const l = await listener([m.at]);
    try {
      const init = await l.ask('initialize');
      assert.ok(!/their name|sent by their own tool/.test(init.instructions), init.instructions);
      assert.match(init.instructions, /3\. ask the person for what the guide lists; 4\. comfyq_generate/);
      assert.match(init.instructions, /never ask the person for a name, every job is booked as LlmOnLan/);
      const { tools } = await l.ask('tools/list');
      assert.deepEqual(tools.map((/** @type {any} */ x) => x.name), ['comfyq_list_cards', 'comfyq_card_guide', 'comfyq_generate', 'comfyq_job', 'comfyq_cancel']);
      const gen = tools.find((/** @type {any} */ x) => x.name === 'comfyq_generate');
      assert.deepEqual([Object.keys(gen.inputSchema.properties), gen.inputSchema.required], [['card', 'prompt', 'files'], ['card']]);
      assert.equal(gen.inputSchema.properties.files.description, 'Input key → file reference ("job:<job>#<n>")', 'no reference only comfyq_upload gives');
      assert.ok(!/person's name/.test(JSON.stringify(tools)), 'no word of a name to ask for');
      assert.ok(!(await l.call('comfyq_card_guide', { card: 'flux@f9097458' })).content[0].text.includes('the person\'s'), 'nor in a guide');
      await l.call('comfyq_generate', { card: 'flux@f9097458', name: 'Camille D.', prompt: 'a red boat' });
      await l.call('comfyq_cancel', { job: 'abc-123@f9097458' });
      await l.call('comfyq_job', { job: 'abc-123@f9097458' });
      assert.deepEqual(m.calls.filter((c) => c.name !== 'comfyq_card_guide'), [
        { name: 'comfyq_generate', a: { card: 'flux@f9097458', name: 'LlmOnLan', prompt: 'a red boat' } },
        { name: 'comfyq_cancel', a: { job: 'abc-123@f9097458', name: 'LlmOnLan' } },
        { name: 'comfyq_job', a: { job: 'abc-123@f9097458' } },
      ]);
      const up = await (await fetch(`http://127.0.0.1:${l.port}/comfyq`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer tk' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'comfyq_upload', arguments: {} } }) })).json();
      assert.match(up.error.message, /no tool named comfyq_upload/);
    } finally { l.close(); m.close(); }
  });

  test('comfyq own: a done picture is kept and given as a line for the answer, served by the listener; a video keeps ComfyQ\'s link', async () => {
    const m = await machine(); const l = await listener([m.at]);
    try {
      const r = await l.call('comfyq_job', { job: 'abc-123@f9097458' });
      assert.deepEqual(r.content.slice(1), [{ type: 'image', data: PNG, mimeType: 'image/png' }], 'the model sees it');
      const said = JSON.parse(r.content[0].text);
      assert.ok(!JSON.stringify(said).includes('in the chat'), 'ComfyQ\'s "shown in the chat" is not true in Open WebUI');
      const line = /start your answer with this line, as written: !\[abc123f90974-1\.png\]\((http:\/\/127\.0\.0\.1:PORT\/comfyq\/files\/[^)]+)\)/.exec(said.next);
      assert.ok(line, said.next);
      assert.match(said.next, /Give the person the link of each other result/);
      assert.equal(said.results[1].link, 'http://m/images/v.mp4');
      const got = await fetch(line[1].replace('PORT', String(l.port)));
      assert.deepEqual([got.status, got.headers.get('content-type'), Buffer.from(await got.arrayBuffer()).toString('base64')], [200, 'image/png', PNG]);
    } finally { l.close(); m.close(); }
  });

  test('comfyq own: the machine that answered last, then the next that does; a locked one, another server and an odd address are not taken', async () => {
    const locked = await machine({ locked: true }); const other = await machine({ name: 'blender' }); const one = await machine(); const two = await machine();
    const l = await listener(['evil.example/x?:80', locked.at, other.at, one.at, two.at]);
    try {
      await l.call('comfyq_list_cards');
      assert.deepEqual([one.calls.length, two.calls.length, l.state.kept], [1, 0, one.at], 'the first of the farm\'s list that answers as ComfyQ');
      l.state.keys = [two.at, one.at]; l.state.t += 61_000;
      await l.call('comfyq_list_cards');
      assert.deepEqual([one.calls.length, two.calls.length], [2, 0], 'another machine coming first in the list changes nothing');
      l.state.keys = []; l.state.t += 61_000;
      await l.call('comfyq_list_cards');
      assert.equal(one.calls.length, 3, 'a farm that has just started lists nobody yet: the machine kept from before is still asked');
      l.state.keys = [two.at, one.at];
      one.close();
      const lost = await l.call('comfyq_generate', { card: 'flux@f9097458', prompt: 'x' });
      assert.equal(lost.isError, true);
      assert.match(lost.content[0].text, /did not answer.*The job may have been booked all the same/, 'a booking is never sent twice');
      assert.equal(two.calls.length, 0);
      await l.call('comfyq_list_cards');
      assert.deepEqual([two.calls.length, l.state.kept], [1, two.at], 'the next call finds the next machine');
    } finally { l.close(); locked.close(); other.close(); two.close(); }
  });

  test('comfyq own: a machine the farm no longer lists is not used while it lists another (review 2026-12-30)', async () => {
    const gone = await machine(); const here = await machine(); const l = await listener([here.at], gone.at);
    try {
      await l.call('comfyq_list_cards');
      assert.deepEqual([gone.calls.length, here.calls.length, l.state.kept], [0, 1, here.at], 'the operator took it off the farm\'s list');
    } finally { l.close(); gone.close(); here.close(); }
  });

  // The owner's chat of 2026-12-30: 3D offered as any other card, its guide asking for "a picture", then two bookings refused
  // with "upload it", which nothing in the chat can do. What the two machines said that day, passed through this module.
  test('comfyq own: a card that needs a file says how it is made from the chat: in the list, in its guide, and in a refused booking', async () => {
    const said = JSON.parse(fs.readFileSync(path.join(BUILD, '..', '..', '..', 'docs', 'spike', 'runs', 'comfyq_cards_2026-12-30.json'), 'utf8')).own;
    const [D3, EDIT, STYLE] = ['3d_triposplat_image_to_gaussian_splat@d8e9b95c', 'image_edit_flux3_klein_image_edit@101270db', 'image_krea2_turbo_t2i_lora@101270db'];
    const refusal = { isError: true, content: [{ type: 'text', text: 'Still missing: Source image (loadimage_image_99). Upload it and pass the reference in “files”.' }] };
    const m = await machine({ says: (/** @type {string} */ name, /** @type {any} */ a) => (name === 'comfyq_list_cards' ? said.list : name === 'comfyq_card_guide' ? said.guides[a.card] : name === 'comfyq_generate' ? refusal : null) }); const l = await listener([m.at]);
    try {
      const list = JSON.parse((await l.call('comfyq_list_cards')).content[0].text);
      assert.deepEqual(Object.fromEntries(list.cards.map((/** @type {any} */ c) => [c.card, c.how])), {
        [D3]: 'not from this chat: on ComfyQ\'s own page, http://10.10.17.201:5173', [EDIT]: 'made by calling your own tool generate_image, which books it in ComfyQ',
        [STYLE]: undefined, 'image_flux3_klein_t2i@101270db': undefined, 'audio_stable_audio_3_medium@101270db': undefined,
      });
      assert.deepEqual(list.machines.map((/** @type {any} */ x) => [x.name, x.page, x.address]), [['AN-RTX4090', 'http://10.10.17.201:5173', undefined], ['AN-A6000', 'http://10.10.17.79:5173', undefined]], 'the address people open');
      assert.match(list.next, /A card with "how" is not booked with comfyq_generate/);
      const g3 = JSON.parse((await l.call('comfyq_card_guide', { card: D3 })).content[0].text);
      assert.match(g3.howToMakeIt, /^It needs a picture, which cannot be given to it from this chat, whatever is switched on\. .*they open http:\/\/10\.10\.17\.201:5173 in a browser, pick "Turn a picture into 3D, fast"/);
      assert.ok(!/generate_image|Image switch/.test(g3.howToMakeIt), 'the Image switch only edits');
      assert.deepEqual([g3.askFor, g3.howToBook], [undefined, undefined], 'nothing that asks the person for a picture here');
      const ge = JSON.parse((await l.call('comfyq_card_guide', { card: EDIT })).content[0].text);
      assert.match(ge.howToMakeIt, /^Not with comfyq_generate\. .*call your own tool generate_image/);
      assert.match(JSON.parse((await l.call('comfyq_card_guide', { card: STYLE })).content[0].text).howToBook, /^comfyq_generate with: card, prompt/, 'a card that needs no file is booked as before');
      const r = await l.call('comfyq_generate', { card: D3, files: { loadimage_image_99: '<ref_image_0>' } });
      assert.deepEqual([r.isError, r.content[0].text], [true, g3.howToMakeIt], 'the refusal says what can be done');
      assert.equal((await l.call('comfyq_generate', { card: EDIT, prompt: 'x' })).content[0].text, ge.howToMakeIt);
      assert.match((await l.call('comfyq_generate', { card: D3, files: { loadimage_image_99: 'job:abc#1' } })).content[0].text, /^Still missing/, 'an earlier result can be given: ComfyQ\'s own words stay');
    } finally { l.close(); m.close(); }
  });

  test('comfyq own: ComfyQ switched on in the farm\'s panel answers at the next message (the owner\'s "Retry now", 2026-12-30)', async () => {
    const m = await machine(); const l = await listener(null);
    try {
      assert.match((await l.call('comfyq_list_cards')).content[0].text, /its ComfyQ plugin is off.*Whoever runs the farm switches that plugin on/);
      l.state.keys = [m.at];
      assert.ok(!(await l.call('comfyq_list_cards')).isError, 'not remembered as off for half a minute');
    } finally { l.close(); m.close(); }
  });

  test('comfyq own: a farm whose ComfyQ plugin is off, or no machine answering: one tool that says so, never a silent list', async () => {
    const m = await machine(); const off = await listener(null, m.at); const none = await listener([]);
    try {
      assert.match((await off.call('comfyq_list_cards')).content[0].text, /its ComfyQ plugin is off/);
      assert.equal(m.calls.length, 0, 'the machine kept from before is not used past the operator\'s switch');
      assert.deepEqual((await none.ask('tools/list')).tools.map((/** @type {any} */ x) => x.name), ['comfyq_list_cards']);
      const r = await none.call('comfyq_list_cards');
      assert.deepEqual([r.isError, /No ComfyQ machine answers/.test(r.content[0].text)], [true, true]);
    } finally { off.close(); none.close(); m.close(); }
  });

  test('comfyq own: no machine answering is looked for once a message, not at each of its three questions; found again half a minute later', async () => {
    const l = await listener([]); const m = await machine();
    try {
      const message = async () => { await l.ask('initialize'); await l.ask('tools/list'); await l.ask('tools/list'); };
      await message(); assert.equal(l.state.asked, 1, 'a search waits 2.5 s for each machine that is off: 7.5 s a message before 2026-12-30');
      l.state.keys = [m.at]; l.state.t += 31_000;
      await message(); assert.deepEqual([l.state.asked, l.state.kept], [2, m.at], 'a machine switched on is found');
    } finally { l.close(); m.close(); }
  });
};
