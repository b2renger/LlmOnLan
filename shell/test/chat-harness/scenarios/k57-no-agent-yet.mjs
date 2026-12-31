// @ts-check
// A computer without the coding agent (the owner's Mac, 2026-12-31: "it says the agent is not available on this machine").
// LOL Motion's own button installs it, then makes the film; an install that fails says why, and keeps what was typed.
import { FARM_ERRORS } from './k51-lol-motion.mjs';

const noAgent = (/** @type {any} */ h, /** @type {string} */ how) => h.eval((x) => /** @type {any} */ (window).lolHarness.noAgent(x), how);
const FORM = '#lolchat .film-home:not([hidden]) .film-new';
const see = (/** @type {any} */ h) => h.eval((f) => {
    const form = document.querySelector(f); if (!form) return null;
    const row = /** @type {HTMLElement | null} */ (form.querySelector('.chat-proj-install')); const go = form.querySelector('.film-make');
    return { row: !!row && !row.hidden && row.offsetWidth > 0, note: row ? row.querySelector('.chat-proj-note').textContent : '', go: go.textContent, off: /** @type {any} */ (go).disabled, about: /** @type {any} */ (form.querySelector('.film-about')).value };
}, FORM);
const type = (/** @type {any} */ h, /** @type {string} */ v) => h.eval((f, x) => { const e = /** @type {any} */ (document.querySelector(`${f} .film-about`)); e.focus(); e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); return true; }, FORM, v);

export default [
    {
        name: 'k57-no-agent-yet-the-film-button-installs-it-then-makes-the-film',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            try {
                await noAgent(h, 'fails');
                await h.fresh();
                await h.view('motion');
                await h.waitFor((f) => { const b = document.querySelector(`${f} .film-make`); return b && /Install the agent/.test(b.textContent || '') ? true : null; }, { args: [FORM] });
                const list = '{"title":"Lina","lang":"en","width":1920,"height":1080,"style":"papier","palette":"mer","shots":[{"id":"01-town","name":"The town","seconds":2,"ask":"Lina walks."}]}';
                await type(h, `write film.json: ${list}`);
                const films = () => h.eval(async () => (await window.LolChat.app.projects.list()).projects.length); const were = await films();
                const before = await see(h);
                h.assert(before.row && /not installed on this computer yet/.test(before.note), `beside the button, what is missing: ${JSON.stringify(before)}`);
                await h.screenshot('k57-no-agent');

                // 1. The install fails: why, in the same place; the words are kept; no film was made.
                await h.click(`${FORM} .film-make`);
                const failed = await h.waitFor((f) => { const n = document.querySelector(`${f} .chat-proj-install .chat-proj-note`); return n && /downloads nothing/.test(n.textContent || '') ? true : null; }, { args: [FORM] }) && await see(h);
                h.assert(failed.row && !failed.off && /Lina/.test(failed.about), JSON.stringify(failed));
                h.eq(await films(), were, 'no empty film left behind');

                // 2. It works: one press installs the agent, then the film is made.
                await noAgent(h, 'there');
                await h.click(`${FORM} .film-make`);
                await h.waitFor((f) => { const n = document.querySelector(`${f} .chat-proj-install .chat-proj-note`); return n && /40%/.test(n.textContent || '') ? true : null; }, { args: [FORM] });
                const made = await h.waitFor(() => { const d = window.LolChat.debug.film; const s = d && d.state(); return s && s.projectId && !s.busy && s.film && s.film.shots.length === 1 ? s : null; }, { timeout: 25000 });
                h.eq(made.film.shots[0].id, '01-town', 'the list the agent wrote');
                h.assert(await h.eval(() => { const r = /** @type {HTMLElement | null} */ (document.querySelector('#lolchat .film .chat-proj-install')); return !r || r.hidden; }), 'the row is gone once the agent is there');
            } finally { await noAgent(h, ''); }
        },
    },
];
