// @ts-check
// MOTION_IDEAS_PLAN step 4, in the real page with the real runner over the mock dsh, the real film page and the client's own page check: a chart is a
// line of the film's list, drawn from the table the person gave.
//   k61-a: its menus and its title change the film with nothing asked of the agent; asked to change one, the agent writes its line and nothing else of the list.
//   k61-b: a table whose largest row has a marked name, so that the chart and its title both show it, goes through all that a film goes through: made,
//          checked, looked at, noted, corrected, made again, broken. The mark is in no request, in nothing the agent was told, in no file of the film;
//          and the one colour that only the chart has is in no picture that was sent.
// What is drawn, and what is worked out from a table: lol-chart.test.mjs, charts.test.mjs.
import fs from 'node:fs';
import path from 'node:path';

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/, /^Shot “/, /^Plan « /];
const st = (/** @type {any} */ h) => h.eval(() => { const d = window.LolChat.debug.film; return d ? d.state() : null; });
const until = (/** @type {any} */ h, /** @type {(s: any) => any} */ ok, timeout = 40000) => h.waitFor((/** @type {string} */ src) => {
    const d = window.LolChat.debug.film; const s = d && d.state(); return s && (0, eval)(src)(s) ? s : null;
}, { timeout, args: [String(ok)] }).catch(async (/** @type {Error} */ e) => { const s = await st(h); throw new Error(`${e.message}\nthe chat: ${JSON.stringify(await h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg')].slice(-6).map((x) => `${x.classList.contains('user') ? 'user' : 'agent'}: ${(x.textContent || '').slice(0, 260)}`)))}\nwanted ${ok}\nis ${JSON.stringify({ says: s.says, busy: s.busy, checked: s.checked, looking: s.looking, look: s.look, owed: s.owed, states: s.states, back: s.back, shots: s.film && s.film.shots }).slice(0, 1500)}`); });
const press = (/** @type {any} */ h, /** @type {string} */ css) => h.waitFor((/** @type {string} */ s) => { const b = /** @type {HTMLElement} */ (document.querySelector(s)); if (!b) return null; b.click(); return true; }, { timeout: 3000, args: [css] }).catch(() => { throw new Error(`no ${css}`); });
const fill = (/** @type {any} */ h, /** @type {string} */ css, /** @type {string} */ v) => h.eval((s, x) => {
    const e = /** @type {any} */ (document.querySelector(s)); if (!e) throw new Error(`no ${s}`);
    e.focus(); e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true;
}, css, v);
/** A menu or a title changed by hand: the film is loaded again, and checked. */
const set = async (/** @type {any} */ h, /** @type {string} */ css, /** @type {string} */ v) => { const n = (await st(h)).reloads; await fill(h, css, v); await h.waitFor((/** @type {number} */ x) => { const s = window.LolChat.debug.film.state(); return s.reloads > x && s.checked ? true : null; }, { timeout: 40000, args: [n] }); };
const say = (/** @type {any} */ h, /** @type {string} */ text) => h.eval((/** @type {string} */ x) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: x }); return true; }, text);
const users = (/** @type {any} */ h) => h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg.user')].map((x) => x.textContent || ''));
const why = (/** @type {any} */ h, /** @type {number} */ n) => h.eval((/** @type {number} */ k) => { const e = /** @type {HTMLElement} */ (document.querySelector(`.film-shot:nth-child(${k}) .film-why`)); return e && !e.hidden ? e.textContent : ''; }, n);
const pick = async (/** @type {any} */ h, /** @type {number} */ n) => { if (!await h.eval((/** @type {number} */ k) => !!document.querySelector(`.film-shot:nth-child(${k}) .film-edit`), n)) await press(h, `.film-shot:nth-child(${n}) .film-shot-head`); };
/** The film at rest, and still there a second later: an automatic look or correction may begin just after the turn, a press is refused then (the panel says so), and words sent then are told to that correction. */
const quiet = async (/** @type {any} */ h) => { await h.eval(() => { /** @type {any} */ (window).__rest = 0; return true; }); await h.waitFor(() => { const w = /** @type {any} */ (window); const a = w.LolChat.app; const s = w.LolChat.debug.film.state(); if (s.busy || !s.checked || s.owed || s.looking || a.controller.isStreaming() || a.gov.state().foreground !== 'idle') { w.__rest = 0; return null; } w.__rest = w.__rest || Date.now(); return Date.now() - w.__rest > 1000 ? true : null; }, { timeout: 60000 }); };
/** The table, as the person's yes would keep it. */
const give = (/** @type {any} */ h, /** @type {any} */ table) => h.eval(async (/** @type {any} */ x) => {
    const id = window.LolChat.debug.film.state().projectId; const lol = /** @type {any} */ (window).lol; const { id: name, ...rest } = x;
    return (await lol.tables.add(id, name, { ...rest, columns: rest.columns.map((/** @type {any} */ c) => ({ unit: '', ...c })) })).ok;
}, table);
/** A shot in one colour that no chart has. */
const SQUARE = (/** @type {number} */ x) => `export default () => ({ draw(g, t) { g.fillStyle = '#12b04a'; g.fillRect(${x} + t * 200, 300, 400, 400); } });`;
const LIST = (/** @type {any} */ chart, /** @type {any} */ more = {}) => ({ title: 'Visites', lang: 'fr', width: 1920, height: 1080, style: 'affiche', palette: 'rouge', ...more, shots: [{ id: '01-a', name: 'La porte', seconds: 2, ask: 'Une porte.' }, { id: '02-b', name: 'Les visites', seconds: 4, ask: 'Le mois le plus fort.', chart }, { id: '03-c', name: 'Fin', seconds: 0.8, ask: 'Au revoir.' }] });
/** In each picture, how many points are red, blue and green: the chart's best bar, its other bars, the other shots. */
const coloursOf = (/** @type {any} */ h, /** @type {string[]} */ images) => h.eval(async (/** @type {string[]} */ l) => Promise.all(l.map(async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = /** @type {any} */ (c.getContext('2d')); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; const seen = [0, 0, 0]; for (let j = 0; j < d.length; j += 4) { const [a, b, x] = [d[j], d[j + 1], d[j + 2]]; if (a > 150 && b < 110 && x < 110) seen[0] += 1; if (x > a + 40 && x > b + 20) seen[1] += 1; if (b > a + 60 && b > x + 40) seen[2] += 1; } return seen; })), images);
/** The pictures that were sent to the farm. */
const sent = async (/** @type {any} */ h) => (await h.mock.log({})).filter((/** @type {any} */ x) => x.method === 'POST').flatMap((/** @type {any} */ p) => [...JSON.stringify(p.body || {}).matchAll(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/g)].map((m) => m[0]));
const begin = async (/** @type {any} */ h, /** @type {any} */ table, /** @type {any} */ chart, last = SQUARE(900), seconds = 0.8) => {
    await h.fresh(); await h.view('motion');
    await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && window.LolChat.app.farm.get().present ? true : null));
    await fill(h, '.film-about', 'write film.json: {"title":"Visites","lang":"fr","shots":[]}'); await press(h, '.film-make'); await until(h, (s) => s.projectId && !s.busy && s.film); if (typeof table === 'string') { await press(h, '.film-table-give'); await h.waitFor(() => document.querySelector('.film-table-paste') || null); await fill(h, '.film-table-paste', table); await press(h, '.chat-dialog-ok'); await until(h, (s) => s.tables.length === 1); } else h.eq(await give(h, table), true); await h.eval(() => { window.LolChat.app.picker.set('mock-code', { byUser: true }); return true; });      // the thread of the film has a model of its own
    const list = LIST(chart); list.shots[2].seconds = seconds; await say(h, `write film.json: ${JSON.stringify(list)}\nalso write shots/01-a/shot.mjs: ${SQUARE(200)}\nalso write shots/03-c/shot.mjs: ${last}`);
    return until(h, (s) => !s.busy && s.checked && s.film && s.film.shots.length === 3);
};

