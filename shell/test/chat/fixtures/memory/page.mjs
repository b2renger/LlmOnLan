// The page of a project chat, in a process of its own (the door to main is made once for a page): the real store, governor, controller, coding agent and
// its memory (app/context.mjs), over a preload that a few lines stand in for. agent-memory.test.mjs reads the one line it prints.
const R = new URL('../../../../renderer/chat/', import.meta.url).href;
const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
/** @type {any} */ let emit;
/** @type {() => void} */ let compactIsDone = () => {};
/** @type {any[]} */ const asked = [];
/** @type {any} */ let sent = null;
const studio = {
  onEvent: (/** @type {any} */ fn) => { emit = fn; },
  prompt: async (/** @type {any} */ o) => {
    sent = o;
    setTimeout(() => {
      emit({ turnId: o.turnId, rec: { kind: 'step', text: 'Done.', stopReason: 'stop' } });
      emit({ memory: { threadId: o.threadId, now: { used: 20000, exact: true, window: 65536, compactAt: 28672, rules: 5000, talk: 10000, read: 5000 } } });
      emit({ turnId: o.turnId, done: { reason: 'completed' } });
    }, 5);
    return { ok: true, fresh: true };
  },
  stop: async () => ({ ok: true }), status: async () => ({ ok: true }), serve: async () => ({ ok: true }), compactStop: async () => ({ ok: true }),
  compact: (/** @type {any} */ o) => { asked.push(o); return new Promise((r) => { compactIsDone = () => r({ ok: true, before: 20000, after: 6000, summary: 'S', trimmed: false }); }); },
};
/** An element that takes anything. */
const el = () => /** @type {any} */ (new Proxy({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false } }, { get: (o, k) => (k in o ? /** @type {any} */ (o)[k] : () => {}), set: (o, k, v) => { /** @type {any} */ (o)[k] = v; return true; } }));
const G = /** @type {any} */ (globalThis);
G.window = { lol: { studio }, addEventListener() {}, __lolChatTestFlags: { scheduleMinuteMs: 20 } };
G.document = { createElement: el, createElementNS: el, addEventListener() {}, querySelector: () => null };

const { createApp } = await import(`${R}core/app.mjs`);
const { SLOTS } = await import(`${R}core/registry.mjs`);
const { openRepoSync } = await import(`${R}state/repo.mjs`);
const { createMemoryBackend } = await import(`${R}state/backend-memory.mjs`);
const { createGovernor } = await import(`${R}net/governor.mjs`);
const { createController } = await import(`${R}app/controller.mjs`);
for (const s of ['core', 'net', 'composer', 'context']) await import(`${R}strings/${s}.en.mjs`);
const context = await import(`${R}app/context.mjs`);
const { setRunCode } = await import(`${R}projects/agent.mjs`);
const { setSchedule, scheduleOf, clearSchedule } = await import(`${R}projects/schedule.mjs`);

