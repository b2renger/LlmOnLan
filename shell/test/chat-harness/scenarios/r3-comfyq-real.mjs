// @ts-check
// COMFYQ_PLAN, on REAL ComfyQ machines (the owner, 2026-12-21 16:29: "yes" to one test job on AN-A6000, its 39-second
// picture model, a prompt that says it is a test). The client's Generate against a scratch farm with ComfyQ on, which
// hears the network's machines: the list, a model's guide, and (only when asked) ONE booking with its place in the queue
// and its result.
//
// Run only with `node test/chat-harness/run.js --real-farm --only r3-comfyq-real` and a scratch farm on slot 0's ports
// with `comfyq.enabled` (the skill lol-scratch-farm). READING ONLY by default: the list and a guide, nothing booked.
// A job on another person's machine needs the owner's yes for that run: then set LOL_COMFYQ_BOOK=<machine>/<model id>
// (e.g. AN-A6000/image_flux3_klein_t2i): exactly one job, no priority (ComfyQ's next free slot), never cancelled here.

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const BOOK = process.env.LOL_COMFYQ_BOOK || '';
const [BOOK_MACHINE, BOOK_MODEL] = BOOK.split('/');
const TEST_PROMPT = 'TEST from LlmOnLan (a session checking its Generate button; please ignore): a small red cube on a white table, soft daylight';

/** Send in the chat on screen (h.submit opens a new chat each time; Generate remembers its list per chat). */
const send = (/** @type {any} */ h, /** @type {string} */ text) => h.eval((/** @type {string} */ v) => {
  const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input'));
  const form = /** @type {HTMLFormElement} */ (document.getElementById('chat-form'));
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
  if (setter && setter.set) setter.set.call(input, v); else input.value = v;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  form.requestSubmit();
  return true;
}, text);

const rows = (/** @type {any} */ h) => h.eval(() => document.querySelectorAll('#lolchat .chat-msg.assistant').length);

/** The n-th reply's text (1-based; 0 = the last). */
const replyText = (/** @type {any} */ h, n = 0) => h.eval((/** @type {number} */ k) => {
  const all = Array.prototype.slice.call(document.querySelectorAll('#lolchat .chat-msg.assistant'));
  const row = k > 0 ? all[k - 1] : all[all.length - 1];
  const body = row && row.querySelector('.chat-body');
  return body ? body.textContent || '' : `(no reply ${k}; ${all.length} in all)`;
}, n);

async function replyWith(/** @type {any} */ h, /** @type {RegExp} */ want, n = 0, timeout = 20000) {
  const deadline = Date.now() + timeout;
  let text = '';
  while (Date.now() < deadline) {
    text = await replyText(h, n);
    if (want.test(text)) return text;
    await h.sleep(500);
  }
  throw new Error(`no reply matching ${want} within ${timeout} ms; reply ${n || 'last'} says: ${text.slice(0, 300)}`);
}

