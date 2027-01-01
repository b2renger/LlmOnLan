// @ts-check
// The owner, 2026-12-09 ("a few issues with context token size", a screenshot): in a LOL Vibe project chat the meter
// beside Send read "~0 / 65.5k", and its card "Prompt total 0 … Every turn of this chat fits". A project chat is
// answered by the coding agent, which keeps its own context, so the meter is meant to be hidden there
// (app/context.mjs recompute). Any change in the farm's state (FARM_CHANGE: seats, load…) repainted it with
// meter.setCaps(), which showed it again until the next recompute, which runs only when the budget changed.
// Since 2026-12-31 the agent's own ring takes its place from the first message on (k65); this chat has none.
const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];

export default [
    {
        name: 'k35-the-meter-stays-hidden-in-a-project-chat-when-the-farm-changes',
        needsMock: true,
        timeoutMs: 90000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            const shown = () => h.eval(() => { const m = document.querySelector('#lolchat .chat-meter'); return !!m && !/** @type {HTMLElement} */ (m).hidden; });
            h.eq(await shown(), true, 'a plain chat shows the meter');

            await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'meter';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId ? s : null; }, { timeout: 15000 });
            await h.waitFor(() => { const m = document.querySelector('#lolchat .chat-meter'); return m && /** @type {HTMLElement} */ (m).hidden ? true : null; }, { timeout: 10000 });

            // The farm's state changes (a seat taken, the load): the meter must not come back with a 0 it cannot measure.
            await h.eval(() => {
                const app = window.LolChat.app;
                const caps = app.farm.get();
                app.bus.emit('farm:change', { caps, prev: caps, changed: ['busy'] });
                return true;
            });
            await new Promise((r) => setTimeout(r, 300));
            h.eq(await shown(), false, 'still hidden after a farm change');

        },
    },
];
