// @ts-check
// VIBE_REDESIGN_PLAN A1 (approved by the owner 2026-12-09: "we need the name of the model displayed"): the chip at the
// top right of a chat names the farm's model; its menu lists the models by name with the alias in grey, then the farm's
// line; a pick in it goes through the hidden <select> as a person's pick does. The strip under the title shows only a
// warning now. The mock farm serves `assistant` = Qwen3.8-27B-UD-Q2_K_XL on llama.cpp, 1/2 seats, GPU 3%, 48 tok/s.
const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];

export default [
    {
        name: 'k38-the-model-chip-names-the-model-and-its-menu-picks-another',
        needsMock: true,
        timeoutMs: 90000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh({ refreshMs: 500 });
            await h.waitFor(() => (window.LolChat && window.LolChat.ready && window.LolChat.app.modelChip ? true : null));
            const chip = await h.waitFor(() => {
                const s = window.LolChat.app.modelChip.shown();
                return s.name === 'Qwen3.8-27B-UD-Q2_K_XL' && s.state ? s : null;
            }, { timeout: 15000 });
            h.eq(chip.state, 'ready', 'a farm with a free seat: the green dot');
            h.eq(await h.eval(() => getComputedStyle(document.getElementById('chat-model')).display), 'none', 'the select is the chip\'s, out of sight');
            h.eq(await h.eval(() => {
                const s = document.querySelector('#lolchat .chat-strip');
                return s ? getComputedStyle(s).display : 'absent';
            }), 'none', 'no warning: no line under the title');

            // The menu: the model by name with its alias, then the farm's line.
            await h.click('#lolchat .chat-model-chip');
            const menu = await h.waitFor(() => {
                const m = document.querySelector('#lolchat .chat-model-menu');
                if (!m || /** @type {HTMLElement} */ (m).hidden) return null;
                const rows = Array.from(m.querySelectorAll('.chat-model-item')).map((r) => ({
                    model: r.getAttribute('data-model'), checked: r.getAttribute('aria-checked'),
                    name: (r.querySelector('.chat-model-item-name') || {}).textContent || '',
                    alias: (r.querySelector('.chat-model-item-alias') || {}).textContent || '',
                }));
                const line = (m.querySelector('.chat-model-farm-line') || {}).textContent || '';
                const head = (m.querySelector('.chat-model-farm-head') || {}).textContent || '';
                return rows.length ? { rows, line, head, expanded: document.querySelector('#lolchat .chat-model-chip').getAttribute('aria-expanded') } : null;
            });
            h.eq(menu.expanded, 'true');
            const first = menu.rows.find((/** @type {any} */ r) => r.model === 'assistant');
            h.assert(first, `the alias is listed: ${JSON.stringify(menu.rows)}`);
            h.eq(first.name, 'Qwen3.8-27B-UD-Q2_K_XL', 'by the model\'s name');
            h.eq(first.alias, 'assistant', 'the alias in grey');
            h.eq(first.checked, 'true');
            h.eq(menu.line, 'llama.cpp · 1/2 seats · GPU 3% · 48 tok/s', 'the farm\'s line moved here');
            h.eq(menu.head, 'The farm: ready');
            await h.screenshot('k38-model-menu');

            // Escape closes it; a pick goes through the select as a person's pick.
            await h.eval(() => { document.querySelector('#lolchat .chat-model-menu').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return true; });
            h.eq(await h.eval(() => /** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-model-menu')).hidden), true, 'Escape closes the menu');
            await h.click('#lolchat .chat-model-chip');
            await h.waitFor(() => (document.querySelector('#lolchat .chat-model-item[data-model="gemma4:12b"]') ? true : null));
            await h.click('#lolchat .chat-model-item[data-model="gemma4:12b"]');
            await h.waitFor(() => (document.getElementById('chat-model').value === 'gemma4:12b' ? true : null));
            const after = await h.waitFor(() => { const s = window.LolChat.app.modelChip.shown(); return s.name === 'gemma4:12b' ? s : null; });
            h.eq(after.name, 'gemma4:12b', 'a model whose name is its id shows the id');
            h.eq(await h.eval(() => /** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-model-menu')).hidden), true, 'a pick closes the menu');
        },
    },
];
