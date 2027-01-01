// @ts-check
// VIBE_PAGE_ERRORS_PLAN (approved by the owner 2026-12-08), in the real page with the REAL runner over the mock dsh and
// the client's own page check (build/main/pageCheck.js: a hidden window that reaches nothing outside the project):
//   1. The agent writes a page that throws when it runs: a few seconds after the reply, the note under it names the
//      error and its line, and the newest reply carries "Try to fix the errors".
//   2. The click sends the errors as the person's own message; the reply to it (the mock changes no file) is not
//      checked, and the button on the older reply is gone.
//   3. A clean page: no note at all.
// A second scenario: an error that comes after 2.5 s of a movement is seen (2026-12-31: in a hidden window a page that draws
// was given two or three frames a second, so a game or a sketch was checked on its first instants only).
// The run's safety (zero requests out, permissions, a page that loops) is checked in the client's Electron by
// docs/spike/ide/pictures/page-check.js.

import dgram from 'node:dgram';
import net from 'node:net';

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

/** The n-th assistant row once it is no longer streaming: its status, note, and whether its fix button shows. */
const row = (/** @type {any} */ h, /** @type {number} */ n, /** @type {number} */ timeout = 20000) => h.waitFor((k) => {
    const r = Array.from(document.querySelectorAll('#lolchat .chat-msg.assistant'))[k - 1];
    const st = r && r.getAttribute('data-status');
    if (!r || !st || st === 'streaming') return null;
    const note = r.querySelector('.chat-msg-note');
    const fix = /** @type {HTMLElement|null} */ (r.querySelector("[data-action='page-fix']"));
    return { status: st, note: note && !note.classList.contains('hidden') ? note.textContent : '', fixShown: !!fix && getComputedStyle(fix).display !== 'none' };
}, { timeout, args: [n] });

/** A fresh LOL Vibe with a project of that name open, its Preview served. */
async function project(/** @type {any} */ h, /** @type {string} */ name) {
    await h.fresh();
    await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
    h.eq(await h.eval(() => !!(window.lol && window.lol.studio)), true, 'the harness wired the runner (build/main/studio.js)');
    await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
    await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
    await h.eval((v) => {
        const input = /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in'));
        input.value = v;
        /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
        return true;
    }, name);
    await h.waitFor(() => {
        const s = window.LolChat.debug.project && window.LolChat.debug.project.state();
        return s && s.projectId && s.serveUrl ? s : null;
    }, { timeout: 15000 });
}

