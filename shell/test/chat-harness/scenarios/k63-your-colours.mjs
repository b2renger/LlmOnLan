// @ts-check
// MOTION_IDEAS_PLAN step 6, in the real page with the real runner over the mock dsh and the real film page: a person's own colours.
// Given before the film is made, by real keys and clicks, they are in its list from the start and the agent's new list does not lose
// them; changed on the film, it is drawn again at once with nothing asked of the agent or the farm; a colour that is none is refused in
// a sentence, in the form and in the file. What each style makes of them is a unit test (film-colours.test.mjs) and a look by eye.

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/, /^film\.json: "colors"/, /^film\.json : "colors"/];
const st = (/** @type {any} */ h) => h.eval(() => { const d = window.LolChat.debug.film; return d ? d.state() : null; });
const until = (/** @type {any} */ h, /** @type {(s: any) => any} */ ok, timeout = 25000) => h.waitFor((/** @type {string} */ src) => {
    const d = window.LolChat.debug.film; const s = d && d.state(); return s && (0, eval)(src)(s) ? s : null;
}, { timeout, args: [String(ok)] }).catch(async (/** @type {Error} */ e) => { throw new Error(`${e.message}\nwanted ${ok}\nis ${JSON.stringify(await st(h)).slice(0, 900)}`); });
/** Does it, then waits for the film to be loaded again and checked. */
const redrawn = async (/** @type {any} */ h, /** @type {() => Promise<any>} */ does) => { const n = (await st(h)).reloads; await does(); await h.waitFor((/** @type {number} */ x) => { const s = window.LolChat.debug.film.state(); return s.reloads > x && s.checked ? true : null; }, { timeout: 25000, args: [n] }); return (await st(h)).film; };
const LIST = '{"title":"Lina","lang":"en","width":1920,"height":1080,"style":"affiche","palette":"rouge","shots":[{"id":"01-town","name":"The town","seconds":2,"ask":"Lina walks."}]}';
const SHOT = "export default (k) => ({ draw(g, t) { k.title(g, 'Lina', { y: 420, size: 260 }); k.put(g, 'bike', { x: 1500 + t * 40, y: 900, size: 260 }); } });";
const HOME = '#lolchat .film-home '; const FILM = '#lolchat .film-main ';
const field = (/** @type {string} */ x) => `.film-own-code[data-of="${x}"]`;
/** Real keys over what a field holds, then the field left. */
const typeOver = async (/** @type {any} */ h, /** @type {string} */ css, /** @type {string} */ text) => { await h.input.click(css); await h.input.key('a', { ctrl: true }); await h.input.type(text); await h.input.key('Tab'); };
/** A line of a list of colours by its first letter, as a person types it: its menu is the system's own window, and on a Mac End and Home choose nothing there. The blur ends the word begun before. */
const byLetter = async (/** @type {any} */ h, /** @type {string} */ css, /** @type {string} */ letter) => { await h.eval((/** @type {string} */ s) => { const e = /** @type {any} */ (document.querySelector(s)); e.blur(); e.focus(); return true; }, css); await h.input.key(letter); };
/** The last line: *Your colours…*, or *Change your colours…* in a film that has them. */
const last = (/** @type {any} */ h, /** @type {string} */ css, letter = 'y') => byLetter(h, css, letter);
const says = (/** @type {any} */ h, /** @type {string} */ at) => h.eval((/** @type {string} */ s) => /** @type {any} */ (document.querySelector(`${s}.film-own-says`)).textContent, at);
const codes = (/** @type {any} */ h, /** @type {string} */ at) => h.eval((/** @type {string} */ s) => [...document.querySelectorAll(`${s}.film-own-code`)].map((x) => /** @type {any} */ (x).value), at);
const options = (/** @type {any} */ h, /** @type {string} */ css) => h.eval((/** @type {string} */ s) => { const e = /** @type {any} */ (document.querySelector(s)); return [e.selectedOptions[0].textContent, ...[...e.options].map((/** @type {any} */ o) => o.textContent)]; }, css);
const colorsIn = (/** @type {any} */ h) => h.eval(async () => JSON.parse((await window.LolChat.app.projects.read(window.LolChat.debug.film.state().projectId, 'film.json')).text).colors);
/** The top left corner of the shot's small picture, which the film's page drew: its background. */
const isDrawnOn = (/** @type {any} */ h, /** @type {string} */ want) => h.waitFor(async (/** @type {string} */ hex) => {
    const img = /** @type {any} */ (document.querySelector('#lolchat .film-thumb')); if (!img || !img.src) return null; const i = new Image(); i.src = img.src; await i.decode();
    const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = /** @type {any} */ (c.getContext('2d')); g.drawImage(i, 0, 0); const d = g.getImageData(4, 4, 12, 12).data;
    const mean = [0, 1, 2].map((n) => { let s = 0; for (let k = n; k < d.length; k += 4) s += d[k]; return s / (d.length / 4); }); return mean.every((v, n) => Math.abs(v - parseInt(hex.slice(1 + 2 * n, 3 + 2 * n), 16)) < 14) ? mean.map(Math.round) : null;
}, { timeout: 25000, args: [want] });
const asked = async (/** @type {any} */ h) => [await h.eval(() => document.querySelectorAll('#lolchat .chat-msg.user').length), (await h.mock.log({})).filter((/** @type {any} */ x) => x.method === 'POST').length];

