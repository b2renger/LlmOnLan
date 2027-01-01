// @ts-check
// LOL Vibe's IDE (docs/plans/IDE_PLAN.md), in the real page with the REAL runner (build/main/studio.js) over the mock dsh
// (test/mock-dsh.mjs — the SDK's wire and event shapes; it really writes and edits files):
//   1. The Project panel makes a project and binds the thread to it (thread.studio.projectId).
//   2. A message in that thread is answered by the agent, in the project folder: the file appears in the panel, the
//      reply shows the step log, and the Preview frame shows the page served on 127.0.0.1 (main's frame veto lets
//      exactly that origin through).
//   3. The next message edits the file: the Changes tab shows the old and the new text, and the Code tab (opened on
//      the file before, left for the Preview) holds the new text — so does it after Go back.
//   4. Stop ends a running turn at once; the reply says it was stopped.

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];

/** Send in the CURRENT thread (h.submit starts a new one, which would unbind the project). */
const send = (/** @type {any} */ h, /** @type {string} */ text) => h.eval((v) => {
    const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input'));
    const form = /** @type {HTMLFormElement} */ (document.getElementById('chat-form'));
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
    if (setter && setter.set) setter.set.call(input, v); else input.value = v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    form.requestSubmit();
    return true;
}, text);

/** A wait that says what it waited for when it times out (the harness adds the line; this adds the row). */
const named = async (/** @type {string} */ what, /** @type {Promise<any>} */ p) => {
    try { return await p; } catch (e) { throw new Error(`${what}: ${/** @type {Error} */ (e).message}`); }
};

/** The n-th assistant row once it is no longer streaming. */
const settled = (/** @type {any} */ h, /** @type {number} */ n) => named(`assistant row ${n} settled`, h.waitFor((k) => {
    const rows = Array.from(document.querySelectorAll('#lolchat .chat-msg.assistant'));
    const r = rows[k - 1];
    const st = r && r.getAttribute('data-status');
    if (!r || !st || st === 'streaming') return null;
    const body = r.querySelector('.chat-body');
    const reasoning = r.querySelector('.chat-reasoning');
    const stats = r.querySelector('.chat-stats');
    return { status: st, text: body ? body.textContent : '', reasoning: reasoning ? reasoning.textContent : '', stats: stats ? stats.textContent.trim() : '' };
}, { timeout: 20000, args: [n] }));

/** A fresh LOL Vibe with a project of that name open; its id. */
const opened = async (/** @type {any} */ h, /** @type {string} */ name) => {
    await h.fresh();
    await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
    await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
    await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
    await h.eval((v) => { /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = v; /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit(); return true; }, name);
    return h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? s.projectId : null; }, { timeout: 15000 });
};

const panel = (/** @type {any} */ h) => h.eval(() => (window.LolChat.debug.project ? window.LolChat.debug.project.state() : null));

