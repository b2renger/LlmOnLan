// @ts-check
// SPEAK_WHILE_IT_WORKS_PLAN: a word to LOL Vibe's coding agent while it works. The real page, the real runner, our real
// plugin (studio.ts TELL_JS), over the mock dsh, which asks the plugin before each step as dsh does. With real clicks and
// real keys:
//   1. "Tell it" is beside Stop while the agent works, and in no other case: not in a plain chat, not in another chat
//      opened meanwhile. A sentence sent with the button goes under the reply, "read at its next step", then "read"; one
//      sent with Enter too. The page has changed, the reply is one reply, and nothing is a second message of the person's.
//   2. LlmOnLan starts again: each sentence is there once, in its place.
//   3. Said after the last step: the reply goes on, and follows it.
//   4. Stop with a sentence unread: the mark says it goes with the next message; it does, once. The same when LlmOnLan closes
//      in the middle of the reply.
//   5. The agent had just finished: the words stay in the box, and leave as a message by themselves, whether the reply is still
//      being saved or not; not into another chat.
//   6. A picture in the tray stays there: words only.
//   7. The same box in LOL Motion, for the agent of a film.
const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];

/** Type in the message box with the keyboard's own input, the focus where a click puts it. */
const type = async (/** @type {any} */ h, /** @type {string} */ text) => {
    await h.input.click('#chat-input');
    await h.input.type(text);
};
const shown = (/** @type {any} */ h, /** @type {string} */ sel) => h.eval((s) => { const el = document.querySelector(s); return !!(el && el.getClientRects().length); }, sel);
const visible = (/** @type {any} */ h, /** @type {string} */ sel) => h.waitFor((s) => { const el = document.querySelector(s); return el && el.getClientRects().length ? true : null; }, { timeout: 15000, args: [sel] })
    .catch(async () => { throw new Error(`${sel} never showed (${await people(h)} messages, box ${JSON.stringify(await box(h))}): ${await h.eval(() => Array.from(document.querySelectorAll('.chat-toast')).map((x) => x.textContent).join(' / '))}`); });
