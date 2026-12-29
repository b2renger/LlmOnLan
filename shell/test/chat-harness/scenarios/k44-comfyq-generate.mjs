// @ts-check
// COMFYQ_PLAN steps 2 and 3 (owner, 2026-12-21: "When the user activates the tool and ask to generate, the model should
// list the models served by comfyQ. When the user chooses a model, we should answer with a small text explaining the
// basics and the prompt guides; and tell the user what it needs to provide and in which order. Then the user can attach
// files and write the prompt to start the generation." and 12:22: "we will have to inform the user about its place in
// the queue"), walked in a real window against the stand-in farm's ComfyQ (test/mock/services.js comfyqMock): the pill
// appears when the farm lists ComfyQ, a message lists the models, a number shows the guide, a picture and a prompt book
// a job, its place and progress are shown, its result is kept in the chat; "list" goes back; "cancel" cancels.
const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];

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

/** The n-th reply's text (1-based; 0 = the last), in the page. */
const replyText = (/** @type {any} */ h, n = 0) => h.eval((/** @type {number} */ k) => {
  const all = Array.prototype.slice.call(document.querySelectorAll('#lolchat .chat-msg.assistant'));
  const row = k > 0 ? all[k - 1] : all[all.length - 1];
  const body = row && row.querySelector('.chat-body');
  return body ? body.textContent || '' : `(no reply ${k}; ${all.length} in all)`;
}, n);

/** The text of the n-th reply once it holds `want`; a timeout says what it held. */
async function replyWith(/** @type {any} */ h, /** @type {RegExp} */ want, n = 0, timeout = 20000) {
  const deadline = Date.now() + timeout;
  let text = '';
  while (Date.now() < deadline) {
    text = await replyText(h, n);
    if (want.test(text)) return text;
    await h.sleep(150);
  }
  throw new Error(`no reply matching ${want} within ${timeout} ms; reply ${n || 'last'} says: ${text.slice(0, 300)}`);
}