export default [
    {
        name: 'k24-the-ide-binds-a-project-the-agent-writes-and-edits-it-and-the-preview-shows-it',
        needsMock: true,
        timeoutMs: 180000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            h.eq(await h.eval(() => !!(window.lol && window.lol.studio)), true, 'the harness wired the runner (build/main/studio.js)');

            // 1. Open the Project panel, make a project.
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                const input = /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in'));
                input.value = 'cube';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            const bound = await h.waitFor(() => {
                const s = window.LolChat.debug.project && window.LolChat.debug.project.state();
                return s && s.projectId && s.serveUrl ? s : null;
            }, { timeout: 15000 });
            h.assert(/^cube-[a-z0-9]{8}$/.test(bound.projectId), `a project id: ${bound.projectId}`);
            h.assert(/^http:\/\/127\.0\.0\.1:\d+\/$/.test(bound.serveUrl), `served on loopback: ${bound.serveUrl}`);
            const stored = await h.eval(async () => {
                const app = window.LolChat.app;
                const th = await app.repo.getThread(app.state.threadId);
                return th && th.studio ? th.studio.projectId : null;
            });
            h.eq(stored, bound.projectId, 'the thread is bound to the project in the store');

            // The model line follows the picker: the default (`assistant`, Qwen3.8 behind the alias) is good at edits;
            // a person switching to gemma4 gets the warning at once; switching back clears it.
            const line = (/** @type {RegExp} */ re, /** @type {boolean} */ warn) => h.waitFor((src, w) => {
                const p = document.querySelector('#lolchat .chat-proj-model');
                return p && new RegExp(src).test(p.textContent || '') && p.classList.contains('is-warn') === w ? p.textContent : null;
            }, { timeout: 20000, args: [re.source, warn] });
            h.assert(/Qwen3\.8/.test(await line(/good at editing code/, false)), 'judged on the model behind the alias');
            const pick = (/** @type {string} */ id) => h.eval((v) => {
                const s = /** @type {HTMLSelectElement} */ (document.getElementById('chat-model'));
                s.value = v;
                s.dispatchEvent(new Event('change', { bubbles: true }));
                return s.value;
            }, id);
            h.eq(await pick('gemma4:12b'), 'gemma4:12b');
            await line(/weak at editing code/, true);
            await pick('assistant');
            await line(/good at editing code/, false);

            // Share on the LAN: off by default; the toggle shows the address (the harness listens on loopback and
            // answers to a TEST-NET name), and turning it off clears it.
            h.eq((await panel(h)).lan, [], 'not shared by default');
            await h.click('#lolchat .chat-proj-share');
            const lan = await h.waitFor(() => {
                const s = window.LolChat.debug.project.state();
                const note = document.querySelector('#lolchat .chat-proj-share-note');
                return s.lan.length && note && /192\.0\.2\.10/.test(note.textContent || '') ? s.lan : null;
            }, { timeout: 20000 });
            h.assert(/^http:\/\/192\.0\.2\.10:\d+\/$/.test(lan[0]), `the LAN address: ${lan[0]}`);
            h.eq(await h.eval(() => document.querySelector('#lolchat .chat-proj-share').getAttribute('aria-pressed')), 'true');
            await h.click('#lolchat .chat-proj-share');
            await h.waitFor(() => (window.LolChat.debug.project.state().lan.length ? null : true), { timeout: 20000 });
            // Shared again: the address typed in a headset still works. Its number held by another program: another one, and the line says so, the panel drawn again too.
            await h.click('#lolchat .chat-proj-share');
            h.eq(await h.waitFor(() => { const l = window.LolChat.debug.project.state().lan; return l.length ? l : null; }, { timeout: 20000 }), lan, 'the same address');
            await h.click('#lolchat .chat-proj-share'); await h.waitFor(() => (window.LolChat.debug.project.state().lan.length ? null : true), { timeout: 20000 });
            const other = http.createServer(); await new Promise((ok, no) => { other.once('error', no); other.listen(Number(new URL(lan[0]).port), '127.0.0.1', () => ok(true)); });
            try {
                await h.click('#lolchat .chat-proj-share');
                const now = await h.waitFor(() => { const l = window.LolChat.debug.project.state().lan; const n = document.querySelector('#lolchat .chat-proj-share-note'); return l.length && n ? [l[0], n.textContent] : null; }, { timeout: 20000 });
                h.assert(now[0] !== lan[0] && now[1].includes(now[0]) && /Another program on this computer uses the number it had before/.test(now[1]), now.join(' | '));
                h.note(now[1]);
            } finally { other.close(); }
            await h.click('#lolchat .chat-proj-share'); await h.waitFor(() => (window.LolChat.debug.project.state().lan.length ? null : true), { timeout: 20000 });

            // 2. The agent writes the page.
            await send(h, 'write index.html: <h1 id="hi">hello</h1>');
            const first = await settled(h, 1);
            h.eq(first.status, 'done', `the agent's reply: ${first.text}`);
            h.assert(/Done\. I saw: write index\.html/.test(first.text), `the agent answered: ${first.text}`);
            h.assert(!/Earlier in this conversation/.test(first.text), 'no recap on a first message');
            h.assert(/→ write index\.html ✓/.test(first.reasoning), `the step log: ${first.reasoning}`);
            h.assert(/^1 step · \d+\.\d s$/.test(first.stats), `steps and seconds, never tok/s: ${first.stats}`);
            const shown = await h.waitFor(() => {
                const s = window.LolChat.debug.project.state();
                return s.files.includes('index.html') && s.frame ? s : null;
            }, { timeout: 15000 });
            h.assert(shown.frame.startsWith(`${bound.serveUrl}index.html?r=`), `the Preview shows the served page: ${shown.frame}`);
            const page = await h.eval(async (url) => (await fetch(url)).text(), `${bound.serveUrl}index.html`);
            h.eq(page, '<h1 id="hi">hello</h1>', 'the page the agent wrote is what the server serves');
            const inFrame = await h.waitFor(() => {
                const f = /** @type {HTMLIFrameElement|null} */ (document.querySelector('#lolchat .chat-proj-frame'));
                return f && f.getBoundingClientRect().height > 100 ? true : null;
            }, { timeout: 20000 });
            h.assert(inFrame, 'the Preview frame is on screen');
            const dropped = (await h.windowOpens()).filter((w) => w.frameNavigate && String(w.url).startsWith(bound.serveUrl));
            h.eq(dropped, [], 'main\'s frame veto let the served page in (an empty frame would look the same)');

            // The Code tab follows the files whichever tab is up: open index.html there, go back to the Preview; after
            // the next reply the Code tab holds the agent's edit (a stale one's Save was refused).
            await h.eval(() => {
                const b = Array.from(document.querySelectorAll('#lolchat .chat-proj-file')).find((x) => x.textContent === 'index.html');
                /** @type {any} */ (b).click();
                return true;
            });
            await h.waitFor(() => (/hello/.test(/** @type {HTMLTextAreaElement} */ (document.querySelector('#lolchat .chat-proj-code')).value) ? true : null), { timeout: 20000 });
            h.eq((await panel(h)).tab, 'code', 'a text file opens in the Code tab');
            await h.click('#lolchat .chat-proj-tab-preview');

            // 3. The agent edits it; the Changes tab shows the edit.
            await send(h, 'replace hello with world in index.html');
            const second = await settled(h, 2);
            h.eq(second.status, 'done');
            h.assert(/→ edit index\.html ✓ \(1 change\)/.test(second.reasoning), `the edit step: ${second.reasoning}`);
            await h.click('#lolchat .chat-proj-tab-changes');
            const diff = await h.waitFor(() => {
                const pre = document.querySelector('#lolchat .chat-proj-pane-changes:not([hidden]) .chat-proj-diff');
                return pre ? pre.textContent : null;
            }, { timeout: 20000 });
            h.assert(/- hello/.test(diff) && /\+ world/.test(diff), `the Changes tab: ${diff}`);
            await h.screenshot('k24-ide-changes');
            await h.click('#lolchat .chat-proj-tab-code');
            await h.waitFor(() => (/world/.test(/** @type {HTMLTextAreaElement} */ (document.querySelector('#lolchat .chat-proj-code')).value) ? true : null), { timeout: 20000 });
            h.eq((await panel(h)).tab, 'code');

            // History (projectGit.ts): each reply is a commit; going back is a new commit, so it can be undone too.
            await h.click('#lolchat .chat-proj-tab-history');
            const log = await h.waitFor(() => {
                const s = window.LolChat.debug.project.state();
                const pre = document.querySelector('#lolchat .chat-proj-pane-history:not([hidden]) .chat-proj-diff');
                return s.history.length === 2 && pre ? { history: s.history, diff: pre.textContent } : null;
            }, { timeout: 20000 });
            h.eq(log.history, ['Agent: replace hello with world in index.html', 'Agent: write index.html: <h1 id="hi">hello</h1>'], 'one commit per reply, newest first');
            h.assert(/- <h1 id="hi">hello<\/h1>/.test(log.diff) && /\+ <h1 id="hi">world<\/h1>/.test(log.diff), `the newest commit's diff: ${log.diff}`);
            await h.click('#lolchat .chat-proj-commit-row:nth-child(2) .chat-proj-commit');
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-go-back') ? true : null), { timeout: 20000 });
            await h.click('#lolchat .chat-proj-go-back');
            const after = await h.waitFor(() => {
                const s = window.LolChat.debug.project.state();
                return s.history.length === 3 ? s.history : null;
            }, { timeout: 20000 });
            h.eq(after[0], 'Back to: Agent: write index.html: <h1 id="hi">hello</h1>');
            h.eq(await h.eval(async (url) => (await fetch(url)).text(), `${bound.serveUrl}index.html`), '<h1 id="hi">hello</h1>', 'the page is back to the first reply');
            await h.waitFor(() => (/hello/.test(/** @type {HTMLTextAreaElement} */ (document.querySelector('#lolchat .chat-proj-code')).value) ? true : null), { timeout: 20000 });
            await h.screenshot('k24-ide-history');

            // GitHub: an https address only; a token is kept (the field clears, the page never reads it back); a push to
            // an unreachable host is a sentence. (The real protocol is tested in project-git-remote.test.mjs.)
            const gitNote = () => h.eval(() => (document.querySelector('#lolchat .chat-proj-git-note') || {}).textContent || '');
            const typeInto = (/** @type {string} */ sel, /** @type {string} */ v) => h.eval((s, x) => {
                const i = /** @type {HTMLInputElement} */ (document.querySelector(s)); i.value = x; return true;
            }, sel, v);
            await h.eval(() => { /** @type {any} */ (document.querySelector('#lolchat .chat-proj-git')).open = true; return true; });
            await typeInto('#lolchat .chat-proj-remote-in', 'http://example.com/me/site.git');
            await h.click('#lolchat .chat-proj-save-remote');
            const refused = await h.waitFor(() => {
                const n = document.querySelector('#lolchat .chat-proj-git-note');
                return n && /https:\/\//.test(n.textContent || '') ? n.textContent : null;
            }, { timeout: 20000 });
            h.assert(/Type the https:\/\/ address/.test(refused), `an http address is refused in words: ${refused}`);
            await typeInto('#lolchat .chat-proj-remote-in', 'https://127.0.0.1:9/me/site.git');
            await h.click('#lolchat .chat-proj-save-remote');
            await h.waitFor(() => (/Address saved/.test((document.querySelector('#lolchat .chat-proj-git-note') || {}).textContent || '') ? true : null), { timeout: 20000 });
            h.assert(/No token for 127\.0\.0\.1:9/.test(await h.eval(() => document.querySelector('#lolchat .chat-proj-token-note').textContent)), 'says how to get a token');
            await typeInto('#lolchat .chat-proj-token-in', 'ghp_harness_token_1');
            await h.click('#lolchat .chat-proj-save-token');
            await h.waitFor(() => (/A token is kept for 127\.0\.0\.1:9/.test((document.querySelector('#lolchat .chat-proj-token-note') || {}).textContent || '') ? true : null), { timeout: 20000 });
            h.eq(await h.eval(() => /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-token-in')).value), '', 'the token field clears');
            await h.click('#lolchat .chat-proj-push');
            await h.waitFor(() => (/Could not push \(127\.0\.0\.1:9\)/.test((document.querySelector('#lolchat .chat-proj-git-note') || {}).textContent || '') ? true : null), { timeout: 20000 });
            h.assert(!/ghp_/.test(await gitNote()), 'no token in any sentence');

            // graphify: the agent writes graphify-out/graph.json; clicked in the file list, it is DRAWN in the Preview by
            // the Computer's viewer, in the panel's own sandbox guest (not the served page).
            await send(h, 'write graphify-out/graph.json: {"nodes":[{"id":"a","label":"App","community":0},{"id":"b","label":"Store","community":1},{"id":"c","label":"View","community":1}],"links":[{"source":"a","target":"b","relation":"calls"},{"source":"a","target":"c","relation":"imports"}]}');
            h.eq((await settled(h, 3)).status, 'done');
            await h.waitFor(() => (window.LolChat.debug.project.state().files.includes('graphify-out/graph.json') ? true : null), { timeout: 20000 });
            await h.eval(() => {
                const b = Array.from(document.querySelectorAll('#lolchat .chat-proj-file')).find((x) => x.textContent === 'graphify-out/graph.json');
                /** @type {any} */ (b).click();
                return true;
            });
            const drawn = await h.waitFor(() => {
                const s = window.LolChat.debug.project.state();
                const mount = /** @type {any} */ (document.querySelector('#lolchat .chat-proj-graph'));
                return s.tab === 'preview' && s.graph && !/stopped|stalled/.test(s.graph) && mount && !mount.hidden && mount.querySelector('iframe') ? s : null;
            }, { timeout: 20000 });
            h.eq(drawn.frame, null, 'the graph replaces the served page in the Preview');
            await h.screenshot('k24-ide-graph');
            h.eq((await panel(h)).frame, null, 'the Preview frame is gone while another tab is up (hidden means idle)');

            // A project chat is neither measured nor gated: the agent is sent only the new message, never this history
            // (the in-app review, 2026-09-28). With the threshold at 1 token a normal chat would hold every Send for a
            // second click, so the one-click send of step 4 below is the gate's check; the meter's is here.
            const wasThreshold = await h.eval(() => { const c = window.LolChat.app.context; const was = c.threshold(); c.setThreshold(1); return was; });
            await h.eval(() => {
                const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input'));
                input.value = 'a draft the meter would count';
                input.dispatchEvent(new Event('input', { bubbles: true }));
                return true;
            });
            await h.sleep(900);
            h.eq(await h.eval(() => {
                const m = /** @type {HTMLElement|null} */ (document.querySelector('#lolchat .chat-meter'));
                return m && !m.hidden ? /agent’s memory/.test(m.title) && (m.querySelector('.chat-meter-text') || {}).textContent : null;
            }), '', 'the agent’s own ring (k65), never the plain chat’s count of the draft');

            // 4. Stop ends a running turn (sent with ONE click, the threshold at 1).
            await send(h, 'slow');
            await h.waitFor(() => (document.querySelector('#lolchat .chat-msg.assistant[data-status="streaming"]') ? true : null), { timeout: 20000 });
            await h.eval(() => { window.LolChat.app.controller.stop(); return true; });
            const third = await settled(h, 4);
            h.eq(third.status, 'aborted', 'Stop stopped the agent');
            h.eq(await h.eval(async () => (await window.lol.studio.status()).running), false, 'main has no turn running');
            await h.eval((v) => { window.LolChat.app.context.setThreshold(v); return true; }, wasThreshold);

            // 5. Keep going until done (owner, 2026-09-29): a person's switch; dsh's rounds become ONE reply whose step log
            //    shows each round, and the goal the agent completed. The mock acts out dsh's goal loop (test/mock-dsh.mjs).
            const keep = () => h.eval(() => { /** @type {HTMLButtonElement} */ (document.querySelector('#lolchat .chat-proj-keep')).click(); return true; });
            h.eq((await panel(h)).keepGoing, false, 'off by default');
            await keep();
            h.eq((await panel(h)).keepGoing, true, 'on for this project');
            h.assert(/at most 10/.test(await h.eval(() => (document.querySelector('#lolchat .chat-proj-keep-note') || {}).textContent || '')), 'the note says what it does');
            await send(h, 'rounds 2: finish the job');
            const loop = await settled(h, 5);
            h.eq(loop.status, 'done', `the loop ends done: ${loop.text}`);
            h.assert(/Round 1 of 10[\s\S]*Round 2 of 10[\s\S]*Goal done/.test(loop.reasoning), `the step log shows each round, then the goal done: ${loop.reasoning.slice(0, 300)}`);
            h.assert(/Goal complete after 2 rounds/.test(loop.text), 'the last round\'s words are the answer');
            await h.waitFor(() => {
                const f = window.LolChat.debug.project.state().files;
                return f.includes('round-1.txt') && f.includes('round-2.txt') ? true : null;
            }, { timeout: 20000 });

            //    Stop in the middle of a loop ends it at once, like any reply.
            await send(h, 'rounds 6: a long job');
            await h.waitFor(() => (/Round 1 of 10/.test((document.querySelectorAll('#lolchat .chat-msg.assistant')[5] || {}).textContent || '') ? true : null), { timeout: 20000 });
            await h.eval(() => { window.LolChat.app.controller.stop(); return true; });
            h.eq((await settled(h, 6)).status, 'aborted', 'Stop ends the loop');
            h.eq(await h.eval(async () => (await window.lol.studio.status()).running), false, 'no loop left running in main');
            await keep();
            h.eq((await panel(h)).keepGoing, false, 'and the switch goes off again');
        },
    },
    {
        // On a schedule (owner, 2026-09-29): a person starts it from the panel's form; the app then sends the message by
        // itself into THAT chat — even while another chat is on screen — and Stop ends it. A minute is 300 ms here.
        name: 'k24-schedule-sends-by-itself-into-its-own-chat-and-stops-when-stopped',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => { window.__lolChatTestFlags = Object.assign(window.__lolChatTestFlags || {}, { scheduleMinuteMs: 300 }); return true; });
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'clock';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            const bound = await h.waitFor(() => {
                const s = window.LolChat.debug.project && window.LolChat.debug.project.state();
                return s && s.projectId ? s : null;
            }, { timeout: 15000 });
            const projectThread = await h.eval(() => window.LolChat.app.state.threadId);
            h.eq(bound.schedule, null, 'no schedule until a person starts one');

            // The form: every 5 "minutes" (1.5 s here), the message, Start.
            await h.eval(() => { /** @type {HTMLButtonElement} */ (document.querySelector('#lolchat .chat-proj-sched')).click(); return true; });
            const refused = await h.eval(() => {
                /** @type {HTMLButtonElement} */ (document.querySelector('#lolchat .chat-proj-sched-start')).click();
                return (document.querySelector('#lolchat .chat-proj-sched-note') || {}).textContent || '';
            });
            h.assert(/Write the message/.test(refused), `no message, no schedule: ${refused}`);
            await h.eval(() => {
                /** @type {HTMLSelectElement} */ (document.querySelector('#lolchat .chat-proj-sched-kind')).value = 'every';
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-sched-min')).value = '5';
                /** @type {HTMLTextAreaElement} */ (document.querySelector('#lolchat .chat-proj-sched-text')).value = 'write tick.txt: tick';
                /** @type {HTMLButtonElement} */ (document.querySelector('#lolchat .chat-proj-sched-start')).click();
                return true;
            });
            const on = await h.waitFor(() => { const s = window.LolChat.debug.project.state().schedule; return s ? s : null; });
            h.eq(on.spec.every, 5);
            h.assert(/On: next run/.test(await h.eval(() => document.querySelector('#lolchat .chat-proj-sched-note').textContent)), 'the note says when');

            // The first run: a marked message in this chat, and the agent's reply, which writes the file.
            await h.waitFor(() => {
                const rows = Array.from(document.querySelectorAll('#lolchat .chat-msg.assistant'));
                const r = rows[0];
                return r && r.getAttribute('data-status') === 'done' ? true : null;
            }, { timeout: 20000 });
            h.assert(/⏰ write tick\.txt: tick/.test(await h.eval(() => (document.querySelector('#lolchat .chat-msg.user') || {}).textContent || '')), 'the scheduled message is marked ⏰');
            await h.waitFor(() => (window.LolChat.debug.project.state().files.includes('tick.txt') ? true : null), { timeout: 20000 });

            // Another chat on screen: the next run still goes into the project's chat, not this one.
            await h.eval(() => { window.LolChat.app.controller.newThread(); return true; });
            const other = await h.waitFor((was) => { const id = window.LolChat.app.state.threadId; return id && id !== was ? id : null; }, { args: [projectThread] });
            const countIn = (/** @type {string} */ id) => h.eval(async (tid) => {
                const app = window.LolChat.app;
                const path = await app.repo.getPath(tid, undefined);
                return path.filter((/** @type {any} */ m) => m.role === 'user' && /^⏰/.test(m.content || '')).length;
            }, id);
            const deadline = Date.now() + 20000;
            let n = 0;
            while (Date.now() < deadline && (n = await countIn(projectThread)) < 2) await h.sleep(300);
            h.assert(n >= 2, `a second run went into the project's chat (${n})`);
            h.eq(await h.eval(() => document.querySelectorAll('#lolchat .chat-msg.user').length), 0, 'nothing landed in the chat on screen');
            h.eq(await countIn(other), 0);

            // Stop: back to the project's chat, stop the schedule, no more runs.
            await h.eval((id) => window.LolChat.app.controller.selectThread(id), projectThread);
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-sched-stop') ? true : null));
            await h.eval(() => {
                const box = /** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-proj-sched-box'));
                if (box.hidden) /** @type {HTMLButtonElement} */ (document.querySelector('#lolchat .chat-proj-sched')).click();
                /** @type {HTMLButtonElement} */ (document.querySelector('#lolchat .chat-proj-sched-stop')).click();
                return true;
            });
            await h.waitFor(() => (window.LolChat.debug.project.state().schedule === null ? true : null));
            const after = await countIn(projectThread);
            await h.sleep(2500);
            h.eq(await countIn(projectThread), after, 'stopped means no more runs');
        },
    },
    {
        // Plan first (STUDENT_PLAN_MODE_PLAN, owner 2026-11-20): with the switch on, the agent answers with a plan and its
        // write is refused (the mock dsh runs the REAL fence, which sees main's marker); the plan carries Go ahead and
        // Change the plan; Go ahead sends one message that is carried out, and the file lands. Its own project and chat:
        // a fresh agent session reads the thread's recap, and the mock would act on an older "slow" in it.
        name: 'k24-plan-first-changes-nothing-until-go-ahead',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            // A chat bound to no project offers the switch too, off (PLAN_FIRST_NEW_CHAT_PLAN (b): the scenario below).
            h.eq(await h.eval(() => (document.querySelector('#lolchat .chat-composer-tools .chat-plan-first') || { getAttribute: () => null }).getAttribute('aria-pressed')), 'false', 'a plain chat offers the switch, off');
            const emptyText = () => h.eval(() => (document.querySelector('#chat-empty') || {}).textContent || '');
            h.assert(/press Project/.test(await emptyText()), 'a plain chat\'s empty state points to Project');
            // A slow computer reads the new chat's record after the panel has bound it: that old reading must not win, even for
            // an instant (GitHub's Mac, 2027-01-01: "press Project" came back, 12 ms long here).
            await h.eval(() => { const r = window.LolChat.app.repo; const was = r.getThread; r.getThread = async (/** @type {any[]} */ ...x) => { const th = await was.apply(r, x); await new Promise((ok) => setTimeout(ok, 400)); return th; }; window.slowGone = () => { r.getThread = was; };
                window.emptyTold = []; const el = document.querySelector('#chat-empty'); new MutationObserver(() => window.emptyTold.push(/press Project/.test(el.textContent || '') ? 'press Project' : 'the agent')).observe(el, { childList: true, subtree: true, characterData: true }); return true; });
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'planned';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            const firstId = (await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId ? s : null; }, { timeout: 15000 })).projectId;

            // The switch sits beside the message box, for this chat (STUDENT_PLAN_MODE_PLAN as approved, 2026-11-21).
            await h.waitFor(() => (document.querySelector('#lolchat .chat-composer-tools .chat-plan-first') ? true : null), { timeout: 10000 });
            const bound = await emptyText();
            await new Promise((ok) => setTimeout(ok, 1000)); const told = await h.eval(() => { window.slowGone(); return window.emptyTold; });
            h.assert(told.includes('the agent') && !told.slice(told.indexOf('the agent')).includes('press Project'), `an old reading of the chat brought "press Project" back: ${told.join(', ')}`);
            h.assert(/coding agent answers it/.test(bound) && !/press Project/.test(bound), `a bound chat's empty state names the coding agent: ${bound}`);
            const flip =() => h.eval(() => { /** @type {HTMLButtonElement} */ (document.querySelector('#lolchat .chat-composer-tools .chat-plan-first')).click(); return true; });
            h.eq((await panel(h)).planFirst, false, 'off by default');
            await flip();
            h.eq((await panel(h)).planFirst, true, 'on for this chat');
            h.eq(await h.eval(() => (document.querySelector('#lolchat .chat-composer-tools .chat-plan-first') || {}).getAttribute('aria-pressed')), 'true', 'the switch shows it');
            h.assert(/changes nothing/.test(await h.eval(() => (document.querySelector('#lolchat .chat-composer-above') || {}).textContent || '')), 'the note above the message box says what it does');
            await h.screenshot('k24-plan-first-on');

            // 1. The plan: the agent's write is refused, and the reply says why in its step log.
            await send(h, 'write planned.txt: approved');
            const plan = await settled(h, 1);
            h.eq(plan.status, 'done', `the plan ends done: ${plan.text}`);
            h.assert(/planning: nothing is changed/.test(plan.reasoning), `the step log shows the refused write: ${plan.reasoning.slice(0, 300)}`);
            h.assert(/Plan first: in this turn you cannot change any file/.test(plan.text), 'the agent was asked for a plan (the mock quotes its prompt)');
            h.assert(!(await panel(h)).files.includes('planned.txt'), 'no file while planning');
            const actions = (/** @type {number} */ k) => h.eval((i) => Array.from(document.querySelectorAll('#lolchat .chat-msg.assistant')[i].querySelectorAll('.chat-action')).map((b) => b.getAttribute('data-action')), k);
            const first = await actions(0);
            h.assert(first.includes('plan-go-ahead') && first.includes('plan-change'), `the plan carries its two buttons: ${first}`);
            // G14 (the owner, 2026-11-23: "the buttons are very small and not really visible"): on the newest reply they
            // show with no pointer over it, as buttons a student sees, Go ahead in the accent colour.
            const look = (/** @type {number} */ k) => h.eval((i) => {
                const row = document.querySelectorAll('#lolchat .chat-msg.assistant')[i];
                const go = /** @type {HTMLElement|null} */ (row.querySelector('[data-action="plan-go-ahead"]'));
                const cs = go ? getComputedStyle(go) : null;
                const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
                const probe = document.createElement('i'); probe.style.color = accent; document.body.appendChild(probe);
                const accentRgb = getComputedStyle(probe).color; probe.remove();
                return { hovered: row.matches(':hover'), opacity: getComputedStyle(/** @type {Element} */ (row.querySelector('.chat-actions'))).opacity,
                    shown: !!go && cs.display !== 'none', size: cs ? parseFloat(cs.fontSize) : 0, accent: !!cs && cs.backgroundColor === accentRgb };
            }, k);
            const seen = await look(0);
            h.assert(seen.shown && (seen.opacity === '1' || seen.hovered), `the newest plan's buttons show without a hover: ${JSON.stringify(seen)}`);
            h.assert(seen.size >= 13 && seen.accent, `Go ahead reads as the button to press: ${JSON.stringify(seen)}`);
            await h.screenshot('k24-plan-first-plan');

            // 2. Change the plan: the cursor goes to the message box.
            await h.eval(() => { /** @type {HTMLButtonElement} */ (document.querySelectorAll('#lolchat .chat-msg.assistant')[0].querySelector('[data-action="plan-change"]')).click(); return true; });
            h.eq(await h.eval(() => (document.activeElement ? document.activeElement.id : '')), 'chat-input', 'Change the plan puts the cursor in the message box');
            const hint = () => h.eval(() => /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')).placeholder);
            h.eq(await hint(), 'Say what to change in the plan, then send it: the agent plans again.', 'and the message box says what to write there');

            // 3. Go ahead: one message, carried out in the same agent session; the file lands; that reply is no plan.
            await h.eval(() => { /** @type {HTMLButtonElement} */ (document.querySelectorAll('#lolchat .chat-msg.assistant')[0].querySelector('[data-action="plan-go-ahead"]')).click(); return true; });
            const done = await settled(h, 2);
            h.eq(done.status, 'done', `carried out: ${done.text}`);
            await h.waitFor(() => (window.LolChat.debug.project.state().files.includes('planned.txt') ? true : null), { timeout: 20000 });
            const asked = await h.eval(async () => {
                const app = window.LolChat.app;
                const path = await app.repo.getPath(app.state.threadId, undefined);
                return path.filter((/** @type {any} */ m) => m.role === 'user').map((/** @type {any} */ m) => String(m.content || ''));
            });
            h.assert(/^Carry out the plan above\.\nAnswer in the language of my own words: “/.test(asked[asked.length - 1]) && asked[asked.length - 1].includes(asked[0].slice(0, 20)), `Go ahead sent its one sentence, and the person's first words: ${asked[asked.length - 1]}`);
            const second = await actions(1);
            h.assert(!second.includes('plan-go-ahead'), `the carried-out reply has no Go ahead: ${second}`);
            h.assert(!(await look(0)).shown, 'an older plan offers no Go ahead: it would carry out the newest plan, not that one');
            h.assert((await hint()) !== 'Say what to change in the plan, then send it: the agent plans again.', 'the usual hint of the message box is back once a message was sent');

            await flip();
            h.eq((await panel(h)).planFirst, false, 'and the switch goes off again');
            h.eq(await h.eval(() => (document.querySelector('#lolchat .chat-composer-above') || {}).textContent || ''), '', 'and its note');

            // A git address typed for this project and not saved is not carried to the next one (the field keeps what a
            // person typed since the k24 fix, so binding another project must clear it).
            await h.eval(() => {
                /** @type {any} */ (document.querySelector('#lolchat .chat-proj-git')).open = true;
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-remote-in')).value = 'https://example.org/typed-not-saved.git';
                return true;
            });
            await h.click('#lolchat .chat-proj-other');
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'second';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            const secondId = await h.waitFor((was) => { const s = window.LolChat.debug.project.state(); return s.projectId && s.projectId !== was ? s.projectId : null; }, { timeout: 15000, args: [firstId] });
            await h.sleep(500);   // loadRemote's answer for the new project, which fills only an empty field
            h.eq(await h.eval(() => /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-remote-in')).value), '', 'the other project\'s typed address is gone');

            // PLAN_FIRST_NEW_CHAT_PLAN (a): a new chat opened from a project's chat stays in that project, its panel open,
            // the switch beside the message box before its first message, off (the default, DECISIONS 2026-11-24).
            const was = await h.eval(() => window.LolChat.app.state.threadId);
            await h.click('#chat-new');
            await h.waitFor((w) => (window.LolChat.app.state.threadId !== w && /coding agent answers it/.test((document.querySelector('#chat-empty') || {}).textContent || '') ? true : null), { timeout: 10000, args: [was] });
            h.eq((await panel(h)).projectId, secondId, "a new chat from a project's chat is in that project");
            h.eq(await h.eval(() => window.LolChat.app.work.current()), 'project', '...its Project panel open');
            h.eq(await h.eval(() => (document.querySelector('#lolchat .chat-composer-tools .chat-plan-first') || { getAttribute: () => null }).getAttribute('aria-pressed')), 'false', '...Plan first beside the message box, off');
            await h.screenshot('k24-plan-first-new-chat-in-project');
            const stored = await h.waitFor(async () => {
                const th = await window.LolChat.app.repo.getThread(window.LolChat.app.state.threadId);
                return th && th.studio && th.studio.panel === 'project' ? th.studio : null;
            }, { timeout: 10000 });
            h.eq(stored.projectId, secondId, '...and its stored studio keeps the project and the open panel, for when it is opened again');
            // ...and before its first message, Other project takes it out of that project (2026-12-23, on the owner's
            // client: the panel read the project back from its copy of the chat it came from, so the click did nothing).
            // The project's chat opened again first, from the store, as a person clicks it in the list.
            await h.eval((id) => window.LolChat.app.controller.selectThread(id), was);
            await h.waitFor(async (id) => (window.LolChat.app.state.threadId === id && window.LolChat.debug.project.state().projectId ? true : null), { timeout: 10000, args: [was] });
            await h.click('#chat-new');
            await h.waitFor((w) => (window.LolChat.app.state.threadId !== w && window.LolChat.debug.project.state().projectId ? true : null), { timeout: 10000, args: [was] });
            await h.click('#lolchat .chat-proj-other');
            await h.sleep(400);
            h.eq(await h.eval(() => window.LolChat.debug.project.state().projectId || ''), '', 'Other project on an inherited new chat unbinds it');
            h.assert(await h.eval(() => !!document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in')), '...and offers to pick or make one');
            // ...and the project made there shows its page when the reply ends (2026-12-29, the real client: "There is no
            // index.html yet" over a page the agent had written; the panel still held the chat before this one).
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'suite';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project.state(); return /^suite-/.test(s.projectId) && s.serveUrl ? true : null; }, { timeout: 15000 });
            await send(h, 'write index.html: <p>the next one</p>');
            await h.waitFor(() => { const s = window.LolChat.debug.project.state(); return s.files.includes('index.html') && s.frame ? true : null; }, { timeout: 20000 });
            // A temporary chat stays plain, whatever was open.
            await h.eval(() => { window.LolChat.app.controller.newThread({ ephemeral: true }); return true; });
            await h.waitFor(() => (/press Project/.test((document.querySelector('#chat-empty') || {}).textContent || '') ? true : null), { timeout: 10000 });
            h.eq(await h.eval(() => window.LolChat.app.work.current()), null, 'a temporary chat: no project, the workbench closed');
            // A new chat from a plain chat stays plain (AP.1).
            await h.click('#chat-new');
            await h.waitFor(() => (/press Project/.test((document.querySelector('#chat-empty') || {}).textContent || '') ? true : null), { timeout: 10000 });
            h.eq(await h.eval(() => window.LolChat.app.work.current()), null, 'a new chat from a plain chat: plain');
        },
    },
    {
        // PLAN_FIRST_NEW_CHAT_PLAN (b), the owner 2026-11-23 ("it is good practice to elaborate a plan rather than start
        // coding right away"): Plan first pressed in a chat with no project asks for one; the chat plans first once in it.
        name: 'k24-plan-first-in-a-plain-chat',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            const pressed = () => h.eval(() => (document.querySelector('#lolchat .chat-composer-tools .chat-plan-first') || { getAttribute: () => null }).getAttribute('aria-pressed'));
            const press = () => h.eval(() => { /** @type {HTMLButtonElement} */ (document.querySelector('#lolchat .chat-composer-tools .chat-plan-first')).click(); return true; });
            const above = () => h.eval(() => (document.querySelector('#lolchat .chat-composer-above') || {}).textContent || '');
            h.eq(await pressed(), 'false', 'a plain chat offers Plan first, off');
            await press();
            await h.waitFor(() => { const st = document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-status'); return st && /Plan first works in a project/.test(st.textContent || '') ? true : null; }, { timeout: 10000 });
            h.eq(await pressed(), 'true', 'the Project panel asks for a project, and the switch keeps the wish');
            h.eq(await above(), '', 'no note above the message box yet: nothing plans before a project');
            await h.screenshot('k24-plan-first-asks-for-a-project');
            await press();
            h.eq(await pressed(), 'false', 'pressed again: the wish is dropped');
            await press();
            h.eq(await pressed(), 'true', 'and asked again');
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'wished';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.planFirst ? true : null; }, { timeout: 15000 });
            h.eq(await pressed(), 'true', 'the project made from there: the chat plans first');
            h.assert(/changes nothing/.test(await above()), 'the note above the message box says what it does');
            await send(h, 'write wished.txt: yes');
            const plan = await settled(h, 1);
            h.assert(/Plan first: in this turn you cannot change any file/.test(plan.text), 'the first reply is a plan (the mock quotes its prompt)');
            h.assert(!(await panel(h)).files.includes('wished.txt'), 'no file while planning');
        },
    },
    {
        // Review 2026-11-15 M2, walked as a student (night n° 13): a reading list kept in the browser, a book added, LlmOnLan
        // "restarted" (the studio disposed as on quit and made again on the same data folder, the page reloaded), and the
        // book is still there because the Preview came back on the same origin. The page reports its list to the parent
        // (a cross-origin frame's DOM is out of reach) and takes a book by postMessage, as a form would add it.
        name: 'k24-preview-keeps-its-page-data-across-a-restart',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const PAGE = '<h1>My books</h1><ul id="l"></ul><script>const get=()=>JSON.parse(localStorage.getItem("books")||"[]");'
                + 'const show=()=>{const b=get();document.getElementById("l").innerHTML=b.map((x)=>"<li>"+x+"</li>").join("");parent.postMessage({books:b},"*");};'
                + 'addEventListener("message",(e)=>{if(!e.data)return;if(e.data.add&&!get().includes(e.data.add))localStorage.setItem("books",JSON.stringify([...get(),e.data.add]));show();});show();</script>';
            const listen = () => h.eval(() => {
                /** @type {any} */ (window).__books = null;
                addEventListener('message', (e) => { if (e.data && Array.isArray(e.data.books)) /** @type {any} */ (window).__books = e.data.books; });
                return true;
            });
            const books = async (/** @type {string} */ want) => {
                try {
                    return await h.waitFor((w) => {
                        const b = /** @type {any} */ (window).__books;
                        return Array.isArray(b) && JSON.stringify(b) === w ? b : null;
                    }, { timeout: 20000, args: [want] });
                } catch (e) {
                    const last = await h.eval(() => JSON.stringify(/** @type {any} */ (window).__books));
                    const s = await panel(h);
                    throw new Error(`the page reports ${want}: it last said ${last}, the Preview at ${s && s.frame} (${/** @type {Error} */ (e).message})`);
                }
            };
            const shown = () => named('the Preview frame', h.waitFor(() => {
                const s = window.LolChat.debug.project && window.LolChat.debug.project.state();
                const f = /** @type {HTMLIFrameElement|null} */ (document.querySelector('#lolchat .chat-proj-frame'));
                return s && s.serveUrl && s.files.includes('index.html') && f && f.getBoundingClientRect().height > 100 ? s : null;
            }, { timeout: 20000 }));

            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'books';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? true : null; }, { timeout: 15000 });
            await listen();
            await send(h, `write index.html: ${PAGE}`);
            const wrote = await settled(h, 1);
            h.eq(wrote.status, 'done', `the agent wrote the page: ${wrote.text}`);
            const before = await shown();
            await books('[]');
            // The Preview reloads itself after a reply: a message to a frame being replaced is lost, so post until the page
            // reports the book (the page adds a book once).
            await named('the page takes a book', h.waitFor(() => {
                const b = /** @type {any} */ (window).__books;
                if (Array.isArray(b) && b.includes('Dune')) return true;
                const f = /** @type {HTMLIFrameElement|null} */ (document.querySelector('#lolchat .chat-proj-frame'));
                if (f && f.contentWindow) f.contentWindow.postMessage({ add: 'Dune' }, '*');
                return null;
            }, { timeout: 20000 }));
            await books('["Dune"]');
            await h.screenshot('k24-preview-books-before-restart');

            // LlmOnLan quits and starts again on the same data folder.
            const threadId = await h.eval(() => window.LolChat.app.state.threadId);
            h.eq(await h.eval(() => /** @type {any} */ (window).lolHarness.restartStudio()), true, 'the studio restarted');
            await h.reload();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await listen();
            await h.eval(async (id) => { await window.LolChat.app.controller.selectThread(id); window.LolChat.app.work.open('project'); return true; }, threadId);
            const after = await shown();
            h.eq(after.serveUrl, before.serveUrl, 'the Preview came back on the same origin');
            // The page reported at its load, maybe before this window listened: ask for its list (never an add, which would
            // put a lost book back), until it answers.
            const said = await named('the page answers after the restart', h.waitFor(() => {
                const b = /** @type {any} */ (window).__books;
                if (Array.isArray(b)) return b;
                const f = /** @type {HTMLIFrameElement|null} */ (document.querySelector('#lolchat .chat-proj-frame'));
                if (f && f.contentWindow) f.contentWindow.postMessage({ list: 1 }, '*');
                return null;
            }, { timeout: 20000 }));
            h.eq(said, ['Dune'], 'the book is still there');
            await h.screenshot('k24-preview-books-after-restart');
        },
    },
    {
        // Night n° 13: Gemma 4 26B on Ollama sometimes thinks, then stops, with no text and no tool call (3 tasks of 90).
        // The reply must say nothing was done, and how to go on, not send the student to the Changes tab.
        name: 'k24-an-agent-turn-that-did-nothing-says-so',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'idle';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId ? true : null; }, { timeout: 15000 });
            await send(h, 'think-only: add a footer');
            const r = await settled(h, 1);
            h.eq(r.status, 'done', `the reply ended: ${r.text}`);
            h.assert(/stopped before it did anything: nothing changed/.test(r.text), `it says nothing was done: ${r.text}`);
            h.assert(!/Changes tab/.test(r.text), 'and does not point to the Changes tab');
            h.assert(/explore the codebase/.test(r.reasoning), `its thought is in the step log: ${r.reasoning}`);
            await h.screenshot('k24-agent-did-nothing');
        },
    },
    {
        // DROP_TO_MESSAGE_PLAN (approved 2026-12-08; it replaces PICTURE_TO_PAGE step 2's paste into refs/): a picture
        // pasted or dropped in ANY LOL Vibe chat becomes a chip that goes with the message, for a model the farm marks as
        // seeing (a blind one is refused in words that name the model behind the alias); Shift + drop, or the chip's own
        // menu, puts it in the project's refs/ with the sentence; an SVG still goes to refs/ in a project chat. Sent: a
        // plain chat's request carries the picture as image_url and the thread shows it; the agent gets picture blocks.
        name: 'k24-a-picture-goes-with-the-message-and-shift-puts-it-in-refs',
        needsMock: true,
        timeoutMs: 180000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            // A real paste: a PNG drawn on a canvas, or an SVG, in a DataTransfer, on the message box.
            const paste = (/** @type {string} */ kind, /** @type {string} */ name) => h.eval(async (k, n) => {
                const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input'));
                let file;
                if (k === 'svg') file = new File(['<svg xmlns="http://www.w3.org/2000/svg" width="80" height="20"><text x="2" y="15">Hello</text></svg>'], n, { type: 'image/svg+xml' });
                else {
                    const c = document.createElement('canvas'); c.width = 64; c.height = 40;
                    const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); x.fillStyle = '#c0392b'; x.fillRect(0, 0, 64, 40);
                    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
                    file = new File([/** @type {Blob} */ (blob)], n, { type: 'image/png' });
                }
                const dt = new DataTransfer(); dt.items.add(file);
                const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
                input.dispatchEvent(ev);
                return ev.defaultPrevented;
            }, kind, name);
            // A drop on the chat, with or without Shift (the drop's own shiftKey, as a real Shift-drag gives it).
            const drop = (/** @type {string} */ name, /** @type {boolean} */ shift) => h.eval(async (n, sh) => {
                const c = document.createElement('canvas'); c.width = 40; c.height = 40;
                const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); x.fillStyle = '#27ae60'; x.fillRect(0, 0, 40, 40);
                const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
                const dt = new DataTransfer(); dt.items.add(new File([/** @type {Blob} */ (blob)], n, { type: 'image/png' }));
                const ev = new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true, shiftKey: sh });
                window.LolChat.app.els.main.dispatchEvent(ev);
                return ev.defaultPrevented;
            }, name, shift);
            const box = () => h.eval(() => /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')).value);
            const chips = () => h.eval(() => Array.from(document.querySelectorAll('#lolchat .chat-chip[data-type="image"]')).length);
            const toast = (/** @type {RegExp} */ re) => h.waitFor((src) => (Array.from(document.querySelectorAll('.chat-toast')).some((t) => new RegExp(src).test(t.textContent || '')) ? true : null), { timeout: 10000, args: [re.source] });
            const pickModel = async (/** @type {string} */ id) => {
                await h.eval((m) => {
                    const s = /** @type {HTMLSelectElement} */ (document.getElementById('chat-model'));
                    s.value = m; s.dispatchEvent(new Event('change', { bubbles: true }));
                    return true;
                }, id);
                // What a Send will use: the picker's value (a chat with no thread yet keeps it there, not on a thread).
                await h.waitFor((m) => (window.LolChat.app.picker && window.LolChat.app.picker.value() === m ? true : null), { timeout: 10000, args: [id] });
            };

            // 1. A plain chat, its model the farm's default (assistant, a model behind it that the farm does not mark as
            //    seeing): the paste is taken, and refused in words that name the model behind the alias (the owner).
            h.eq(await paste('png', 'image.png'), true, 'a plain chat takes a pasted picture');
            await toast(/This chat’s model \(assistant: .+\) does not see pictures/);
            h.eq(await chips(), 0, 'no chip for a model that does not see');
            h.eq(await box(), '', 'nothing in the box');

            // 2. A model the farm marks as seeing: a chip; an SVG is explained; Shift asks for a project; the drag line.
            await pickModel('gemma4:12b');
            await paste('png', 'image.png');
            await h.waitFor(() => (document.querySelectorAll('#lolchat .chat-chip[data-type="image"] .chat-chip-thumb').length === 1 ? true : null), { timeout: 10000 });
            await paste('svg', 'Frame 1.svg');
            await toast(/An SVG is text/);
            h.eq(await drop('logo.png', true), true, 'a Shift-drop in a plain chat is taken');
            await toast(/this chat has none/);
            h.eq(await chips(), 1, 'Shift never sends it to the model instead');
            const over = await h.eval(() => {
                const dt = new DataTransfer(); dt.items.add(new File(['x'], 'a.png', { type: 'image/png' }));
                const ev = new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true });
                window.LolChat.app.els.main.dispatchEvent(ev);
                const hint = document.querySelector('#lolchat .chat-drop-hint');
                return { shown: !!hint && !hint.classList.contains('hidden'), text: hint ? hint.textContent : '' };
            });
            // (The effect it sets, "copy", is checked on a real drag in k34: Chromium ignores it on a page-made DataTransfer.)
            h.assert(over.shown && /Hold Shift: into the project’s code/.test(over.text), `the drag line: ${JSON.stringify(over)}`);
            await h.screenshot('k24-picture-chip');

            // 3. Sent: the farm gets the picture as an image_url part with the text, and the thread shows it.
            await h.eval(() => { /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')).value = 'what colour is this?'; /** @type {HTMLFormElement} */ (document.getElementById('chat-form')).requestSubmit(); return true; });
            await settled(h, 1);
            const body = await h.mock.lastBody();
            const user = [...body.messages].reverse().find((/** @type {any} */ m) => m.role === 'user');
            h.assert(Array.isArray(user.content), 'the user message is a parts array');
            h.eq(user.content.map((/** @type {any} */ p) => p.type).join(','), 'text,image_url', 'the text, then the picture');
            h.assert(/^data:image\/jpeg;base64,/.test(user.content[1].image_url.url), 'the JPEG the intake made');
            await h.waitFor(() => { const img = /** @type {HTMLImageElement|null} */ (document.querySelector('#lolchat .chat-msg.user .chat-part-image')); return img && /^data:image\/jpeg/.test(img.src) ? true : null; }, { timeout: 10000 });
            h.eq(await chips(), 0, 'the tray is empty after Send');
            // Kept as the chat's own attachment (privacy.md: deleted with the chat; the export lists a chat's attachments by
            // its id and writes their bytes, ui/transfer.mjs, transfer.test.mjs's round trip).
            const kept = await h.eval(async () => { const app = window.LolChat.app; const a = await app.repo.listAttachments(app.state.threadId); return a.map((x) => ({ mime: x.mime, size: x.size, bytes: x.blob ? x.blob.size : 0 })); });
            h.eq(kept.length, 1, `one attachment in this chat: ${JSON.stringify(kept)}`);
            h.assert(kept[0].mime === 'image/jpeg' && kept[0].bytes > 0 && kept[0].bytes === kept[0].size, `the JPEG's bytes: ${JSON.stringify(kept)}`);
            await h.eval(() => { const r = document.querySelector('#lolchat .chat-msg.user'); if (r) r.scrollIntoView({ block: 'start' }); return true; });
            await h.screenshot('k24-picture-sent');

            // 4. A project chat (a new chat, the default model again): blind refused in words; an SVG still goes to refs/.
            await h.eval(() => { /** @type {HTMLButtonElement} */ (document.getElementById('chat-new')).click(); return true; });
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'shots';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId ? s : null; }, { timeout: 15000 });
            h.assert(/goes with your message/.test(await h.eval(() => (document.querySelector('#lolchat .chat-empty') || {}).textContent || '')), 'the chat\'s empty state says how');
            h.eq(await paste('png', 'image.png'), true, 'a project chat takes the paste');
            await toast(/does not see pictures/);
            await paste('svg', 'Frame 1.svg');
            await h.waitFor(() => (/The design is refs\/frame-1\.svg, an SVG: read it with read\./.test(/** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')).value) ? true : null), { timeout: 10000 });

            // 5. A seeing model: a paste is a chip, not a file (the owner's answer 2: the message only); Shift + drop and
            //    the chip's own menu put a picture in refs/ with its sentence.
            await pickModel('gemma4:12b');
            await paste('png', 'image.png');
            await h.waitFor(() => (document.querySelectorAll('#lolchat .chat-chip[data-type="image"]').length === 1 ? true : null), { timeout: 10000 });
            h.assert(!/refs\/image/.test(await box()), 'no refs/ sentence for a picture that goes with the message');
            await h.screenshot('k24-project-chip');
            await drop('logo.png', true);
            await h.waitFor(() => (/The picture is refs\/logo\.jpg: read it with read_image\./.test(/** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')).value) ? true : null), { timeout: 10000 });
            await h.eval(() => { /** @type {HTMLButtonElement} */ (document.querySelector('#lolchat .chat-chip[data-type="image"] .chat-chip-label')).click(); return true; });
            await h.waitFor(() => { const b = Array.from(document.querySelectorAll('.chat-menu-item')).find((x) => /Add to project’s code instead/.test(x.textContent || '')); if (b) /** @type {HTMLElement} */ (b).click(); return b ? true : null; }, { timeout: 5000 });
            await h.waitFor(() => (/The picture is refs\/image\.jpg: read it with read_image\./.test(/** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')).value) ? true : null), { timeout: 10000 });
            h.eq(await chips(), 0, 'the chip moved to the project');
            const files = await h.waitFor(() => { const s = window.LolChat.debug.project.state(); return s.files.includes('refs/image.jpg') && s.files.includes('refs/logo.jpg') && s.files.includes('refs/frame-1.svg') ? s.files : null; }, { timeout: 15000 });
            h.assert(!files.includes('image.png') && !files.includes('logo.png'), `saved under refs/ only: ${files.join(', ')}`);

            // 5b. The owner's A37 run (2026-12-03): a Google Sheet's picture cell is HTML with a data URL; its picture is a
            //     chip now; text pasted with pictures is kept; a picture that is only a web address is said, not fetched.
            const pasteHtml = (/** @type {string} */ html, /** @type {string} */ text) => h.eval(async (hh, tt) => {
                const c = document.createElement('canvas'); c.width = 48; c.height = 32;
                const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); x.fillStyle = '#2e75b6'; x.fillRect(0, 0, 48, 32);
                const dt = new DataTransfer();
                dt.setData('text/html', hh.replace('DATA_URL', c.toDataURL('image/png')));
                dt.setData('text/plain', tt);
                const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
                document.getElementById('chat-input').dispatchEvent(ev);
                return ev.defaultPrevented;
            }, html, text);
            h.eq(await pasteHtml('<span data-sheets-root="1"><img src="DATA_URL" width="120"></span>', ''), true, 'the Sheet\'s picture cell is taken');
            await h.waitFor(() => (document.querySelectorAll('#lolchat .chat-chip[data-type="image"]').length === 1 ? true : null), { timeout: 10000 });
            h.eq(await pasteHtml('<table><tr><td>cinematic still</td><td><img src="DATA_URL"></td></tr></table>', 'cinematic still\t'), true);
            await h.waitFor(() => (document.querySelectorAll('#lolchat .chat-chip[data-type="image"]').length === 2 && /cinematic still/.test(/** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')).value) ? true : null), { timeout: 10000 });
            h.eq(await pasteHtml('<img src="https://example.com/cat.png">', ''), true, 'a picture only as a web address: not the box\'s silent paste');
            await toast(/only a link to a web page/);
            // A file it does not take (a PDF): said, not silently swallowed by the page's drop guard.
            await h.eval(() => {
                const dt = new DataTransfer(); dt.items.add(new File(['%PDF-1.4'], 'report.pdf', { type: 'application/pdf' }));
                window.LolChat.app.els.main.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
                return true;
            });
            await toast(/Only pictures .* PDF, Word and Excel files are not read yet/);
            h.assert(!(await panel(h)).files.some((/** @type {string} */ f) => /report|cat|pasted/.test(f)), 'and nothing written');

            // 6. Sent as it stands: the agent gets the two pictures as its own picture blocks, and the sentences.
            await h.eval(() => { /** @type {HTMLFormElement} */ (document.getElementById('chat-form')).requestSubmit(); return true; });
            const r = await settled(h, 1);
            h.assert(/\[pictures: 2 image\/jpeg:data,image\/jpeg:data\]/.test(r.text), `the agent got 2 pictures: ${r.text.slice(-300)}`);
            h.assert(/refs\/frame-1\.svg/.test(r.text) && /refs\/logo\.jpg: read it with read_image/.test(r.text) && /refs\/image\.jpg/.test(r.text), `and was told of refs/: ${r.text.slice(0, 400)}`);
            h.eq(await h.eval(() => document.querySelectorAll('#lolchat .chat-msg.user .chat-part-image').length), 2, 'the thread shows the two pictures sent');

            const projectChat = await h.eval(() => String(window.LolChat.app.state.threadId || ''));   // for 7b
            // 7. A paste, then at once another chat (review of night n° 23): the chip is not the other chat's draft.
            await h.eval(async () => {
                const c = document.createElement('canvas'); c.width = 32; c.height = 32;
                const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
                const dt = new DataTransfer(); dt.items.add(new File([/** @type {Blob} */ (blob)], 'late.png', { type: 'image/png' }));
                document.getElementById('chat-input').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
                /** @type {HTMLButtonElement} */ (document.getElementById('chat-new')).click();
                return true;
            });
            await new Promise((res) => setTimeout(res, 1500));
            h.eq(await chips(), 0, 'the new chat\'s tray holds nothing of the other chat\'s picture');
            h.eq(await box(), '', 'nor its box');

            // 7b. The same for Shift + drop, whose picture goes to refs/ with a sentence (4f5802e6, now pictures.mjs
            //     toProject; night n° 49: its check undone, this scenario passed). Back in the project chat first.
            h.assert(!!projectChat, 'the project chat\'s id');
            await h.eval((id) => window.LolChat.app.controller.selectThread(id), projectChat);
            await h.waitFor((id) => (window.LolChat.app.state.threadId === id && window.LolChat.debug.project.state().files.includes('refs/logo.jpg') ? true : null), { timeout: 10000, args: [projectChat] });
            await h.eval(async () => {
                const c = document.createElement('canvas'); c.width = 32; c.height = 32;
                const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
                const dt = new DataTransfer(); dt.items.add(new File([/** @type {Blob} */ (blob)], 'late-shift.png', { type: 'image/png' }));
                window.LolChat.app.els.main.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, shiftKey: true, bubbles: true, cancelable: true }));
                /** @type {HTMLButtonElement} */ (document.getElementById('chat-new')).click();
                return true;
            });
            await new Promise((res) => setTimeout(res, 1500));
            h.eq(await box(), '', 'a Shift + drop\'s refs/ sentence is not the new chat\'s');
            await h.waitFor(() => (window.LolChat.debug.project.state().files.some((/** @type {string} */ x) => /^refs\/late-shift/.test(x)) ? true : null), { timeout: 10000 });   // it did go to refs/
        },
    },
    {
        // VIBE_ANNOTATE step 2 (night n° 23): a rectangle drawn over the Preview with real pointer events, a comment, Send.
        // The picture main took (src/main/capture.ts, the same module the client runs) is decoded here and its PIXELS
        // checked: red on the rectangle's stroke, the page's own colour inside it — a blank or stale capture fails.
        name: 'k24-annotate-the-preview-and-the-agent-gets-the-marked-picture',
        needsMock: true,
        timeoutMs: 150000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'marks';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? s : null; }, { timeout: 15000 });
            // A page with a known colour: a pale green body.
            await send(h, 'write index.html: <body style="margin:0;background:#c8f0d0"><h1>Shop</h1></body>');
            await settled(h, 1);
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-frame-wrap:not([hidden]) .chat-proj-frame') ? true : null), { timeout: 15000 });
            const annotateShown = await h.eval(() => !(/** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-proj-annotate'))).hidden);
            h.eq(annotateShown, true, 'Annotate is on the Preview\'s bar once a page shows');
            // The default model here is not marked as seeing: Annotate says so and opens nothing.
            await h.click('#lolchat .chat-proj-annotate');
            await h.waitFor(() => (Array.from(document.querySelectorAll('.chat-toast')).some((t) => /does not see pictures.*press Annotate again/.test(t.textContent || '')) ? true : null), { timeout: 10000 });
            h.eq(await h.eval(() => !!document.querySelector('#lolchat .chat-proj-annot-layer')), false, 'no layer for a blind model');
            await h.eval(() => {
                const s = /** @type {HTMLSelectElement} */ (document.getElementById('chat-model'));
                s.value = 'gemma4:12b'; s.dispatchEvent(new Event('change', { bubbles: true }));
                return true;
            });
            await h.waitFor(async () => { const app = window.LolChat.app; const th = await app.repo.getThread(app.state.threadId); return th && th.model === 'gemma4:12b' ? true : null; }, { timeout: 10000 });
            await new Promise((res) => setTimeout(res, 2500));   // the page's paint, before it is pictured
            await h.click('#lolchat .chat-proj-annotate');
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-annot-layer') ? true : null), { timeout: 5000 });
            // A rectangle from (40, 60) to (200, 140) in the layer, by pointer events as a mouse sends them.
            await h.eval(() => {
                const c = /** @type {HTMLCanvasElement} */ (document.querySelector('#lolchat .chat-proj-annot-layer'));
                const r = c.getBoundingClientRect();
                const ev = (/** @type {string} */ type, /** @type {number} */ x, /** @type {number} */ y) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: r.left + x, clientY: r.top + y, pointerId: 1, isPrimary: true, buttons: type === 'pointerup' ? 0 : 1 }));
                ev('pointerdown', 40, 60); ev('pointermove', 120, 100); ev('pointermove', 200, 140); ev('pointerup', 200, 140);
                const t = /** @type {HTMLTextAreaElement} */ (document.querySelector('#lolchat .chat-proj-annot-comment'));
                t.value = 'make this a button';
                return true;
            });
            h.eq(await h.eval(() => /** @type {HTMLButtonElement} */ (document.querySelector('#lolchat .chat-proj-annot-undo')).disabled), false, 'a mark to undo');
            await h.screenshot('k24-annotate-drawn');
            await h.click('#lolchat .chat-proj-annot-send');
            const pid = (await panel(h)).projectId;
            const rel = await h.waitFor(async (p) => { const l = await window.lol.projects.listFiles(p); const f = l && l.ok ? l.files.find((x) => /^refs\/annotations\/\d{8}-\d{6}\.jpg$/.test(x.path)) : null; return f ? f.path : null; }, { timeout: 20000, args: [pid] });
            // The pixels: decode the saved JPEG, scale the layer's coordinates to it.
            const px = await h.eval(async (p, f) => {
                const b = await window.lol.projects.readBinary(p, f);
                const bytes = Uint8Array.from(atob(b.base64 || b.data || ''), (ch) => ch.charCodeAt(0));
                const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
                const box = /** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-proj-frame-wrap')).getBoundingClientRect();
                const k = bmp.width / box.width;
                const cv = new OffscreenCanvas(bmp.width, bmp.height);
                const g = /** @type {OffscreenCanvasRenderingContext2D} */ (cv.getContext('2d'));
                g.drawImage(bmp, 0, 0);
                const redAround = (/** @type {number} */ x, /** @type {number} */ y) => {
                    let best = 0;
                    for (let dx = -3; dx <= 3; dx++) for (let dy = -3; dy <= 3; dy++) {
                        const d = g.getImageData(Math.round(x * k) + dx, Math.round(y * k) + dy, 1, 1).data;
                        best = Math.max(best, d[0] - Math.max(d[1], d[2]));
                    }
                    return best;
                };
                const at = (/** @type {number} */ x, /** @type {number} */ y) => Array.from(g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data.slice(0, 3));
                return { w: bmp.width, h: bmp.height, top: redAround(120, 60), left: redAround(40, 100), inside: at(120, 120), insideRed: redAround(120, 120) };
            }, pid, rel);
            h.assert(px.top > 100 && px.left > 100, `red on the rectangle's top and left edges: ${JSON.stringify(px)}`);
            h.assert(px.insideRed < 40 && px.inside[1] > px.inside[0], `the page's pale green inside it, not red: ${JSON.stringify(px)}`);
            // The agent got the comment and the sentence naming the picture and the page (the mock quotes its prompt).
            const r = await settled(h, 2);
            h.assert(/make this a button/.test(r.text) && r.text.includes(`The marked screenshot of the page is ${rel}`) && /The page is index\.html/.test(r.text), `the agent was told: ${r.text.slice(0, 300)}`);
            h.eq(await h.eval(() => !!document.querySelector('#lolchat .chat-proj-annot-layer')), false, 'the layer closed with the send');
        },
    },

    {
        // Review 2026-12-16 L4: each opening runs createPanel again, which put two pointerdown listeners on the whole
        // document that destroy() never took off; each kept the closed panel alive. Opened and closed three times
        // (switching to the Page panel destroys it), the document's pointerdown listeners must not grow.
        name: 'k24-the-project-panel-leaves-no-document-listener-behind-when-it-closes',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => {
                const d = /** @type {any} */ (document); const live = new Set();
                const add = d.addEventListener.bind(d), rem = d.removeEventListener.bind(d);
                d.addEventListener = (/** @type {string} */ type, /** @type {any} */ fn, /** @type {any} */ o) => { if (type === 'pointerdown') live.add(fn); return add(type, fn, o); };
                d.removeEventListener = (/** @type {string} */ type, /** @type {any} */ fn, /** @type {any} */ o) => { if (type === 'pointerdown') live.delete(fn); return rem(type, fn, o); };
                /** @type {any} */ (window).__pointerdownLive = live;
                return true;
            });
            // The panel's own listeners, by their names (ui/project-panel.mjs onDownMore, onDownFiles). Another
            // module's one listener reaches the document whenever that module first runs (the model chip's, anonymous):
            // counting every listener compared closes that it could fall between (0, 0, 1 on 2026-12-23, night n° 44;
            // 0, 1, 1 and 1, 1, 1 on 2026-12-21). The panel's leak added its two at EVERY close (3, 5, 7 before the fix).
            const panels = () => h.eval(() => [.../** @type {any} */ (window).__pointerdownLive].filter((f) => /^onDown(More|Files)$/.test(f.name)).length);
            const open = [], counts = [], all = [];
            for (let i = 0; i < 3; i++) {
                await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
                await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-more-wrap') ? true : null));
                open.push(await panels());
                await h.eval(() => { window.LolChat.app.work.open('page'); return true; });
                await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-more-wrap') ? null : true));
                counts.push(await panels());
                all.push(await h.eval(() => /** @type {any} */ (window).__pointerdownLive.size));
            }
            h.eq(open.join(', '), '2, 2, 2', 'the probe sees the open panel\'s two listeners');
            h.eq(counts.join(', '), '0, 0, 0', `the panel's pointerdown listeners left on the document after each close (every listener: ${all.join(', ')})`);
            h.note(`the panel's while open: ${open.join(', ')}; after each close: ${counts.join(', ')}; every listener: ${all.join(', ')}`);
        },
    },

    {
        // Electron has no prompt(): it throws, so in the Preview the button did nothing, and nothing said why (a month page the agent made, 2027-01-01).
        name: 'k24-a-page-that-asks-with-prompt-is-told-of-in-the-preview',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: [...FARM_ERRORS, /prompt\(\) is not supported/],
        async run(/** @type {any} */ h) {
            await opened(h, 'month');
            await send(h, 'write index.html: <button style="position:fixed;inset:0;width:100%" onclick="document.title = prompt(\'A note\', 1)">Add a note</button>');
            await settled(h, 1);
            await h.waitFor(() => { const f = /** @type {HTMLIFrameElement} */ (document.querySelector('#lolchat .chat-proj-frame')); return f && f.getBoundingClientRect().height > 50 ? true : null; }, { timeout: 15000 });
            await h.sleep(1500);   // the page is loaded, and the list of files read again after it
            const note = () => h.eval(() => (document.querySelector('#lolchat .chat-proj-pane-preview .chat-proj-note') || {}).textContent);
            h.eq(await note(), '', 'nothing to say before it asks');
            await h.input.click('#lolchat .chat-proj-frame');
            await h.waitFor(() => (/^The page asks something with prompt\(\), .* ask the agent to put a field in the page\.$/.test((document.querySelector('#lolchat .chat-proj-pane-preview .chat-proj-note') || {}).textContent || '') ? true : null), { timeout: 5000 });
            await h.screenshot('k24-ide-prompt');
            // A page that asks as it opens: the line stays when the list of files is read again, and goes with the page.
            const written = async (/** @type {string} */ text, /** @type {number} */ n) => {
                const was = (await panel(h)).frame; await send(h, `write index.html: ${text}`); await settled(h, n);
                await h.waitFor((w) => { const now = window.LolChat.debug.project.state().frame; return now && now !== w ? true : null; }, { timeout: 15000, args: [was] }); await h.sleep(1500);
            };
            await written('<p>A month</p><script>prompt("A note")</script>', 2);
            h.assert(/prompt\(\)/.test(await note()), `asked while it opened: ${await note()}`);
            await written('<p>A month</p>', 3);
            h.eq(await note(), '', 'a page that asks nothing');
        },
    },

    {
        // A link to a file (a Mac, or Windows in developer mode) stopped every Go back of its project (2027-01-01).
        name: 'k24-going-back-in-a-project-with-a-link-brings-the-other-files-back',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const id = await opened(h, 'linked');
            const dir = path.join((await h.projects.root()).path, id); const away = path.join(path.dirname(dir), 'its-place.txt');
            await send(h, 'write index.html: one'); await settled(h, 1);
            fs.writeFileSync(away, 'not of the project');
            try { fs.symlinkSync(away, path.join(dir, 'other.txt'), 'file'); } catch (e) { h.note(`no link to a file on this computer: ${/** @type {any} */ (e).code}`); return; }
            await send(h, 'write index.html: two'); await settled(h, 2);
            await h.click('#lolchat .chat-proj-tab-history');
            const n = await h.waitFor(() => { const s = window.LolChat.debug.project.state().history; return s.length > 1 ? s.length : null; }, { timeout: 20000 });
            await h.click(`#lolchat .chat-proj-commit-row:nth-child(${n}) .chat-proj-commit`);
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-go-back') ? true : null), { timeout: 20000 });
            await h.click('#lolchat .chat-proj-go-back');
            const said = await h.waitFor(() => { const x = document.querySelector('.chat-toast') || Array.from(document.querySelectorAll('#lolchat .chat-proj-pane-history .chat-proj-note')).find((e) => /link/.test(e.textContent || '')); return x ? x.textContent : null; }, { timeout: 20000 });
            h.note(said);
            h.assert(/^Going back does not touch links to other places\. Not as in that version: other\.txt\.$/.test(said), said);
            h.eq([fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), fs.readFileSync(away, 'utf8'), fs.lstatSync(path.join(dir, 'other.txt')).isSymbolicLink()], ['one', 'not of the project', true]);
        },
    },

    {
        // The chat's record is read before a project's chat is given a model that is good at edits. The record held back, and a person who picks meanwhile (2027-01-01).
        name: 'k24-a-model-picked-while-a-project-opens-stays-picked',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            /** A new project in a new chat, and `meanwhile` while the chat's record is being read; then the model on screen, and the one the chat keeps. */
            const made = async (/** @type {string} */ name, /** @type {string} */ meanwhile) => {
                await h.fresh(); await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
                await h.setFarm({ models: [{ id: 'gemma4:12b', underlying: 'gemma4:12b', default: true }, { id: 'assistant', underlying: 'Qwen3.8-27B-UD-Q2_K_XL', default: false }] });
                await h.waitFor(() => (window.LolChat.app.picker.value() === 'gemma4:12b' ? true : null), { timeout: 20000 });
                await h.eval(() => { const a = window.LolChat.app; a.controller.newThread(); a.work.open('project'); return true; });
                await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
                return h.eval(async (/** @type {string} */ v, /** @type {string} */ act) => {
                    const a = window.LolChat.app; const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms)); const id = a.state.threadId; const was = a.work.setStudio; const get = a.repo.getThread;
                    /** @type {() => void} */ let go = () => {}; const held = new Promise((ok) => { go = () => ok(true); });
                    const read = new Promise((ok) => {
                        a.work.setStudio = (/** @type {any} */ x) => { a.work.setStudio = was; was.call(a.work, x); a.repo.getThread = async (/** @type {string} */ i) => { const row = await get(i); ok(true); await held; return row; }; };
                    });
                    /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = v; /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                    await read; const before = a.picker.value();
                    if (act === 'pick') { const s = /** @type {HTMLSelectElement} */ (document.getElementById('chat-model')); s.value = 'mock-echo'; s.dispatchEvent(new Event('change', { bubbles: true })); }
                    if (act === 'leave') a.controller.newThread();
                    a.repo.getThread = get; go(); await sleep(300);      // what follows the record is done at once when it comes
                    const of = async (/** @type {string} */ x) => { const r = await get(x); return r && r.modelSource === 'user' ? r.model : null; };
                    for (let i = 0; i < 100 && act !== 'leave' && !await of(id); i += 1) await sleep(50);      // written a moment later
                    return { before, shown: a.picker.value(), kept: await of(id), ...(act === 'leave' ? { next: await of(a.state.threadId) } : {}) };
                }, name, meanwhile);
            };
            const nothing = await made('one', ''); h.note(JSON.stringify(nothing));
            h.eq(nothing, { before: 'gemma4:12b', shown: 'assistant', kept: 'assistant' }, 'nobody picks: the one that is good at edits');
            const pick = await made('two', 'pick'); h.note(JSON.stringify(pick));
            const leave = await made('three', 'leave'); h.note(JSON.stringify(leave));
            h.eq(pick, { before: 'gemma4:12b', shown: 'mock-echo', kept: 'mock-echo' }, 'a person picks meanwhile: theirs stays');
            h.eq(leave, { before: 'gemma4:12b', shown: 'gemma4:12b', kept: null, next: null }, 'another chat opened meanwhile is given no model');
        },
    },
];
