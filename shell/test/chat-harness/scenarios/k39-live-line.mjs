// @ts-check
// VIBE_REDESIGN_PLAN B (approved by the owner 2026-12-09: "we need a way better user feedback to know when the model is
// working and generating"): one live line under a reply on its way, saying what happens now, and a dot on its chat in
// the list. Three runs over the mock farm and the mock dsh:
//   1. a plain reply on `mock-slow` (3 s before its first word, then 20 a second): "Reading your message", then
//      "Writing · about N tokens · about N a second"; the chat's dot in the list; Stop ends both;
//   2. a farm that is full (`mock-429`): "Waiting for a seat", amber, steady through the client's tries (it blinked
//      to "Reading your message" at each before the fix); cancelling the wait ends it;
//   3. a project chat: every moment the view is told, in order: reading, the agent writing index.html, then
//      "Checking the page" (main's new pageChecking events) taking over as the turn ends, and its end.
const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];

const sendHere = (/** @type {any} */ h, /** @type {string} */ text) => h.eval((v) => {
    const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input'));
    const form = /** @type {HTMLFormElement} */ (document.getElementById('chat-form'));
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
    if (setter && setter.set) setter.set.call(input, v); else input.value = v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    form.requestSubmit();
    return true;
}, text);

const pickModel = async (/** @type {any} */ h, /** @type {string} */ id) => {
    await h.eval((want) => {
        const select = /** @type {HTMLSelectElement} */ (document.getElementById('chat-model'));
        select.value = want;
        select.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
    }, id);
    await h.waitFor((want) => (document.getElementById('chat-model').value === want ? true : null), { args: [id] });
};

/** The live line of the last reply, as the reader sees it, or null. */
const line = (/** @type {any} */ h, /** @type {string} */ phase, /** @type {number} */ timeout = 15000) => h.waitFor((p) => {
    const rows = document.querySelectorAll('#lolchat .chat-msg.assistant');
    const r = rows[rows.length - 1];
    const l = r && r.querySelector('.chat-liveline');
    if (!l || l.getAttribute('data-phase') !== p) return null;
    return {
        text: (l.querySelector('.chat-liveline-text') || {}).textContent || '',
        sub: (l.querySelector('.chat-liveline-sub') || {}).textContent || '',
        tone: (l.querySelector('.chat-liveline-dot') || { getAttribute: () => '' }).getAttribute('data-tone'),
    };
}, { timeout, args: [phase] });

const noLine = (/** @type {any} */ h) => h.waitFor(() => (document.querySelector('#lolchat .chat-liveline') ? null : true), { timeout: 10000 });
const listDot = (/** @type {any} */ h) => h.eval(() => {
    const d = document.querySelector('#chat-threads .chat-thread[aria-current] .chat-thread-work');
    return d && !d.classList.contains('hidden') ? d.getAttribute('data-state') : null;
});