export default [
    {
        name: 'k32-a-page-that-throws-gets-its-errors-under-the-reply-and-try-to-fix-sends-them',
        needsMock: true,
        timeoutMs: 180000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await project(h, 'oops');

            // 1. A page that throws when it runs.
            await send(h, 'write index.html: <p>hi</p><script>notDefinedAnywhere(1)</script>');
            await row(h, 1);
            // Any page note first, then what it says: a wrong count or text fails with the note itself in the message.
            const noted = await h.waitFor(() => {
                const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[0];
                const note = r && r.querySelector('.chat-msg-note');
                return note && /The page /.test(note.textContent || '') ? note.textContent : null;
            }, { timeout: 25000 });
            h.assert(/^The page shows 1 error when it runs:\n• index\.html:1: Uncaught ReferenceError: notDefinedAnywhere is not defined$/.test(noted), `the error and its line: ${JSON.stringify(noted)}`);
            const first = await row(h, 1);
            h.eq(first.status, 'done');
            h.eq(first.fixShown, true, 'the newest reply carries "Try to fix the errors"');
            h.eq(await h.eval(() => {
                const b = document.querySelector("#lolchat .chat-msg.assistant [data-action='page-fix']");
                return b ? (b.textContent || b.getAttribute('aria-label') || b.getAttribute('title') || '').trim() : '';
            }), 'Try to fix the errors', 'the owner\'s label');
            const stored = await h.eval(async () => {
                const app = window.LolChat.app;
                const path = await app.repo.getPath(app.state.threadId);
                const m = path.filter((x) => x.role === 'assistant')[0];
                return m && m.pageErrors ? m.pageErrors : null;
            });
            h.assert(stored && /notDefinedAnywhere/.test(stored.fix), 'the note is kept on the reply\'s record, with the message to send');

            // 2. The click sends them, as the person's own message.
            await h.click("#lolchat .chat-msg.assistant [data-action='page-fix']");
            const sent = await h.waitFor(() => {
                const users = Array.from(document.querySelectorAll('#lolchat .chat-msg.user'));
                const u = users[1];
                return u && /The page shows these errors when it runs\. Fix them, and change nothing else:/.test(u.textContent || '') ? u.textContent : null;
            }, { timeout: 15000 });
            h.assert(/index\.html:1: Uncaught ReferenceError/.test(sent), `the message shows the error: ${sent}`);
            const asked = await h.eval(async () => {
                const app = window.LolChat.app;
                const path = await app.repo.getPath(app.state.threadId);
                const u = path.filter((x) => x.role === 'user')[1];
                return u ? u.content : '';
            });
            h.assert(/:\n- index\.html:1: Uncaught ReferenceError: notDefinedAnywhere is not defined\nAnswer in the language of my own words: “write index\.html: [^\n]*”$/.test(asked), `the message as sent, one error a line, then the person's first words: ${JSON.stringify(asked)}`);
            const second = await row(h, 2);
            h.eq(second.status, 'done');
            h.eq((await row(h, 1)).fixShown, false, 'the older reply\'s button is gone');
            await h.sleep(6000);
            const after = await row(h, 2);
            h.eq(after.note, '', 'a reply that changed no file is not checked: no note');
            h.eq(after.fixShown, false);

            // 3. A clean page: no note.
            await send(h, 'write index.html: <h1>fine</h1>');
            await row(h, 3);
            await h.sleep(7000);
            const clean = await row(h, 3);
            h.eq(clean.note, '', 'a page that runs clean gets no note');
            h.eq(clean.fixShown, false);

            // 4. A web font and a stylesheet are only the look: cancelled without a note (2026-12-09, the owner saw the
            //    offline note "often").
            await send(h, 'write index.html: <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter"><h1>font only</h1>');
            await row(h, 4);
            await h.sleep(7000);
            h.eq((await row(h, 4)).note, '', 'a page whose only outside request is a font gets no note');

            // 5. Data from the web: the note says the check ran offline and names where the page went.
            await send(h, 'write index.html: <h1>data</h1><script>fetch("https://example.org/data.json").then((r) => r.json()).catch(() => {})</script>');
            await row(h, 5);
            const offline = await h.waitFor(() => {
                const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[4];
                const note = r && r.querySelector('.chat-msg-note');
                return note && /offline/.test(note.textContent || '') ? note.textContent : null;
            }, { timeout: 25000 });
            h.eq(offline, 'The check runs the page offline: what it gets from example.org was not loaded, and the code that uses it did not run.');
            h.eq((await row(h, 5)).fixShown, false, 'nothing to fix: the page ran clean');

            // 6. WebRTC goes round the cancelled requests (review 2026-12-16): the check's window has no preload, so it takes
            //    RTCPeerConnection away itself, in every frame (a fresh iframe's too), as the preload does for a sandbox
            //    guest (c3-sandbox-webrtc). Before the fix this page sent STUN packets and opened a TURN connection. The page
            //    runs its WebRTC only inside the check (whose print() is not the browser's own): the Preview beside it is a
            //    page with the web open, where WebRTC adds no way out, and would be counted too.
            const udp = dgram.createSocket('udp4');
            /** @type {string[]} */ const packets = [];
            udp.on('message', (m, from) => packets.push(`udp ${from.address}:${from.port} ${m.length} B`));
            await new Promise((/** @type {any} */ r) => udp.bind(0, '127.0.0.1', r));
            const tcp = net.createServer((c) => { packets.push('tcp connection'); c.destroy(); });
            await new Promise((/** @type {any} */ r) => tcp.listen(0, '127.0.0.1', r));
            try {
                const stun = `stun:127.0.0.1:${udp.address().port}`;
                const turn = `turn:127.0.0.1:${/** @type {any} */ (tcp.address()).port}?transport=tcp`;
                await send(h, 'write index.html: <p>rtc</p>'
                    + `<script>if (!/native code/.test(String(window.print))) { const f = document.createElement('iframe'); document.body.appendChild(f); const P = f.contentWindow.RTCPeerConnection; const b = new P({ iceServers: [{ urls: '${turn}', username: 'u', credential: 'p' }], iceTransportPolicy: 'relay' }); b.createDataChannel('y'); b.createOffer().then((o) => b.setLocalDescription(o)); }</script>`
                    + `<script>if (!/native code/.test(String(window.print))) { const a = new RTCPeerConnection({ iceServers: [{ urls: '${stun}' }] }); a.createDataChannel('x'); a.createOffer().then((o) => a.setLocalDescription(o)); }</script>`);
                await row(h, 6);
                // The check's whole run (it ends at most 10 s after the reply), then what it sent and what it says.
                await h.sleep(12000);
                const rtc = (await row(h, 6)).note;
                h.note(`webrtc page: ${JSON.stringify(rtc)}, ${packets.length} packets`);
                h.eq(packets.length, 0, `the page check reached the network over WebRTC: ${packets.join(', ')}`);
                h.assert(/RTCPeerConnection is not defined/.test(rtc), `the note names the missing RTCPeerConnection: ${JSON.stringify(rtc)}`);

                // 7. WebTransport goes round them too, and a worker has it as well as a page (RUN_SAFETY, 2026-12-30).
                const wt = `new WebTransport('https://127.0.0.1:${udp.address().port}/x').ready.catch(() => {})`;
                await send(h, 'write index.html: <p>wt</p>'
                    + `<script>if (!/native code/.test(String(window.print))) { new Worker(URL.createObjectURL(new Blob([${JSON.stringify(wt)}]))); ${wt}; }</script>`);
                await row(h, 7);
                await h.sleep(12000);
                const transport = (await row(h, 7)).note;
                h.note(`webtransport page: ${JSON.stringify(transport)}, ${packets.length} packets`);
                h.eq(packets.length, 0, `the page check reached the network over WebTransport: ${packets.join(', ')}`);
                h.assert(/WebTransport is not defined/.test(transport), `the note names the missing WebTransport: ${JSON.stringify(transport)}`);
            } finally { udp.close(); tcp.close(); }
        },
    },
    {
        name: 'k32-an-error-late-in-a-movement-is-seen',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await project(h, 'moves');
            // The page must really draw: one that only counts its frames is given sixty a second, hidden or not. It moves as a game
            // does, no more than 50 ms a frame, so 2.5 s of movement need fifty frames, on a slow computer too.
            await send(h, 'write index.html: <canvas id="c"></canvas><script>const x = document.getElementById("c").getContext("2d"); let n = 0, t = 0, last = performance.now(); requestAnimationFrame(function step(now) { requestAnimationFrame(step); n++; t += Math.min(now - last, 50); last = now; x.clearRect(0, 0, 300, 150); x.fillRect(t / 10, 60, 20, 20); if (t > 2500) { t = -1e9; throw new Error("the ball is gone"); } }); setTimeout(() => console.error("frames in 3.5 s: " + n), 3500);</script>');
            await row(h, 1);
            const noted = await h.waitFor(() => {
                const note = document.querySelector('#lolchat .chat-msg.assistant .chat-msg-note');
                return note && /The page /.test(note.textContent || '') ? note.textContent : null;
            }, { timeout: 25000 });
            h.note(JSON.stringify(noted));
            h.assert(/the ball is gone/.test(noted), `an error after 2.5 s of movement is in the note: ${JSON.stringify(noted)}`);
        },
    },
];
