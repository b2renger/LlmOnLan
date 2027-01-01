// @ts-check
// VIBE_CONTEXT_PLAN: how full the coding agent's memory of a chat is, and making room in it. The real page, the real runner and our real plugin
// (agentMemory.ts MEMORY_JS) over the mock dsh, whose meter and compaction are a few lines. With real clicks and real keys:
//   1. /compact in a plain chat, and in a project chat with nothing yet, says why not, and is never sent. No ring before the first reply.
//   2. The ring after a reply, its card with the figures; Compact now: the ring and the reply say so, a message waits, then the line under the reply,
//      which opens on the summary. A second time in a row: nothing more to gain. Not a word of it is a message.
//   3. The agent compacts by itself during a reply: the same line under that reply, and in its steps.
//   4. During a reply: /compact is not told to the agent, and says why; the ring makes room for Tell it.
//   5. Stop ends the compaction and nothing else: the agent still holds the chat. The farm gone: said, and nothing changes.
//   6. LlmOnLan starts again: the lines are there, the summaries are not (the agent does not hold them any more), and the ring says it is empty.
//   7. New chat in this project: the same project, no ring.
//   8. The same ring in LOL Motion.
const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];

const type = async (/** @type {any} */ h, /** @type {string} */ text) => { await h.input.click('#chat-input'); await h.input.type(text); };
const box = (/** @type {any} */ h) => h.eval(() => /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')).value);
const empty = (/** @type {any} */ h) => h.eval(() => { const e = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')); e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); return true; });
const count = (/** @type {any} */ h, /** @type {string} */ sel) => h.eval((s) => document.querySelectorAll(s).length, sel);
const ring = (/** @type {any} */ h) => h.eval(() => { const m = /** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-meter')); return m && !m.hidden ? { title: m.title, near: m.classList.contains('is-warn'), working: m.classList.contains('is-working'), p: Number(/** @type {HTMLElement} */ (m.querySelector('.chat-meter-bar')).style.getPropertyValue('--p')) } : null; });
const toasted = (/** @type {any} */ h, /** @type {string} */ words) => h.waitFor((w) => { const x = Array.from(document.querySelectorAll('.chat-toast')).find((e) => (e.textContent || '').includes(w)); if (!x) return null; /** @type {HTMLElement} */ (x).click(); return true; }, { timeout: 8000, args: [words] })
    .catch(async () => { throw new Error(`never said “${words}”: ${await h.eval(() => Array.from(document.querySelectorAll('.chat-toast')).map((x) => x.textContent).join(' / '))}`); });
const settled = async (/** @type {any} */ h, /** @type {number} */ n) => {
    await h.waitFor((k) => { const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[k - 1]; const s = r && r.getAttribute('data-status'); return s && s !== 'streaming' && window.LolChat.app.gov.state().foreground === 'idle' ? true : null; }, { timeout: 30000, args: [n] });
    return h.eval((k) => {
        const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[k - 1];
        return { status: r.getAttribute('data-status'), text: (r.querySelector('.chat-body') || {}).textContent || '', log: (r.querySelector('.chat-reasoning') || {}).textContent || '', lines: Array.from(r.querySelectorAll('.chat-compacted-one')).map((x) => ({ says: (x.querySelector('summary') || x).textContent || '', opens: x.tagName === 'DETAILS', holds: (x.querySelector('.chat-compacted-text') || {}).textContent || '' })) };
    }, n);
};
const send = async (/** @type {any} */ h, /** @type {string} */ text) => { await type(h, text); await h.input.key('Enter'); };
const idle = (/** @type {any} */ h) => h.waitFor(() => (window.LolChat.app.gov.state().foreground === 'idle' ? true : null), { timeout: 15000 });
const card = async (/** @type {any} */ h) => {
    await h.input.click('#lolchat .chat-meter');
    await h.waitFor(() => (document.querySelector('.chat-mem .chat-mem-now') ? true : null));
    return h.eval(() => { const b = /** @type {HTMLButtonElement} */ (document.querySelector('.chat-mem-now')); return { text: /** @type {HTMLElement} */ (document.querySelector('.chat-mem')).innerText, off: b.disabled }; });
};

export default [
    {
        name: 'k65-the-memory-of-the-agent-its-ring-and-compact-now',
        needsMock: true,
        timeoutMs: 180000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh({ refreshMs: 500 });
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));

            // 1. A plain chat; then a project's, with nothing in it yet.
            await send(h, '/compact');
            await toasted(h, 'for a chat tied to a project');
            h.eq([await box(h), await count(h, '#lolchat .chat-msg')], ['/compact', 0], 'the words stay, nothing is sent');
            await empty(h);
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'memory';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            const project = (await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? s : null; }, { timeout: 15000 })).projectId;
            await h.waitFor(() => (window.LolChat.app.memory.state().project ? true : null));
            h.eq(await ring(h), null, 'no ring before a reply');
            await send(h, '/compact');
            await toasted(h, 'nothing to compact');
            h.eq([await box(h), await count(h, '#lolchat .chat-msg')], ['/compact', 0]);
            await empty(h);

            // 2. A long exchange, then by hand.
            await send(h, 'write index.html: <h1>hi</h1> fill 9000');
            await settled(h, 1);
            const before = await h.waitFor(() => { const m = /** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-meter')); return m && !m.hidden && /of 32\.8k tokens/.test(m.title) ? m.title : null; });
            h.note(`ring: ${before}`);
            const first = await card(h);
            h.assert(!first.off && /13\.\dk of 32\.8k tokens/.test(first.text) && /compacts by itself/.test(first.text), first.text);
            await h.screenshot('k65-card');
            await h.input.click('.chat-mem-now');
            await h.waitFor(() => (/** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-liveline') || document.body).innerText.includes('Compacting its memory') ? true : null));
            h.eq([(await ring(h)).working, await count(h, '.chat-mem'), await h.eval(() => !document.getElementById('chat-stop').classList.contains('hidden'))], [true, 0, true], 'the ring says so, the card is gone, Stop is there');
            await h.screenshot('k65-compacting');
            await send(h, 'and then');
            await toasted(h, 'compacting its memory. Send your message');
            h.eq(await box(h), 'and then', 'a message waits in its box');
            await empty(h);
            await idle(h);
            await h.waitFor(() => (document.querySelector('#lolchat .chat-compacted-one') ? true : null));
            await h.input.click('#lolchat .chat-compacted-one summary');
            const one = await settled(h, 1);
            h.eq(one.lines.length, 1);
            h.assert(/You compacted the agent’s memory: from 13\.\dk to 4\.\dk tokens/.test(one.lines[0].says) && one.lines[0].opens && /teal and sand/.test(one.lines[0].holds), JSON.stringify(one.lines));
            h.assert(/about 4\.\dk/.test((await ring(h)).title), 'the ring follows, and says about');
            await h.screenshot('k65-line');
            await send(h, '/compact');
            await toasted(h, 'nothing more to gain');
            h.eq([await box(h), (await settled(h, 1)).lines.length, await count(h, '#lolchat .chat-msg')], ['', 1, 2], 'taken from the box, and never a message');

            // 3. By itself, during a reply. Nearly full before it.
            await send(h, 'fill 14000');
            await settled(h, 2);
            await h.waitFor(() => (document.querySelector('#lolchat .chat-meter').classList.contains('is-warn') ? true : null));
            await h.screenshot('k65-near');
            await send(h, 'gets full');
            const three = await settled(h, 3);
            h.assert(three.lines.length === 1 && /nearly full, so it was compacted: from 1\d(\.\d)?k to 4\.\dk/.test(three.lines[0].says) && /teal and sand/.test(three.lines[0].holds), JSON.stringify(three));
            h.assert(/nearly full: it was compacted/.test(three.log), three.log);
            h.eq((await ring(h)).near, false);
            await h.screenshot('k65-by-itself');

            // 4. During a reply.
            await send(h, 'steps 8');
            await h.waitFor(() => (window.LolChat.app.controller.canTell() ? true : null));
            await send(h, '/compact');
            await toasted(h, 'Not while the agent works');
            h.eq(await h.eval(() => /** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-meter')).getBoundingClientRect().width), 0, 'the ring makes room for Tell it');
            await empty(h);
            const four = await settled(h, 4);
            h.assert(!/compact/.test(four.text), 'the agent was not told');

            // 5. Stop, then no farm.
            await send(h, '/compact');
            await h.waitFor(() => (window.LolChat.app.memory.state().compacting ? true : null));
            await h.input.click('#chat-stop');
            await toasted(h, 'Stopped: its memory is as it was');
            await idle(h);
            await send(h, 'still there? then no farm');
            const five = await settled(h, 5);
            h.assert(!/Earlier in this conversation/.test(five.text), 'the same session: no reminder was needed');
            await send(h, '/compact');
            await toasted(h, 'did not write the summary');
            h.eq((await settled(h, 5)).lines.length, 0);

            // 6. LlmOnLan starts again.
            h.eq(await h.eval(() => /** @type {any} */ (window).lolHarness.restartStudio()), true);
            await h.reload();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready && document.querySelectorAll('#lolchat .chat-msg.assistant').length === 5 && document.querySelector('#lolchat .chat-meter') && !/** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-meter')).hidden ? true : null), { timeout: 15000 });
            const again = [await settled(h, 1), await settled(h, 3)];
            h.eq(again.map((x) => x.lines.map((l) => l.opens)), [[false], [false]], 'the lines are kept, their summaries are not');
            h.assert(/holds nothing/.test((await ring(h)).title));
            const gone = await card(h);
            h.assert(gone.off && /short reminder/.test(gone.text), gone.text);
            await h.screenshot('k65-empty');

            // 7. A new chat in this project.
            await h.input.click('.chat-mem-new');
            await h.waitFor(() => (document.querySelectorAll('#lolchat .chat-msg').length === 0 ? true : null));
            h.eq((await h.waitFor(() => { const s = window.LolChat.debug.project.state(); return s && s.projectId ? s : null; }, { timeout: 15000 })).projectId, project, 'the same project');
            await h.waitFor(() => (/** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-meter')).hidden ? true : null));
        },
    },
    {
        // LOL Motion's chat is the same box, in front of the same agent.
        name: 'k65-the-same-ring-in-lol-motion',
        needsMock: true,
        timeoutMs: 90000,
        allowConsoleErrors: [...FARM_ERRORS, /^Shot “/, /^Plan « /],
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.view('motion');
            await h.waitFor(() => (document.querySelector('#lolchat .film-about') ? true : null), { timeout: 15000 });
            await h.waitFor(() => ([...document.querySelectorAll('.film-styles img')].every((i) => /** @type {any} */ (i).complete) ? true : null));
            await h.input.click('#lolchat .film-styles [data-id="papier"]');
            await h.eval(() => {
                const about = /** @type {HTMLTextAreaElement} */ (document.querySelector('#lolchat .film-about'));
                about.value = 'write film.json: {"title":"Lina","lang":"en","width":1920,"height":1080,"style":"papier","palette":"mer","shots":[{"id":"01-town","name":"The town","seconds":2,"ask":"A walk."}]}\nfill 6000';
                about.dispatchEvent(new Event('input', { bubbles: true }));
                return true;
            });
            await h.input.click('#lolchat .film-make');
            await settled(h, 1);
            await idle(h);
            await h.waitFor(() => { const m = /** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-meter')); return m && !m.hidden && /memory of this chat/.test(m.title) ? true : null; });
            await card(h);
            await h.screenshot('k65-film');
        },
    },
];
