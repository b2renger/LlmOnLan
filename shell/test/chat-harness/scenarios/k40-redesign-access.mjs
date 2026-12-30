// @ts-check
// VIBE_REDESIGN_PLAN C (approved by the owner 2026-12-09), its accessibility pass: every button in the composer's row,
// the Project panel's header line and the Preview's tools, and the model chip, has a name a screen reader says; the
// panel's two menus (⋯ and Files ▾) open from their button and close on Escape, giving the focus back.
const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];

/** Buttons under `sel` that are on screen and have no name (aria-label, else their text, else their title). */
const nameless = (/** @type {any} */ h, /** @type {string} */ sel) => h.eval((s) => Array.from(document.querySelectorAll(`${s} button, ${s} select, ${s} a`))
    .filter((b) => /** @type {HTMLElement} */ (b).offsetParent !== null)
    .filter((b) => !((b.getAttribute('aria-label') || '').trim() || (b.textContent || '').trim() || (b.getAttribute('title') || '').trim()))
    .map((b) => b.outerHTML.slice(0, 120)), sel);

export default [
    {
        name: 'k40-the-calmer-panel-names-every-button-and-its-menus-close-on-escape',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready && window.LolChat.app.modelChip ? true : null));
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'access';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? s : null; }, { timeout: 15000 });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-composer-tools .chat-proj-keep') ? true : null), { timeout: 10000 });

            for (const sel of ['#lolchat .chat-composer-tools', '#lolchat .chat-composer-row', '#lolchat .chat-proj-bar', '#lolchat .chat-proj-preview-head', '#lolchat .chat-proj-tabs-row', '#lolchat .chat-model-wrap']) {
                h.eq(await nameless(h, sel), [], `every button in ${sel} has a name`);
            }
            const names = await h.eval(() => ({
                icons: Array.from(document.querySelectorAll('#lolchat .chat-proj-bar .chat-proj-icon')).map((b) => b.getAttribute('aria-label')),
                send: (document.querySelector('#chat-send .chat-send-label') || {}).textContent,
                plus: (document.querySelector('#lolchat .chat-picture-add') || { getAttribute: () => null }).getAttribute('aria-label'),
                chip: (document.querySelector('#lolchat .chat-model-chip') || { getAttribute: () => '' }).getAttribute('aria-label'),
            }));
            h.eq(names.icons, ['Other project', 'Open folder', 'Open in browser', 'Share on the LAN', 'More'], 'the header icons say what they are');
            h.eq(names.send, 'Send');
            h.eq(names.plus, 'Add a picture');
            h.assert(/Qwen3\.8-27B-UD-Q2_K_XL/.test(names.chip || ''), `the chip says the model: ${names.chip}`);

            // ⋯ opens its menu (the same four buttons) and Escape closes it, the focus back on ⋯.
            await h.click('#lolchat .chat-proj-more');
            const more = await h.waitFor(() => {
                const m = /** @type {HTMLElement|null} */ (document.querySelector('#lolchat .chat-proj-more-menu'));
                return m && !m.hidden ? Array.from(m.querySelectorAll('button')).filter((b) => /** @type {HTMLElement} */ (b).offsetParent !== null).map((b) => b.className.split(' ').find((c) => /^chat-proj-(sched|skills-btn|computer|run)$/.test(c))) : null;
            });
            h.eq(more.filter(Boolean).sort(), ['chat-proj-computer', 'chat-proj-run', 'chat-proj-sched', 'chat-proj-skills-btn'], 'Schedule…, Skills…, Use the Computer and Let the agent run its code are in it');
            await h.screenshot('k40-more-menu');
            await h.eval(() => { document.querySelector('#lolchat .chat-proj-more-menu').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; });
            h.eq(await h.eval(() => ({ hidden: /** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-proj-more-menu')).hidden, focus: document.activeElement && document.activeElement.classList.contains('chat-proj-more'), expanded: document.querySelector('#lolchat .chat-proj-more').getAttribute('aria-expanded') })),
                { hidden: true, focus: true, expanded: 'false' }, 'Escape closes ⋯ and gives the focus back');

            // Files ▾ the same way.
            await h.click('#lolchat .chat-proj-files-btn');
            await h.waitFor(() => { const m = /** @type {HTMLElement|null} */ (document.querySelector('#lolchat .chat-proj-files-pop')); return m && !m.hidden ? true : null; });
            await h.eval(() => { document.querySelector('#lolchat .chat-proj-files-pop').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; });
            h.eq(await h.eval(() => ({ hidden: /** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-proj-files-pop')).hidden, focus: document.activeElement && document.activeElement.classList.contains('chat-proj-files-btn') })),
                { hidden: true, focus: true }, 'Escape closes Files and gives the focus back');
        },
    },
];
