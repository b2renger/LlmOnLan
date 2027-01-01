// @ts-check
// VIBE_CONTEXT_PLAN: the memory of LOL Vibe's coding agent. The pure halves (main's figures, the ring, why a button is grey, the records of a turn),
// then the runner over the mock dsh, which loads our real plugin (agentMemory.ts MEMORY_JS), then the same plugin in the real dsh, in front of a
// scripted model. What a person sees of it: the harness's k65.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { applyRecord, emptyTurn } from '../../../renderer/chat/projects/agent.mjs';
import { ringOf, whyNot } from '../../../renderer/chat/ui/agent-memory.mjs';

const require = createRequire(import.meta.url);
const SHELL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const NODE = process.env.LOL_TEST_NODE || process.execPath;
const DSH = process.env.LOL_DSH_DIR || path.join(SHELL, 'dsh', 'build', 'dsh-runtime');
const PID = 'demo-abcd1234';
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

export default (/** @type {any} */ test) => {
  /** @type {any} */ const M = require(path.join(SHELL, 'build', 'main', 'agentMemory.js'));
  /** @type {any} */ const S = require(path.join(SHELL, 'build', 'main', 'studio.js'));

  test('agent-memory: where dsh compacts by itself, for the windows of a real farm; never on one too small', () => {
    // dsh-compaction-basic resolveCompactSpec: min(0.8 W, W - reply - headroom), which must stay above what it keeps (0.16 of W - reply).
    assert.equal(M.compactsAt(65536, S.agentMaxTokens(32768, 65536, false)), 28672);
    assert.equal(M.compactsAt(32768, S.agentMaxTokens(8192, 32768, false)), 20480);
    assert.equal(M.compactsAt(262144, S.agentMaxTokens(32768, 262144, false)), 209715);
    assert.equal(M.compactsAt(8192, 8192), null);
    assert.equal(M.compactsAt(4096, 512), null);
  });

  test('agent-memory: the total is the farm\'s, the three parts are brought to it, and an estimate says so', () => {
    assert.deepEqual(M.readMemory({ used: 20000, exact: true, rules: 4000, talk: 4000, read: 2000 }, 65536, 28672),
      { used: 20000, exact: true, window: 65536, compactAt: 28672, rules: 8000, talk: 8000, read: 4000 });
    assert.deepEqual(M.readMemory({ used: 'x', rules: null }, 32768, null), { used: 0, exact: false, window: 32768, compactAt: null, rules: 0, talk: 0, read: 0 });
    assert.equal(M.readCompacted({ before: 9, after: 3, summary: 'x'.repeat(50000) }).summary.length, 40000);
  });

  test('agent-memory: one code of dsh, four different things to say', () => {
    assert.match(M.notCompacted('summary', 'summary …: summary is not smaller than the shadowed content (9 >= 8)'), /nothing more to gain/);
    assert.match(M.notCompacted('summary', 'summary …: RATE_LIMIT 429: All 2 seats on this server are in use.'), /Every seat/);
    assert.match(M.notCompacted('summary', 'summary …: MAX_TOKENS summarization truncated at the token cap'), /too long a summary/);
    assert.match(M.notCompacted('summary', 'summary …: TRANSPORT fetch failed'), /farm did not write.*fetch failed/);
    assert.match(M.notCompacted('stopped', ''), /Stopped/);
    assert.match(M.notCompacted('none', ''), /nothing to compact/);
  });

  test('agent-memory: the ring is quiet, then amber near the point where it compacts, not near the end of the window', () => {
    const at = (/** @type {number} */ used, exact = true) => ringOf({ used, exact, window: 65536, compactAt: 28672, rules: 0, talk: 0, read: 0 }, false);
    assert.equal(at(9000).near, false); assert.match(at(9000).title, /: 9k of 65\.5k tokens/);
    assert.match(at(9000, false).title, /about 9k/, 'an estimate is never shown as a count');
    assert.equal(at(26000).near, true); assert.match(at(26000).title, /soon compact itself/);
    assert.equal(at(90000).share, 1);
    assert.deepEqual([ringOf(null, false).share, /holds nothing/.test(ringOf(null, false).title), ringOf(null, true).working], [0, true, true]);
  });

  test('agent-memory: Compact now says why it cannot', () => {
    const s = { project: true, compacting: false, busy: false, now: {} };
    assert.equal(whyNot(s), '');
    assert.match(whyNot({ ...s, busy: true }), /Not while the agent works/);
    assert.match(whyNot({ ...s, busy: true, compacting: true }), /compacting its memory now/);
    assert.match(whyNot({ ...s, now: null }), /nothing to compact/);
    assert.match(whyNot({ ...s, project: false }), /tied to a project/);
  });

  test('agent-memory: a compaction during a reply is a record of it, and a line of its steps; a failure is said once', () => {
    const s = emptyTurn();
    applyRecord(s, { kind: 'compacting' });
    assert.equal(s.current && s.current.name, 'compact');
    applyRecord(s, { kind: 'compacted', before: 28700, after: 9000, summary: 'S', trimmed: false });
    assert.equal(s.current, null);
    assert.deepEqual(s.compacted.map(({ id: _i, ...c }) => c), [{ by: 'itself', before: 28700, after: 9000, trimmed: false, summary: 'S' }]);
    assert.match(s.reasoning, /was compacted/);
    applyRecord(s, { kind: 'compacted', why: 'x' }); applyRecord(s, { kind: 'compacted', why: 'x' });
    assert.equal(s.compacted.length, 1);
    assert.equal(s.reasoning.split('could not be compacted').length, 2);
  });

  /** @param {any} [o] */
  function rig(o = {}) {
    const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-memory-'));
    const dir = path.join(data, 'projects', PID);
    fs.mkdirSync(dir, { recursive: true });
    /** @type {any[]} */ const got = [];
    const farm = 'farm' in o ? o.farm : { endpoint: 'http://127.0.0.1:9/v1', key: null, ctxPerSlot: 32768 };
    const now = { farm };
    const studio = S.createStudio({ dataDir: () => data, projectsRoot: () => path.join(data, 'projects'), farm: () => now.farm, runtime: () => o.runtime || { node: NODE, bin: path.join(SHELL, 'test', 'mock-dsh.mjs') }, emit: (/** @type {any} */ m) => got.push({ ...m, at: Date.now() }), roundWaitMs: o.roundWaitMs });
    let n = 0;
    const say = async (/** @type {string} */ text, threadId = 'th', more = {}) => {
      const turnId = `t${++n}`;
      const r = await studio.prompt({ projectId: PID, threadId, model: 'm', text, turnId, ...more });
      assert.equal(r.ok, true, JSON.stringify(r));
      for (let i = 0; i < 1500 && !got.some((m) => m.turnId === turnId && m.done); i++) await sleep(20);
      await sleep(50);   // the figures come by another way than the end of the turn
      return { fresh: r.fresh, recs: got.filter((m) => m.turnId === turnId && m.rec).map((m) => m.rec) };
    };
    const memory = () => got.filter((m) => m.memory).map((m) => m.memory).pop();
    /** "Compact now", as the page asks it: with what the chat's next message would be sent with. */
    const compact = (more = {}) => studio.compact({ projectId: PID, threadId: 'th', model: 'm', ...more });
    return { studio, got, say, compact, memory, dir, now, over: async () => { await studio.dispose(); fs.rmSync(data, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } };
  }

  test('agent-memory: the runner. Nothing to compact, a gauge after each step, by hand, twice, during a reply, stopped, the farm gone, and forgotten at Stop', async () => {
    const r = rig();
    try {
      assert.equal((await r.compact()).code, 'E_IDLE', 'a chat the agent holds nothing of');
      await r.say('write a.txt: one fill 9000');
      const full = r.memory();
      assert.equal(full.threadId, 'th');
      assert.ok(full.now.used > 13000 && full.now.used < 14000, JSON.stringify(full.now));
      assert.equal(full.now.compactAt, 20480);
      const c = await r.compact();
      assert.equal(c.ok, true, JSON.stringify(c));
      assert.deepEqual([c.before, c.after < 5000, /teal and sand/.test(c.summary), c.trimmed], [full.now.used, true, true, false]);
      assert.deepEqual([r.memory().now.used, r.memory().now.exact], [c.after, false], 'the gauge follows, and says about: dsh estimates what is left');
      assert.match((await r.compact()).message, /nothing more to gain/);
      assert.equal((await r.say('and now?')).fresh, false, 'the same session goes on');

      const during = r.studio.prompt({ projectId: PID, threadId: 'th', model: 'm', text: 'steps 4', turnId: 'busy' });
      await during; await sleep(100);
      assert.equal((await r.compact()).code, 'E_BUSY');
      for (let i = 0; i < 500 && !r.got.some((m) => m.turnId === 'busy' && m.done); i++) await sleep(20);

      const stopped = r.compact(); await sleep(200);
      assert.equal((await r.compact()).code, 'E_BUSY', 'one at a time');
      assert.equal((await r.studio.prompt({ projectId: PID, threadId: 'th', model: 'm', text: 'x' })).code, 'E_BUSY');
      r.studio.compactStop();
      assert.match((await stopped).message, /^Stopped/);
      assert.equal((await r.say('still there?')).fresh, false, 'Stop of a compaction is not a Stop of the agent');

      await r.say('then no farm');
      assert.match((await r.compact()).message, /farm did not write the summary.*fetch failed/);
      r.now.farm = null;
      assert.equal((await r.compact()).code, 'E_FARM');
      await r.studio.stop();
      assert.deepEqual(r.memory(), { threadId: null, now: null });
    } finally { await r.over(); }
  }, { timeoutMs: 60000 });

  test('agent-memory: Compact now is refused when the next message would start the agent again (the farm, the model, a switch): it would sum up for nothing, on the farm the person left', async () => {
    const r = rig();
    try {
      await r.say('write a.txt: one fill 9000');
      const full = r.memory();
      const first = r.now.farm;
      const again = async (/** @type {string} */ what, more = {}) => { const c = await r.compact(more); assert.deepEqual([c.ok, c.code, /starts it again/.test(c.message || '')], [false, 'E_IDLE', true], `${what}: ${JSON.stringify(c)}`); };
      for (const farm of [{ ...first, endpoint: 'http://127.0.0.1:9/another/v1' }, { ...first, key: 'k' }, { ...first, ctxPerSlot: 65536 }]) { r.now.farm = farm; await again(JSON.stringify(farm)); }
      r.now.farm = first;
      for (const more of [{ model: 'another' }, { goal: true }, { vision: true }, { projectId: 'other-1234abcd' }]) await again(JSON.stringify(more), more);
      assert.deepEqual(r.memory(), full, 'nothing was asked of the agent, and it still holds the chat');
      assert.equal((await r.compact()).ok, true, 'all as before: it compacts');
      assert.equal((await r.say('and now?')).fresh, false);
      r.now.farm = { ...first, endpoint: 'http://127.0.0.1:9/another/v1' };
      assert.equal((await r.say('on the other farm')).fresh, true, 'what it was refused for');
    } finally { await r.over(); }
  }, { timeoutMs: 60000 });

  test('agent-memory: the page. Compact now, the check of the page and a pin each add their own to the reply; the live line is the compaction\'s to its end; a scheduled message waits', () => {
    const page = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'fixtures', 'memory', 'page.mjs');
    const o = JSON.parse(execFileSync(NODE, [page], { encoding: 'utf8', timeout: 20000 }));
    const all = { errors: true, compacted: 1, pinned: false };
    assert.deepEqual(o.errorsThenCompact, all, 'the errors were under the reply when Compact now was pressed');
    assert.deepEqual(o.thenPin, { ...all, pinned: true }, 'pinned from the row as it was drawn before both');
    assert.deepEqual(o.checkEndsDuring, all); assert.deepEqual(o.compactThenErrors, all);
    assert.deepEqual([o.lineDuring, o.lineAfter], ['compacting', null]);
    for (const k of ['projectId', 'threadId', 'model', 'maxTokens', 'goal', 'computer', 'run', 'commands', 'vision']) assert.equal(o.needs[k] || false, o.sent[k] || false, `${k}: Compact now and the message say the same`);
    assert.deepEqual([o.needs.model, o.needs.maxTokens, o.needs.run, o.needs.vision], ['a', 32768, true, true]);
    assert.deepEqual(o.scheduled, { runs: 0, skipped: 1, messages: 2, toasts: [] }, 'a scheduled message is skipped, not left in the chat with no answer');
  }, { timeoutMs: 30000 });

  test('agent-memory: dsh compacts by itself during a reply, or only shortens what it read: the reply is told, with the figures', async () => {
    const r = rig();
    try {
      await r.say('hello fill 15000');
      const recs = (await r.say('gets full told late 300')).recs.filter((x) => /^compact/.test(x.kind));   // the plugin's channel and dsh's stdout promise no order between them: a step may be read in the middle (GitHub's Mac, 2027-01-01)
      assert.deepEqual(recs.map((x) => x.kind), ['compacting', 'compacted']);
      const c = recs[1];
      assert.ok(c.before > 19000 && c.after < 5000 && /teal and sand/.test(c.summary), JSON.stringify(c));
      const t = (await r.say('gets trimmed told late 0')).recs.filter((x) => x.kind === 'compacted');
      assert.equal(t.length, 1);
      assert.deepEqual([t[0].trimmed, t[0].before - t[0].after, t[0].summary], [true, 7500, '']);
    } finally { await r.over(); }
  }, { timeoutMs: 30000 });

  // k65, red about once in 40 runs (2027-01-01): what became of a compaction comes by the plugin's channel, the end of the turn by dsh's stdout.
  /** @param {any} r @param {string} text */
  const ends = async (r, text, more = {}) => {
    const from = r.got.length;
    await r.say(text, 'th', more);
    const its = r.got.slice(from).filter((/** @type {any} */ m) => m.turnId);
    const at = its.findIndex((/** @type {any} */ m) => m.done), last = its.filter((/** @type {any} */ m) => m.rec && m.rec.kind === 'end').pop();
    return { compact: its.slice(0, at).map((/** @type {any} */ m) => m.rec && m.rec.kind).filter((/** @type {any} */ k) => /^compact/.test(k)), after: its.slice(at + 1).filter((/** @type {any} */ m) => m.rec).length, reason: its[at].done.reason, ms: its[at].at - last.at };
  };
  const BOTH = ['compacting', 'compacted'];

  test('agent-memory: what became of a compaction is told before the reply ends, however late the plugin\'s channel is read; a goal goes on meanwhile', async () => {
    const r = rig({ roundWaitMs: 1000 });
    try {
      for (const ms of [300, 1500]) {   // the end is read before the second of the two, then before both (the compaction takes 1 s)
        const e = await ends(r, `fill 15000 gets full told late ${ms}`);
        assert.deepEqual([e.compact, e.after, e.reason], [BOTH, 0, 'completed'], `${ms} ms late`);
      }
      const g = await ends(r, 'rounds 2 gets full told late 1500', { goal: true });
      assert.deepEqual([g.compact, g.after, g.reason], [BOTH, 0, 'completed'], 'a goal');
      // Only shortened, two results at once: dsh says each on its stdout, the plugin one word for both, 1.5 s late.
      const t = await ends(r, 'gets trimmed told late 1500');
      assert.deepEqual([t.compact, t.after, t.reason], [['compacted'], 0, 'completed'], 'only shortened');
      // Shortened, then summed up at once: one word for the three, and nothing is waited for after it, whichever of the two roads is read first.
      for (const ms of [0, 300]) {
        const b = await ends(r, `gets trimmed then summed told late ${ms}`);
        assert.deepEqual([b.compact, b.after, b.reason], [BOTH, 0, 'completed'], `shortened and summed up, ${ms} ms late`);
        assert.ok(b.ms < 1500, `${b.ms} ms`);
      }
    } finally { await r.over(); }
  }, { timeoutMs: 40000 });

  test('agent-memory: never told, the reply ends by itself after two seconds, with a goal too; and at once when the agent dies meanwhile', async () => {
    const r = rig({ roundWaitMs: 300 });
    try {
      const e = await ends(r, 'gets full never told');
      assert.deepEqual([e.compact, e.reason], [[], 'completed']);
      assert.ok(e.ms > 1800 && e.ms < 5000, `${e.ms} ms`);
      const t = await ends(r, 'gets trimmed never told');
      assert.deepEqual([t.compact, t.reason], [[], 'completed']);
      assert.ok(t.ms > 1800 && t.ms < 5000, `only shortened: ${t.ms} ms`);
      const g = await ends(r, 'goal-stall gets full never told', { goal: true });
      assert.deepEqual([g.compact, g.reason], [[], 'stalled']);
      assert.ok(g.ms > 2100 && g.ms < 6000, `${g.ms} ms`);
      const d = await ends(r, 'gets full never told then dies');
      assert.equal(d.reason, 'completed', 'it had answered');
      assert.ok(d.ms < 1500, `${d.ms} ms`);
    } finally { await r.over(); }
  }, { timeoutMs: 40000 });

  test('agent-memory: Stop during a compaction, and while its outcome is waited for, ends the reply at once', async () => {
    for (const kind of ['compacting', 'end']) {
      const r = rig();
      try {
        await r.studio.prompt({ projectId: PID, threadId: 'th', model: 'm', text: `gets full${kind === 'end' ? ' never told' : ''}`, turnId: 's' });
        for (let i = 0; i < 1000 && !r.got.some((m) => m.rec && m.rec.kind === kind); i++) await sleep(5);
        const at = Date.now();
        await sleep(50); await r.studio.stop();
        for (let i = 0; i < 500 && !r.got.some((m) => m.done); i++) await sleep(10);
        const done = r.got.filter((m) => m.done);
        assert.deepEqual(done.map((m) => m.done.reason), ['stopped'], kind);
        assert.ok(done[0].at - at < 1500, `${kind}: ${done[0].at - at} ms`);
      } finally { await r.over(); }
    }
  }, { timeoutMs: 40000 });

  test('agent-memory: the REAL dsh loads the plugin: its meter reads the farm\'s count, it compacts by hand and by itself, and the next request goes on from the summary (when the runtime is built)', async () => {
    const node = path.join(DSH, 'node', process.platform === 'win32' ? 'node.exe' : path.join('bin', 'node'));
    const bin = path.join(DSH, 'node_modules', '@deepseek-ai', 'dsh', 'lib', 'bin.js');
    if (!fs.existsSync(node) || !fs.existsSync(bin)) { console.log('     (no dsh runtime in shell/dsh/build: skipped)'); return; }
    /** @type {any[][]} */ const asked = [];
    let farm = true;
    const long = 'The lighthouse stands on the rock and its lamp turns. '.repeat(700);   // about 9,300 tokens by dsh's four characters
    const server = http.createServer((req, res) => {
      let raw = '';
      req.on('data', (d) => { raw += d; });
      req.on('end', () => {
        const body = JSON.parse(raw);
        const messages = body.messages; asked.push(messages);
        if (!farm) { res.writeHead(500); res.end('{"error":{"message":"no engine"}}'); return; }
        const last = JSON.stringify(messages.slice(messages.map((m) => m.role).lastIndexOf('assistant') + 1));   // dsh adds a word of its own after the person's
        const content = /acting as a compaction engine/.test(JSON.stringify(messages[messages.length - 1])) ? '## Primary Request and Intent\n- the colours are teal and sand' : /tell a long story/.test(last) ? long : 'Yes.';
        const tokens = Math.ceil(raw.length / 4), out = Math.ceil(content.length / 4);
        // It reads three long files, then answers: what it read fills its memory, and dsh shortens it.
        const calls = /read the long files/.test(last) && messages[messages.length - 1].role !== 'tool' ? [1, 2, 3].map((n) => ({ index: n - 1, id: `r${n}`, type: 'function', function: { name: 'read', arguments: JSON.stringify({ file_path: path.join(r.dir, `long-${n}.txt`) }) } })) : null;
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        for (const [d, end] of [[calls ? { role: 'assistant', content: null, tool_calls: calls } : { role: 'assistant', content }, null], [{}, calls ? 'tool_calls' : 'stop']]) res.write(`data: ${JSON.stringify({ id: 'c', object: 'chat.completion.chunk', model: 'm', choices: [{ index: 0, delta: d, finish_reason: end }], ...(end ? { usage: { prompt_tokens: tokens, completion_tokens: out, total_tokens: tokens + out } } : {}) })}\n\n`);
        res.end('data: [DONE]\n\n');
      });
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', () => r(null)));
    const r = rig({ runtime: { node, bin }, farm: { endpoint: `http://127.0.0.1:${/** @type {any} */ (server.address()).port}/v1`, key: null, ctxPerSlot: 32768 } });
    try {
      await r.say('Hello');
      const hello = r.memory().now;
      assert.ok(hello.talk < 100 && hello.rules > 1000, `dsh's own messages are not the chat: ${JSON.stringify(hello)}`);
      await r.say('Our colours are teal and sand. tell a long story');
      const first = r.memory().now;
      assert.equal(first.exact, true, JSON.stringify(first));
      assert.ok(first.rules > 0 && first.talk > 8000, JSON.stringify(first));
      const { fresh } = await r.say('go on');
      assert.equal(fresh, false);
      const before = r.memory().now;
      const c = await r.compact();
      assert.equal(c.ok, true, JSON.stringify(c));
      console.log(`     by hand: ${c.before} → ${c.after} (window ${before.window}, by itself at ${before.compactAt})`);
      assert.equal(c.before, before.used);
      assert.ok(c.before - c.after > 8000, JSON.stringify(c));
      assert.match(c.summary, /teal and sand/);
      assert.match((await r.compact()).message, /nothing more to gain|nothing to compact/);

      const after = await r.say('what colours?');
      assert.equal(after.fresh, false);
      const sent = JSON.stringify(asked[asked.length - 1]);
      assert.ok(/compacted-summary/.test(sent) && /teal and sand/.test(sent) && !/The lighthouse stands/.test(sent), 'the model is given the summary, not the story');

      /** @type {any} */ let auto = null;
      for (let i = 0; i < 4 && !auto; i++) auto = (await r.say('tell a long story again')).recs.find((x) => x.kind === 'compacted');
      assert.ok(auto && auto.before >= before.compactAt && auto.after < before.compactAt && /teal and sand/.test(auto.summary), JSON.stringify(auto));
      console.log(`     by itself: ${auto.before} → ${auto.after}`);

      for (const n of [1, 2, 3]) fs.writeFileSync(path.join(r.dir, `long-${n}.txt`), `${n} a line of a long file, with its words\n`.repeat(700));
      const from = r.got.length, trimmed = (await r.say('read the long files')).recs.filter((x) => x.kind === 'compacted' && x.trimmed);
      assert.equal(trimmed.length, 1, 'three results shortened, one line'); assert.ok(trimmed[0].before - trimmed[0].after > 10000, JSON.stringify(trimmed));
      const its = r.got.slice(from), held = its.find((m) => m.done).at - its.filter((m) => m.rec && m.rec.kind === 'end').pop().at;
      assert.ok(held < 1500, `dsh says each of the three, and our one word answers for all: nothing is waited for (${held} ms)`);
      console.log(`     only shortened: ${trimmed[0].before} → ${trimmed[0].after}, the end held ${held} ms`);
    } finally { farm = false; await r.over(); server.close(); }
  }, { timeoutMs: 120000 });
};
