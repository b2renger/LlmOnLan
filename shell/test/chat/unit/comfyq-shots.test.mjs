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
      /** LlmOnLan as it starts. @param {any} [tables] the films' tables */ open: (tables) => {
        let kept = /** @type {string|null} */ (null);
        const own = makeComfyqOwn({ farm: () => ({ self: `http://127.0.0.1:${/** @type {any} */ (farm.address()).port}`, key: null }), resultsDir: () => root, secret: 's', base: 'http://127.0.0.1:1', kept: () => kept, keep: (/** @type {string} */ a) => { kept = a; }, askFile: async () => ({ text: '' }), fit: async (/** @type {Buffer} */ bytes, /** @type {string} */ ext, /** @type {any} */ box) => { l.fits.push([ext, box]); return { bytes, ext, size: [1280, 720] }; }, fetch: only, now: () => l.t });
        const maker = comfyqShots(() => own.direct); const jobs = createShotJobs({ folder: async (/** @type {string} */ id) => (id === 'p1' ? path.join(root, 'p1') : null), emit: (/** @type {any} */ m) => said.push([m.what, m.state, m.file || m.why || m.start || '']), memory: path.join(root, 'shot-jobs.json'), makers: { comfyq: maker }, everyMs: 1e6, ...(tables ? { tables: { made: () => false, mark: () => {}, ...tables } } : {}) });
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
      /** @type {Record<string, (...a: any[]) => any>} */ const door = {}; installShotJobs(jobs, jobs.maker.cards, jobs.maker.guide, () => ({ on: false, here: false }), (/** @type {string} */ ch, /** @type {any} */ fn) => { door[ch] = fn; });
      for (const bad of [null, { ...picture, what: 'film' }, { ...picture, prompt: '' }, { ...picture, prompt: 'x'.repeat(4001) }, { ...picture, film: { width: 1e9, height: 1, seconds: 1 } }, { ...picture, from: 7 }]) assert.equal((await door['lol:shots:make']('p1', '01-a', 'comfyq', bad)).code, 'E_ARGS');
      assert.equal(l.q.calls.length, 0, 'none of it reached ComfyQ');
    });
  });

  // ---- a ready-made card (MOTION_IDEAS_PLAN step 5): three real guides on the stand-in (test/fixtures/comfyq-ready-cards.json) ---------------------------------
  const WORDS = 'video_code2video_words_in_motion'; const CHART = 'video_code2video_chart_from_table'; const CAMERA = 'video_code2video_camera_move_in_picture'; const ROWS = 'Mois\tVisiteurs\njanvier\t120\nfévrier\t340';
  const card = (/** @type {string} */ id, /** @type {any} */ settings, /** @type {any} */ more = {}) => ({ what: 'clip', film: FILM, card: { id, settings, files: {}, ...more } });

  test('shots, cards: those offered are of the kind "motion graphics", give a film or a picture, and need nothing a film has not; each once, on a free machine first, by no name', () => {
    const { madeCards } = require(path.join(BUILD, 'comfyqShots.js')); const { READY } = require(path.join(HERE, '..', '..', 'comfyq-standin.cjs')); const all = madeCards({ cards: [...ALL.list.cards, ...READY.list] });
    assert.deepEqual(all.map((/** @type {any} */ c) => [c.card, c.what, c.pictures, c.table]).sort(), [[CAMERA, 'clip', true, false], [CHART, 'clip', false, true], [WORDS, 'clip', false, false]]);
    const c = (/** @type {any} */ o) => ({ card: 'a@1', kind: 'motion-graphics', title: 'A', give: 'a prompt', typical: 'about 9 s', queue: 'free', returns: 'video', ...o }); assert.deepEqual(madeCards({ cards: [c({ card: 'a@1', queue: '2 waiting' }), c({ card: 'a@2' }), c({ card: 'a@3', typical: 'about 5 s' })] }).map((/** @type {any} */ x) => x.at), ['a@3']);
    // The roles of the contract, once ComfyQ has them: `returns` and `needs` decide.
    assert.deepEqual(madeCards({ cards: [c({ returns: 'image' })] })[0].what, 'picture'); assert.deepEqual(madeCards({ cards: [c({ returns: 'sound' }), c({ card: 'b@1', needs: ['video'] }), c({ card: 'c@1', kind: 'video' })] }), []); assert.deepEqual([madeCards(null), madeCards({ cards: [null, {}] })], [[], []]);
  });

  test('shots, cards: what is booked is what was asked and no more: the words as the prompt, the settings as they are, the table read at that moment, the picture of the film', async () => world(async (l) => {
    l.q.ready = true; const read = /** @type {string[]} */ ([]); const jobs = l.open({ of: async () => [{ id: 'table-1', name: 'visiteurs.csv' }], text: async (/** @type {string} */ p, /** @type {string} */ id) => { read.push(`${p} ${id}`); return id === 'table-1' ? ROWS : null; } });
    const made = (await jobs.maker.cards()).made; assert.equal(made.length, 3); const guide = await jobs.maker.guide(CHART); assert.deepEqual([guide.card, guide.what, guide.inputs.length, guide.typical], [CHART, 'clip', 12, 'about 25 s']); assert.deepEqual([l.booked().length, read, await jobs.tables('p1')], [0, [], [{ id: 'table-1', name: 'visiteurs.csv' }]], 'reading a form books nothing, and reads no table');
    assert.deepEqual(await jobs.make('p1', '01-a', 'comfyq', card(WORDS, { prompt: 'Un\nDeux', style: 'typed (Typed on a keyboard)', each: 1.5, flip: true })), { ok: true }); assert.deepEqual(l.booked()[0], { card: `${WORDS}@101270db`, name: 'LlmOnLan', prompt: 'Un\nDeux', settings: { style: 'typed (Typed on a keyboard)', each: 1.5, flip: true }, wait_seconds: 0 });
    await l.settle(jobs); assert.deepEqual(l.files(), ['clip-1.mp4']); jobs.took('p1', '01-a');
    assert.deepEqual(await jobs.make('p1', '01-a', 'comfyq', card(CHART, { prompt: 'Visiteurs', seconds: 4 }, { table: { key: 'table', id: 'table-1' } })), { ok: true }); assert.deepEqual([l.booked()[1].prompt, l.booked()[1].settings, read], ['Visiteurs', { seconds: 4, table: ROWS }, ['p1 table-1']]); await l.settle(jobs); jobs.took('p1', '01-a');
    fs.mkdirSync(path.join(l.root, 'p1', 'refs')); fs.writeFileSync(path.join(l.root, 'p1', 'refs', 'plage.png'), PNG); assert.deepEqual(await jobs.make('p1', '01-a', 'comfyq', card(CAMERA, { seconds: 4 }, { files: { source_image: 'refs/plage.png' } })), { ok: true }); const b = l.booked()[2]; assert.deepEqual([Object.keys(b.files), 'prompt' in b, b.settings], [['source_image'], false, { seconds: 4 }]); assert.deepEqual(l.q.calls.filter((/** @type {any} */ c) => c.name === 'upload').map((/** @type {any} */ c) => c.a.file), ['llmonlan.png']);
    await l.settle(jobs); assert.deepEqual(l.files(), ['clip-1.mp4', 'clip-2.mp4', 'clip-3.mp4']); assert.ok(!fs.readFileSync(path.join(l.root, 'shot-jobs.json'), 'utf8').includes('février'), 'the table is in no file of ours');
  }));

  test('shots, cards: nothing leaves when something is wrong: an input the card lost, a card that is closed, a table that is gone or too long, a picture that is not the film\'s', async () => world(async (l) => {
    l.q.ready = true; let text = /** @type {string|null} */ (ROWS); const jobs = l.open({ of: async () => [], text: async () => text }); const ask = async (/** @type {any} */ a) => { const r = await jobs.make('p1', '01-a', 'comfyq', a); return [r.code, r.message]; }; const chart = card(CHART, { prompt: 'V' }, { table: { key: 'table', id: 'table-1' } });
    l.q.lost = ['each', 'table']; assert.deepEqual(await ask(card(WORDS, { prompt: 'Un', each: 1, hold: 1 })), ['E_LOST', 'each']); assert.deepEqual(await ask(chart), ['E_LOST', 'table']); l.q.lost = ['source_image']; fs.mkdirSync(path.join(l.root, 'p1', 'refs', 'annotations'), { recursive: true }); fs.writeFileSync(path.join(l.root, 'p1', 'refs', 'a.png'), PNG); fs.writeFileSync(path.join(l.root, 'p1', 'refs', 'annotations', 'b.png'), PNG); fs.writeFileSync(path.join(l.root, 'p1', 'refs', 'c.png'), 'not a picture, whatever its name says'); fs.writeFileSync(path.join(l.root, 'secret.png'), PNG); assert.deepEqual(await ask(card(CAMERA, {}, { files: { source_image: 'refs/a.png' } })), ['E_LOST', 'source_image']); l.q.lost = [];
    assert.equal((await ask(card('video_code2video_no_such_card', { prompt: 'x' })))[0], 'E_NOCARD'); l.q.ready = 'words'; assert.equal((await ask(chart))[0], 'E_NOCARD', 'closed since the form was read'); l.q.ready = true;
    text = null; assert.equal((await ask(chart))[0], 'E_NOTABLE'); text = `a\n${'x'.repeat(50_000)}`; assert.equal((await ask(chart))[0], 'E_LONGTABLE'); text = 'x'.repeat(50_000); assert.equal((await jobs.make('p1', '01-a', 'comfyq', chart)).ok, true, '50,000 is taken'); await l.settle(jobs); jobs.took('p1', '01-a'); const had = l.booked().length; assert.equal(had, 1);
    fs.mkdirSync(path.join(l.root, 'far')); fs.writeFileSync(path.join(l.root, 'far', 'd.png'), PNG); fs.symlinkSync(path.join(l.root, 'far'), path.join(l.root, 'p1', 'refs', 'far'), 'junction');
    for (const at of ['refs/none.png', '../secret.png', 'refs/../../secret.png', 'refs/annotations/b.png', 'refs/c.png', 'refs/far/d.png', 'film.json', 'C:/Windows/win.ini', '\\\\host\\share\\x.png']) assert.equal((await ask(card(CAMERA, {}, { files: { source_image: at } })))[0], 'E_NOPICTURE', at);
    assert.equal((await ask({ ...card(WORDS, { prompt: 'x' }), from: 'picture-1.png' }))[0] !== undefined, true); assert.deepEqual([l.booked().length, l.q.calls.filter((/** @type {any} */ c) => c.name === 'upload').length], [had, 0]);
    // What ComfyQ itself refuses is said in its own words.
    l.q.now = { refuse: 'The queue is full.' }; const r = await ask(card(WORDS, { prompt: 'x' })); assert.match(r[1], /The queue is full/); l.q.now = null; assert.match((await ask(card(WORDS, { prompt: '', style: 'slam' })))[1], /needs a prompt/); assert.match((await ask(card(WORDS, { prompt: 'x', style: 'explode' })))[1], /is one of/);
  }));

  test('shots, cards: a picture is offered by its form if, and only if, it is taken: an accent, a bracket and a + are names of files; what was marked never is, whatever it is called', async () => world(async (l) => {
    const { PICTURE } = await import('../../../renderer/chat/projects/film-cards.mjs'); const { OURS } = require(path.join(BUILD, 'shotJobs.js')); assert.equal(String(PICTURE), String(OURS), 'one pattern, written on both sides');
    l.q.ready = true; const jobs = l.open(); const refs = path.join(l.root, 'p1', 'refs'); const yes = ['refs/Théâtre.jpg', 'refs/photo (1).jpg', 'refs/logo+fond.png', 'refs/été/a.png', "refs/l'an 2, à deux/b/c & d.webp", 'refs/plage.png', 'refs/-1.png', 'shots/02-b/picture-1.png'];
    for (const at of yes) { assert.ok(PICTURE.test(at), at); const f = path.join(l.root, 'p1', at); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, at.endsWith('.jpg') ? Buffer.concat([Buffer.from([0xff, 0xd8]), PNG]) : at.endsWith('.webp') ? Buffer.concat([Buffer.from('RIFF0000WEBP'), PNG]) : PNG);
      const r = await jobs.make('p1', '01-a', 'comfyq', card(CAMERA, { seconds: 4 }, { files: { source_image: at } })); assert.deepEqual(r, { ok: true }, `${at}: ${JSON.stringify(r)}`); await l.settle(jobs); jobs.took('p1', '01-a'); }
    fs.mkdirSync(path.join(refs, 'annotations'), { recursive: true }); fs.writeFileSync(path.join(refs, 'annotations', 'm.png'), PNG); fs.writeFileSync(path.join(refs, '.hidden.png'), PNG);
    for (const at of ['refs/annotations/m.png', 'refs/Annotations/m.png', 'refs/annotations./m.png', 'refs/annotations /m.png', 'refs/ANNOTA~1/m.png', 'refs/./annotations/m.png', 'refs//annotations/m.png', 'refs/a/../annotations/m.png', 'refs\\annotations\\m.png', 'refs/annotations\\m.png', 'refs/.hidden.png', 'refs/plage.png:x.png', 'refs/a.svg', 'shots/02-b/../../secret.png']) { assert.ok(!PICTURE.test(at), at); assert.equal((await jobs.make('p1', '01-a', 'comfyq', card(CAMERA, {}, { files: { source_image: at } }))).code, 'E_NOPICTURE', at); }
  }));

  test('shots, cards: what the page asks is checked: 40 settings, 4,000 characters a text, eight pictures, names that are names; over that it is refused whole, never cut', async () => world(async (l) => {
    const { cardWish, tableText, MOST_CARD } = require(path.join(BUILD, 'shotJobs.js')); const c = (/** @type {any} */ o) => ({ id: WORDS, settings: {}, files: {}, ...o }); const n = (/** @type {number} */ k) => Object.fromEntries(Array.from({ length: k }, (_, i) => [`s${i}`, i])); const f = (/** @type {number} */ k) => Object.fromEntries(Array.from({ length: k }, (_, i) => [`f${i}`, 'refs/a.png']));
    assert.deepEqual([MOST_CARD.settings, MOST_CARD.text, MOST_CARD.table], [40, 4000, 50_000]); for (const ok of [c({}), c({ settings: n(40) }), c({ settings: { t: 'x'.repeat(4000), b: true } }), c({ files: f(8) }), c({ table: { key: 'table', id: 'table-1' } })]) assert.deepEqual(cardWish(ok), ok);
    for (const bad of [null, 'x', [], c({ id: '' }), c({ id: '../x' }), c({ settings: n(41) }), c({ settings: { t: 'x'.repeat(4001) } }), c({ settings: { t: { a: 1 } } }), c({ settings: { t: NaN } }), c({ settings: { 'a b': 1 } }), c({ files: f(9) }), c({ files: { a: 7 } }), c({ files: { a: `refs/${'x'.repeat(260)}.png` } }), c({ table: { key: 'table' } }), c({ table: { key: 'table', id: '../x' } }), c({ settings: [] })]) assert.equal(cardWish(bad), null, JSON.stringify(bad).slice(0, 80));
    assert.equal(tableText({ columns: [{ name: 'Mois' }, { name: 'Nombre\tde visiteurs' }], rows: [['janvier', 120], ['fé\nvrier', null], ['mars', 98.5]] }), 'Mois\tNombre de visiteurs\njanvier\t120\nfé vrier\t\nmars\t98.5');
    l.q.ready = true; const jobs = l.open(); /** @type {Record<string, (...a: any[]) => any>} */ const door = {}; installShotJobs(jobs, jobs.maker.cards, jobs.maker.guide, () => ({ on: false, here: false }), (/** @type {string} */ ch, /** @type {any} */ fn) => { door[ch] = fn; });
    for (const bad of [{ ...card(WORDS, { prompt: 'x' }), prompt: 'and words of its own' }, card(WORDS, n(41)), { ...card(WORDS, {}), card: null }]) assert.equal((await door['lol:shots:make']('p1', '01-a', 'comfyq', bad)).code, 'E_ARGS'); for (const bad of [undefined, '', 'a b', '../x', 7]) assert.equal((await door['lol:shots:guide'](bad)).code, 'E_ARGS'); assert.equal((await door['lol:shots:guide']('no_such_card')).code, 'E_NOCARD'); assert.deepEqual(await door['lol:shots:tables']('p1'), []);
    assert.equal((await door['lol:shots:guide'](WORDS)).guide.title, 'Make animated typography from your own words'); assert.equal((await door['lol:shots:make']('p1', '01-a', 'comfyq', card(CHART, { prompt: 'V' }, { table: { key: 'table', id: 'table-1' } }))).code, 'E_NOTABLE', 'a build without tables'); assert.equal(l.booked().length, 0);
  }));

  test('shots, cards: what a form sends is taken by ComfyQ\'s own rules, for the three cards, as the film gives them and as a person corrects them', async () => {
    const { READY, refused } = require(path.join(HERE, '..', '..', 'comfyq-standin.cjs')); const { formOf, valuesOf, toSend } = await import('../../../renderer/chat/projects/film-cards.mjs'); const { cardWish } = require(path.join(BUILD, 'shotJobs.js'));
    for (const [w, h, seconds] of [[1920, 1080, 0.5], [1080, 1920, 3.3], [1080, 1080, 60]]) for (const g of Object.values(READY.guides)) {
      const form = formOf(g); const gives = { width: w, height: h, seconds, colours: { ground: '#101820', ink: '#fff4e0', accent: '#ff6a4d' }, face: 'JetBrains Mono' }; const fields = Object.fromEntries(form.fields.filter((/** @type {any} */ f) => f.prompt).map((/** @type {any} */ f) => [f.key, 'Un\nDeux'])); const files = Object.fromEntries(form.fields.filter((/** @type {any} */ f) => f.type === 'picture').map((/** @type {any} */ f) => [f.key, 'refs/a.png']));
      const out = toSend(form, valuesOf(form, { fields, files, table: 'table-1' }, gives)); assert.deepEqual([out.missing, out.long], [[], []]); assert.ok(cardWish({ id: g.card.split('@')[0], settings: out.settings, files: out.files, ...(out.table ? { table: out.table } : {}) }), g.title); assert.equal(refused(g, { name: 'LlmOnLan', settings: { ...out.settings, ...(out.table ? { [out.table.key]: ROWS } : {}) }, files: out.files }), '', g.title);
    }
  });
};