const PID = 'demo-abcd1234';
async function world() {
  const app = createApp({ root: null, els: /** @type {any} */ ({ live: { textContent: '' } }) });
  app.repo = openRepoSync({ openPersistent: () => createMemoryBackend({ kind: 'idb' }), bus: app.bus, now: app.now, newId: app.newId });
  const caps = { present: true, id: 'f', name: 'F', baseUrl: 'http://farm.test/v1', healthy: true, defaultModel: 'a', replyTokens: 32768, models: [{ id: 'a', underlying: 'brand-new:7b', default: true }], budget: { tokens: 65536 } };
  app.farm = /** @type {any} */ ({ caps, get: () => caps, headers: () => ({}), fetchModels: async () => ({ ids: ['a'], state: 'ok' }), modelInfo: () => caps.models[0], cap: () => 'yes', update() {}, setCapResolver() {} });
  app.gov = createGovernor(app);
  /** @type {any} */ let live = null;
  app.view = /** @type {any} */ ({ showPath() {}, upsert() {}, remove() {}, told() {}, commands() {}, compacted() {}, scrollToMessage() {}, setOutsideContext() {}, isStuck: () => true, rowOf: () => null, beginStream: () => ({ paint() {}, setStatus() {}, end() {} }), live: (/** @type {string} */ _id, /** @type {any} */ s) => { live = s; }, liveOf: () => live });
  app.composer = /** @type {any} */ ({ setBusy() {}, focus() {}, region: el }); app.sidebar = /** @type {any} */ ({ render() {}, highlight() {} });
  /** @type {string[]} */ const toasts = [];
  app.dialogs = /** @type {any} */ ({ toast: (/** @type {string} */ x) => toasts.push(x), popover: () => ({ close() {} }) });
  await app.repo.ready;
  app.controller = /** @type {any} */ (createController(app));
  app.registry.add(SLOTS.SIBLINGS, { id: 'tree', provide: async () => new Map() });   // as app/branching.mjs: the path is read again after a reply
  context.install(app);
  const th = app.controller.newThread(); th.studio = { projectId: PID };
  await app.repo.updateThread(th.id, { studio: th.studio });
  await app.controller.send({ text: 'make the page' });
  await sleep(20);
  app.memory.show(th.id, true);
  const reply = async () => (await app.repo.getMessages(th.id)).filter((/** @type {any} */ m) => m.role === 'assistant')[0];
  return { app, th, toasts, reply, live: () => live && live.phase, kept: async () => { const m = await reply(); return { errors: !!m.pageErrors, compacted: (m.compacted || []).length, pinned: !!m.pinned }; } };
}
const checking = (/** @type {boolean} */ on) => emit({ turnId: sent.turnId, pageChecking: on });
const found = async () => { checking(false); emit({ turnId: sent.turnId, pageCheck: { errors: ['ReferenceError: x is not defined'] } }); await sleep(10); };
const compact = (/** @type {any} */ w) => { const p = w.app.memory.compact(); return { end: async () => { compactIsDone(); await p; await sleep(10); } }; };
const pin = async (/** @type {any} */ w, /** @type {any} */ row) => { await w.app.registry.list(SLOTS.MESSAGE_ACTIONS).find((/** @type {any} */ a) => a.id === 'pin').run(row); };

/** @type {any} */ const out = {};
{ // The page's errors are under the reply; then Compact now; then a pin, from the row as it was drawn before both.
  const w = await world(); const drawn = await w.reply();
  await found(); const c = compact(w); await sleep(10); await c.end();
  out.errorsThenCompact = await w.kept();
  await pin(w, drawn);
  out.thenPin = await w.kept();
}
{ // The check of the page ends while the memory is compacted.
  const w = await world();
  checking(true); const c = compact(w); await sleep(10); await found();
  out.lineDuring = w.live(); await c.end(); out.lineAfter = w.live();
  out.checkEndsDuring = await w.kept();
}
{ // The memory is compacted before the check ends.
  const w = await world();
  checking(true); const c = compact(w); await sleep(10); await c.end(); await found();
  out.compactThenErrors = await w.kept();
}
{ // What Compact now says of the next message is what the message says. And a scheduled one, meanwhile.
  setRunCode(PID, true);
  const w = await world(); const n = asked.length;
  const same = ['projectId', 'threadId', 'model', 'maxTokens', 'goal', 'computer', 'run', 'commands', 'vision'];
  const c = compact(w); await sleep(10);
  const { text: _t, turnId: _i, ...said } = sent;
  out.needs = asked[n]; out.sent = Object.fromEntries(Object.entries(said).filter(([k]) => same.includes(k)));
  setSchedule(w.app, PID, { spec: { every: 5 }, text: 'Add the time', threadId: w.th.id });
  for (let i = 0; i < 100 && !(scheduleOf(PID).skipped + scheduleOf(PID).runs); i++) await sleep(10);
  const s = scheduleOf(PID); clearSchedule(PID);
  out.scheduled = { runs: s.runs, skipped: s.skipped, messages: (await w.app.repo.getMessages(w.th.id)).length, toasts: w.toasts };
  await c.end();
}
console.log(JSON.stringify(out));
process.exit(0);