export default [
    {
        name: 'k39-a-reply-on-its-way-says-what-happens-now',
        needsMock: true,
        timeoutMs: 180000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh({ refreshMs: 500 });
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));

            // 1. A plain reply: reading, then writing with a count and a speed.
            await h.eval(() => { document.getElementById('chat-new').click(); return true; });
            await pickModel(h, 'mock-slow');
            await sendHere(h, 'take your time');
            const reading = await line(h, 'reading');
            h.eq(reading.text, 'Reading your message');
            h.assert(/^· 0:0\d$/.test(reading.sub), `the seconds: ${JSON.stringify(reading.sub)}`);
            await h.screenshot('k39-reading');
            h.eq(await h.waitFor(async () => (await (async () => {
                const d = document.querySelector('#chat-threads .chat-thread[aria-current] .chat-thread-work');
                return d && !d.classList.contains('hidden') ? d.getAttribute('data-state') : null;
            })())), 'streaming', 'the chat in the list carries the working dot');
            await line(h, 'writing', 15000);
            const writing = await h.waitFor(() => {
                const l = document.querySelector('#lolchat .chat-liveline[data-phase="writing"] .chat-liveline-sub');
                const s = l ? l.textContent || '' : '';
                return /about \d+ tokens · about \d+ a second/.test(s) ? s : null;
            }, { timeout: 15000 });
            h.note(`writing: ${writing}`);
            const speed = Number((/about (\d+) a second/.exec(writing) || [])[1]);
            h.assert(speed >= 8 && speed <= 40, `the mock writes 20 a second: ${speed}`);
            await h.screenshot('k39-writing');
            await h.click('#chat-stop');
            await noLine(h);
            h.eq(await h.waitFor(() => {
                const d = document.querySelector('#chat-threads .chat-thread[aria-current] .chat-thread-work');
                return !d || d.classList.contains('hidden') ? true : null;
            }), true, 'Stop ends the dot too');

            // 2. A full farm: the wait, amber; cancelling it ends the line.
            await h.eval(() => { document.getElementById('chat-new').click(); return true; });
            await pickModel(h, 'mock-429');
            await sendHere(h, 'anyone free?');
            const waiting = await line(h, 'waiting');
            // The client resends at each free seat the mock shows (1 of 2), and the mock refuses again: the line must
            // stay "Waiting" through those tries, not blink to "Reading your message" (found on the first run).
            const blinks = await h.eval(async () => {
                const seen = new Set();
                for (let i = 0; i < 30; i++) {
                    const l = document.querySelector('#lolchat .chat-liveline');
                    seen.add(l ? l.getAttribute('data-phase') : 'none');
                    await new Promise((r) => setTimeout(r, 100));
                }
                return [...seen];
            });
            h.eq(blinks.join(','), 'waiting', `three seconds of tries, one line: ${blinks.join(',')}`);
            h.eq(waiting.text, 'Waiting for a seat');
            h.eq(waiting.tone, 'amber');
            h.assert(/in use · 0:\d\d · it sends by itself$/.test(waiting.sub), `the seats and the seconds: ${JSON.stringify(waiting.sub)}`);
            h.eq(await listDot(h), 'waiting', 'the list says this chat waits');
            await h.screenshot('k39-waiting');
            await h.click('#chat-stop');
            await noLine(h);

            // 2b. A resend out of a wait that ends another way (the advisor's catch, 2026-12-09): the chat waits on
            //     mock-429, the person picks mock-502, the client's next try gets a 502: the row says the error and no
            //     "Waiting for a seat" may keep ticking under it.
            await h.eval(() => { document.getElementById('chat-new').click(); return true; });
            await pickModel(h, 'mock-429');
            await sendHere(h, 'still nobody?');
            await line(h, 'waiting');
            await pickModel(h, 'mock-502');
            const ended = await h.waitFor(() => {
                const rows = document.querySelectorAll('#lolchat .chat-msg.assistant');
                const r = rows[rows.length - 1];
                const st = r && r.getAttribute('data-status');
                return st && st !== 'waiting' && st !== 'streaming' ? st : null;
            }, { timeout: 20000 });
            h.note(`the resend ended: ${ended}`);
            await noLine(h);
            h.eq(await listDot(h), null, 'and the list lets go of the chat');

            // 3. A project chat: every moment the view is told, in order.
            await h.eval(() => {
                const app = window.LolChat.app;
                /** @type {string[]} */ const seen = [];
                window.__lives = seen;
                const orig = app.view.live.bind(app.view);
                app.view.live = (/** @type {string} */ id, /** @type {any} */ st) => {
                    seen.push(st ? st.phase + (st.tool ? `:${st.tool.name}:${st.tool.target}` : '') : 'end');
                    return orig(id, st);
                };
                app.work.open('project');
                return true;
            });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'live';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? s : null; }, { timeout: 15000 });
            await sendHere(h, 'write index.html: <h1>live</h1>');
            const seen = await h.waitFor(() => {
                const s = window.__lives || [];
                const at = s.indexOf('checking');
                return at >= 0 && s.slice(at + 1).includes('end') ? s.slice() : null;
            }, { timeout: 40000 });
            h.note(`moments: ${seen.join(' → ')}`);
            // "Checking the page" takes over from the agent's last moment (the check starts as the turn ends), then ends.
            const order = ['reading', 'tool:write:index.html', 'checking', 'end'];
            let from = 0;
            for (const want of order) {
                const at = seen.indexOf(want, from);
                h.assert(at >= 0, `"${want}" after position ${from}: ${seen.join(' → ')}`);
                from = at + 1;
            }
            await noLine(h);
        },
    },
];
