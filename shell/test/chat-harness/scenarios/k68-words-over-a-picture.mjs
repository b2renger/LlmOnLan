// @ts-check
// MOTION_IDEAS_PLAN step 8, in the real page with the real runner over the mock dsh and the real film page: words that a film writes over a
// picture or a clip. A person types them with real keys and the film shows them at once, with nothing asked of the agent or of the farm; too
// long, the film says it to them alone. They stay in another style, in other colours, on another picture by ComfyQ (a stand-in, over the real main
// modules) and when the agent writes the list again without them. Neither the look's pictures, nor the shot given to another program, nor what
// ComfyQ is told has them. How they are read on a picture: units (film-over.test.mjs) and a sheet of ten clips looked at by eye.
import { FARM_ERRORS } from './k51-lol-motion.mjs';

const st = (/** @type {any} */ h) => h.eval(() => { const d = window.LolChat.debug.film; return d ? d.state() : null; });
const until = (/** @type {any} */ h, /** @type {(s: any) => any} */ ok, timeout = 25000) => h.waitFor((/** @type {string} */ src) => {
    const d = window.LolChat.debug.film; const s = d && d.state(); return s && (0, eval)(src)(s) ? s : null;
}, { timeout, args: [String(ok)] }).catch(async (/** @type {Error} */ e) => { throw new Error(`${e.message}\nwanted ${ok}\nis ${JSON.stringify(await st(h)).slice(0, 1500)}`); });
const press = (/** @type {any} */ h, /** @type {string} */ css) => h.waitFor((/** @type {string} */ s) => { const b = /** @type {any} */ (document.querySelector(s)); if (!b || b.disabled) return null; b.click(); return true; }, { timeout: 5000, args: [css] }).catch(() => { throw new Error(`no ${css}, or it is not active`); });
const fill = (/** @type {any} */ h, /** @type {string} */ css, /** @type {string} */ v) => h.eval((s, x) => { const e = /** @type {any} */ (document.querySelector(s)); if (!e) throw new Error(`no ${s}`); e.focus(); e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; }, css, v);
/** Does it, then waits for the film to be loaded again and checked. */
const redrawn = async (/** @type {any} */ h, /** @type {() => Promise<any>} */ does) => { const n = (await st(h)).reloads; await does(); await h.waitFor((/** @type {number} */ x) => { const s = window.LolChat.debug.film.state(); return s.reloads > x && s.checked && !s.busy ? true : null; }, { timeout: 40000, args: [n] }); return st(h); };
const OVER = '#lolchat .film-words .film-word';
/** Real keys over what the field holds, a line at a time, then the field left. */
export const typeOver = async (/** @type {any} */ h, /** @type {string[]} */ ...lines) => { await h.input.click(OVER); await h.input.key('a', { ctrl: true }); await h.input.key('Delete'); for (const [i, l] of lines.entries()) { if (i) await h.input.key('Enter'); await h.input.type(l); } await h.input.key('Tab'); };
const line = async (/** @type {any} */ h, /** @type {number} */ n) => { const s = (await st(h)).film.shots[n]; return [s.words, s.wordsByHand]; };
const asked = async (/** @type {any} */ h) => [await h.eval(() => document.querySelectorAll('#lolchat .chat-msg.user').length), (await h.mock.log({})).filter((/** @type {any} */ x) => x.method === 'POST').length];
/** What the film's page answers to one message of the panel's, as a sum, and whether it says that a table is in that picture. @param {any} h @param {any} m @param {string} key */
export const page = (h, m, key) => h.eval(async (/** @type {any} */ msg, /** @type {string} */ k) => {
    const w = /** @type {any} */ (document.querySelector('#lolchat .film-page')).contentWindow; const got = await new Promise((done) => { const on = (/** @type {any} */ e) => { if (e.source === w && e.data && e.data.lolFilm && e.data.lolFilm[k]) { removeEventListener('message', on); done(e.data.lolFilm[k]); } }; addEventListener('message', on); w.postMessage({ lolMotion: msg }, '*'); setTimeout(done, 20000, null); });
    if (!got) return null; const sum = async (/** @type {any} */ b) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 8).join('.');
    return got.files ? Promise.all(got.files.map(sum)) : `${await sum(new TextEncoder().encode(got.url))}${got.chart ? ' of a table' : ''}`;
}, m, key);
/** Its picture as a person sees it, as the look gets it, and the pictures another program is given. */
const seen = async (/** @type {any} */ h) => ({ still: await page(h, { still: { n: 901, by: 0, at: 1.5 } }, 'still'), look: await page(h, { sheet: { n: 902, first: 1, times: [1.5] } }, 'sheet'), given: await page(h, { shoot: { n: 903, id: '01-market', what: 'pictures' } }, 'shot') });