export default [
    {
        name: 'k61-a-chart-is-a-line-of-the-list-changed-by-its-menus',
        needsMock: true,
        timeoutMs: 180000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const table = 'Mois;Visiteurs;Part\njanvier;212;20 %\nfévrier;;12 %\nmars;1204;51 %\navril;380;17 %';      // given in the box, as a person does
            // The agent wrote the columns with other capitals: LOL Motion puts the exact names, and says what is empty.
            const made = await begin(h, table, { table: 'table-1', kind: 'bars', names: 'mois', values: 'VISITEURS', title: 'Le mois le plus fort : {top}' });
            await until(h, (s) => s.film.shots[1].chart.names === 'Mois' && s.checked && s.pictures.includes('02-b')); const now = await st(h); h.eq([now.states, now.faults, now.film.shots[1].chart], [[['01-a', 'made'], ['02-b', 'made'], ['03-c', 'made']], [], { table: 'table-1', kind: 'bars', names: 'Mois', values: 'Visiteurs', title: 'Le mois le plus fort : {top}' }], made.projectId);
            await h.waitFor(() => (/n.a pas de nombre|has no number/.test(document.querySelector('.film-shot:nth-child(2) .film-why')?.textContent || '') ? true : null));
            const told = await h.eval(async () => { const a = window.LolChat.app; const l = await a.repo.getPath(a.state.threadId); return l.filter((/** @type {any} */ m) => m.role === 'assistant').map((/** @type {any} */ m) => String(m.content)).pop(); });
            h.assert(/table-1: 4 rows\. Columns: "Mois" \(names\), "Visiteurs" \(number\), "Part" \(share\)/.test(told) && !/janvier|1204/.test(told), told.slice(0, 1200)); h.assert((await users(h)).every((/** @type {string} */ x) => !/table-1: 4 rows/.test(x)), 'the person\'s message is their own');

            // Its menus: the film has it at once, and nobody was asked.
            const n = (await users(h)).length; const posts = async () => (await h.mock.log({})).filter((/** @type {any} */ x) => x.method === 'POST').length; const p = await posts(); await pick(h, 2); await h.sleep(300); await h.screenshot('k61-bars');
            h.eq(await h.eval(() => [...document.querySelectorAll('.film-chart select')].map((x) => [/** @type {any} */ (x).value, /** @type {HTMLElement} */ (x).offsetWidth > 0])), [['bars', true], ['max', false], ['Mois', true], ['Visiteurs', true]], 'one table: no menu for it'); h.eq(await h.eval(() => /** @type {any} */ (document.querySelector('.film-maker')).value), 'chart'); h.eq(await h.eval(() => document.querySelectorAll('.film-edit .film-hand').length), 0, 'no program opens a chart');
            await set(h, '.film-chart-kind', 'number'); await until(h, (s) => s.checked && s.film.shots[1].chart.kind === 'number'); h.eq(await h.eval(() => /** @type {HTMLElement} */ (document.querySelector('.film-chart-show')).offsetWidth > 0), true); await set(h, '.film-chart-show', 'total'); await set(h, '.film-chart-title', 'En tout'); await until(h, (s) => s.checked && s.film.shots[1].chart.title === 'En tout' && s.film.shots[1].chart.show === 'total'); await h.sleep(500); await h.screenshot('k61-number');
            await set(h, '.film-chart-values', 'Part'); await set(h, '.film-chart-kind', 'line'); await until(h, (s) => s.checked && s.film.shots[1].chart.values === 'Part' && s.film.shots[1].chart.kind === 'line'); await h.sleep(500); await h.screenshot('k61-line'); h.eq([(await users(h)).length, await posts(), (await st(h)).faults], [n, p, []], 'nothing asked, nothing sent');
            await set(h, '.film-chart-title', 'Il y a eu 9999 visites'); await h.waitFor(() => (/9999/.test(document.querySelector('.film-unsaid:not([hidden])')?.textContent || '') ? true : null)); await set(h, '.film-chart-title', '');

            // A drawing becomes a chart, and a drawing again: its program was never touched.
            await pick(h, 1); await set(h, '.film-maker', 'chart'); await until(h, (s) => s.checked && s.film.shots[0].chart); h.eq((await st(h)).film.shots[0].chart, { table: 'table-1', kind: 'bars', names: 'Mois', values: 'Visiteurs', title: '' }); await set(h, '.film-maker', ''); await until(h, (s) => s.checked && !s.film.shots[0].chart && s.states[0][1] === 'made');

            // Asked in words: the agent changes the chart's line; what else it did to the list is put back.
            await pick(h, 2); const wants = LIST({ table: 'table-1', kind: 'bars', names: 'Mois', values: 'Visiteurs', title: 'En {top}' }, { style: 'neon' }); wants.shots[0].ask = 'Autre chose.'; await fill(h, '.film-change', `write film.json: ${JSON.stringify(wants)}`); await press(h, '.film-redo');
            await until(h, (s) => !s.busy && s.checked && s.film.shots[1].chart.title === 'En {top}'); await quiet(h); const back = await st(h); h.eq([back.film.style, back.film.shots[0].ask, back.film.shots[1].chart.kind], ['affiche', 'Une porte.', 'bars']); h.assert(/film\.json/.test(back.back), back.back); h.assert(/a chart of the person's table .* in film\.json/.test((await users(h)).pop()), 'asked as a chart');

            // A column that is not there goes back to the agent, twice at most, with the names of the columns; a table that is not there never does.
            const faults = async () => (await users(h)).filter((/** @type {string} */ x) => /^The film checked itself/.test(x)); await say(h, `write film.json: ${JSON.stringify(LIST({ table: 'table-1', kind: 'bars', names: 'Mois', values: 'Entrées', title: '' }))}`);
            await h.waitFor(() => ([...document.querySelectorAll('#lolchat .chat-msg.user')].filter((x) => /^The film checked itself/.test(x.textContent || '')).length === 2 ? true : null), { timeout: 40000 }); const wrong = await until(h, (s) => !s.busy && s.checked && !s.owed); await h.sleep(800); h.eq([(await faults()).length, wrong.states[1]], [2, ['02-b', 'broken']]);
            h.assert(/“Les visites”, in film\.json: .*Entrées.*“Mois”, “Visiteurs”, “Part”/.test((await faults())[0]), (await faults())[0]);
            const u = (await users(h)).length; await say(h, `write film.json: ${JSON.stringify(LIST({ table: 'table-4', kind: 'bars', names: 'Mois', values: 'Visiteurs', title: '' }))}`); await until(h, (s) => !s.busy && s.checked && !s.owed && s.film.shots[1].chart.table === 'table-4'); await h.sleep(800);
            h.assert(/pas sur cet ordinateur|not on this computer/.test(await why(h, 2)), await why(h, 2)); h.eq([(await users(h)).length, (await st(h)).states[1]], [u + 1, ['02-b', 'made']], 'the agent has nothing to correct'); await h.sleep(400); await h.screenshot('k61-no-table');

            // The person takes the table away, in the panel: the menus and the chart know it at once.
            await say(h, `write film.json: ${JSON.stringify(LIST({ table: 'table-1', kind: 'bars', names: 'Mois', values: 'Visiteurs', title: '' }))}`); await until(h, (s) => !s.busy && s.checked && !s.owed && s.film.shots[1].chart.table === 'table-1'); await h.waitFor(() => (/pas sur cet ordinateur|not on this computer/.test(document.querySelector('.film-shot:nth-child(2) .film-why')?.textContent || '') ? null : true));
            const loads = (await st(h)).reloads; await press(h, '.film-table-out'); await press(h, '.chat-dialog-ok'); await until(h, (s) => s.tables.length === 0 && s.checked); h.assert((await st(h)).reloads > loads, 'drawn again'); await h.waitFor(() => (/pas sur cet ordinateur|not on this computer/.test(document.querySelector('.film-shot:nth-child(2) .film-why')?.textContent || '') ? true : null));

            // A sentence begun under a shot, and lines pasted after it: made a table there, they leave the sentence as it is, and the menus have the chart again.
            await pick(h, 1); const offers = () => h.eval(() => !!document.querySelector('.film-maker option[value="chart"]')); h.eq(await offers(), false, 'no table, no chart to choose'); await fill(h, '.film-change', 'Plus haut.\nMois;Visiteurs;Part\njanvier;1;2 %\nmars;3;4 %'); await press(h, '.film-edit .film-table-make');
            await h.waitFor(() => document.querySelector('.film-table-paste') || null); await press(h, '.chat-dialog-ok'); await until(h, (s) => s.tables.length === 1 && s.checked); h.eq(await h.eval(() => /** @type {any} */ (document.querySelector('.film-change')).value), 'Plus haut.', 'what they were writing is there'); h.eq(await offers(), true);

            // Made into a file, as EffectCraft gets a shot: the film's page has a policy now (studio.ts ▸ OWN_ONLY).
            await quiet(h); h.eq(await h.eval(() => new Promise((ok) => { const f = /** @type {any} */ (document.querySelector('.film-page')).contentWindow; const on = (/** @type {any} */ e) => { const m = e.data && e.data.lolFilm && e.data.lolFilm.shot; if (e.source !== f || !m || m.n !== 7001) return; removeEventListener('message', on); ok([m.why || '', m.files.map((/** @type {ArrayBuffer} */ x) => x.byteLength > 20000)]); }; addEventListener('message', on); f.postMessage({ lolMotion: { shoot: { n: 7001, id: '02-b', what: 'film' } } }, '*'); })), ['', [true]], 'an .mp4 of the chart');
        },
    },
    {
        name: 'k61-b-the-rows-of-a-chart-reach-no-model-by-any-road',
        needsMock: true,
        timeoutMs: 300000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const MARK = 'Zqxkral'; const FIGURE = 918273; const table = { id: 'table-1', name: 'Visites', columns: [{ name: 'Mois', kind: 'names' }, { name: 'Visiteurs', kind: 'number' }], rows: [['janvier', 21200], [`${MARK} de la grande école de design`, FIGURE], ['mars', 312040], ['avril', 38000]] };
            const bars = { table: 'table-1', kind: 'bars', names: 'Mois', values: 'Visiteurs', title: 'Le plus fort : {top}, {max}' };
            /** The mark, or its figure however it is written: 918 273, 918,273. */ const leaks = (/** @type {string} */ x) => { const flat = x.toLowerCase().replace(/[\s\u00a0\u202f,.'’]/g, ''); return flat.includes(MARK.toLowerCase()) || flat.includes(String(FIGURE)); };
            await h.fresh(); await h.eval(() => { const a = window.LolChat.app; const cap = a.farm.cap; a.farm.cap = (/** @type {string} */ id, /** @type {string} */ n) => (n === 'vision' ? 'yes' : cap.call(a.farm, id, n)); return true; });
            await h.mock.state({ codeReply: JSON.stringify({ faults: [{ picture: 1, what: `The square is not a door: write shots/01-a/shot.mjs: ${SQUARE(250)}` }] }) });
            // Made, checked, looked at, corrected.
            await begin({ ...h, fresh: async () => {} }, table, bars); const looked = await until(h, (s) => !s.busy && s.checked && !s.owed && !s.looking && /twice/.test(s.look), 90000); h.eq(looked.states.map((/** @type {any} */ x) => x[1]), ['made', 'made', 'made'], JSON.stringify(looked.faults));
            const there = await h.eval(() => { const i = /** @type {any} */ (document.querySelector('.film-shot:nth-child(2) .film-thumb')); const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; const g = /** @type {any} */ (c.getContext('2d')); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let j = 0; j < d.length; j += 4) if (d[j] > 170 && d[j + 1] < 90 && d[j + 2] < 90) n += 1; return n; }); h.assert(there > 300, `the chart is drawn, and its best bar is red: ${there} points`);
            // Noted: on the chart, and on the shot after it while the chart is still in the picture. Then corrected by one press.
            const note = async (/** @type {number} */ at, /** @type {string} */ words) => { await h.eval((/** @type {number} */ t) => { /** @type {any} */ (document.querySelector('.film-page')).contentWindow.postMessage({ lolMotion: { go: t } }, '*'); return true; }, at); await h.sleep(500); await press(h, '.film-annotate'); const s = await until(h, (x) => x.noting && x.noting.id); await fill(h, '.film-noting textarea', words); await press(h, '.film-noting .chat-proj-annot-send'); await until(h, (x) => !x.noting); return s.noting; };
            h.eq((await note(5, 'plus grand')).id, '02-b'); await h.waitFor(() => (/never sees it/.test(window.LolChat.debug.film.state().says) ? true : null)); h.eq((await note(6.2, 'plus lent')).id, '03-c'); h.eq((await note(1.5, 'plus haut')).id, '01-a'); const noted = await st(h);
            h.eq(noted.film.shots.map((/** @type {any} */ s) => s.notes.map((/** @type {any} */ x) => [x.what, !!x.picture])), [[['plus haut', true]], [['plus grand', false]], [['plus lent', false]]]); await h.screenshot('k61-b-notes');
            await quiet(h); const asked = (await users(h)).length; await press(h, '.film-fix'); await h.waitFor((/** @type {number} */ n) => (document.querySelectorAll('#lolchat .chat-msg.user').length > n ? true : null), { args: [asked] }); await until(h, (s) => !s.busy && s.checked && !s.owed && !s.looking, 90000);
            // Made again; then shots that break, the chart among them, and one that throws while the chart passes under it.
            await quiet(h); await pick(h, 2); await fill(h, '.film-change', `write film.json: ${JSON.stringify(LIST({ ...bars, kind: 'line' }))}`); await press(h, '.film-redo'); await until(h, (s) => !s.busy && s.checked && !s.owed && !s.looking && s.film.shots[1].chart.kind === 'line', 90000);
            await quiet(h); await say(h, `write shots/03-c/shot.mjs: const l = performance.getEntriesByType('navigation')[0].serverTiming; const r = await fetch('/lol-' + 'table/' + (l[0] ? l[0].description + '/' : '') + 'table-1.json'); const x = await r.text(); export default () => ({ draw() { throw new Error('non ' + r.status + ' ' + x.slice(0, 300)); } });`); const threw = await until(h, (s) => !s.busy && s.checked && !s.owed && !s.looking && s.states[2][1] === 'fault', 90000);
            h.assert(/non 404/.test(JSON.stringify(threw.faults)), `a program that gets past the fence, with the very key of its page, finds no table: ${JSON.stringify(threw.faults)}`);
            await quiet(h); await say(h, `write film.json: ${JSON.stringify(LIST({ ...bars, title: '{plus}' }))}`); await until(h, (s) => !s.busy && s.checked && !s.owed && !s.looking && s.states[1][1] === 'broken', 90000);
            await quiet(h); await say(h, `write film.json: ${JSON.stringify(LIST({ ...bars, kind: 'number' }))}\nalso write shots/03-c/shot.mjs: ${SQUARE(500)}`); await until(h, (s) => !s.busy && s.checked && !s.owed && !s.looking && s.states[1][1] === 'made', 90000);      // then at rest: between a look and its correction the film reads as done for a few ms, and leaving it then ends the looks (3 looks of 4, once in 12 on GitHub's Mac, 2027-01-01)
            await quiet(h);
            // The same film in LOL Vibe: its page is checked there too, and its picture is not to be marked.
            const id = (await st(h)).projectId; await h.view('chat'); await h.eval(async (/** @type {string} */ p) => { const a = window.LolChat.app; a.controller.newThread({}); a.work.open('project'); a.work.setStudio({ projectId: p }); return true; }, id); await h.eval(() => { window.LolChat.app.picker.set('mock-code', { byUser: true }); return true; });
            await h.waitFor(() => { const b = /** @type {any} */ (document.querySelector('#lolchat .chat-proj-annotate')); return b && b.offsetWidth && !b.disabled ? true : null; }, { timeout: 15000 }); await press(h, '#lolchat .chat-proj-annotate'); await h.waitFor(() => (/a picture would show it to the farm/.test(document.body.textContent || '') ? true : null)); await h.screenshot('k61-b-vibe');
            await say(h, `write shots/03-c/shot.mjs: ${SQUARE(700)}`); await h.waitFor(() => (window.LolChat.app.controller.isStreaming() ? null : true), { timeout: 40000 }); await h.sleep(1500);

            // What left, all of it: the requests, what the agent was told, the messages as they are kept, the film's folder.
            const posts = (await h.mock.log({})).filter((/** @type {any} */ x) => x.method === 'POST'); const images = posts.flatMap((/** @type {any} */ p) => [...JSON.stringify(p.body || {}).matchAll(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/g)].map((m) => m[0])); h.assert(posts.length >= 4 && images.length >= 4, `${posts.length} requests, ${images.length} pictures: the looks were sent`);
            h.eq(posts.filter((/** @type {any} */ p) => leaks(JSON.stringify(p))).length, 0, 'the requests to the farm');
            const chats = await h.eval(async () => { const r = window.LolChat.app.repo; const out = []; for (const t of await r.listThreads()) for (const m of await r.getPath(t.id)) out.push(JSON.stringify(m)); return out; }); h.assert(chats.length > 12 && chats.some((/** @type {string} */ x) => /table-1: 4 rows/.test(x)), `the mock agent answers with all it was told: ${chats.length}`); h.eq(chats.filter(leaks), [], 'what the agent was told, and what was kept');
            const reds = await coloursOf(h, images);
            h.eq([reds.filter((/** @type {number[]} */ x) => x[0] > 20 || x[1] > 20), reds.every((/** @type {number[]} */ x) => x[2] > 100)], [[], true], `red and blue are the chart's, green the other shots': ${JSON.stringify(reds)}`);
            const dir = path.join(h.tmpDir, 'projects', id); const files = /** @type {string[]} */ (fs.readdirSync(dir, { recursive: true })).map(String).map((f) => f.split(path.sep).join('/')).filter((f) => !/^(\.git\/|lol-table)/.test(f));
            h.assert(files.includes('film.json'), files.join()); h.eq(files.filter((f) => fs.statSync(path.join(dir, f)).isFile() && leaks(fs.readFileSync(path.join(dir, f), 'latin1'))), [], 'the film\'s folder'); h.eq(files.filter((f) => /\.(mp4|png)$/.test(f)), [], 'no film of a shot'); h.assert(files.filter((f) => /^refs\/annotations\/.*jpg$/.test(f)).length <= 1, 'only the picture of the drawn shot');
        },
    },
    {
        // A passage as long as the shot that comes in: each picture of that shot still has the chart under it. Red without `veiled` in lol-motion.mjs (tried 2026-12-31).
        name: 'k61-c-the-look-does-not-show-a-chart-under-the-next-shot',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh(); await h.eval(() => { const a = window.LolChat.app; const cap = a.farm.cap; a.farm.cap = (/** @type {string} */ id, /** @type {string} */ n) => (n === 'vision' ? 'yes' : cap.call(a.farm, id, n)); return true; }); await h.mock.state({ codeReply: JSON.stringify({ faults: [] }) });
            await begin({ ...h, fresh: async () => {} }, 'Mois;Visiteurs\njanvier;21200\nfévrier;918273\nmars;312040', { table: 'table-1', kind: 'bars', names: 'Mois', values: 'Visiteurs', title: '' }, SQUARE(500).replace('({ draw', "({ enter: 'tear', fade: 2, draw"), 2);
            await until(h, (s) => !s.busy && s.checked && !s.owed && !s.looking && /nothing to correct/.test(s.look), 60000); const images = await sent(h); const seen = await coloursOf(h, images);
            h.assert(images.length > 0 && seen.every((/** @type {number[]} */ x) => x[2] > 100), `the look was sent: ${JSON.stringify(seen)}`); h.eq(seen.filter((/** @type {number[]} */ x) => x[0] > 20 || x[1] > 20), [], 'red and blue are the chart\'s');
        },
    },
    {
        // At the end of a reply the list is read again, then the film's page opens again. On a slow computer the farm's tick comes between the two: it read there what the page of before had said,
        // sent back a mistake the agent had just corrected, and never sent a new one (two reds on GitHub's Mac, 2027-01-01). Here the reading takes 400 ms and the tick comes each 60 ms. Red without `unmount()` at STREAM_END in film-panel.mjs.
        name: 'k61-d-what-the-page-of-before-said-is-not-read-after-a-reply',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await begin(h, 'Mois;Visiteurs\njanvier;212\nmars;1204', { table: 'table-1', kind: 'bars', names: 'Mois', values: 'Visiteurs', title: '' }); await quiet(h);
            await h.eval(() => {
                const a = window.LolChat.app; let end = -1e9; a.bus.on('stream:end', () => { end = performance.now(); }); const read = a.projects.read.bind(a.projects);
                a.projects.read = async (/** @type {any[]} */ ...x) => { const r = await read(...x); if (x[1] === 'film.json' && performance.now() - end < 1500) await new Promise((ok) => { setTimeout(ok, 400); }); return r; };
                setInterval(() => a.bus.emit('farm:tick', { caps: a.farm.get(), now: Date.now() }), 60); return true;
            });
            const sentBack = async () => (await users(h)).filter((/** @type {string} */ x) => /^The film checked itself/.test(x)).length;
            const turn = async (/** @type {any} */ chart) => { await say(h, `write film.json: ${JSON.stringify(LIST(chart))}`); await h.sleep(300); await quiet(h); };
            await turn({ table: 'table-1', kind: 'bars', names: 'Mois', values: 'Entrées', title: '' }); h.eq(await sentBack(), 2, 'a mistake goes back to the agent, twice');
            await turn({ table: 'table-1', kind: 'bars', names: 'Mois', values: 'Visiteurs', title: '' }); h.eq(await sentBack(), 2, 'corrected, it does not go back again');
        },
    },
];