export default [
  {
    name: 'r3-comfyq-real-list-guide-and-one-booking-when-asked',
    needsFarm: 'real',
    timeoutMs: 20 * 60000,   // a booked job waits for the jobs ahead of it on that machine
    allowConsoleErrors: FARM_ERRORS,
    // The real-farm set runs every 'real' scenario: a farm without ComfyQ, or whose machines are off, skips this one.
    skipIf: (/** @type {any} */ snap) => (snap.comfyq && snap.comfyq.machines > 0 ? null : 'no ComfyQ machine heard by this farm (comfyq.enabled, the machines on)'),
    async run(/** @type {any} */ h) {
      const farm = await (await fetch(`http://127.0.0.1:${h.ports.self}/lol/self`)).json();
      h.assert(farm.comfyq && farm.comfyq.machines > 0, `the farm hears ComfyQ machines (comfyq.enabled, the same network): ${JSON.stringify(farm.comfyq)}`);
      await h.fresh();
      await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
      await h.waitFor(() => (document.querySelector('#lolchat .chat-comfyq') ? true : null), { timeout: 20000 });
      await h.click('#lolchat .chat-comfyq');

      // The list: the models served now, numbered, each with its machine.
      await h.submit('make me a picture');
      await replyWith(h, /to choose from/, 0, 30000);
      const items = await h.eval(() => {
        const all = document.querySelectorAll('#lolchat .chat-msg.assistant');
        const body = all[all.length - 1].querySelector('.chat-body');
        return body ? Array.from(body.querySelectorAll('ol li')).map((li) => li.textContent || '') : [];
      });
      h.note(`the list: ${items.length} models: ${items.map((t, i) => `${i + 1}. ${t.slice(0, 90)}`).join(' | ')}`);
      h.assert(items.length === farm.comfyq.models, `every model the farm lists is offered (${items.length} of ${farm.comfyq.models})`);

      // A model's guide: the one to book when asked (found by its title, from the farm's own list), else the first.
      let pick = 0;
      if (BOOK) {
        const list = await (await fetch(`http://127.0.0.1:${h.ports.self}/lol/comfyq`)).json();
        const m = (list.machines || []).find((/** @type {any} */ x) => x.name === BOOK_MACHINE);
        const model = m && (m.models || []).find((/** @type {any} */ x) => x.id === BOOK_MODEL);
        h.assert(model, `${BOOK} is served now: ${JSON.stringify((list.machines || []).map((/** @type {any} */ x) => [x.name, (x.models || []).map((/** @type {any} */ y) => y.id)]))}`);
        pick = items.findIndex((t) => t.includes(model.title) && t.includes(BOOK_MACHINE));
        h.assert(pick >= 0, `"${model.title}" on ${BOOK_MACHINE} is in the client's list`);
      }
      const machine = BOOK_MACHINE || ((items[0].match(/\bon ([A-Za-z0-9._-]+)/) || [])[1] || '');
      await send(h, String(pick + 1));
      const guide = await replyWith(h, /next message books a real job/, 0, 30000);
      h.note(`the guide (${guide.length} characters): ${guide.slice(0, 400)}`);
      h.assert(!machine || guide.includes(machine), `the guide names the machine ${machine}`);

      if (!BOOK) { h.note('reading only: nothing booked (LOL_COMFYQ_BOOK not set)'); return; }

      // ONE job, with the owner's yes: booked with no priority, its place said, then its result in the chat.
      await send(h, TEST_PROMPT);
      const booked = await replyWith(h, /booked/, 0, 60000);
      const at = await rows(h);
      h.note(`booked: ${booked.slice(0, 300)}`);
      // Its place (strings/comfyq.en.mjs `waiting`, `waitingSoon`, `running`): with nothing ahead it says "next in line"
      // (the first real run, 2026-12-21 17:20, failed here on a pattern that knew only "N job(s) ahead").
      h.assert(/Waiting: \d+ job\(s\) ahead|Waiting: next in line|Running/.test(booked), `the reply says where the job stands in the queue: ${booked.slice(0, 200)}`);
      const done = await replyWith(h, /Done in about|[Ff]ailed|[Cc]ancelled/, at, 18 * 60000);
      h.note(`the job: ${done.slice(0, 300)}`);
      h.assert(/Done in about/.test(done), 'the job finished');
      const img = await h.waitFor((/** @type {number} */ k) => {
        const row = document.querySelectorAll('#lolchat .chat-msg.assistant')[k - 1];
        const i = row && row.querySelector('img');
        return i && /^data:image\//.test(i.getAttribute('src') || '') ? (i.getAttribute('src') || '').length : null;
      }, { timeout: 60000, args: [at] });
      h.note(`the result shown in the chat: a picture of ${Math.round(img * 3 / 4 / 1024)} KB`);
      await h.click('#lolchat .chat-comfyq');
    },
  },
];
