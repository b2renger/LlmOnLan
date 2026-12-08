// @ts-check
// HUMAN_TESTS T3 (the owner, 2026-12-08: "nothing showed" for a screenshot pasted and a PDF dropped in a LOL Vibe project
// chat, on v0.2.27 after its update): LlmOnLan starts again on a chat bound to a project, and the person pastes and
// drops at once, without opening another chat or the Project panel. The paste must give the picture's sentence, the drop
// the sentence saying what works: the hand-over must know the open chat is a project chat from the start.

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

export default [
    {
        name: 'k33-a-project-chat-open-at-start-takes-a-pasted-picture-and-says-what-a-dropped-pdf-does',
        needsMock: true,
        timeoutMs: 150000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'restart';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId ? s : null; }, { timeout: 15000 });
            // A model the mock farm marks as seeing pictures, so a picture is taken (k24's own choice).
            await h.eval(() => {
                const s = /** @type {HTMLSelectElement} */ (document.getElementById('chat-model'));
                s.value = 'gemma4:12b'; s.dispatchEvent(new Event('change', { bubbles: true }));
                return true;
            });
            await h.waitFor(async () => { const app = window.LolChat.app; const th = await app.repo.getThread(app.state.threadId); return th && th.model === 'gemma4:12b' ? true : null; }, { timeout: 10000 });
            await send(h, 'write index.html: <h1>hi</h1>');
            await h.waitFor(() => { const r = document.querySelector('#lolchat .chat-msg.assistant'); return r && r.getAttribute('data-status') === 'done' ? true : null; }, { timeout: 20000 });
            const threadId = await h.eval(() => window.LolChat.app.state.threadId);

            // LlmOnLan quits and starts again; the person does nothing else first.
            h.eq(await h.eval(() => /** @type {any} */ (window).lolHarness.restartStudio()), true, 'the studio restarted');
            await h.reload();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            const open = await h.waitFor(() => (window.LolChat.app.state.threadId ? window.LolChat.app.state.threadId : null), { timeout: 10000 });
            h.eq(open, threadId, 'the app opens on the project chat it was on');

            // A screenshot: one PNG file on the clipboard, no text.
            const taken = await h.eval(async () => {
                const c = document.createElement('canvas'); c.width = 64; c.height = 40;
                const x = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); x.fillStyle = '#c0392b'; x.fillRect(0, 0, 64, 40);
                const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
                const dt = new DataTransfer(); dt.items.add(new File([/** @type {Blob} */ (blob)], 'image.png', { type: 'image/png' }));
                const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
                document.getElementById('chat-input').dispatchEvent(ev);
                return ev.defaultPrevented;
            });
            h.eq(taken, true, 'the project chat takes the screenshot');
            // DROP_TO_MESSAGE_PLAN (2026-12-08): a pasted picture goes with the message, as a chip above the box.
            await h.waitFor(() => (document.querySelectorAll('#lolchat .chat-chip[data-type="image"] .chat-chip-thumb').length === 1 ? true : null), { timeout: 10000 });

            // A PDF dropped on the chat: the sentence saying what works.
            await h.eval(() => {
                const dt = new DataTransfer(); dt.items.add(new File(['%PDF-1.4'], 'report.pdf', { type: 'application/pdf' }));
                window.LolChat.app.els.main.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
                return true;
            });
            await h.waitFor(() => (Array.from(document.querySelectorAll('.chat-toast')).some((t) => /Only pictures .* PDF, Word and Excel files are not read yet/.test(t.textContent || '')) ? true : null), { timeout: 10000 });
        },
    },
];