export default [{
    name: 'k63-a-persons-own-colours-by-real-keys-before-the-film-and-after',
    needsMock: true,
    timeoutMs: 180000,
    allowConsoleErrors: FARM_ERRORS,
    async run(/** @type {any} */ h) {
        await h.fresh(); await h.view('motion');
        await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && window.LolChat.app.farm.get().present ? true : null));

        // Before the film is made. The form begins with the colours that are on; Cancel is back to them.
        h.eq(await options(h, `${HOME}.film-colours`), ['Red', 'Red', 'Night', 'Your colours…']);
        // A slow computer: the form is there before the store has said whether there are last colours (GitHub's Mac, 2027-01-01: their button showed for an instant).
        await h.eval(() => { const r = window.LolChat.app.repo; const was = r.kvGet; r.kvGet = async (/** @type {any[]} */ ...x) => { const v = await was.apply(r, x); await new Promise((ok) => setTimeout(ok, 400)); return v; }; window.kvQuick = () => { r.kvGet = was; }; return true; });
        await last(h, `${HOME}.film-colours`);
        await h.waitFor((/** @type {string} */ s) => (document.querySelector(`${s}.film-own:not([hidden]) .film-own-code`) ? true : null), { args: [HOME] });
        h.eq(await codes(h, HOME), ['#f2ebdf', '#17151a', '#e4362b', '#1f4fa3', '#f5b61a']); h.eq(await says(h, HOME), '');
        h.eq(await h.eval((/** @type {string} */ s) => [...document.querySelectorAll(`${s}.film-own .chat-proj-btn`)].filter((b) => !(/** @type {any} */ (b).hidden)).map((b) => b.textContent), HOME), ['Cancel'], 'no last ones yet, and nothing to draw'); await h.eval(() => { window.kvQuick(); return true; }); await h.sleep(500);      // the form of then has had its answer
        await h.input.click(`${HOME}.film-own-cancel`); h.eq(await options(h, `${HOME}.film-colours`), ['Red', 'Red', 'Night', 'Your colours…']);
        await last(h, `${HOME}.film-colours`); await h.waitFor((/** @type {string} */ s) => (document.querySelector(`${s}.film-own:not([hidden])`) ? true : null), { args: [HOME] });

        // A word is no colour: said as the field is left, and the film is not made with it. A pair too close is said, and refuses nothing.
        await typeOver(h, `${HOME}${field('a')}`, 'teal'); h.eq(await says(h, HOME), 'Colour 1: “teal” is not a colour. Write # and six digits or letters from a to f, like #1f4fa3.');
        await h.eval((/** @type {string} */ s) => { const e = /** @type {any} */ (document.querySelector(`${s}.film-about`)); e.value = 'x'; return true; }, HOME); await h.input.click(`${HOME}.film-make`); await h.sleep(300);
        h.eq([(await st(h)).projectId, await h.eval(() => /** @type {any} */ (document.activeElement).dataset.of)], ['', 'a'], 'the cursor is where the mistake is');
        await typeOver(h, `${HOME}${field('a')}`, '1B7F79'); await typeOver(h, `${HOME}${field('ground')}`, '#dfe9e4'); await typeOver(h, `${HOME}${field('ink')}`, '#c9d2cf');
        h.eq(await says(h, HOME), 'Ink and background are too close: the words will be hard to read.'); await h.screenshot('k63-too-close');
        await typeOver(h, `${HOME}${field('ink')}`, '#14213d'); h.eq(await says(h, HOME), '');
        const MINE = { ground: '#dfe9e4', ink: '#14213d', a: '#1b7f79', b: '#1f4fa3', c: '#f5b61a' };

        // The agent writes the list again without them: they are still there, and the film's page draws with them.
        await h.eval((/** @type {string} */ s, /** @type {string} */ v) => { const e = /** @type {any} */ (document.querySelector(`${s}.film-about`)); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); return true; }, HOME, `write film.json: ${LIST}\nalso write shots/01-town/shot.mjs: ${SHOT}`); await h.input.click(`${HOME}.film-make`);
        const made = await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 1 && s.states.every((/** @type {any} */ x) => x[1] === 'made'), 40000);
        h.eq([made.film.colors, await colorsIn(h), made.faults], [MINE, MINE, []]); await isDrawnOn(h, MINE.ground);
        h.assert(await h.eval(() => /The colours are mine/.test((document.querySelector('#lolchat .chat-msg.user') || {}).textContent || '')), 'the agent was told');
        h.eq(await options(h, `${FILM}.film-colour-now`), ['Your colours', 'Red', 'Night', 'Your colours', 'Change your colours…']);

        // Changed on the film: drawn again at once, kept in one version of it, with nothing asked of anybody.
        const before = await asked(h); await last(h, `${FILM}.film-colour-now`, 'c'); await h.waitFor((/** @type {string} */ s) => (document.querySelector(`${s}.film-own:not([hidden])`) ? true : null), { args: [FILM] });
        h.eq(await codes(h, FILM), Object.values(MINE)); await typeOver(h, `${FILM}${field('ground')}`, '#1a2a4f'); await typeOver(h, `${FILM}${field('ink')}`, '#f6efe0'); await h.screenshot('k63-form');
        h.eq((await redrawn(h, () => h.input.click(`${FILM}.film-own-use`))).colors.ground, '#1a2a4f'); await isDrawnOn(h, '#1a2a4f');
        h.eq([await h.eval((/** @type {string} */ s) => /** @type {any} */ (document.querySelector(`${s}.film-own`)).hidden, FILM), await asked(h), (await colorsIn(h)).ink], [true, before, '#f6efe0']); await h.sleep(300); await h.screenshot('k63-night');

        // Another style keeps them. A palette takes them out, and they are offered again.
        await redrawn(h, () => h.eval((/** @type {string} */ s) => { const e = /** @type {any} */ (document.querySelector(`${s}.film-style-now`)); e.value = 'papier'; e.dispatchEvent(new Event('change', { bubbles: true })); return true; }, FILM));
        h.eq([(await colorsIn(h)).ground, (await options(h, `${FILM}.film-colour-now`))[0]], ['#1a2a4f', 'Your colours']);
        h.eq((await redrawn(h, () => byLetter(h, `${FILM}.film-colour-now`, 'e'))).palette, 'terre');
        h.eq([await colorsIn(h), await options(h, `${FILM}.film-colour-now`)], [undefined, ['Earth', 'Earth', 'Sea', 'Your colours…']]);
        await last(h, `${FILM}.film-colour-now`); await h.waitFor((/** @type {string} */ s) => (document.querySelector(`${s}.film-own:not([hidden]) .film-own-last:not([hidden])`) ? true : null), { args: [FILM] });
        h.eq((await codes(h, FILM))[0], '#e8d6b8', 'the palette that is on'); await h.input.click(`${FILM}.film-own-last`); await h.waitFor((/** @type {string} */ s) => (/** @type {any} */ (document.querySelector(`${s}.film-own-code`)).value === '#1a2a4f' ? true : null), { args: [FILM] });
        await h.input.key('Escape'); h.eq([(await st(h)).film.colors, await asked(h)], [undefined, before], 'left without a press: nothing changed, and nothing was asked');

        // Written by somebody else in the file, and no colour: the film plays in its palette, and says why.
        await h.eval(async () => { const a = window.LolChat.app; const id = window.LolChat.debug.film.state().projectId; const f = JSON.parse((await a.projects.read(id, 'film.json')).text); await a.projects.write(id, 'film.json', JSON.stringify({ ...f, colors: { ground: '#ffffff', ink: 'dark blue', a: '#1b7f79', b: '#1f4fa3', c: '#f5b61a' } })); a.work.open('project'); return true; });
        await h.sleep(300); await h.eval(() => { window.LolChat.app.work.open('film'); return true; }); const odd = await until(h, (s) => s.checked && s.film.colors); h.assert(/one of them is not a colour \(Ink: dark blue\)/.test(odd.says), odd.says); h.eq(odd.states, [['01-town', 'made']]);
    },
}];
