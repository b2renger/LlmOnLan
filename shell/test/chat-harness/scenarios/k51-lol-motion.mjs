// @ts-check
// LOL Motion (LOL_MOTION_PLAN steps 2, 3 and 5), in the real page with the REAL runner over the mock dsh and the real film
// page (assets/agent-page/lol-film.mjs) in the frame:
//   1. A new film from its sentence, its style and its format: a project of kind film, its list written by the agent, each
//      shot a card until it is made.
//   2. One shot made: it draws, its picture comes to the list, and the page says it is made. The agent touched the list too:
//      it is put back, and the panel says so.
//   3. The person's own changes: a name, a length, the order, a style. Written in film.json, with no word to the agent.
//   4. LOL Vibe and back: each keeps its own chat, and the film opens again by itself.
// What app.js does at a click on a tab (body[data-view], lol:view) is h.view's own copy here; the real tabs are a rig item.

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/, /^Shot “/, /^Plan « /];

const st = (/** @type {any} */ h) => h.eval(() => { const d = window.LolChat.debug.film; return d ? d.state() : null; });
const until = (/** @type {any} */ h, /** @type {(s: any) => any} */ ok, timeout = 25000) => h.waitFor((/** @type {string} */ src) => {
    const d = window.LolChat.debug.film; const s = d && d.state();
    return s && (0, eval)(src)(s) ? s : null;
}, { timeout, args: [String(ok)] }).catch(async (/** @type {Error} */ e) => { throw new Error(`${e.message}\nwanted ${ok}\nis ${JSON.stringify(await st(h)).slice(0, 900)}`); });
const press = (/** @type {any} */ h, /** @type {string} */ css) => h.eval((s) => { const b = /** @type {HTMLElement} */ (document.querySelector(s)); if (!b) throw new Error(`no ${s}`); b.click(); return true; }, css);
const fill = (/** @type {any} */ h, /** @type {string} */ css, /** @type {string} */ v) => h.eval((s, x) => {
    const e = /** @type {any} */ (document.querySelector(s)); if (!e) throw new Error(`no ${s}`);
    e.focus(); e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true;
}, css, v);

const LIST = '{"title":"Lina","lang":"en","width":1920,"height":1080,"style":"papier","palette":"mer","shots":[{"id":"01-town","name":"The town","seconds":2,"ask":"Lina walks."},{"id":"02-bike","name":"The bike","seconds":2,"ask":"She finds a bike."}]}';
const SHOT = "export default (k) => ({ draw(g, t, s) { const cam = { x: 900 + t * 60, zoom: 1.05 }; k.set(g, 'paysage', { cam }); k.camera(g, cam, 1, () => k.put(g, { hair: 'long', top: 'a' }, { x: 700 + t * 120, size: 520, pose: 'walk' })); k.front(g, 'paysage', { cam }); } });";

