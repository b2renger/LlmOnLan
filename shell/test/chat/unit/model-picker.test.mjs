// @ts-check
// ui/model-picker.mjs: the model a person picks stays on screen. The farm is seen again every four seconds, and the picker then
// reads the chat's record: a pick made during that read was put back to the one before, and the next message and a film's look
// went to that one (GitHub's Mac, 2 runs of k51-b in about 80; 2027-01-01).
import assert from 'node:assert/strict';
import { createModelPicker } from '../../../renderer/chat/ui/model-picker.mjs';
import { EV } from '../../../renderer/chat/core/events.mjs';

const settle = async () => { for (let i = 0; i < 20; i += 1) await Promise.resolve(); };

/** A picker over a store that waits for `go()` while `hold` is true, then answers in the order it was asked, as IndexedDB does: a read gives what the store held at that time. */
function bench() {
  /** @type {Record<string, any>} */ const threads = { one: { id: 'one', model: null, modelSource: null }, two: { id: 'two', model: null, modelSource: null } };
  /** @type {Map<string, Function[]>} */ const on = new Map();
  /** @type {Function[]} */ let waits = [];
  const it = {
    hold: false,
    async go() { const w = waits; waits = []; for (const f of w) { f(); await settle(); } },
    emit: (/** @type {string} */ k, /** @type {any} */ p) => { for (const f of on.get(k) || []) f(p); },
    threads,
  };
  /** @type {any} */ const select = { value: '', options: [], replaceChildren(/** @type {any[]} */ ...o) { this.options = o; }, addEventListener() {}, dispatchEvent() { return true; } };
  /** @type {any} */ const app = {
    state: { threadId: 'one' },
    bus: { on: (/** @type {string} */ k, /** @type {Function} */ f) => { on.set(k, [...(on.get(k) || []), f]); } },
    farm: { get: () => ({ baseUrl: 'http://farm/v1', apiKey: '', defaultModel: 'assistant' }), fetchModels: async () => ({ state: 'ok', ids: ['assistant', 'first', 'second'] }) },
    repo: {
      getThread: (/** @type {string} */ id) => { const row = { ...threads[id] }; return it.hold ? new Promise((done) => { waits.push(() => done(row)); }) : Promise.resolve(row); },
      updateThread: (/** @type {string} */ id, /** @type {any} */ p) => (it.hold ? new Promise((done) => { waits.push(() => done(Object.assign(threads[id], p))); }) : Promise.resolve(Object.assign(threads[id], p))),
    },
  };
  const was = /** @type {any} */ (globalThis).Option; /** @type {any} */ (globalThis).Option = class { constructor(/** @type {string} */ a, /** @type {string} */ v) { this.value = v; } };
  return { ...it, it, app, select, picker: createModelPicker(app, select), end: () => { /** @type {any} */ (globalThis).Option = was; } };
}

export default (/** @type {any} */ test) => {
  test('model-picker: a model picked while the farm is seen again stays on screen, the second time too', async () => {
    const b = bench();
    try {
      await b.picker.refresh(); assert.equal(b.picker.value(), 'assistant', 'a new chat starts on the farm\'s own');
      for (const pick of ['first', 'second', 'first']) {
        b.it.hold = true; b.emit(EV.FARM_CHANGE, {}); await settle();      // the record is being read…
        b.picker.set(pick, { byUser: true }); await settle();              // …and the person picks
        b.it.hold = false; await b.it.go();
        assert.equal(b.picker.value(), pick, `picked ${pick}, and not put back to the one before`);
        assert.equal(b.threads.one.model, pick, 'and the chat keeps it');
        b.emit(EV.FARM_CHANGE, {}); await settle(); assert.equal(b.picker.value(), pick);
      }
    } finally { b.end(); }
  });

  test('model-picker: it says the pick of the chat that is open, before the record does, and never another chat\'s', async () => {
    const b = bench();
    try {
      await b.picker.refresh(); assert.equal(b.picker.picked(), null, 'the farm\'s own is no pick');
      b.it.hold = true; b.picker.set('first', { byUser: true }); await settle();
      assert.deepEqual([b.picker.picked(), b.threads.one.model], ['first', null], 'the record is not written yet');
      b.app.state.threadId = 'two'; assert.equal(b.picker.picked(), null, 'another chat is open');
      b.it.hold = false; await b.it.go();
    } finally { b.end(); }
  });

  test('model-picker: each chat keeps its own pick, and another chat does not take it', async () => {
    const b = bench();
    try {
      await b.picker.refresh(); b.picker.set('second', { byUser: true }); await settle();
      b.app.state.threadId = 'two'; b.emit(EV.THREAD_SELECTED, { threadId: 'two' }); await settle();
      assert.equal(b.picker.value(), 'assistant');
      b.app.state.threadId = 'one'; b.emit(EV.THREAD_SELECTED, { threadId: 'one' }); await settle();
      assert.equal(b.picker.value(), 'second');
      b.app.state.threadId = null; b.emit(EV.THREAD_SELECTED, { threadId: null }); await settle(); b.picker.set('first', { byUser: true });
      b.app.state.threadId = 'two'; b.emit(EV.THREAD_SELECTED, { threadId: 'two', created: true }); await settle();
      assert.deepEqual([b.picker.value(), b.threads.two.model, b.threads.one.model], ['first', 'first', 'second'], 'a pick made before the chat exists is its first');
    } finally { b.end(); }
  });
};
