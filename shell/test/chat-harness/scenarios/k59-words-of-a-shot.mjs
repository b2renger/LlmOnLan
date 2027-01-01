// @ts-check
// MOTION_IDEAS_PLAN step 1, in the real page with the real runner over the mock dsh and the real film page: the words of a
// shot in fields. A person types over a word and the film shows it, checked again, in one version of its History, with nothing
// asked of the agent; the word is still there when the agent has drawn the shot again, and in a new style; and what is on
// screen and in nothing they wrote is said under the film. The reader of the programs and what a text may hold are unit tests
// (film-words.test.mjs, film-panel.test.mjs).

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/, /^Shot “/, /^Plan « /];
/** The film says it in the language of the computer. */ const CUT = /is cut by the edge of the picture|est coupé par le bord de l'image/;

const st = (/** @type {any} */ h) => h.eval(() => { const d = window.LolChat.debug.film; return d ? d.state() : null; });
const until = (/** @type {any} */ h, /** @type {(s: any) => any} */ ok, timeout = 25000) => h.waitFor((/** @type {string} */ src) => {
    const d = window.LolChat.debug.film; const s = d && d.state(); return s && (0, eval)(src)(s) ? s : null;
}, { timeout, args: [String(ok)] }).catch(async (/** @type {Error} */ e) => { throw new Error(`${e.message}\nwanted ${ok}\nis ${JSON.stringify(await st(h)).slice(0, 900)}`); });
const press = (/** @type {any} */ h, /** @type {string} */ css) => h.waitFor((/** @type {string} */ s) => { const b = /** @type {HTMLElement} */ (document.querySelector(s)); if (!b) return null; b.click(); return true; }, { timeout: 3000, args: [css] }).catch(() => { throw new Error(`no ${css}`); });
const fill = (/** @type {any} */ h, /** @type {string} */ css, /** @type {string} */ v) => h.eval((s, x) => {
    const e = /** @type {any} */ (document.querySelector(s)); if (!e) throw new Error(`no ${s}`);
    e.focus(); e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true;
}, css, v);

const LIST = '{"title":"Lina","lang":"en","width":1920,"height":1080,"style":"papier","palette":"mer","shots":[{"id":"01-town","name":"The town","seconds":2,"ask":"Lina walks."},{"id":"02-bike","name":"The bike","seconds":2,"ask":"She finds a bike."}]}';
/** A shot with two texts: a title, and a line that starts far to the right. */
const shot = (/** @type {string} */ title, /** @type {string} */ line) => `export default (k) => ({ draw(g, t) { const cam = { x: 900 + t * 60, zoom: 1.05 }; k.set(g, 'paysage', { cam }); k.title(g, '${title}', { y: 90, size: 190 }); k.text(g, '${line}', { x: 1250, y: 780, size: 90, width: 1200 }); } });`;
/** “Open at 8h30”, as the agent wrote it: these letters are in no message of the person. */
const OPEN = 'Op\\x65n at \\x38\\x68\\x33\\x30';
const WORD = (/** @type {number} */ n) => `.film-word[aria-label="Word ${n} on screen"]`;

const fields = (/** @type {any} */ h) => h.eval(() => [...document.querySelectorAll('#lolchat .film-word')].map((x) => /** @type {any} */ (x).value));
const users = (/** @type {any} */ h) => h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg.user')].map((x) => x.textContent || ''));
const file = (/** @type {any} */ h, /** @type {string} */ rel) => h.eval(async (/** @type {string} */ f) => (await window.LolChat.app.projects.read(window.LolChat.debug.film.state().projectId, f)).text, rel);
const history = (/** @type {any} */ h) => h.eval(async () => (await window.lol.studio.history(window.LolChat.debug.film.state().projectId)).commits.map((/** @type {any} */ c) => c.message));
/** Real keys in a real field: all of it typed over, then the field left. → milliseconds until the film has been loaded and checked again. */
const typeOver = async (/** @type {any} */ h, /** @type {string} */ css, /** @type {string} */ text) => {
    await h.input.click(css); await h.input.key('a', { ctrl: true }); await h.input.type(text);
    const from = await h.eval(() => Date.now()); await h.input.key('Tab');
    await h.waitFor(() => (window.LolChat.debug.film.state().checked ? null : true), { timeout: 5000 }); await until(h, (s) => s.checked && !s.busy);
    return (await h.eval(() => Date.now())) - from;
};
const make = async (/** @type {any} */ h, /** @type {string} */ first, /** @type {string} */ second) => {
    await h.fresh(); await h.view('motion');
    await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && window.LolChat.app.farm.get().present ? true : null));
    await fill(h, '.film-about', `write film.json: ${LIST}\nalso write shots/01-town/shot.mjs: ${first}\nalso write shots/02-bike/shot.mjs: ${second}`); await press(h, '.film-make');
    return until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2 && s.states.every((/** @type {any} */ x) => x[1] === 'made'), 40000);
};

