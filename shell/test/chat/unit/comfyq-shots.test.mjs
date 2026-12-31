// @ts-check
// A film's shot made by ComfyQ (LOL_MOTION_PLAN step 6; src/main/shotJobs.ts, comfyqShots.ts), against the COMPILED main modules and a
// stand-in ComfyQ on loopback (test/comfyq-standin.cjs): no real machine is ever asked. What must hold: a booking holds what privacy.md
// says and no more; nothing is booked twice, by a restart or a machine that is silent; what comes takes nobody's place; nothing leaves
// the shot's folder.
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url); const HERE = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(HERE, '..', '..', '..', 'build', 'main');
const { ALL } = require(path.join(HERE, '..', '..', '..', '..', 'docs', 'spike', 'runs', 'owui_comfyq_files_set.js'));
const FILM = { width: 1920, height: 1080, seconds: 4 };
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), Buffer.alloc(60)]); const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(60)]);

export default (/** @type {any} */ test) => {
  const { createShotJobs, installShotJobs } = require(path.join(BUILD, 'shotJobs.js')); const { comfyqShots, cardFor, settingsFor } = require(path.join(BUILD, 'comfyqShots.js'));
  const { makeComfyqOwn, Refused } = require(path.join(BUILD, 'comfyqOwn.js')); const { standIn } = require(path.join(HERE, '..', '..', 'comfyq-standin.cjs'));

  /** @param {(l: any) => Promise<void>} body @param {any} [o] */
  const world = async (body, o = {}) => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-shots-test-')); const q = await standIn({ picture: o.picture || PNG, film: MP4 }); /** @type {any[]} */ const said = []; /** @type {any[]} */ const all = [];
    fs.mkdirSync(path.join(root, 'p1', 'shots', '01-a'), { recursive: true });
    const farm = http.createServer((_q, res) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ machines: q.hosts.map((/** @type {string} */ key) => ({ key })) })); });
    await new Promise((r) => farm.listen(0, '127.0.0.1', () => r(null)));
    // The kinds file holds two real addresses: a request that is not to this computer is a fault of the test itself.
    const only = (/** @type {any} */ url, /** @type {any} */ init) => { assert.equal(new URL(String(url)).hostname, '127.0.0.1', `asked ${url}`); if (l.off) throw new Error('fetch failed'); return fetch(url, init); };
    const l = { root, q, said, off: false, t: 1_800_000_000_000, fits: /** @type {any[]} */ ([]), at: (/** @type {string} */ f) => path.join(root, 'p1', 'shots', '01-a', f), files: () => fs.readdirSync(path.join(root, 'p1', 'shots', '01-a')).sort(),
      booked: () => q.calls.filter((/** @type {any} */ c) => c.name === 'comfyq_generate').map((/** @type {any} */ c) => c.a),
      /** LlmOnLan as it starts. */ open: () => {
        let kept = /** @type {string|null} */ (null);
        const own = makeComfyqOwn({ farm: () => ({ self: `http://127.0.0.1:${/** @type {any} */ (farm.address()).port}`, key: null }), resultsDir: () => root, secret: 's', base: 'http://127.0.0.1:1', kept: () => kept, keep: (/** @type {string} */ a) => { kept = a; }, askFile: async () => ({ text: '' }), fit: async (/** @type {Buffer} */ bytes, /** @type {string} */ ext, /** @type {any} */ box) => { l.fits.push([ext, box]); return { bytes, ext, size: [1280, 720] }; }, fetch: only, now: () => l.t });
        const maker = comfyqShots(() => own.direct); const jobs = createShotJobs({ folder: async (/** @type {string} */ id) => (id === 'p1' ? path.join(root, 'p1') : null), emit: (/** @type {any} */ m) => said.push([m.what, m.state, m.file || m.why || m.start || '']), memory: path.join(root, 'shot-jobs.json'), makers: { comfyq: maker }, everyMs: 1e6 });
        all.push(jobs); return Object.assign(jobs, { maker });
      },
      /** Until the look that a booking starts, and mine, are done. */ settle: async (/** @type {any} */ jobs) => { for (let i = 0; i < 4; i += 1) { await jobs.look(); await new Promise((r) => setTimeout(r, 15)); } } };
    try { await body(l); } finally { for (const j of all) j.end(); q.close(); farm.closeAllConnections(); farm.close(); fs.rmSync(root, { recursive: true, force: true }); }
  };
  const picture = { what: 'picture', prompt: 'A red bicycle.', film: FILM };

  test('shots: a card is chosen by its kind and by what it asks for: a picture from words, a clip from one picture; the free one first, then the quickest', () => {
    assert.equal(cardFor(ALL.list, 'picture').card, 'image_flux3_klein_t2i@101270db'); assert.equal(cardFor(ALL.list, 'clip').card, 'video_ltx2_5_i2v@d8e9b95c');
    const c = (/** @type {string} */ card, /** @type {string} */ typical, /** @type {string} */ queue) => ({ card, kind: 'picture from text', give: 'a prompt', typical, queue });
    assert.equal(cardFor({ cards: [c('a', 'about 39 s', 'free'), c('b', 'about 1.5 min', 'free'), c('c', 'about 6 s', '2 waiting'), c('d', 'about 8 s', 'free')] }, 'picture').card, 'd');
    assert.equal(cardFor({ cards: [c('c', 'about 6 s', '2 waiting')] }, 'picture').queue, '2 waiting'); assert.equal(cardFor({ cards: [] }, 'clip'), null); assert.equal(cardFor(null, 'clip'), null);
  });

  test('shots: the film\'s shape and the shot\'s length, in the settings the card has; the rest stays ComfyQ\'s', () => {
    const t2i = ALL.guides['image_flux3_klein_t2i@101270db']; const i2v = ALL.guides['video_ltx2_5_i2v@d8e9b95c'];
    assert.deepEqual(settingsFor(t2i, FILM), { aspect_ratio: '16:9 (Widescreen)' }); assert.deepEqual(settingsFor(t2i, { width: 1080, height: 1920, seconds: 3 }), { aspect_ratio: '9:16 (Portrait Widescreen)' });
    assert.deepEqual(Object.values(settingsFor(i2v, FILM)), [1280, 704, 4]); assert.deepEqual(Object.values(settingsFor(i2v, { width: 1080, height: 1920, seconds: 3.5 })), [704, 1280, 4]);
    assert.deepEqual(Object.values(settingsFor(i2v, { width: 1080, height: 1080, seconds: 40 })), [960, 960, 10], 'no longer than the card can'); assert.deepEqual(settingsFor({}, FILM), {});
  });

  test('shots: a picture, another one, then a clip that starts on the picture kept: three files, and none in another\'s place; each booking is LlmOnLan\'s', async () => world(async (l) => {
    const jobs = l.open(); const cards = await jobs.maker.cards(); assert.equal(cards.picture.typical, 'about 39 s'); assert.equal(cards.clip.queue, 'free'); assert.equal(l.booked().length, 0, 'asking what there is books nothing');
    for (let i = 0; i < 2; i += 1) { assert.deepEqual(await jobs.make('p1', '01-a', 'comfyq', picture), { ok: true }); await l.settle(jobs); assert.equal(jobs.of('p1')[0].file, `picture-${i + 1}.png`); jobs.took('p1', '01-a'); }
    assert.deepEqual(jobs.of('p1'), []);
    assert.deepEqual(await jobs.make('p1', '01-a', 'comfyq', { what: 'clip', prompt: 'The wheel turns.', film: FILM, from: 'picture-1.png' }), { ok: true }); await l.settle(jobs);
    assert.deepEqual(l.files(), ['clip-1.mp4', 'picture-1.png', 'picture-2.png']); assert.deepEqual(fs.readFileSync(l.at('clip-1.mp4')), MP4);
    const [a, , c] = l.booked(); assert.deepEqual(a, { card: 'image_flux3_klein_t2i@101270db', prompt: 'A red bicycle.', settings: { aspect_ratio: '16:9 (Widescreen)' }, wait_seconds: 0, name: 'LlmOnLan' });
    assert.deepEqual(Object.keys(c).sort(), ['card', 'files', 'name', 'prompt', 'settings', 'wait_seconds']); assert.equal(c.name, 'LlmOnLan'); assert.match(Object.values(c.files).join(), /^upload:/);
    const up = l.q.calls.filter((/** @type {any} */ x) => x.name === 'upload'); assert.deepEqual(up.map((/** @type {any} */ x) => [x.a.file, x.a.machine]), [['llmonlan.png', 0]], 'one picture, under no name of its own, to the machine that has the card');
    assert.equal(l.fits[0][0], 'png'); assert.ok(l.fits[0][1], 'made to fit what the card takes');
  }));

  test('shots: the wait is said; LlmOnLan closed and opened again follows the same job, and books nothing', async () => world(async (l) => {
    l.q.now = { status: 'scheduled', ahead: 2, estimatedStart: 'in about 4 min' }; let jobs = l.open(); await jobs.make('p1', '01-a', 'comfyq', picture); await l.settle(jobs);
    assert.deepEqual(jobs.of('p1').map((/** @type {any} */ j) => [j.state, j.ahead, j.start]), [['waiting', 2, 'in about 4 min']]);
    const before = l.said.length; await l.settle(jobs); assert.equal(l.said.length, before, 'said once');
    assert.equal((await jobs.make('p1', '02-b', 'comfyq', picture)).code, 'E_BUSY', 'one at a time'); jobs.end();
    await assert.rejects(jobs.maker.look('00000000-0000-0000-0000-000000000000@d8e9b95c').then(async () => { l.q.now = null; return jobs.maker.look('00000000-0000-0000-0000-000000000000@d8e9b95c'); }), /^\w*Error: No job \S+ on this machine\.$/);
    l.q.now = { status: 'executing', typical: 'about 39 s' }; jobs = l.open(); assert.equal(jobs.of('p1').length, 1); await l.settle(jobs); assert.equal(jobs.of('p1')[0].state, 'running');
    l.off = true; for (let i = 0; i < 3; i += 1) await l.settle(jobs); assert.equal(jobs.of('p1')[0].why, 'no ComfyQ machine answers on this network', 'said to a person, not to a model'); assert.deepEqual(l.files(), []);
    l.off = false; l.t += 31_000; l.q.now = null; await l.settle(jobs); await l.settle(jobs); assert.deepEqual(l.files(), ['picture-1.png']); assert.equal(l.booked().length, 1);
  }));

  test('shots: a job that fails says why, also to a film opened later; one stopped is out of ComfyQ\'s queue and leaves no file; a machine that is off holds nothing back', async () => world(async (l) => {
    const jobs = l.open(); l.q.now = { status: 'failed', reason: 'out of memory' }; await jobs.make('p1', '01-a', 'comfyq', picture); await l.settle(jobs);
    assert.deepEqual(jobs.of('p1').map((/** @type {any} */ j) => [j.state, j.why]), [['failed', 'out of memory']]); jobs.took('p1', '01-a'); assert.deepEqual(jobs.of('p1'), []);
    l.q.now = { status: 'scheduled', ahead: 1 }; await jobs.make('p1', '01-a', 'comfyq', picture); assert.deepEqual(await jobs.stop('p1', '01-a'), { ok: true });
    const c = l.q.calls.find((/** @type {any} */ x) => x.name === 'comfyq_cancel'); assert.equal(c.a.name, 'LlmOnLan'); assert.deepEqual(jobs.of('p1'), []); await l.settle(jobs); assert.deepEqual(l.files(), []);
    l.q.now = { status: 'scheduled', ahead: 1 }; await jobs.make('p1', '01-a', 'comfyq', picture); l.off = true; assert.equal((await jobs.stop('p1', '01-a')).code, 'E_LEFT'); assert.deepEqual(jobs.of('p1'), []);
    const n = l.booked().length; assert.equal((await jobs.make('p1', '01-a', 'comfyq', picture)).code, 'E_REFUSED', 'nothing was booked: it can be asked again'); l.off = false; l.q.now = null; assert.equal(l.booked().length, n);
  }));

  test('shots: a Stop pressed while the job is being asked for holds: it is taken out as soon as it has a name', async () => world(async (l) => {
    /** @type {(v: string) => void} */ let named = () => {}; /** @type {string[]} */ const stopped = []; const maker = { start: () => new Promise((r) => { named = r; }), look: async () => ({ state: 'made' }), take: async () => ({ ext: 'png', bytes: PNG }), stop: async (/** @type {string} */ r) => { stopped.push(r); } };
    /** @type {any[]} */ const said = []; const jobs = createShotJobs({ folder: async () => path.join(l.root, 'p1'), emit: (/** @type {any} */ m) => said.push(m), memory: path.join(l.root, 'other.json'), makers: { comfyq: maker }, everyMs: 5 });
    const asked = jobs.make('p1', '01-a', 'comfyq', picture); await new Promise((r) => setTimeout(r, 20)); assert.deepEqual(await jobs.stop('p1', '01-a'), { ok: true }); named('job-1');
    assert.equal((await asked).code, 'E_STOPPED'); assert.deepEqual([stopped, jobs.of('p1'), said], [['job-1'], [], []]);
    const next = jobs.make('p1', '01-a', 'comfyq', picture); await new Promise((r) => setTimeout(r, 20)); named('job-2'); assert.deepEqual(await next, { ok: true }, 'the next one is not held back'); jobs.end();
  }));

  // The review of v0.2.38: two makers that only note what they are told, and what the film hears.
  const film3d = { what: 'film', prompt: 'import lol3d', film: FILM }; const tick = (ms = 10) => new Promise((r) => setTimeout(r, ms)); let nth = 0;
  /** @param {any} l @param {{comfyq?: any, blender?: any, everyMs?: number}} [x] */
  const two = (l, x = {}) => {
    /** @type {string[]} */ const told = []; /** @type {any[]} */ const said = []; nth += 1; const memory = path.join(l.root, `two-${nth}.json`);
    const maker = (/** @type {string} */ name, /** @type {any} */ y) => ({ start: async () => { told.push(`${name} start`); return `${name}-1`; }, look: async () => ({ state: 'waiting' }), take: async () => ({ ext: name === 'blender' ? 'mp4' : 'png', bytes: name === 'blender' ? MP4 : PNG }), stop: async (/** @type {string} */ ref) => { told.push(`stop ${ref}`); }, ...y });
    const jobs = createShotJobs({ folder: async () => path.join(l.root, 'p1'), emit: (/** @type {any} */ m) => said.push([m.maker, m.state, m.code || m.file || '']), memory, makers: { comfyq: maker('comfyq', x.comfyq), blender: maker('blender', x.blender) }, everyMs: x.everyMs || 1e6 });
    return { jobs, told, said, memory, now: () => jobs.of('p1').map((/** @type {any} */ j) => [j.shotId, j.maker, j.what, j.state]) };
  };
  /** The disk refuses to put a file in its place, `times` times: what an antivirus or a program that plays it does. @param {string} name @param {number} times @param {() => Promise<void>} body */
  const held = async (name, times, body) => { const real = fs.renameSync; let left = times; fs.renameSync = (from, to) => { if (String(to).endsWith(name) && left > 0) { left -= 1; throw Object.assign(new Error('EPERM'), { code: 'EPERM' }); } return real(from, to); }; try { await body(); assert.equal(left, 0, 'the disk refused'); } finally { fs.renameSync = real; } };

  test('shots: a shot that goes to another maker leaves nothing at the first one: its job is stopped there, and a stop that is refused is said', async () => world(async (l) => {
    const a = two(l); await a.jobs.make('p1', '01-a', 'comfyq', picture); await tick(); assert.deepEqual(await a.jobs.make('p1', '01-a', 'blender', film3d), { ok: true });
    assert.deepEqual(a.told, ['comfyq start', 'stop comfyq-1', 'blender start']); assert.deepEqual(a.now(), [['01-a', 'blender', 'film', 'waiting']]); a.jobs.end();
    // ComfyQ is off: Blender does not wait for it, and the person reads that it did not confirm.
    const b = two(l, { comfyq: { stop: async () => { await tick(40); throw new Error('off'); } } }); await b.jobs.make('p1', '01-a', 'comfyq', picture); await tick(); assert.deepEqual(await b.jobs.make('p1', '01-a', 'blender', film3d), { ok: true });
    assert.equal(b.said.some((x) => x[1] === 'failed'), false, 'Blender has begun before ComfyQ answers'); await tick(80); assert.deepEqual(b.said.filter((x) => x[1] === 'failed'), [['comfyq', 'failed', 'E_LEFT']]); assert.deepEqual(b.now(), [['01-a', 'blender', 'film', 'waiting']]); b.jobs.end();
    // Still being asked for: out as soon as it has a name, and a Stop meanwhile is for the shot's maker of now.
    let named = (/** @type {string} */ _) => {}; const c = two(l, { comfyq: { start: () => new Promise((r) => { named = r; }) } }); const asked = c.jobs.make('p1', '01-a', 'comfyq', picture); await tick(); assert.deepEqual(await c.jobs.make('p1', '01-a', 'blender', film3d), { ok: true });
    assert.deepEqual(await c.jobs.stop('p1', '01-a'), { ok: true }); assert.deepEqual(c.told, ['blender start', 'stop blender-1']); named('comfyq-1'); assert.equal((await asked).code, 'E_STOPPED'); assert.deepEqual(c.told.slice(2), ['stop comfyq-1']); assert.deepEqual(c.now(), []); c.jobs.end();
  }));

  test('shots: a Stop, then a refusal: nothing was booked and nothing failed; no answer at all is said, for the job may be under way', async () => world(async (l) => {
    for (const [e, code, heard] of [[new Refused('no card'), 'E_STOPPED', []], [new Error('timeout'), 'E_SILENT', [['comfyq', 'failed', 'E_SILENT']]]]) {
      let end = (/** @type {any} */ _) => {}; const w = two(l, { comfyq: { start: () => new Promise((_r, no) => { end = no; }) } }); const asked = w.jobs.make('p1', '01-a', 'comfyq', picture); await tick();
      assert.deepEqual(await w.jobs.stop('p1', '01-a'), { ok: true }); end(e); assert.equal((await asked).code, code); assert.deepEqual(w.said, heard); w.jobs.end();
    }
  }));

  test('shots: a film opened again while its picture is being asked for shows it, with its Stop, and hears what came of it', async () => world(async (l) => {
    let end = (/** @type {any} */ _) => {}; const w = two(l, { comfyq: { start: () => new Promise((_r, no) => { end = no; }) } }); const asked = w.jobs.make('p1', '01-a', 'comfyq', picture); await tick();
    assert.deepEqual(w.now(), [['01-a', 'comfyq', 'picture', 'booking']]); assert.deepEqual(w.jobs.of('p2'), [], 'the other films show nothing');
    end(new Refused('no card')); assert.equal((await asked).code, 'E_REFUSED'); assert.deepEqual(w.said, [['comfyq', 'failed', 'E_REFUSED']]); assert.deepEqual(w.now(), []);
    const again = w.jobs.make('p1', '01-a', 'comfyq', picture); await tick(); await w.jobs.stop('p1', '01-a'); assert.deepEqual(w.now(), [], 'stopped: not shown any more'); end(new Refused('no card')); await again; w.jobs.end();
  }));

  test('shots: a Stop while a program holds the shot\'s file: the shot stays as it was, and nothing is said to be made', async () => world(async (l) => {
    fs.writeFileSync(l.at('shot.mp4'), 'the one before');
    await held('shot.mp4', 1, async () => {
      const w = two(l, { blender: { look: async () => ({ state: 'made' }) } }); await w.jobs.make('p1', '01-a', 'blender', film3d); await tick(60); assert.deepEqual(await w.jobs.stop('p1', '01-a'), { ok: true }); await tick(350);
      assert.equal(fs.readFileSync(l.at('shot.mp4'), 'utf8'), 'the one before'); assert.deepEqual(l.files(), ['shot.mp4']); assert.equal(w.said.some((x) => x[1] === 'made'), false); assert.deepEqual(w.now(), []); w.jobs.end();
    });
  }));

  test('shots: the file of the jobs, held for an instant, fails no booking and hides no picture; it is written again', async () => world(async (l) => {
    let state = 'waiting'; const w = two(l, { comfyq: { look: async () => ({ state }) }, everyMs: 20 }); const name = path.basename(w.memory);
    await held(name, 1, async () => { assert.deepEqual(await w.jobs.make('p1', '01-a', 'comfyq', picture), { ok: true }); await tick(80); }); assert.deepEqual(JSON.parse(fs.readFileSync(w.memory, 'utf8')).map((/** @type {any} */ j) => j.ref), ['comfyq-1'], 'a restart finds it');
    await held(name, 1, async () => { state = 'made'; await tick(120); }); assert.deepEqual(w.said.at(-1), ['comfyq', 'made', 'picture-1.png']); assert.equal(JSON.parse(fs.readFileSync(w.memory, 'utf8'))[0].file, 'picture-1.png'); w.jobs.end();
  }));

  test('shots: an answer that never comes after a booking is not asked for again', async () => world(async (l) => {
    let asked = 0; const maker = { start: async () => { asked += 1; throw new Error('timeout'); }, look: async () => ({ state: 'made' }), take: async () => ({ ext: 'png', bytes: PNG }), stop: async () => {} };
    const jobs = createShotJobs({ folder: async () => path.join(l.root, 'p1'), emit: () => {}, memory: path.join(l.root, 'other.json'), makers: { comfyq: maker }, everyMs: 5 });
    assert.equal((await jobs.make('p1', '01-a', 'comfyq', picture)).code, 'E_SILENT'); await new Promise((r) => setTimeout(r, 40)); jobs.end(); assert.equal(asked, 1); assert.deepEqual(jobs.of('p1'), []);
  }));

  test('shots: what comes is looked at before it is kept; nothing out of the shot\'s folder is read or written', async () => {
    await world(async (l) => { const jobs = l.open(); await jobs.make('p1', '01-a', 'comfyq', picture); await l.settle(jobs); assert.equal(jobs.of('p1')[0].state, 'failed'); assert.deepEqual(l.files(), []); }, { picture: Buffer.from('<html>not a picture at all, whatever its name says</html>') });
    await world(async (l) => {
      const jobs = l.open(); fs.writeFileSync(path.join(l.root, 'p1', 'picture-1.png'), PNG); fs.writeFileSync(l.at('picture-1.png'), PNG); fs.mkdirSync(path.join(l.root, 'far')); fs.writeFileSync(path.join(l.root, 'far', 'picture-1.png'), PNG);
      fs.symlinkSync(path.join(l.root, 'far'), path.join(l.root, 'p1', 'shots', '03-c'), 'junction');
      for (const from of ['../../picture-1.png', 'shot.mjs', 'picture-9.png', undefined]) assert.equal((await jobs.make('p1', '01-a', 'comfyq', { what: 'clip', prompt: 'x', film: FILM, from })).ok, false, String(from));
      assert.equal((await jobs.make('p1', '03-c', 'comfyq', picture)).code, 'E_LINK'); assert.equal((await jobs.make('p1', '03-c', 'comfyq', { what: 'clip', prompt: 'x', film: FILM, from: 'picture-1.png' })).code, 'E_LINK');
      for (const [id, shot, maker] of [['p2', '01-a', 'comfyq'], ['p1', '../01-a', 'comfyq'], ['p1', '01-a', 'constructor']]) assert.equal((await jobs.make(id, shot, maker, picture)).code, 'E_ARGS');
      /** @type {Record<string, (...a: any[]) => any>} */ const door = {}; installShotJobs(jobs, jobs.maker.cards, () => ({ on: false, here: false }), (/** @type {string} */ ch, /** @type {any} */ fn) => { door[ch] = fn; });
      for (const bad of [null, { ...picture, what: 'film' }, { ...picture, prompt: '' }, { ...picture, prompt: 'x'.repeat(4001) }, { ...picture, film: { width: 1e9, height: 1, seconds: 1 } }, { ...picture, from: 7 }]) assert.equal((await door['lol:shots:make']('p1', '01-a', 'comfyq', bad)).code, 'E_ARGS');
      assert.equal(l.q.calls.length, 0, 'none of it reached ComfyQ');
    });
  });
};