export default [{
    name: 'k68-words-typed-over-a-picture-are-in-the-film-at-once-and-stay',
    needsMock: true,
    timeoutMs: 240000,
    allowConsoleErrors: FARM_ERRORS,
    async run(/** @type {any} */ h) {
        const comfyq = (/** @type {any} */ now) => h.eval((/** @type {any} */ n) => /** @type {any} */ (window).lolHarness.comfyq(n === 'as it is' ? undefined : n), now === undefined ? 'as it is' : now); const had = (await comfyq(undefined)).length; await comfyq(null);
        await h.fresh(); await h.view('motion'); await h.mock.state({ comfyq: { on: true }, codeReply: '{"text": "A red bicycle against a wall."}' });
        await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && (window.LolChat.app.farm.get().comfyq || {}).models > 0 ? true : null));
        const LIST = { title: 'Le marché', lang: 'fr', width: 1920, height: 1080, style: 'affiche', palette: 'rouge', shots: [{ id: '01-market', name: 'The market', seconds: 3, ask: 'The market, in the morning.', file: 'mine.png' }, { id: '02-bike', name: 'The bike', seconds: 3, ask: 'A red bicycle.' }] };
        await fill(h, '.film-about', `write film.json: ${JSON.stringify(LIST)}`); await press(h, '.film-make'); await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2, 40000); await h.eval(() => window.LolChat.app.picker.set('mock-code', { byUser: true }));
        // Their picture: white and black bands, on which no letters alone are read.
        await h.eval(async () => { const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const g = /** @type {any} */ (c.getContext('2d')); for (let i = 0; i < 32; i += 1) { g.fillStyle = i % 2 ? '#101014' : '#f6f6f2'; g.fillRect(i * 40, 0, 40, 720); } return (await window.LolChat.app.projects.writeBinary(window.LolChat.debug.film.state().projectId, 'shots/01-market/mine.png', c.toDataURL('image/png').split(',')[1])).ok; });
        await redrawn(h, async () => { await h.view('computer'); await h.view('motion'); }); await until(h, (s) => s.states[0][1] === 'made');

        // The field is there, empty, and says what it does. Typed with real keys, on two lines: the film shows it and stops on it; one version of History, and nothing asked of anybody.
        if (!await h.eval(() => !!document.querySelector('.film-shot:nth-child(1) .film-edit'))) await h.input.click('.film-shot:nth-child(1) .film-shot-head');
        h.eq(await h.eval((/** @type {string} */ s) => { const e = /** @type {any} */ (document.querySelector(s)); return [e.value, e.placeholder, e.getAttribute('aria-label')]; }, OVER), ['', 'A title, written over this picture. A second line is smaller.', 'Words on screen']);
        const bare = await seen(h); const before = await asked(h); const versions = () => h.eval(async () => (await window.lol.studio.history(window.LolChat.debug.film.state().projectId)).commits.map((/** @type {any} */ c) => c.message)); const had1 = (await versions()).length;
        const now = await redrawn(h, () => typeOver(h, 'Le marché', 'Samedi 7 février, de 8 h à 13 h')); h.eq([await line(h, 0), now.faults, now.states[0]], [['Le marché\nSamedi 7 février, de 8 h à 13 h', true], [], ['01-market', 'made']]);
        h.eq(await asked(h), before, 'nothing was asked of the agent, nor of the farm'); await h.sleep(500); h.eq([(await versions()).length - had1, await h.eval(() => /** @type {any} */ (document.querySelector('#lolchat .film-unsaid')).hidden)], [1, true], 'one version, and their own figures are not said to be invented'); await h.screenshot('k68-a-typed');
        const with_ = await seen(h); h.assert(bare.still && bare.look && bare.given && bare.given.length === 36, JSON.stringify(bare).slice(0, 200)); h.assert(with_.still !== bare.still, 'the film shows them'); h.eq([with_.look, with_.given], [bare.look, bare.given], 'the farm’s model and the other programs get the picture without them');

        // Too long for the picture, then for the seconds: said to the person alone.
        const long = await redrawn(h, () => typeOver(h, 'Donaudampfschifffahrtsgesellschaftskapitän'.repeat(4))); h.eq([long.states[0], long.faults.length], [['01-market', 'fault'], 1]); h.assert(/px/.test(long.faults[0]), long.faults[0]);
        const slow = await redrawn(h, () => typeOver(h, 'Tous les samedis, les producteurs de la vallée viennent vendre ce qu’ils ont cueilli le matin même, et on goûte avant d’acheter.')); h.eq([slow.states[0], slow.faults], [['01-market', 'made'], []]); h.assert(/There is a lot to read: 8 s|Il y a beaucoup à lire : 8 s/.test(await h.eval(() => document.querySelector('.film-shot:nth-child(1) .film-why')?.textContent || '')), await h.eval(() => document.querySelector('.film-shot:nth-child(1) .film-why')?.textContent)); await h.screenshot('k68-b-a-lot-to-read');
        await h.sleep(1200); h.eq(await asked(h), before, 'and the agent is not asked to correct it'); await redrawn(h, () => typeOver(h, 'Le marché', 'Samedi 7 février')); const MINE = ['Le marché\nSamedi 7 février', true];

        // Another style, then their own colours, by the form.
        await redrawn(h, () => fill(h, '.film-style-now', 'neon')); await h.screenshot('k68-c-neon'); await h.eval(() => { const e = /** @type {any} */ (document.querySelector('.film-main .film-colour-now')); e.blur(); e.focus(); return true; }); await h.input.key('y');      // *Your colours…* by its first letter: on a Mac End chooses nothing in a menu
        await h.waitFor(() => (document.querySelector('.film-main .film-own:not([hidden]) .film-own-use') ? true : null)); const own = await redrawn(h, async () => { await h.input.click('.film-main .film-own-code[data-of="ink"]'); await h.input.key('a', { ctrl: true }); await h.input.type('#ffe9a8'); await h.input.key('Tab'); await h.input.click('.film-main .film-own-use'); }); h.eq([own.film.style, own.film.colors.ink, await line(h, 0)], ['neon', '#ffe9a8', MINE]);

        // The agent writes the list again, without them and in a style of its own choice: they are there again. It was told how such words are written, and the person's message is as they wrote it.
        await h.eval((/** @type {string} */ x) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: x }); return true; }, `write film.json: ${JSON.stringify({ ...LIST, style: 'papier', palette: 'terre' })}`); await until(h, (s) => s.busy); await until(h, (s) => !s.busy && s.checked && s.film.style === 'papier', 40000); h.eq(await line(h, 0), MINE);
        const told = await h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg')].slice(-2).map((x) => x.textContent || '')); h.assert(/I saw: .*a file: “01-market”.*"words": "A title/s.test(told[1]) && !/A title/.test(told[0]), JSON.stringify(told).slice(0, 900));

        // A shot that the person gives to ComfyQ: words before there is a picture, kept on the first one and on the next; ComfyQ is not told of them.
        await press(h, '.film-shot:nth-child(2) .film-shot-head'); await redrawn(h, () => fill(h, '.film-maker', 'comfyq')); await h.waitFor(() => (/** @type {any} */ (document.querySelector('.film-shot:nth-child(2) .film-word')) ? true : null)); await redrawn(h, () => typeOver(h, 'Zanzibar')); await press(h, '.film-cq-picture'); const one = await until(h, (s) => s.checked && !s.jobs.length && s.film.shots[1].file === 'picture-1.png' && s.states[1][1] === 'made'); h.eq([one.film.shots[1].words, one.faults], ['Zanzibar', []]);
        await press(h, '.film-cq-picture'); await until(h, (s) => s.checked && !s.jobs.length && s.film.shots[1].file === 'picture-2.png' && s.film.shots[1].words === 'Zanzibar'); await h.sleep(400); await h.screenshot('k68-d-a-picture-by-comfyq');
        h.eq([JSON.stringify((await comfyq(undefined)).slice(had)).includes('Zanzibar'), (await h.mock.log({})).filter((/** @type {any} */ x) => x.method === 'POST' && /is told/.test(JSON.stringify(x.body || ''))).some((/** @type {any} */ x) => JSON.stringify(x.body).includes('Zanzibar'))], [false, false]);

        // Emptied: the picture alone again. And a shot that the agent draws has no such field.
        await press(h, '.film-shot:nth-child(1) .film-shot-head'); await redrawn(h, () => typeOver(h)); h.eq(await line(h, 0), [undefined, undefined]);
        await press(h, '.film-shot:nth-child(2) .film-shot-head'); await redrawn(h, () => fill(h, '.film-maker', '')); h.eq([await h.eval((/** @type {string} */ s) => document.querySelectorAll(s).length, OVER), (await st(h)).film.shots[1].words], [0, 'Zanzibar'], 'its words wait in the list');
    },
}];