/** The film in neon, its new page checked: "checked" alone is the page before, and the next step then waits for this one's drawing, 20 s and more on GitHub's Mac (2027-01-01). */
const neon = async (/** @type {any} */ h) => {
    const n = await h.eval(() => window.LolChat.debug.film.state().reloads);
    await fill(h, '.film-style-now', 'neon');
    await h.waitFor((/** @type {number} */ was) => { const s = window.LolChat.debug.film.state(); return s.reloads > was && s.checked && s.film.style === 'neon' ? true : null; }, { timeout: 60000, args: [n] });
};

export default [
    {
        name: 'k59-a-word-typed-over-is-in-the-film-at-once-and-stays-there',
        needsMock: true,
        timeoutMs: 180000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const made = await make(h, shot(OPEN, 'Lina'), shot('The bike', 'Red')); h.eq(made.faults, []);
            // What the agent put on screen and nobody wrote, under the film; a press on it goes to its field.
            const said = await h.waitFor(() => { const e = document.querySelector('#lolchat .film-unsaid:not([hidden])'); return e ? [...e.children].map((x) => x.textContent) : null; });
            h.eq(said, ['On screen, and not in what you wrote:', '8h30 (shot 1)']);
            await h.input.click('#lolchat .film-unsaid-one'); h.eq(await fields(h), ['Open at 8h30', 'Lina']);
            h.eq(await h.eval(() => /** @type {any} */ (document.activeElement).value), 'Open at 8h30', 'its field');
            await h.screenshot('k59-fields');

            // Typed over with real keys. The film shows it, the list has it, History has one version of it; the agent and the farm were asked nothing.
            const before = [(await users(h)).length, (await history(h)).length, (await h.mock.log({})).filter((/** @type {any} */ x) => x.method === 'POST').length];
            const took = await typeOver(h, WORD(1), 'Open at 9:00, “for all”'); h.assert(took < 5000, `${took} ms`);
            h.eq(await file(h, 'shots/01-town/shot.mjs'), shot('Open at 9:00, “for all”', 'Lina'), 'that text, and nothing else of the file');
            const now = await until(h, (s) => s.film.shots[0].typed); h.eq([now.film.shots[0].typed.map((/** @type {any} */ x) => x.now), now.faults], [['Open at 9:00, “for all”'], []]);
            h.eq(await h.eval(() => /** @type {HTMLElement} */ (document.querySelector('#lolchat .film-unsaid')).hidden), true, 'their own word is not said to be invented');
            await h.sleep(400); await h.screenshot('k59-shown');
            const log = await h.waitFor(async (/** @type {number} */ n) => { const c = (await window.lol.studio.history(window.LolChat.debug.film.state().projectId)).commits.map((/** @type {any} */ x) => x.message); return c.length > n ? c : null; }, { args: [before[1]] });
            h.eq([log.length - before[1], log[0]], [1, 'You: Words on screen: shots/01-town/shot.mjs']);

            // In the second shot: the film stops on that one, not at its beginning.
            await press(h, '.film-shot:nth-child(2) .film-shot-head'); await h.eval(() => { const w = /** @type {any} */ (window); w.addEventListener('message', (/** @type {any} */ e) => { const m = e.data && (e.data.lolFilm || e.data.lolMotion); if (m && m.at != null) w.__at = m.at; }); return true; });
            await typeOver(h, WORD(1), 'Le vélo'); await h.waitFor(() => (Math.abs(/** @type {any} */ (window).__at - 3.5) < 0.05 ? true : null), { timeout: 5000 }).catch(async () => { throw new Error(`the film is at ${await h.eval(() => /** @type {any} */ (window).__at)} s`); });
            await press(h, '.film-shot:nth-child(1) .film-shot-head'); h.eq(await fields(h), ['Open at 9:00, “for all”', 'Lina']);

            // Too long for where it stands: the film finds it by itself, and says it to the person alone.
            await typeOver(h, WORD(2), 'Lina and Marguerite');
            const cut = await until(h, (s) => s.checked && s.faults.length); h.assert(CUT.test(cut.faults.join()) && /Lina and Marguerite/.test(cut.faults.join()), JSON.stringify(cut.faults)); await h.sleep(1200);
            h.eq([(await users(h)).length, (await h.mock.log({})).filter((/** @type {any} */ x) => x.method === 'POST').length, cut.states[0]], [before[0], before[2], ['01-town', 'fault']], 'nothing was asked of the agent, nor of the farm');
            await typeOver(h, WORD(2), 'Léa'); h.eq((await st(h)).faults, [], 'and the check runs again');

            // The agent draws the shot again and writes its own first word: theirs has its place again, said, in a version of its own.
            await fill(h, '.film-change', `write shots/01-town/shot.mjs: ${shot(OPEN, 'Léa').replace('zoom: 1.05', 'zoom: 1.1')}`); await press(h, '.film-redo');
            const back = await until(h, (s) => !s.busy && s.checked && s.back, 40000); h.assert(/Yours were put back: “Open at 9:00, “for all””\./.test(back.back), back.back);
            const text = await file(h, 'shots/01-town/shot.mjs'); h.eq(text, shot('Open at 9:00, “for all”', 'Léa').replace('zoom: 1.05', 'zoom: 1.1'), 'its drawing, with their word');
            h.eq(await h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg.user')].slice(-1).map((x) => /Open at 9:00/.test(x.textContent || ''))), [true], 'the agent was told what they typed');
            const after = await h.waitFor(async () => { const c = (await window.lol.studio.history(window.LolChat.debug.film.state().projectId)).commits.map((/** @type {any} */ x) => x.message); return /Put back/.test(c.slice(0, 3).join()) ? c : null; });
            h.eq([/^You: Put back the words typed by hand: shots\/01-town\/shot\.mjs/.test(after[0]), /^Agent: /.test(after[1])], [true, true], JSON.stringify(after.slice(0, 4)));

            // A new style: the same words.
            await neon(h);
            h.eq([await file(h, 'shots/01-town/shot.mjs'), await fields(h)], [text, ['Open at 9:00, “for all”', 'Léa']]); await h.sleep(400); await h.screenshot('k59-neon');

            // Back in History, by the History tab, to the film as the agent first made it: its fields are those of that version.
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; }); await h.input.click('#lolchat .chat-proj-tab-history');
            const row = await h.waitFor(() => { const l = window.LolChat.debug.project.state().history; const i = l.findIndex((/** @type {string} */ x) => /^You: Words on screen/.test(x)); return i < 0 ? null : l.map((/** @type {string} */ x) => /Words on screen/.test(x)).lastIndexOf(true) + 2; }, { timeout: 20000 });
            await h.input.click(`#lolchat .chat-proj-commit-row:nth-child(${row}) .chat-proj-commit`); const n = await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-go-back') ? window.LolChat.debug.project.state().history.length : null)); await h.input.click('#lolchat .chat-proj-go-back');
            await h.waitFor((/** @type {number} */ x) => (window.LolChat.debug.project.state().history.length > x ? true : null), { timeout: 20000, args: [n] });
            await h.eval(() => { window.LolChat.app.work.open('film'); return true; }); await until(h, (s) => s.checked && !s.film.shots[0].typed && s.film.style === 'papier');
            await h.waitFor(() => (document.querySelector('#lolchat .film-word') ? true : null)).catch(() => press(h, '.film-shot:nth-child(1) .film-shot-head'));
            h.eq([await file(h, 'shots/01-town/shot.mjs'), await fields(h)], [shot(OPEN, 'Lina'), ['Open at 8h30', 'Lina']]);
        },
    },
    {
        // A word cut by the edge while the farm's model has still to look at the film: the check of a change by hand is the
        // person's, and nothing of it goes to the agent or to the model by itself. And shots that have no fields say why.
        name: 'k59-b-a-word-changed-by-hand-sends-nothing-by-itself',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh(); await h.view('motion');
            await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && window.LolChat.app.farm.get().present ? true : null));
            // A model that sees pictures, on a farm whose every seat is taken: what the film found in the second shot, and the look, have still to be sent. (Its error is its correction: the mock agent writes it.)
            const ROBOT = "export default (k) => ({ draw(g, t) { k.set(g, 'ville'); k.put(g, 'robot', { x: 500 + t * 200, size: 400 }); } });";
            await h.eval(() => { const a = window.LolChat.app; const w = /** @type {any} */ (window); const cap = a.farm.cap; a.farm.cap = (/** @type {string} */ id, /** @type {string} */ n) => (n === 'vision' ? 'yes' : cap.call(a.farm, id, n)); const g = a.gov; w.__may = g.canStart; g.canStart = (/** @type {string} */ k) => k !== 'background' && w.__may.call(g, k); return true; });
            await h.mock.state({ codeReply: JSON.stringify({ faults: [{ picture: 1, what: 'The robot has no feet' }] }) });
            await fill(h, '.film-about', `write film.json: ${LIST}\nalso write shots/01-town/shot.mjs: ${shot('Lina', 'Red')}\nalso write shots/02-bike/shot.mjs: export default () => { throw new Error(${JSON.stringify(`write shots/02-bike/shot.mjs: ${ROBOT}`)}); };`); await press(h, '.film-make');
            await until(h, (s) => s.projectId && !s.busy && s.checked && s.owed && s.states.join() === '01-town,made,02-bike,broken', 40000);
            await h.eval(() => { window.LolChat.app.picker.set('mock-code', { byUser: true }); return true; }); await press(h, '.film-shot:nth-child(1) .film-shot-head'); const n = (await users(h)).length;
            await typeOver(h, WORD(2), 'Red bicycles for everybody'); const cut = await until(h, (s) => s.checked && s.states[0][1] === 'fault'); h.assert(CUT.test(cut.faults.join()), JSON.stringify(cut.faults));
            // A seat again: the other shot is corrected, then looked at. The one changed by hand is in neither, before that correction and after it.
            await h.eval(() => { const a = window.LolChat.app; a.gov.canStart = /** @type {any} */ (window).__may; a.bus.emit('farm:tick', { caps: a.farm.get(), now: Date.now() }); return true; });
            await h.waitFor((/** @type {number} */ x) => ([...document.querySelectorAll('#lolchat .chat-msg.user')].length > x ? true : null), { timeout: 30000, args: [n] }).catch(async () => { throw new Error(`no look: ${JSON.stringify(await st(h).then((/** @type {any} */ x) => ({ owed: x.owed, looking: x.looking, look: x.look, busy: x.busy, states: x.states, jobs: x.jobs })))} ${JSON.stringify((await h.mock.log({ model: 'mock-code' })).length)}`); });
            await until(h, (s) => !s.busy && s.checked && !s.owed && !s.looking, 60000); await h.sleep(1500); const last = await until(h, (s) => !s.busy && s.checked && !s.owed && !s.looking, 60000); const sent = (await users(h)).slice(n);
            h.eq(sent.map((/** @type {string} */ x) => (/^The film checked itself/.test(x) ? 'checked' : /^The farm's model looked/.test(x) ? 'looked' : x)), ['checked', 'looked'], JSON.stringify(sent).slice(0, 900)); h.eq([last.states.join(), last.film.shots[0].typed.length], ['01-town,fault,02-bike,made', 1], 'still said to the person');
            h.assert(sent.every((/** @type {string} */ x) => !CUT.test(x) && !/shots\/01-town/.test(x)), JSON.stringify(sent).slice(0, 900));
            // A shot with no words on screen, and one that is somebody's clip.
            await press(h, '.film-shot:nth-child(2) .film-shot-head'); h.eq(await h.eval(() => /** @type {any} */ (document.querySelector('.film-edit .film-words')).textContent), 'No words on screen in this shot.');
        },
    },
];