export default [
    {
        name: 'k51-a-film-is-made-shot-by-shot-and-changed-without-the-agent',
        needsMock: true,
        timeoutMs: 150000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.view('motion');
            await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));
            await h.waitFor(() => ([...document.querySelectorAll('.film-styles img')].every((i) => /** @type {any} */ (i).complete) ? true : null));
            const start = await h.eval(() => {
                const seen = (/** @type {string} */ s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && /** @type {HTMLElement} */ (e).offsetWidth > 0; };
                return { side: seen('#lolchat .chat-side'), chat: seen('#lolchat .chat-main'), styles: document.querySelectorAll('.film-styles .film-pick').length, pictures: [...document.querySelectorAll('.film-styles img')].every((i) => /** @type {any} */ (i).naturalWidth > 0), wide: document.documentElement.scrollWidth <= innerWidth };
            });
            h.eq(start, { side: false, chat: false, styles: 7, pictures: true, wide: true }, 'the start of a film, alone on the screen');
            await h.screenshot('k51-new-film');

            // 1. The mock agent writes the list the sentence carries.
            await press(h, '.film-styles [data-id="papier"]');
            await fill(h, '.film-colours', 'mer');
            await fill(h, '.film-about', `write film.json: ${LIST}`);
            await press(h, '.film-make');
            const first = await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            h.eq(first.states, [['01-town', 'todo'], ['02-bike', 'todo']], 'two shots, neither made');
            const asked = await h.eval(() => document.querySelector('#lolchat .chat-msg.user').textContent);
            h.assert(/A new film of LOL Motion, about 20 seconds\. film\.json is ready/.test(asked), asked);
            const kept = await h.eval(async (p) => { const a = window.LolChat.app; const m = await a.projects.meta(p); const i = await a.projects.read(p, 'index.html'); const t = await a.repo.getThread(a.state.threadId); return { kind: m.project.kind, index: i.text, panel: t.studio.panel, bound: t.studio.projectId === p }; }, first.projectId);
            h.assert(kept.kind === 'film' && kept.bound && kept.panel === 'film' && /src="\/lol-film\.mjs"/.test(kept.index), JSON.stringify(kept));
            h.assert(await h.eval(() => /** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-main')).offsetWidth >= 300), 'the agent is beside the film');

            // 2. One shot, and an agent that writes the list as well.
            await press(h, '.film-shot:nth-child(1) .film-shot-head');
            await fill(h, '.film-edit .film-field:nth-child(2) textarea', `write shots/01-town/shot.mjs: ${SHOT}`);
            await press(h, '.film-redo');
            const made = await until(h, (s) => !s.busy && s.checked && s.pictures.includes('01-town') && s.states[0][1] !== 'todo');
            h.eq([made.states[0], made.states[1]], [['01-town', 'made'], ['02-bike', 'todo']], JSON.stringify(made.faults));
            h.eq(made.back, '', 'nothing to put back');
            await h.screenshot('k51-one-shot-made');
            await press(h, '.film-shot:nth-child(2) .film-shot-head');
            await fill(h, '.film-edit .film-field:nth-child(2) textarea', 'write film.json: {"shots":[]}');
            await press(h, '.film-redo');
            const back = await until(h, (s) => !s.busy && s.checked && s.back);
            h.assert(/film\.json/.test(back.back) && back.film.shots.length === 2, `put back: ${JSON.stringify([back.back, back.film.shots.length])}`);

            // 3. By hand: no message goes to the agent.
            const said = await h.eval(() => document.querySelectorAll('#lolchat .chat-msg.user').length);
            await fill(h, '.film-edit .film-two input', 'The red bike');
            await fill(h, '.film-edit .film-secs', '3.5');
            await until(h, (s) => s.film.shots[1].seconds === 3.5 && s.film.shots[1].name === 'The red bike');
            await press(h, '.film-up');
            await fill(h, '.film-style-now', 'neon');
            await until(h, (s) => s.checked && s.film.style === 'neon' && s.film.shots[0].id === '02-bike');
            const file = await h.waitFor(async (p) => { const r = await window.LolChat.app.projects.read(p, 'film.json'); const j = JSON.parse(r.text); return j.style === 'neon' ? j : null; }, { args: [first.projectId] });
            h.eq([file.style, file.palette, file.shots.map((/** @type {any} */ s) => [s.id, s.name, s.seconds])], ['neon', 'ville', [['02-bike', 'The red bike', 3.5], ['01-town', 'The town', 2]]], 'film.json');
            h.eq(await h.eval(() => document.querySelectorAll('#lolchat .chat-msg.user').length), said, 'and nothing was asked of the agent');
            await h.screenshot('k51-neon');

            // 4. LOL Vibe keeps its own chat, LOL Motion its film.
            const film = await h.eval(() => window.LolChat.app.state.threadId);
            await h.view('chat');
            await h.waitFor((id) => (window.LolChat.app.state.threadId !== id ? true : null), { args: [film] });
            h.assert(await h.eval(() => /** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-side')).offsetWidth > 0), 'LOL Vibe has its list of chats');
            const vibe = await h.waitFor(() => { const b = document.querySelector('#lolchat [data-workbench-toggle]'); return b && /Project/.test(b.textContent || '') ? [...document.querySelectorAll('#lolchat .chat-work-rail [role="tab"], #lolchat [role="tab"]')].map((x) => (x.textContent || '').trim()) : null; });
            h.assert(!vibe.includes('Film'), `no Film panel in LOL Vibe: ${JSON.stringify(vibe)}`);
            // The film's chat, opened from LOL Vibe's list: its project.
            await h.eval((id) => window.LolChat.app.controller.selectThread(id), film);
            await h.waitFor(() => (window.LolChat.debug.work.state().open === 'project' ? true : null));
            // By another tab: LOL Vibe opens its own chat again, not the film's.
            await h.eval(() => { document.querySelector('#chat-new').click(); });
            const own = await h.waitFor((id) => (window.LolChat.app.state.threadId !== id ? { id: window.LolChat.app.state.threadId } : null), { args: [film] });
            await h.view('motion'); await h.waitFor((id) => (window.LolChat.app.state.threadId === id ? true : null), { args: [film] });
            await h.view('computer'); await h.view('chat');
            await h.waitFor((id) => (window.LolChat.app.state.threadId === id ? true : null), { args: [own.id] });
            await h.view('motion');
            await h.waitFor((id) => (window.LolChat.app.state.threadId === id ? true : null), { args: [film] });
            const again = await until(h, (s) => s.projectId && s.checked);
            h.eq(again.projectId, first.projectId, 'the same film');
            // Its card, from the start.
            await press(h, '.film-back');
            await h.waitFor(() => (document.querySelectorAll('.film-home:not([hidden]) .film-card img').length === 1 ? true : null));
            await h.screenshot('k51-your-films');
            await press(h, '.film-card');
            await until(h, (s) => s.projectId && s.checked);
        },
    },
    {
        // The look (2026-12-31): when the film has played, small pictures of the shots just drawn go to the farm's model; what it finds
        // goes to the agent, twice at most. The mock model reads no picture: what is tested is what leaves, when, and what stops it.
        name: 'k51-b-the-farms-model-looks-at-the-film-and-the-agent-corrects-it-twice-at-most',
        needsMock: true,
        timeoutMs: 150000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.view('motion');
            await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && window.LolChat.app.farm.get().present ? true : null));
            // A model that sees no pictures: the film is made, and nothing is said of a look.
            const sees = (/** @type {boolean} */ yes) => h.eval((/** @type {boolean} */ y) => { const a = window.LolChat.app; const w = /** @type {any} */ (window); w.__cap = w.__cap || a.farm.cap; a.farm.cap = (/** @type {string} */ id, /** @type {string} */ n) => (n === 'vision' ? (y ? 'yes' : 'no') : w.__cap(id, n)); a.picker.set('mock-code', { byUser: true }); return true; }, yes);
            const say = (/** @type {string} */ text) => h.eval((/** @type {string} */ x) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: x }); return true; }, text);
            const asked = () => h.mock.log({ model: 'mock-code' }).then((/** @type {any[]} */ l) => l.filter((x) => x.method === 'POST'));
            const users = () => h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg.user')].map((x) => x.textContent || ''));
            await sees(false);
            await fill(h, '.film-about', `write film.json: ${LIST}`);
            await press(h, '.film-make');
            await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            await say(`write shots/01-town/shot.mjs: ${SHOT}`);
            const blind = await until(h, (s) => !s.busy && s.checked && s.states[0][1] === 'made' && !s.owed);
            h.eq([blind.looking, blind.look, (await asked()).length], [false, '', 0], 'a model that sees no pictures is not asked, and nothing is said');

            // It sees them: one request with one sheet, and the agent corrects that shot. The second look finds the same: corrected again, then no more.
            await sees(true);
            const FIXED = "export default (k) => ({ draw(g, t) { k.set(g, 'ville'); k.put(g, 'robot', { x: 500 + t * 200, size: 400 }); } });";
            await h.mock.state({ codeReply: JSON.stringify({ faults: [{ picture: 1, what: `Lina is not there: write shots/01-town/shot.mjs: ${FIXED}` }, { picture: 77, what: 'no such picture' }] }) });
            await say(`write shots/01-town/shot.mjs: ${SHOT}`);
            const twice = await until(h, (s) => !s.busy && s.checked && !s.owed && /twice/.test(s.look), 60000);
            h.eq(twice.states[0], ['01-town', 'made'], JSON.stringify(twice.faults));
            const all = await users(); const looked = all.filter((/** @type {string} */ x) => /The farm's model looked at small pictures of the film/.test(x));
            h.eq(looked.length, 2, JSON.stringify(all)); h.assert(/shot 1 of 2, “The town”, in shots\/01-town\/shot\.mjs, [\d.]+ s after it starts: Lina is not there/.test(looked[0]) && !/no such picture/.test(looked[0]), looked[0]);
            const posts = await asked(); h.eq(posts.length, 2, 'two looks, no more');
            const body = await h.eval(async (/** @type {string} */ p) => { const r = await window.LolChat.app.projects.read(p, 'shots/01-town/shot.mjs'); return r.text; }, twice.projectId);
            h.assert(/robot/.test(body), 'the agent corrected the shot');
            await h.screenshot('k51-b-twice');

            // Nothing wrong: one look, no message, and it says so, and what it cannot judge.
            await h.mock.state({ codeReply: '{"faults": []}' });
            await say(`write shots/01-town/shot.mjs: ${SHOT}`);
            const fine = await until(h, (s) => !s.busy && s.checked && !s.owed && /nothing/.test(s.look), 60000);
            h.assert(/nothing to correct. It cannot judge the movement/.test(fine.look), fine.look);
            h.eq([(await asked()).length, (await users()).filter((/** @type {string} */ x) => /The farm's model looked/.test(x)).length], [3, 2]);

            // The person sees it look, and stops it: no answer is waited for, nothing is sent, and it does not start again.
            await h.mock.state({ codeReply: JSON.stringify({ faults: [{ picture: 1, what: 'x' }] }), askDelayMs: 6000, streamRate: { tickMs: 400, perTick: 1 } });
            await say(`write shots/01-town/shot.mjs: ${FIXED}`);
            await until(h, (s) => s.looking, 60000);
            await h.screenshot('k51-b-looking');
            const seen = await h.eval(() => ({ words: (document.querySelector('.film-note-row .film-note') || {}).textContent, stop: /** @type {HTMLElement} */ (document.querySelector('.film-look-stop')).offsetWidth > 0 }));
            h.assert(/is looking at small pictures/.test(seen.words) && seen.stop, JSON.stringify(seen));
            await press(h, '.film-look-stop');
            const stopped = await until(h, (s) => !s.looking && !s.owed);
            h.eq(stopped.look, '', 'stopped: nothing more is said');
            await new Promise((r) => setTimeout(r, 1500));
            h.eq((await users()).filter((/** @type {string} */ x) => /The farm's model looked/.test(x)).length, 2, 'and nothing was asked of the agent');
            // A list changed by hand is no turn of the agent: no look.
            const n = (await asked()).length;
            await fill(h, '.film-style-now', 'neon');
            await until(h, (s) => s.checked && s.film.style === 'neon');
            h.eq((await asked()).length, n, 'nothing is sent for a change by hand');
        },
    },
];
