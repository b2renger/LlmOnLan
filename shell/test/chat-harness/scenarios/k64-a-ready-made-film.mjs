// @ts-check
// MOTION_IDEAS_PLAN step 7, in the real page with the real film page: the six ready-made films are at the start of LOL Motion,
// with their pictures. One press makes a project of one, in the person's own films; it plays, and its own check finds nothing;
// two of its words are typed over and the film shows them; and neither the agent nor a model was asked anything. What each of
// the six films holds is a unit test (film-ready.test.mjs); how they look, test/docs-pictures/ready-films.cjs.

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/, /^Shot “/, /^Plan « /];
const st = (/** @type {any} */ h) => h.eval(() => { const d = window.LolChat.debug.film; return d ? d.state() : null; });
const until = (/** @type {any} */ h, /** @type {(s: any) => any} */ ok, timeout = 25000) => h.waitFor((/** @type {string} */ src) => {
    const d = window.LolChat.debug.film; const s = d && d.state(); return s && (0, eval)(src)(s) ? s : null;
}, { timeout, args: [String(ok)] }).catch(async (/** @type {Error} */ e) => { throw new Error(`${e.message}\nwanted ${ok}\nis ${JSON.stringify(await st(h)).slice(0, 900)}`); });
const WORD = (/** @type {number} */ n) => `.film-word[aria-label="Word ${n} on screen"]`;
const fields = (/** @type {any} */ h) => h.eval(() => [...document.querySelectorAll('#lolchat .film-word')].map((x) => /** @type {any} */ (x).value));
const file = (/** @type {any} */ h, /** @type {string} */ rel) => h.eval(async (/** @type {string} */ f) => (await window.LolChat.app.projects.read(window.LolChat.debug.film.state().projectId, f)).text, rel);
/** What was asked of the farm: every request that is not a plain read. */
const asked = async (/** @type {any} */ h) => (await h.mock.log({})).filter((/** @type {any} */ x) => x.method === 'POST').length;
/** Real keys in a real field: all of it typed over, then the field left; the film is loaded and checked again. */
const typeOver = async (/** @type {any} */ h, /** @type {string} */ css, /** @type {string} */ text) => {
    await h.input.click(css); await h.input.key('a', { ctrl: true }); await h.input.type(text); await h.input.key('Tab');
    await h.waitFor(() => (window.LolChat.debug.film.state().checked ? null : true), { timeout: 5000 }); await until(h, (s) => s.checked && !s.busy);
};

export default [
    {
        name: 'k64-a-ready-made-film-opens-with-one-press-and-takes-the-words-of-a-person',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh(); await h.view('motion');
            await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && window.LolChat.app.farm.get().present ? true : null));
            // The six, each with a picture that is there and a name; the styles of the form are still eight.
            const row = await h.waitFor(() => { const all = [...document.querySelectorAll('#lolchat .film-ready-row .film-pick')]; const img = all.map((b) => /** @type {HTMLImageElement} */ (b.querySelector('img'))); return img.length && img.every((i) => i.complete) ? all.map((b, i) => [/** @type {any} */ (b).dataset.ready, b.textContent, img[i].naturalWidth]) : null; });
            h.eq(row, [['open-day', 'An open day', 320], ['exhibition', 'An exhibition', 320], ['project', 'A project in 20 s', 320], ['recipe', 'A recipe', 320], ['workshop', 'A workshop’s rules', 320], ['thanks', 'A thank-you', 320]]);
            h.eq(await h.eval(() => { const b = [...document.querySelectorAll('#lolchat .film-ready-row .film-pick')].map((x) => Math.round(x.getBoundingClientRect().top)); return new Set(b).size; }), 1, 'on one line');
            await h.sleep(300); await h.screenshot('k64-start');

            const before = await asked(h); const mine = await h.eval(async () => (await window.LolChat.app.projects.list()).projects.length);
            await h.input.click('#lolchat .film-ready-row [data-ready="open-day"]');
            const s = await until(h, (x) => x.projectId && x.checked && x.film, 40000);
            h.eq([s.faults, s.film.shots.length, s.states.map((/** @type {any} */ x) => x[1]), s.film.style, s.busy], [[], 5, Array(5).fill('made'), 'affiche', false]);
            // In the computer's own language, not the page's: the app's page always says English (main, `lang`). LOL_HARNESS_LANGUAGE=fr-FR asks for the other.
            h.eq(s.film.lang, (await h.eval(() => window.lol.language)).slice(0, 2), 'the film’s language is the computer’s');
            h.eq(await h.eval(async () => (await window.LolChat.app.projects.list()).projects.length), mine + 1, 'one of their own films');
            const log = await h.waitFor(async () => { const c = (await window.lol.studio.history(window.LolChat.debug.film.state().projectId)).commits.map((/** @type {any} */ x) => x.message); return c.length ? c : null; });
            h.eq([log.length, /A ready-made film: /.test(log[0])], [1, true], JSON.stringify(log));
            await h.sleep(400); await h.screenshot('k64-open');

            // It plays: a real press on its Play button, inside its own page, and the second shot comes.
            const play = await h.eval(() => { const r = /** @type {HTMLElement} */ (document.querySelector('.film-page')).getBoundingClientRect(); return { x: r.left + 24, y: r.top + r.width * 9 / 16 + 28 }; });
            for (const type of ['mousePressed', 'mouseReleased']) await h.cdp.send('Input.dispatchMouseEvent', { type, x: play.x, y: play.y, button: 'left', clickCount: 1 });
            await h.waitFor(() => (document.querySelector('.film-shot:nth-child(2).is-now') ? true : null), { timeout: 15000 });

            // Two words, by their fields alone, in two shots.
            await h.input.click('#lolchat .film-shot:nth-child(1) .film-shot-head'); await h.waitFor(() => (document.querySelectorAll('#lolchat .film-word').length === 1 ? true : null)); await typeOver(h, WORD(1), 'Spring fair');
            await h.input.click('#lolchat .film-shot:nth-child(5) .film-shot-head'); await h.waitFor(() => (document.querySelectorAll('#lolchat .film-word').length === 2 ? true : null)); await typeOver(h, WORD(2), '3 Mill Lane');
            const now = await st(h); h.eq([now.faults, (await fields(h))[1]], [[], '3 Mill Lane']);
            h.assert(/k\.title\(g, 'Spring fair'/.test(await file(h, 'shots/01-plane/shot.mjs')) && /'3 Mill Lane'/.test(await file(h, 'shots/05-come/shot.mjs')), 'in the shots’ own files');
            await h.sleep(600); await h.screenshot('k64-changed');

            // Nothing was asked: no message in the chat, no request to the farm, and none that waits.
            await h.sleep(1500); h.eq([await asked(h), await h.eval(() => document.querySelectorAll('#lolchat .chat-msg').length), now.owed || false], [before, 0, false], 'no agent, no model');
            // Back at the start, it is among their films, and the six are as they were: a second press makes a second film.
            await h.input.click('#lolchat .film-back'); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-card') ? true : null));
            await h.input.click('#lolchat .film-ready-row [data-ready="open-day"]'); const again = await until(h, (x) => x.projectId && x.checked && x.film, 40000);
            h.assert(again.projectId !== s.projectId && !/Spring fair/.test(await file(h, 'shots/01-plane/shot.mjs')), 'ours stays as it was');
        },
    },
];