export default [
  {
    name: 'k44-comfyq-list-guide-generate-cancel',
    needsMock: true,
    timeoutMs: 180000,
    allowConsoleErrors: FARM_ERRORS,
    async run(/** @type {any} */ h) {
      await h.fresh();
      await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
      const pill = () => h.eval(() => { const b = document.querySelector('#lolchat .chat-comfyq'); return b ? b.getAttribute('aria-pressed') : null; });
      h.eq(await pill(), null, 'no Generate pill while the farm lists no ComfyQ');

      // The farm's operator switches ComfyQ on: the pill comes with the farm's next status.
      await h.mock.state({ comfyq: { on: true } });
      await h.waitFor(() => (document.querySelector('#lolchat .chat-comfyq') ? true : null), { timeout: 15000 });
      h.eq(await pill(), 'false', 'the pill starts off');
      await h.click('#lolchat .chat-comfyq');
      h.eq(await pill(), 'true', 'a click turns Generate on');

      // 1. Any message: the models, numbered, with their machine, time and whether it is busy.
      await h.submit('make me a picture');
      const list = await replyWith(h, /Flux Dev[\s\S]*Qwen Image Edit/);
      h.assert(/1 open for bookings, 2 to choose from/.test(list), `the list says how many: ${list.slice(0, 200)}`);
      h.assert(/MOCK-COMFYQ/.test(list) && /busy/i.test(list), 'each model names its machine and says when it is busy');
      h.eq((await h.mock.log({ path: '/v1/chat/completions' })).length, 0, 'no request to the chat model while Generate is on');
      // Drawn as markdown (a 'local' reply marked `markdown`, render/thread-view.mjs), not as a plain note.
      const drawn = await h.eval(() => {
        const all = document.querySelectorAll('#lolchat .chat-msg.assistant');
        const body = all[all.length - 1].querySelector('.chat-body');
        return { items: body ? body.querySelectorAll('ol li').length : 0, bold: body ? body.querySelectorAll('strong').length : 0, text: body ? body.textContent || '' : '' };
      });
      h.eq(drawn.items, 2, 'the models are a numbered list');
      h.assert(drawn.bold >= 2 && !/\*\*|\\/.test(drawn.text), `bold names, no markdown left as text: ${drawn.text.slice(0, 160)}`);

      // 2. A number: that model's guide, what to give and in which order, and that the next message books a real job.
      const before = await rows(h);
      await send(h, '2');
      const guide = await replyWith(h, /Your picture[\s\S]*What to change/);
      h.eq(await rows(h), before + 1, 'one new reply');
      h.assert(/Say what to change, not the whole picture/.test(guide), 'the guide carries the model’s own tip');
      h.assert(/next message books a real job on MOCK-COMFYQ/.test(guide), 'the guide warns that the next message books a real job');
      h.assert(/Seed: 7/.test(guide), 'the settings left at their defaults are named');

      // 3. A prompt with no picture, for a model that needs one: told what is missing, nothing booked.
      await send(h, 'make the sky green');
      await replyWith(h, /needs 1 picture/);
      h.eq((await h.mock.log({ path: '/lol/comfyq/book' })).length, 0, 'nothing booked without the picture');

      // 4. A real picture pasted into the message box, then the prompt: uploaded, booked, its place in the queue. The
      // stand-in farm's chat model does not see pictures: with Generate on, the picture is ComfyQ's and is taken anyway.
      const base64 = await h.eval(() => {
        const c = document.createElement('canvas'); c.width = 64; c.height = 48;
        const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
        g.fillStyle = '#c03'; g.fillRect(0, 0, 64, 48); g.fillStyle = '#06c'; g.fillRect(32, 0, 32, 48);
        return c.toDataURL('image/png').split(',')[1];
      });
      const pasted = await h.paste('#chat-input', [{ name: 'sky.png', mime: 'image/png', base64 }]);
      h.eq(pasted.files, 1, 'the paste carried the picture');
      await h.waitFor(() => (window.LolChat.app.composer.getDraft().parts || []).some((/** @type {any} */ p) => p && p.type === 'image') || null, { timeout: 10000 })
        .catch(async (/** @type {any} */ e) => { throw new Error(`${e.message}; toasts: ${await h.eval(() => Array.from(document.querySelectorAll('.chat-toast')).map((x) => x.textContent).join(' | '))}`); });
      await send(h, 'make the sky green');
      const booked = await replyWith(h, /booked/);
      h.assert(/Waiting: 1 job\(s\) ahead, starts about/.test(booked), `the reply says its place in the queue: ${booked}`);
      const up = await h.mock.log({ path: '/lol/comfyq/upload' });
      h.eq(up.length, 1, 'one picture uploaded');
      // The intake re-encodes a picture (app/pictures.mjs readImage): a type ComfyQ takes, its bytes sent as they are.
      h.assert(/machine=127\.0\.0\.1%3A3999/.test(up[0].query) && /^image\/(png|jpeg|webp)$/.test(up[0].headers['content-type'] || '') && up[0].bytes > 50,
        `uploaded to the chosen machine, as a picture: ${up[0].query} ${up[0].headers['content-type']} ${up[0].bytes} bytes`);
      const book = await h.mock.log({ path: '/lol/comfyq/book' });
      h.eq(book.length, 1, 'one job booked');
      h.eq(book[0].body.model, 'qwen-edit', 'the model chosen');
      h.eq(book[0].body.params.image, 'comfyq_session__1__llmonlan.png', 'the picture goes in the model’s picture input, as ComfyQ named it');
      h.eq(book[0].body.params.prompt, 'make the sky green', 'the prompt goes in the model’s text input');

      // 5. The same reply follows the job: running, then done, its picture kept with the chat.
      const at = await rows(h);
      await replyWith(h, /Running \(50 %\)|Done in about/, at, 15000);
      await replyWith(h, /Done in about/, at, 20000);
      const img = await h.waitFor((/** @type {number} */ k) => {
        const row = document.querySelectorAll('#lolchat .chat-msg.assistant')[k - 1];
        const i = row && row.querySelector('img');
        return i && /^data:image\/png/.test(i.getAttribute('src') || '') ? (i.getAttribute('src') || '').length : null;
      }, { timeout: 10000, args: [at] });
      h.assert(img > 20, 'the result is shown in the reply, from the chat’s own store');
      h.eq((await h.mock.log({ path: '/lol/comfyq/output' })).length, 1, 'the result fetched once');

      // 5b. A video or a sound (the 'comfyq-media' part) plays in the page. Its CSP had no media-src, so the player was
      // refused ("Media load rejected by URL safety check", 2026-12-23, a real job on AN-4090-2) while a picture showed:
      // the renderer itself, on a clip kept as the chat keeps one. Not decodable bytes on purpose: only the page's
      // refusal is tested, which comes before any decoding.
      const media = await h.eval(async () => {
        const app = /** @type {any} */ (window).LolChat.app;
        /** @type {string[]} */ const blocked = [];
        const on = (/** @type {any} */ e) => { blocked.push(String(e.effectiveDirective)); };
        document.addEventListener('securitypolicyviolation', on);
        const blob = new Blob([new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112, 105, 115, 111, 109])], { type: 'video/mp4' });
        const attId = await app.repo.putAttachment({ threadId: app.state.threadId, name: 'clip.mp4', mime: 'video/mp4', size: blob.size, sha256: null, status: 'ready', blob });
        const r = app.registry.list(app.SLOTS.PART_RENDERERS).find((/** @type {any} */ x) => x.type === 'comfyq-media');
        const el = /** @type {HTMLVideoElement} */ (r.render({ type: 'comfyq-media', attId: String(attId), kind: 'video', mime: 'video/mp4' }));
        document.body.append(el);
        for (let i = 0; i < 50 && !(el.getAttribute('src') && (el.error || el.readyState > 0)); i++) await new Promise((res) => setTimeout(res, 100));
        document.removeEventListener('securitypolicyviolation', on);
        el.remove();
        return { tag: el.tagName, src: (el.getAttribute('src') || '').slice(0, 20), error: el.error ? String(el.error.message || el.error.code) : '', blocked };
      });
      h.eq(media.tag, 'VIDEO', 'a video result is a video player');
      h.assert(/^data:video\/mp4/.test(media.src), `the player is given the kept clip: ${media.src}`);
      h.assert(!/URL safety check/i.test(media.error) && !media.blocked.includes('media-src'),
        `the page lets the clip load (its error, if any, is the stand-in bytes' own): ${media.error} | refused: ${media.blocked.join(',')}`);

      // 6. "list" goes back to the models; a number and a prompt book another job; "cancel" takes it out of the queue.
      await send(h, 'list');
      await replyWith(h, /Flux Dev[\s\S]*Qwen Image Edit/);
      await send(h, '1');
      await replyWith(h, /Describe the subject first/);
      h.assert(await h.eval(() => !!document.querySelector('#lolchat .chat-msg.assistant:last-of-type .chat-body a[href="https://example.org/flux"]')
        || Array.from(document.querySelectorAll('#lolchat .chat-msg.assistant .chat-body a')).some((x) => x.getAttribute('href') === 'https://example.org/flux')), 'the guide’s own page is a link');
      await send(h, 'a lighthouse at night');
      await replyWith(h, /Flux Dev\*{0,2} on MOCK-COMFYQ: booked|booked/);
      const second = await rows(h);
      await send(h, 'cancel');
      await replyWith(h, /Asked MOCK-COMFYQ to cancel it/);
      h.eq((await h.mock.log({ path: '/lol/comfyq/cancel' })).length, 1, 'one cancel sent');
      await replyWith(h, /[Cc]ancelled/, second, 15000);

      // 6b. The app closed while a job waits, and opened again (COMFYQ_FOLLOW_PLAN): the reply goes on to its result.
      await send(h, 'list');
      await replyWith(h, /Flux Dev[\s\S]*Qwen Image Edit/);
      await send(h, '1');
      await replyWith(h, /Describe the subject first/);
      await send(h, 'a paper boat at dawn');
      await replyWith(h, /Waiting: 1 job\(s\) ahead/);
      const third = await rows(h);
      const polled = (await h.mock.log({ path: '/lol/comfyq/job' })).length;
      await h.reload();
      await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
      await replyWith(h, /Done in about|Done while LlmOnLan was closed/, third, 25000);
      await h.waitFor((/** @type {number} */ k) => {
        const row = document.querySelectorAll('#lolchat .chat-msg.assistant')[k - 1];
        const i = row && row.querySelector('img');
        return i && /^data:image\/png/.test(i.getAttribute('src') || '') ? true : null;
      }, { timeout: 10000, args: [third] });
      h.assert((await h.mock.log({ path: '/lol/comfyq/job' })).length > polled, 'the job was asked about after the restart');
      h.eq((await h.mock.log({ path: '/lol/comfyq/book' })).length, 3, 'and not booked again');
      await h.click('#lolchat .chat-comfyq');
      h.eq(await pill(), 'true', 'Generate is off at a start, and turns on again');

      // 7. Generate off: the next message is the chat model's again.
      await h.click('#lolchat .chat-comfyq');
      h.eq(await pill(), 'false', 'a second click turns Generate off');
      await send(h, 'hello');
      await h.waitReply({ timeout: 20000 });
      h.assert((await h.mock.log({ path: '/v1/chat/completions' })).length >= 1, 'with Generate off, the message goes to the chat model');
    },
  },
];
