// @ts-check
// Open WebUI's ComfyQ tool answered by ComfyQ's own MCP server (src/main/comfyqOwn.ts, COMFYQ_HANDOVER_PLAN), against the
// COMPILED main modules: a stand-in ComfyQ on loopback that speaks as its docs/mcp.md says, a stand-in farm that lists
// it. What must hold: every booking is LlmOnLan's whatever the model writes; no name and no upload is offered to it; a
// picture comes back as a line for the answer, a sound and a video too; a card's file comes from the person's own pick, or
// nothing goes; the machine is the one that answered last, the next one when it is gone;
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
    if (/^\/images\/(v\.mp4|s\.mp3|\S+\.flac)$/.test(String(req.url))) { res.writeHead(200, { 'content-type': 'x/y' }); return res.end(`bytes of ${req.url}`); }
    let s = ''; req.on('data', (d) => { s += d.toString('latin1'); }); req.on('end', () => {
      if (req.url === '/upload') { calls.push({ upload: s }); const no = as.upload; res.writeHead(no ? 413 : 200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(no ? { error: no } : { filename: 'comfyq_session__1_2__llmonlan.png' })); }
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
  const { makeFileWindow } = require(path.join(BUILD, 'fileWindow.js'));

  /** The listener as main starts it: a farm that lists `keys` (null: its ComfyQ plugin is off). */
  async function listener(/** @type {string[]|null} */ keys, /** @type {string|null} */ kept = null) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-comfyq-own-'));
    const farm = http.createServer((_q, res) => { state.asked += 1; res.writeHead(state.keys ? 200 : 404, { 'content-type': 'application/json' }); res.end(JSON.stringify({ machines: (state.keys || []).map((key) => ({ key, name: 'x', models: [] })) })); });
    await new Promise((r) => farm.listen(0, '127.0.0.1', () => r(null)));
    const state = { keys, kept, t: 1_800_000_000_000, asked: 0, picks: /** @type {any[]} */ ([]), windows: /** @type {any[]} */ ([]), fits: /** @type {any[]} */ ([]), fit: /** @type {any} */ (null) };
    const deps = { farm: () => ({ self: `http://127.0.0.1:${/** @type {any} */ (farm.address()).port}`, key: null }), resultsDir: () => dir, secret: 'install-token', base: 'http://127.0.0.1:PORT', now: () => state.t, kept: () => state.kept, keep: (/** @type {string} */ a) => { state.kept = a; },
      askFile: makeFileWindow(async (/** @type {any} */ w) => { state.windows.push(w); return state.picks.shift() || []; }, 40),
      fit: async (/** @type {Buffer} */ bytes, /** @type {string} */ ext, /** @type {any} */ box) => { state.fits.push([bytes.toString(), ext, box]); return state.fit ? state.fit(bytes, ext) : { bytes, ext, size: [768, 1024] }; } };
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
      assert.deepEqual(tools.map((/** @type {any} */ x) => x.name), ['comfyq_list_cards', 'comfyq_card_guide', 'comfyq_generate', 'comfyq_job', 'comfyq_cancel', 'comfyq_give_file']);
      const gen = tools.find((/** @type {any} */ x) => x.name === 'comfyq_generate');
      assert.deepEqual([Object.keys(gen.inputSchema.properties), gen.inputSchema.required], [['card', 'prompt', 'files'], ['card']]);
      assert.equal(gen.inputSchema.properties.files.description, 'Input key → file reference ("upload:…" from comfyq_give_file, or "job:<job>#<n>")', 'the reference comes from our own tool');
      assert.ok(!/person's name/.test(JSON.stringify(tools)), 'no word of a name to ask for');
      assert.ok(!(await l.call('comfyq_card_guide', { card: 'flux@f9097458' })).content[0].text.includes('the person\'s'), 'nor in a guide');
      await l.call('comfyq_generate', { card: 'flux@f9097458', name: 'Camille D.', prompt: 'a red boat' });
      await l.call('comfyq_cancel', { job: 'abc-123@f9097458' });
      await l.call('comfyq_job', { job: 'abc-123@f9097458' });
      assert.deepEqual(m.calls.filter((c) => c.name !== 'comfyq_card_guide'), [
        { name: 'comfyq_generate', a: { card: 'flux@f9097458', name: 'LlmOnLan', prompt: 'a red boat' } },
        { name: 'comfyq_cancel', a: { job: 'abc-123@f9097458', name: 'LlmOnLan' } },
        { name: 'comfyq_job', a: { job: 'abc-123@f9097458' } },
        { name: 'comfyq_list_cards', a: {} },   // where the job's video is: only its list says
      ]);
      const up = await (await fetch(`http://127.0.0.1:${l.port}/comfyq`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer tk' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'comfyq_upload', arguments: {} } }) })).json();
      assert.match(up.error.message, /no tool named comfyq_upload/);
    } finally { l.close(); m.close(); }
  });

  test('comfyq own: a done picture is kept and given as a line for the answer, served by the listener; a video from an address that is not the machine\'s keeps ComfyQ\'s link', async () => {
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
        [D3]: 'comfyq_give_file with this card (the person picks the file in a window), then comfyq_generate', [EDIT]: 'made by calling your own tool generate_image, which books it in ComfyQ',
        [STYLE]: undefined, 'image_flux3_klein_t2i@101270db': undefined, 'audio_stable_audio_3_medium@101270db': undefined,
      });
      assert.deepEqual(list.machines.map((/** @type {any} */ x) => [x.name, x.page, x.address]), [['AN-RTX4090', 'http://10.10.17.201:5173', undefined], ['AN-A6000', 'http://10.10.17.79:5173', undefined]], 'the address people open');
      assert.match(list.next, /A card with "how" is made as its "how" says/);
      const g3 = JSON.parse((await l.call('comfyq_card_guide', { card: D3 })).content[0].text);
      assert.match(g3.howToMakeIt, /^First comfyq_give_file \{card, input: "loadimage_image_99"\} for a picture \(Source image\): the person picks it in a window\. Then comfyq_generate/);
      assert.ok(!/generate_image|Image switch/.test(g3.howToMakeIt), 'the Image switch only edits');
      assert.deepEqual([g3.askFor, g3.howToBook], [undefined, undefined], 'nothing that asks the person to attach a picture');
      const ge = JSON.parse((await l.call('comfyq_card_guide', { card: EDIT })).content[0].text);
      assert.match(ge.howToMakeIt, /^Not with comfyq_generate\. .*call your own tool generate_image/);
      assert.match(JSON.parse((await l.call('comfyq_card_guide', { card: STYLE })).content[0].text).howToBook, /^comfyq_generate with: card, prompt/, 'a card that needs no file is booked as before');
      const r = await l.call('comfyq_generate', { card: D3, files: { loadimage_image_99: '<ref_image_0>' } });
      assert.deepEqual([r.isError, r.content[0].text], [true, g3.howToMakeIt], 'the refusal says what can be done');
      assert.equal((await l.call('comfyq_generate', { card: EDIT, prompt: 'x' })).content[0].text, ge.howToMakeIt);
      assert.match((await l.call('comfyq_generate', { card: D3, files: { loadimage_image_99: 'job:abc#1' } })).content[0].text, /^Still missing/, 'an earlier result can be given: ComfyQ\'s own words stay');
    } finally { l.close(); m.close(); }
  });

  // COMFYQ_FROM_CHAT_PLAN step 2: the file goes from this computer to the card's own machine, and only what the person picked.
  const GUIDE = { title: 'A picture into 3D', kind: '3D', askFor: ['1. Source image: a picture, fitting inside 1024×1024 pixels', '2. Prompt: what to make, in words'], howToBook: 'x', inputs: [{ key: 'img_1', label: 'Source image', type: 'picture', file: true, required: true, fitInside: '1024×1024' }, { key: 'words', label: 'Prompt', type: 'text', isThePrompt: true }] };
  const withCard = async (/** @type {any} */ guide = GUIDE, /** @type {any} */ as = {}) => {
    const own = await machine(as); const first = await machine({ says: (/** @type {string} */ name, /** @type {any} */ a) => (name === 'comfyq_list_cards' ? { content: [{ type: 'text', text: JSON.stringify({ machines: [{ machine: 'aaaa', name: 'AN-A6000', address: `http://${first.at}` }, { machine: 'bbbb', name: 'AN-RTX4090', address: `http://${own.at}` }, { machine: 'cccc', name: 'Locked' }], cards: [] }) }] }
      : name === 'comfyq_card_guide' ? { ...(/^no/.test(a.card) ? { isError: true } : {}), content: [{ type: 'text', text: /^no/.test(a.card) ? 'No such card.' : JSON.stringify(guide) }] } : null) });
    const l = await listener([first.at]); const file = path.join(l.dir, 'maman anniversaire.PNG'); fs.writeFileSync(file, 'PIXELS');
    const give = async (/** @type {any} */ args = {}) => { const r = await l.call('comfyq_give_file', { card: 'splat@bbbb', ...args }); return { bad: !!r.isError, text: r.content[0].text }; };
    return { own, first, l, file, give, close: () => { l.close(); own.close(); first.close(); } };
  };

  test('comfyq own: a card\'s file is asked for in the window and goes to that card\'s machine, under no name of the person\'s; its reference books the job', async () => {
    const c = await withCard();
    try {
      const g = JSON.parse((await c.l.call('comfyq_card_guide', { card: 'splat@bbbb' })).content[0].text);
      assert.deepEqual([g.askFor, /comfyq_give_file \{card, input: "img_1"\}/.test(g.howToMakeIt)], [['2. Prompt: what to make, in words'], true], 'the words are still asked for');
      c.l.state.picks.push([c.file]);
      const r = JSON.parse((await c.give()).text);
      assert.deepEqual(c.l.state.windows, [{ title: 'ComfyQ, "A picture into 3D": pick a picture (Source image). It goes to AN-RTX4090.', opens: ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif'] }], 'the window says what for and where to');
      assert.deepEqual(c.l.state.fits, [['PIXELS', 'png', { long: 1024, short: 1024 }]], 'made to fit the card\'s box');
      assert.equal(r.file, 'upload:comfyq_session__1_2__llmonlan.png'); assert.match(r.next, /768×1024 pixels, taller than wide/); assert.match(r.next, /Book with comfyq_generate, files \{"img_1": "upload:comfyq_session__1_2__llmonlan\.png"\}\. With every file given, write the prompt yourself/);
      const [up] = c.own.calls; assert.ok(/name="file"; filename="llmonlan\.png"/.test(up.upload) && up.upload.includes('PIXELS'), up.upload);
      assert.ok(!/maman/.test(up.upload), 'the file\'s own name stays here');
      assert.ok(!c.first.calls.some((x) => x.upload), 'and the machine that only answers gets nothing');
      await c.l.call('comfyq_generate', { card: 'splat@bbbb', prompt: 'x', files: { img_1: r.file } });
      assert.deepEqual(c.first.calls.at(-1), { name: 'comfyq_generate', a: { card: 'splat@bbbb', prompt: 'x', files: { img_1: r.file }, name: 'LlmOnLan' } });
    } finally { c.close(); }
  });

  test('comfyq own: nothing is sent without a pick, nor a file of another kind, too big, or that cannot be read; each said in a sentence', async () => {
    const c = await withCard(); const sent = () => c.own.calls.filter((x) => x.upload).length;
    try {
      assert.match((await c.give()).text, /closed the window without picking a file: nothing was sent\..*do not open it unless they ask\. A file attached to the chat does not reach ComfyQ/);
      const pdf = path.join(c.l.dir, 'x.pdf'); fs.writeFileSync(pdf, 'x'); c.l.state.picks.push([pdf]);
      assert.match((await c.give()).text, /picked a "\.pdf" file; this needs a picture \(png, jpg, .*Nothing was sent/);
      c.l.state.fit = () => null; c.l.state.picks.push([c.file]);
      assert.match((await c.give()).text, /could not be read on this computer.*PNG or JPEG/);
      const big = path.join(c.l.dir, 'big.png'); fs.writeFileSync(big, ''); fs.truncateSync(big, 151 * 1024 * 1024); c.l.state.picks.push([big]);
      assert.match((await c.give()).text, /over 150 MB/);
      assert.equal(sent(), 0);
      const n = c.l.state.windows.length;
      assert.deepEqual([(await c.give({ card: 'no@bbbb' })).text, (await c.give({ input: 'other' })).bad], ['No such card.', false]);   // a card with one file: an odd key still means that one
      assert.match((await c.give({ card: 'splat@cccc' })).text, /does not say where a file is sent/);
      assert.equal(c.l.state.windows.length, n + 1, 'no window for what cannot be sent');
    } finally { c.close(); }
  });

  test('comfyq own: a card with two files asks which; a machine that refuses the file is quoted; a file that changes a picture is asked too when two are needed', async () => {
    const two = { ...GUIDE, kind: 'picture edit', inputs: [GUIDE.inputs[0], { key: 'mask', label: 'Mask', type: 'picture whose TRANSPARENT area is what to repaint (a PNG with alpha)', file: true, required: true }, { key: 'song', label: 'Music', type: 'sound', file: true, required: false }] };
    const c = await withCard(two, { upload: 'Image is too large (9000×9000).' });
    try {
      assert.match((await c.give()).text, /^Which file\? This card's inputs: "img_1" \(Source image, a picture\); "mask" \(Mask, a picture whose TRANSPARENT area is what to repaint\); "song" \(Music, a sound, optional\)\./);
      c.l.state.picks.push([c.file]);
      assert.deepEqual(await c.give({ input: 'Mask' }), { bad: true, text: 'ComfyQ (AN-RTX4090) did not take the file: Image is too large (9000×9000).' });
      assert.deepEqual(c.l.state.fits.at(-1)[2], { long: 1920, short: 1080 }, 'ComfyQ\'s usual box when its guide gives none');
      const r = await c.l.call('comfyq_generate', { card: 'splat@bbbb', files: { img_1: 'photo.png' } });
      assert.ok(!r.isError, 'this stand-in books anything'); assert.match(O.howFor(two), /input: "img_1"\}.*, then comfyq_give_file \{card, input: "mask"\}/);
    } finally { c.close(); }
  });

  test('file window: a pick made after its call had to answer is the next call\'s for the same thing, for ten minutes; another asks while it is open: told to wait', async () => {
    let choose = (/** @type {string[]} */ _f) => {}; let opened = 0;
    const ask = makeFileWindow(() => { opened += 1; return new Promise((r) => { choose = r; }); }, 20, 60); const then = (/** @type {string[]} */ f) => f.join() || 'none';
    assert.equal(await ask('a', { title: '', opens: [] }, then), 'open');
    assert.equal(await ask('b', { title: '', opens: [] }, then), 'elsewhere');
    choose(['f1']); await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual([await ask('a', { title: '', opens: [] }, then), opened], ['f1', 1]);
    assert.equal(await ask('a', { title: '', opens: [] }, then), 'open'); choose(['f2']); await new Promise((r) => setTimeout(r, 90));
    assert.deepEqual([await ask('a', { title: '', opens: [] }, then), opened], ['open', 3], 'forgotten: a new window'); choose([]);
  });

  // COMFYQ_FROM_CHAT_PLAN step 1. Open WebUI's page plays <audio> and <video> whose tag is alone on its line (seen in 0.14.3).
  test('comfyq own: a done sound or video is kept on this computer, with the lines that play it in the answer', async () => {
    const job = (/** @type {string} */ at) => ({ job: 'abc-123@aaaa', status: 'completed', results: [{ n: 1, kind: 'audio', file: 's.mp3', link: `http://${at}/images/s.mp3` }, { n: 2, kind: 'video', file: 'v.mp4', link: `http://${at}/images/v.mp4` }, { n: 3, kind: 'model3d', file: 'm.glb', link: `http://${at}/images/m.glb` }, { n: 4, kind: 'video', file: 'v.exe', link: `http://${at}/images/v.mp4` }, { n: 5, kind: 'audio', file: 's.mp3', link: 'http://127.0.0.1:1/images/s.mp3' }], next: 'x' });
    const m = await machine({ says: (/** @type {string} */ name) => (name === 'comfyq_job' ? { content: [{ type: 'text', text: JSON.stringify(job(m.at)) }] } : name === 'comfyq_list_cards' ? { content: [{ type: 'text', text: JSON.stringify({ machines: [{ machine: 'aaaa', name: 'A', address: `http://${m.at}` }], cards: [] }) }] } : null) });
    const l = await listener([m.at]);
    try {
      const said = JSON.parse((await l.call('comfyq_job', { job: 'abc-123@aaaa' })).content[0].text);
      const lines = /empty line before and after:\n\n<audio>\n(http:\S+abc123aaaa-audio1\.mp3\?sig=\w+)\n<\/audio>\n\n<video>\n(http:\S+abc123aaaa-video2\.mp4\?sig=\w+)\n<\/video>\n\n/.exec(said.next);
      assert.ok(lines, said.next);
      assert.match(said.next, /link of each other result/, 'the 3D file, and the two that are not taken');
      const got = await fetch(lines[2].replace('PORT', String(l.port)));
      assert.deepEqual([got.status, got.headers.get('content-type'), await got.text()], [200, 'video/mp4', 'bytes of /images/v.mp4']);
      assert.equal(fs.readdirSync(path.join(l.dir, fs.readdirSync(l.dir)[0])).length, 2, 'nothing of another address, nothing that is not a sound or a video');
    } finally { l.close(); m.close(); }
  });

  test('comfyq own: a job that made several sounds (a song split into its parts) gives a player for each, under its name', async () => {
    const parts = ['1-vocals', '2-drums', '3-bass', '4-other'];
    const m = await machine({ says: (/** @type {string} */ name) => (name === 'comfyq_job' ? { content: [{ type: 'text', text: JSON.stringify({ job: 'abc-123@aaaa', status: 'completed', results: parts.map((p, i) => ({ n: i + 1, kind: 'audio', file: `LlmOnLan_ab~${p}_00001_.flac`, link: `http://${m.at}/images/${encodeURIComponent(`LlmOnLan_ab~${p}_00001_.flac`)}` })) }) }] } : name === 'comfyq_list_cards' ? { content: [{ type: 'text', text: JSON.stringify({ machines: [{ machine: 'aaaa', name: 'A', address: `http://${m.at}` }], cards: [] }) }] } : null) });
    const l = await listener([m.at]);
    try {
      const said = JSON.parse((await l.call('comfyq_job', { job: 'abc-123@aaaa' })).content[0].text);
      const lines = [...said.next.matchAll(/\n\n(\S+)\n\n<audio>\n(http:\S+abc123aaaa-(\S+)\.flac\?sig=\w+)\n<\/audio>/g)];
      assert.deepEqual(lines.map((x) => [x[1], x[3]]), parts.map((p) => [p, p]), said.next);
      const got = await fetch(lines[1][2].replace('PORT', String(l.port)));
      assert.deepEqual([got.status, got.headers.get('content-type'), await got.text()], [200, 'audio/flac', 'bytes of /images/LlmOnLan_ab~2-drums_00001_.flac']);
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
