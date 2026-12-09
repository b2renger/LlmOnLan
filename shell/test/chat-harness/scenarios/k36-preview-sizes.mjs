// @ts-check
// PREVIEW_SIZES_PLAN (approved by the owner 2026-12-09 10:50): the project's Preview at a screen's size. The page itself
// says what it sees (its innerWidth, innerHeight and a media query), posted to this page on load and on resize: Phone is
// 390 × 844 and narrow, rotated 844 × 390, Custom what was typed, Fit the panel's own size again.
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

/** One line (the mock dsh writes what follows "write index.html: " up to the end of the line). */
const PAGE = '<!doctype html><body style="margin:0"><p>size</p><script>function p(){parent.postMessage({lolSize:[innerWidth,innerHeight,matchMedia("(max-width: 500px)").matches]},"*")}addEventListener("resize",p);p()</script></body>';

export default [
    {
        name: 'k36-the-preview-takes-a-screens-size-the-page-sees-it-and-fit-gives-the-panel-back',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => {
                /** @type {any} */ (window).__lolSizes = [];
                addEventListener('message', (e) => { if (e.data && e.data.lolSize) /** @type {any} */ (window).__lolSizes.push(e.data.lolSize); });
                window.LolChat.app.work.open('project');
                return true;
            });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'sizes';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId ? s : null; }, { timeout: 15000 });
            // No page yet: nothing of the size menu shows (a test build showed Custom's boxes beside Fit, 2026-12-09).
            const early = await h.eval(() => Array.from(document.querySelectorAll('#lolchat .chat-proj-size, #lolchat .chat-proj-size-side, #lolchat .chat-proj-size-turn')).filter((e) => /** @type {HTMLElement} */ (e).offsetParent !== null).length);
            h.eq(early, 0, 'no size controls before there is a page');
            await send(h, `write index.html: ${PAGE}`);
            await h.waitFor(() => { const r = document.querySelector('#lolchat .chat-msg.assistant'); return r && r.getAttribute('data-status') === 'done' ? true : null; }, { timeout: 20000 });
            // The page's first report can come before the frame is laid out (0 × 0): wait for its laid-out size.
            const fit0 = await h.waitFor(() => { const a = /** @type {any} */ (window).__lolSizes; const x = a[a.length - 1]; return document.querySelector('#lolchat .chat-proj-frame') && x && x[0] > 0 && x[1] > 0 ? x : null; }, { timeout: 15000 });
            h.assert(fit0[0] > 390, `Fit: the panel's own width (${fit0})`);

            const pick = (/** @type {string} */ id) => h.eval((v) => { const s = /** @type {HTMLSelectElement} */ (document.querySelector('#lolchat .chat-proj-size')); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); return true; }, id);
            const last = (/** @type {number} */ w, /** @type {number} */ hh) => h.waitFor((ww, hhh) => { const a = /** @type {any} */ (window).__lolSizes; const x = a[a.length - 1]; return x && x[0] === ww && x[1] === hhh ? x : null; }, { timeout: 10000, args: [w, hh] });

            // Phone: the page is 390 × 844 and its narrow media query matches; the bar says the scale.
            await pick('phone');
            const phone = await last(390, 844);
            h.eq(phone[2], true, 'a media query for a narrow screen matches');
            const shown = await h.eval(() => (document.querySelector('#lolchat .chat-proj-size-shown') || {}).textContent || '');
            h.assert(/^390 × 844 · \d+ %$/.test(shown), `the bar says the size and the scale: "${shown}"`);
            await h.screenshot('k36-preview-phone');

            // Rotated: 844 × 390, wide now.
            await h.eval(() => { /** @type {HTMLButtonElement} */ (document.querySelector('#lolchat .chat-proj-size-turn')).click(); return true; });
            const turned = await last(844, 390);
            h.eq(turned[2], false, 'landscape: not narrow');

            // Custom: the sides typed, kept within bounds.
            await pick('custom');
            await h.eval(() => {
                const [w, hh] = /** @type {HTMLInputElement[]} */ (Array.from(document.querySelectorAll('#lolchat .chat-proj-size-side')));
                w.value = '600'; hh.value = '50';
                w.dispatchEvent(new Event('change', { bubbles: true }));
                return true;
            });
            // Still rotated: 600 wide, 200 high (50 is below the 200 a side may be) shows as 200 × 600.
            await last(200, 600);

            // Fit: the panel's own size again, and no inline size left on the frame.
            await pick('fit');
            await last(fit0[0], fit0[1]);
            const style = await h.eval(() => { const f = /** @type {HTMLIFrameElement} */ (document.querySelector('#lolchat .chat-proj-frame')); return f.style.width + '|' + f.style.transform; });
            h.eq(style, '|', 'Fit is today\'s frame');
        },
    },
];