/** The n-th reply: its status, words, step log, and what was said under it, each with its mark. */
const reply = (/** @type {any} */ h, /** @type {number} */ n) => h.eval((k) => {
    const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[k - 1];
    if (!r) return null;
    const q = (/** @type {string} */ s) => { const el = r.querySelector(s); return el ? el.textContent || '' : ''; };
    return {
        status: r.getAttribute('data-status'), text: q('.chat-body'), log: q('.chat-reasoning'),
        told: Array.from(r.querySelectorAll('.chat-told-one')).map((x) => [x.querySelector('.chat-told-text').textContent, x.querySelector('.chat-told-mark').textContent]),
    };
}, n);
/** The n-th reply has ended and the next message may leave, as a person sees it: Send is back. (The row is done a moment before.) */
const settled = async (/** @type {any} */ h, /** @type {number} */ n) => {
    await h.waitFor((k) => { const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[k - 1]; const s = r && r.getAttribute('data-status'); return s && s !== 'streaming' && window.LolChat.app.gov.state().foreground === 'idle' ? true : null; }, { timeout: 30000, args: [n] })
        .catch(async () => { throw new Error(`reply ${n} never ended: ${JSON.stringify(await reply(h, n))}`); });
    return reply(h, n);
};
const people = (/** @type {any} */ h) => h.eval(() => document.querySelectorAll('#lolchat .chat-msg.user').length);
const page = (/** @type {any} */ h, /** @type {string} */ file) => h.eval(async (f) => (await fetch(`${window.LolChat.debug.project.state().serveUrl}${f}`)).text(), file);
const box = (/** @type {any} */ h) => h.eval(() => /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')).value);

export default [
    {
        name: 'k53-a-sentence-told-to-the-agent-while-it-works-is-read-once-and-followed',
        needsMock: true,
        timeoutMs: 240000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh({ refreshMs: 500 });
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));

            // A plain chat: Stop alone.
            await h.eval(() => {
                document.getElementById('chat-new').click();
                const s = /** @type {HTMLSelectElement} */ (document.getElementById('chat-model'));
                s.value = 'mock-slow'; s.dispatchEvent(new Event('change', { bubbles: true }));
                return true;
            });
            await type(h, 'take your time');
            await h.input.key('Enter');
            await visible(h, '#chat-stop');
            h.eq(await shown(h, '#chat-tell'), false, 'a plain chat has no Tell it');
            await h.input.click('#chat-stop');
            await settled(h, 1);
            const plain = await h.eval(() => window.LolChat.app.state.threadId);

            // A project of its own, in a new chat, on a model the mock farm marks as seeing pictures (6).
            await h.eval(() => {
                document.getElementById('chat-new').click();
                const s = /** @type {HTMLSelectElement} */ (document.getElementById('chat-model'));
                s.value = 'gemma4:12b'; s.dispatchEvent(new Event('change', { bubbles: true }));
                window.LolChat.app.work.open('project');
                return true;
            });
            await visible(h, '#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in');
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'told';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? s : null; }, { timeout: 15000 });

            // 1. While it works.
            await type(h, 'write index.html: <h1>round</h1> steps 20');
            // The box stays where it is as the agent starts: Stop once fell on a second line for a third of a second, and a click aimed at the box missed it (2026-12-31).
            await h.eval(() => { const tops = window.__tops = new Set(); const box = document.getElementById('chat-input'); const look = () => { tops.add(Math.round(box.getBoundingClientRect().top)); if (window.__tops === tops) requestAnimationFrame(look); }; look(); return true; });
            await h.input.key('Enter');
            await visible(h, '#chat-tell');
            h.eq(await shown(h, '#chat-stop'), true, 'Stop stays');
            h.eq(await shown(h, '#chat-send'), false, 'instead of Send');
            const thread = await h.eval(() => window.LolChat.app.state.threadId);
            // Every state the marks go through, as the reader sees them.
            await h.eval(() => {
                const seen = []; window.__marks = seen;
                new MutationObserver(() => {
                    const s = Array.from(document.querySelectorAll('#lolchat .chat-told-mark')).map((x) => x.textContent).join(' + ');
                    if (s && s !== seen[seen.length - 1]) seen.push(s);
                }).observe(document.getElementById('lolchat'), { childList: true, subtree: true, characterData: true });
                return true;
            });
            await type(h, 'replace round with square in index.html');
            await h.input.click('#chat-tell');
            await h.waitFor(() => (/** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')).value === '' ? true : null))
                .catch(async () => { throw new Error(`the words stayed in the box: Tell it on screen ${await shown(h, '#chat-tell')}, ${JSON.stringify(await reply(h, 1))}`); });
            h.eq(await h.eval(() => { const seen = [...window.__tops]; window.__tops = null; return seen.length; }), 1, 'the box did not move while the agent started');
            await type(h, 'write more.txt: two');
            await h.input.key('Enter');
            await h.waitFor(() => (document.querySelectorAll('#lolchat .chat-told-one[data-heard="1"]').length === 2 ? true : null), { timeout: 15000 }).catch(async () => { throw new Error(`both read: ${JSON.stringify(await reply(h, 1))} box ${await box(h)}`); });
            await h.screenshot('k53-told');
            // Another chat meanwhile: nobody to tell there; back, there is.
            await h.eval((id) => window.LolChat.app.controller.selectThread(id), plain);
            await h.waitFor(() => (document.getElementById('chat-tell').classList.contains('hidden') ? true : null));
            await h.eval((id) => window.LolChat.app.controller.selectThread(id), thread);
            await visible(h, '#chat-tell');
            const one = await settled(h, 1);
            h.eq(one.status, 'done', JSON.stringify(one));
            h.eq(JSON.stringify(one.told), JSON.stringify([['replace round with square in index.html', 'read'], ['write more.txt: two', 'read']]));
            const marks = await h.eval(() => window.__marks);
            h.note(`marks: ${marks.join(' → ')}`);
            h.eq(marks[0], 'read at its next step', 'said, and not read yet');
            h.assert((await page(h, 'index.html')).startsWith('<h1>square</h1>'), 'the page follows the sentence');
            h.eq(await page(h, 'more.txt'), 'two');
            h.eq((one.text.match(/The person wrote this while you were working/g) || []).length, 2, 'the agent was told each once');
            h.eq((one.log.match(/It has read what you wrote meanwhile/g) || []).length, 2, 'the step log has them in their place');
            h.eq(await people(h), 1, 'one message of the person\'s, not three');
            h.eq(await shown(h, '#chat-tell'), false, 'gone with the reply');
            h.eq(await shown(h, '#chat-send'), true);

            // 2. LlmOnLan starts again.
            h.eq(await h.eval(() => /** @type {any} */ (window).lolHarness.restartStudio()), true);
            await h.reload();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready && document.querySelector('#lolchat .chat-told-one') ? true : null), { timeout: 15000 });
            h.eq(JSON.stringify((await reply(h, 1)).told), JSON.stringify(one.told), 'kept with the reply, once');

            // 3. Said after the last step: a new session (its recap holds what was read), and the reply goes on.
            await type(h, 'write late.txt: early late-end');
            await h.input.key('Enter');
            await h.waitFor(() => { const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[1]; return r && /Done\. I saw/.test(r.textContent || '') && r.getAttribute('data-status') === 'streaming' ? true : null; }, { timeout: 20000 });
            await type(h, 'replace early with after in late.txt');
            await h.input.click('#chat-tell');
            const two = await settled(h, 2);
            h.eq(two.status, 'done');
            h.eq(JSON.stringify(two.told), JSON.stringify([['replace early with after in late.txt', 'read']]));
            h.assert((await page(h, 'late.txt')).startsWith('after'), 'followed');
            h.assert(/Person: replace round with square in index\.html/.test(two.text), 'the new session knows what was said before');
            h.eq(await people(h), 2);

            // 4. Stop with a sentence unread.
            await type(h, 'slow');
            await h.input.key('Enter');
            await visible(h, '#chat-tell');
            await type(h, 'write kept.txt: yes');
            await h.input.key('Enter');
            await h.waitFor(() => { const m = document.querySelectorAll('#lolchat .chat-msg.assistant')[2]; const k = m && m.querySelector('.chat-told-mark'); return k && k.textContent === 'read at its next step' ? true : null; });
            await h.screenshot('k53-unread');
            await h.input.click('#chat-stop');
            const three = await settled(h, 3);
            h.eq(JSON.stringify(three.told), JSON.stringify([['write kept.txt: yes', 'not read: it goes with your next message']]));
            await h.screenshot('k53-stopped');
            await type(h, 'and go on');
            await h.input.key('Enter');
            const four = await settled(h, 4);
            h.eq(four.status, 'done', JSON.stringify(four));
            h.assert(/not read then: write kept\.txt: yes\)[\s\S]*and go on/.test(four.text), `it went before the message: ${four.text}`);
            h.assert((await page(h, 'kept.txt')).startsWith('yes'), 'followed');
            h.eq((await reply(h, 3)).told[0][1], 'read', 'its mark says so');
            await type(h, 'one more');
            await h.input.key('Enter');
            h.assert(!/not read then/.test((await settled(h, 5)).text), 'and it goes once');

            // 4b. LlmOnLan closes in the middle of the reply, a sentence unread.
            await type(h, 'slow');
            await h.input.key('Enter');
            await visible(h, '#chat-tell');
            await type(h, 'write closed.txt: yes');
            await h.input.key('Enter');
            await h.waitFor(() => { const m = document.querySelectorAll('#lolchat .chat-msg.assistant')[5]; return m && m.querySelector('.chat-told-mark') ? true : null; });
            h.eq(await h.eval(() => /** @type {any} */ (window).lolHarness.restartStudio()), true);
            await h.reload();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready && document.querySelectorAll('#lolchat .chat-msg.assistant').length >= 6 ? true : null), { timeout: 15000 });
            h.eq(JSON.stringify((await reply(h, 6)).told), JSON.stringify([['write closed.txt: yes', 'not read: it goes with your next message']]), 'kept through the restart');
            await type(h, 'go on again');
            await h.input.key('Enter');
            h.assert(/not read then: write closed\.txt: yes\)[\s\S]*go on again/.test((await settled(h, 7)).text), 'it went with the next message');
            h.assert((await page(h, 'closed.txt')).startsWith('yes'), 'followed');
            h.eq((await reply(h, 6)).told[0][1], 'read');

            // 5. The agent has just finished as the person says it: main refuses, the words leave as a message.
            await type(h, 'steps 5');
            await h.input.key('Enter');
            await visible(h, '#chat-tell');
            await h.eval(() => { const c = window.LolChat.app.controller; const real = c.tell; c.tell = async () => { c.tell = real; return { ok: false, code: 'E_IDLE', message: 'The coding agent has just finished.' }; }; return true; });
            await type(h, 'write after.txt: sent');
            await h.input.click('#chat-tell');
            h.eq(await box(h), 'write after.txt: sent', 'the words stay in the box');
            h.eq((await settled(h, 8)).told.length, 0);
            const nine = await settled(h, 9);
            h.assert(/I saw: write after\.txt: sent/.test(nine.text), nine.text);
            h.eq(await box(h), '', 'and they left it');
            // The reply is already saved when the refusal comes.
            await h.eval(() => {
                const c = window.LolChat.app.controller; const can = c.canTell, tell = c.tell;
                c.canTell = () => true; c.tell = async () => { c.canTell = can; c.tell = tell; return { ok: false, code: 'E_IDLE' }; };
                return true;
            });
            await type(h, 'write idle.txt: sent');
            await h.input.key('Enter');
            h.assert(/I saw: write idle\.txt: sent/.test((await settled(h, 10)).text), 'sent at once');
            // Another chat opened before the reply ends: the words wait in their own chat's box.
            await type(h, 'steps 5');
            await h.input.key('Enter');
            await visible(h, '#chat-tell');
            await h.eval(() => { const c = window.LolChat.app.controller; const real = c.tell; c.tell = async () => { c.tell = real; return { ok: false, code: 'E_IDLE' }; }; return true; });
            await type(h, 'for this chat');
            await h.input.click('#chat-tell');
            await h.eval((id) => window.LolChat.app.controller.selectThread(id), plain);
            await h.waitFor(() => (window.LolChat.app.gov.state().foreground === 'idle' ? true : null), { timeout: 15000 });
            h.eq(await people(h), 1, 'nothing went into the other chat');
            await h.eval((id) => window.LolChat.app.controller.selectThread(id), thread);
            await settled(h, 11);
            h.eq(await box(h), 'for this chat', 'the words are still in their box');
            await h.eval(() => { const e = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')); e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); return true; });

            // 6. A picture in the tray stays there.
            await type(h, 'steps 8');
            await h.input.key('Enter');
            await visible(h, '#chat-tell');
            await h.eval(async () => {
                const c = document.createElement('canvas'); c.width = 64; c.height = 40;
                const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
                const dt = new DataTransfer(); dt.items.add(new File([/** @type {Blob} */ (blob)], 'image.png', { type: 'image/png' }));
                document.getElementById('chat-input').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
                return true;
            });
            await visible(h, '#lolchat .chat-chip[data-type="image"]');
            await type(h, 'like this one');
            await h.input.click('#chat-tell');
            await h.waitFor(() => (Array.from(document.querySelectorAll('.chat-toast')).some((x) => /Only words can be told while it works/.test(x.textContent || '')) ? true : null));
            h.eq(await box(h), '');
            h.eq(await h.eval(() => document.querySelectorAll('#lolchat .chat-chip[data-type="image"]').length), 1, 'the picture is still there');
            h.eq((await settled(h, 12)).told[0][0], 'like this one');
        },
    },
    {
        // LOL Motion's chat is the same box, in front of the same agent.
        name: 'k53-a-word-to-the-agent-of-a-film-is-read-and-followed-too',
        needsMock: true,
        timeoutMs: 90000,
        allowConsoleErrors: [...FARM_ERRORS, /^Shot “/, /^Plan « /],
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.view('motion');
            await visible(h, '#lolchat .film-about');
            // The styles' pictures move the button when they come: a press before that lands beside it.
            await h.waitFor(() => ([...document.querySelectorAll('.film-styles img')].every((i) => /** @type {any} */ (i).complete) ? true : null));
            await h.input.click('#lolchat .film-styles [data-id="papier"]');
            await h.eval(() => {
                const about = /** @type {HTMLTextAreaElement} */ (document.querySelector('#lolchat .film-about'));
                about.value = 'write film.json: {"title":"Lina","lang":"en","width":1920,"height":1080,"style":"papier","palette":"mer","shots":[{"id":"01-town","name":"The town","seconds":2,"ask":"A walk."}]}\nsteps 15';
                about.dispatchEvent(new Event('input', { bubbles: true }));
                return true;
            });
            await h.input.click('#lolchat .film-make');
            await visible(h, '#chat-tell');
            await type(h, 'replace Lina with Zoe in film.json');
            await h.input.click('#chat-tell');
            const one = await settled(h, 1);
            h.eq([one.status, JSON.stringify(one.told)], ['done', JSON.stringify([['replace Lina with Zoe in film.json', 'read']])], JSON.stringify(one));
            h.eq(await people(h), 1, 'not a second message');
            await h.waitFor(() => { const s = window.LolChat.debug.film.state(); return s && !s.busy && s.film && s.film.title === 'Zoe' && s.film.shots.length === 1 ? true : null; }, { timeout: 15000 });
            await h.screenshot('k53-film');
        },
    },
];
