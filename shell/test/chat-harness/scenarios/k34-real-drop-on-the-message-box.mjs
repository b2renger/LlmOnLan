// @ts-check
// HUMAN_TESTS T3 (the owner, 2026-12-08: a PDF dropped "on the message box" and a pasted screenshot showed nothing).
// The cause, found in the owner's own client: the chat was a PLAIN LOL Vibe chat, where nothing takes a picture or a
// file (PICTURE_TO_PAGE ▸ What exists). This pins what a project chat does with REAL input: a file dropped through
// Chromium's own drag pipeline (CDP Input.dispatchDragEvent: trusted events, real File objects from disk) on the message
// box, where the owner dropped it; and a new chat opened from a project chat (the workbench keeps the project), before
// its first message, is never silent on a paste. Each notice is checked as seen (elementFromPoint), not only present.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(import.meta.url);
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

/** A file dragged from the desktop and let go at p. @param {any} cdp @param {{x:number,y:number}} p @param {string} file */
async function realDrop(cdp, p, file, modifiers = 0) {
    const data = { items: [], files: [file], dragOperationsMask: 1 | 2 | 16 };
    await cdp.send('Input.dispatchDragEvent', { type: 'dragEnter', x: p.x, y: p.y, data, modifiers });
    await cdp.send('Input.dispatchDragEvent', { type: 'dragOver', x: p.x, y: p.y, data, modifiers });
    await cdp.send('Input.dispatchDragEvent', { type: 'drop', x: p.x, y: p.y, data, modifiers });
}

export default [
    {
        name: 'k34-a-file-dropped-on-a-project-chats-message-box-is-taken-or-said-and-a-new-chat-kept-in-the-project-is-never-silent',
        needsMock: true,
        timeoutMs: 150000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const dir = path.join(h.tmpDir, 'drops');
            fs.mkdirSync(dir, { recursive: true });
            const pdf = path.join(dir, 'report.pdf');
            fs.writeFileSync(pdf, '%PDF-1.4\n%%EOF\n');
            const png = path.join(dir, 'shot.png');
            fs.writeFileSync(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64'));

            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'drops';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            const projectId = (await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId ? s : null; }, { timeout: 15000 })).projectId;
            // A model the mock farm marks as seeing pictures (k24's choice), and one reply, as in a chat someone used.
            await h.eval(() => {
                const s = /** @type {HTMLSelectElement} */ (document.getElementById('chat-model'));
                s.value = 'gemma4:12b'; s.dispatchEvent(new Event('change', { bubbles: true }));
                return true;
            });
            await send(h, 'write index.html: <h1>hi</h1>');
            await h.waitFor(() => { const r = document.querySelector('#lolchat .chat-msg.assistant'); return r && r.getAttribute('data-status') === 'done' ? true : null; }, { timeout: 20000 });

            const { connect } = require('../cdp.js');
            const cdp = await connect({ port: h.ports.cdp, match: /chat-harness[\\/]page\.html/, timeoutMs: 10000 });
            try {
                const box = await h.input.point('#chat-input');
                // A PDF on the message box: the sentence saying what works, where a person sees it.
                await realDrop(cdp, box, pdf);
                // Each matching toast, with whether a person sees it (nothing covers its centre).
                const pdfSeen = await h.waitFor(() => {
                    const s = Array.from(document.querySelectorAll('.chat-toast')).filter((t) => /Only pictures .* PDF, Word and Excel files are not read yet/.test(t.textContent || '')).map((t) => {
                        const r = t.getBoundingClientRect();
                        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                        return !!top && (top === t || t.contains(top));
                    });
                    return s.length ? s : null;
                }, { timeout: 10000 });
                h.eq(pdfSeen.every(Boolean), true, 'the PDF notice is seen, not covered');
                // A picture file on the message box (DROP_TO_MESSAGE_PLAN): a chip, it goes with the message.
                await realDrop(cdp, box, png);
                await h.waitFor(() => (document.querySelectorAll('#lolchat .chat-chip[data-type="image"]').length === 1 ? true : null), { timeout: 10000 });
                h.assert(!/refs\/shot/.test(await h.eval(() => /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')).value)), 'no refs/ sentence without Shift');
                // The same file with Shift held (CDP's modifiers 8): saved under refs/, the sentence in the box. On the
                // way, the effect the chat answers the drag with: "copy", never a move (a Shift-drag from Explorer asks
                // for one; DEVLOG 2026-12-08 17:00). Read after the chat's own handler, by a listener on the document.
                await h.eval(() => { document.addEventListener('dragover', (e) => { /** @type {any} */ (window).__lolFx = e.dataTransfer ? e.dataTransfer.dropEffect : ''; }); return true; });
                await realDrop(cdp, box, png, 8);
                h.eq(await h.eval(() => /** @type {any} */ (window).__lolFx), 'copy', 'the drag is answered with copy');
                await h.waitFor(() => (/The picture is refs\/shot\.jpg: read it with read_image\./.test(/** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')).value) ? true : null), { timeout: 10000 });
                h.eq(await h.eval(() => document.querySelectorAll('#lolchat .chat-chip[data-type="image"]').length), 1, 'Shift added no second chip');
            } finally { try { cdp.close(); } catch { /* gone */ } }

            // New chat from the project chat: the workbench keeps the project; nothing sent yet.
            await h.eval(() => { /** @type {HTMLInputElement} */ (document.getElementById('chat-input')).value = ''; /** @type {HTMLButtonElement} */ (window.LolChat.app.els.newBtn).click(); return true; });
            const kept = await h.waitFor(async () => {
                const app = window.LolChat.app;
                const th = app.state.threadId ? await app.repo.getThread(app.state.threadId) : null;
                return th && th.studio && th.studio.projectId && !th.headId ? th.studio.projectId : null;
            }, { timeout: 10000 });
            h.eq(kept, projectId, 'the new chat is in the same project');
            const toasts0 = await h.eval(() => document.querySelectorAll('.chat-toast').length);
            await h.eval(async () => {
                const c = document.createElement('canvas'); c.width = 64; c.height = 40;
                const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); x.fillStyle = '#c0392b'; x.fillRect(0, 0, 64, 40);
                const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
                const dt = new DataTransfer(); dt.items.add(new File([/** @type {Blob} */ (blob)], 'image.png', { type: 'image/png' }));
                document.getElementById('chat-input').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
                return true;
            });
            // The sentence when its model sees pictures, else the sentence saying to choose one that does: never nothing.
            await h.waitFor((n) => (document.querySelectorAll('#lolchat .chat-chip[data-type="image"]').length > 0 || document.querySelectorAll('.chat-toast').length > n ? true : null), { timeout: 10000, args: [toasts0] });
        },
    },
];
