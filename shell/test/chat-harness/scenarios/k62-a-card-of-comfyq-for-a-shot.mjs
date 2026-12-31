// @ts-check
// A shot of a film made by a ready-made card of ComfyQ (MOTION_IDEAS_PLAN step 5), in the real page with the REAL main modules (shotJobs.ts,
// comfyqShots.ts, comfyqOwn.ts) over a stand-in ComfyQ on loopback that has three real guides (test/fixtures/comfyq-ready-cards.json):
//   1. The agent gives a shot to a card: nothing is booked, and nothing goes anywhere, before a person presses Book.
//   2. The form is filled in once from the sentence, by the farm's model; corrected by the person; what goes is what it shows.
//   3. Booked, stopped, booked again: the film is in the shot. A card that lost an input says which.
//   4. A chart from the film's table, whose text leaves at Book only; a card that takes a picture of the film.
import fs from 'node:fs';
import path from 'node:path';
import { FARM_ERRORS } from './k51-lol-motion.mjs';

const WORDS = 'video_code2video_words_in_motion'; const CHART = 'video_code2video_chart_from_table'; const CAMERA = 'video_code2video_camera_move_in_picture';
const st = (/** @type {any} */ h) => h.eval(() => { const d = window.LolChat.debug.film; return d ? d.state() : null; });
const SLOW = process.env.LOL_HARNESS_NO_GPU === '1' ? 4 : 1;
const until = (/** @type {any} */ h, /** @type {(s: any) => any} */ ok, timeout = 7000 * SLOW) => h.waitFor((/** @type {string} */ src) => { const d = window.LolChat.debug.film; const s = d && d.state(); return s && (0, eval)(src)(s) ? s : null; }, { timeout, args: [String(ok)] }).catch(async (/** @type {Error} */ e) => { throw new Error(`${e.message}\nthe chat: ${JSON.stringify(await h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg')].slice(-1).map((x) => /** @type {HTMLElement} */ (x).innerText.replace(/\s+/g, ' ').slice(0, 200))))}\nthe form: ${await h.eval(() => /** @type {any} */ (document.querySelector('.film-comfyq'))?.innerText.replace(/\s+/g, ' ').slice(0, 700))}\nwanted ${ok}\nis ${JSON.stringify(await st(h)).slice(0, 1500)}`); });
const press = (/** @type {any} */ h, /** @type {string} */ css) => h.waitFor((/** @type {string} */ s) => { const b = /** @type {any} */ (document.querySelector(s)); if (!b || b.disabled) return null; b.click(); return true; }, { timeout: 5000, args: [css] }).catch(() => { throw new Error(`no ${css}, or it is not active`); });
const fill = (/** @type {any} */ h, /** @type {string} */ css, /** @type {any} */ v) => h.eval((/** @type {string} */ s, /** @type {any} */ x) => { const e = /** @type {any} */ (document.querySelector(s)); if (!e) throw new Error(`no ${s}`); e.focus(); if (e.type === 'checkbox') e.checked = x; else e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; }, css, v);
/** The form and its button, on the picture. @param {any} h @param {string} name */
const shot = async (h, name) => { await h.eval(() => { document.querySelector('.film-comfyq')?.scrollIntoView({ block: 'end' }); return true; }); await h.screenshot(name); };
/** What the form shows, by key; `more`: under More. */
const form = (/** @type {any} */ h) => h.eval(() => { const read = (/** @type {string} */ s) => Object.fromEntries([...document.querySelectorAll(`${s} [data-key]`)].map((e) => { const x = /** @type {any} */ (e); return [x.dataset.key, x.type === 'checkbox' ? x.checked : x.value]; })); return { first: read('.film-cd-fields'), more: read('.film-cd-more'), says: [...document.querySelectorAll('.film-comfyq > .chat-proj-note')].filter((e) => !(/** @type {any} */ (e).hidden)).map((e) => e.textContent) }; });

export default [
    {
        name: 'k62-a-shot-made-by-a-ready-made-card-of-comfyq-booked-only-by-a-person',
        needsMock: true,
        timeoutMs: 120000 * SLOW,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const comfyq = (/** @type {any} */ now) => h.eval((/** @type {any} */ n) => /** @type {any} */ (window).lolHarness.comfyq(n === 'as it is' ? undefined : n), now === undefined ? 'as it is' : now);
            const had = (await comfyq(undefined)).length; const calls = async (/** @type {string} */ name) => (await comfyq(undefined)).slice(had).filter((/** @type {any} */ c) => c.name === name).map((/** @type {any} */ c) => c.a); const booked = () => calls('comfyq_generate');
            const why = (/** @type {number} */ n) => h.eval((/** @type {number} */ k) => document.querySelector(`.film-shot:nth-child(${k}) .film-why`)?.textContent || '', n);
            const filled = async () => (await h.mock.log()).filter((/** @type {any} */ r) => r.method === 'POST' && /Fill in the form from the shot/.test(JSON.stringify(r.body || '')));
            const tick = async () => { for (let i = 0; i < 3; i += 1) { await h.eval(() => { window.LolChat.app.bus.emit('farm:tick', { caps: window.LolChat.app.farm.get(), now: Date.now() }); return true; }); await new Promise((r) => setTimeout(r, 150)); } };
            await comfyq({ ready: 'words_in_motion', lost: [] }); await comfyq(null);      // one card for now: the mock agent sleeps a minute at the word "slow", which another card has
            await h.fresh(); await h.view('motion'); await h.mock.state({ comfyq: { on: true }, codeReply: JSON.stringify({ prompt: 'Lina arrive\nen *ville*', style: 'letter by letter (Letter by letter)', flip: false }) });
            await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && (window.LolChat.app.farm.get().comfyq || {}).models > 0 ? true : null));

            // 1. The person's words name ComfyQ; the agent gives the first shot to a card, by its title. An ordinary shot of ComfyQ would be booked by now.
            const list = { title: 'Lina', lang: 'fr', width: 1920, height: 1080, style: 'papier', palette: 'mer', shots: [{ id: '01-title', name: 'Le titre', seconds: 4, ask: 'Le titre « Lina arrive en ville », lettre par lettre.', maker: 'comfyq', comfyq: { card: 'Make animated typography from your own words' } }, { id: '02-chart', name: 'Les visiteurs', seconds: 5, ask: 'Le graphique des visiteurs.' }] };
            await fill(h, '.film-about', `A film with a title by ComfyQ. write film.json: ${JSON.stringify(list)}`); await press(h, '.film-make');
            await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2); await h.eval(() => window.LolChat.app.picker.set('mock-code', { byUser: true })); await tick(); await tick();
            h.eq([(await booked()).length, (await filled()).length, await why(1)], [0, 0, 'For “Make animated typography from your own words”, a card of ComfyQ. Open the shot, read its form and press Book.'], 'the agent never books a card');
            const told = await h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg')].map((x) => x.textContent || '')); h.assert(/I saw: .*ready-made cards now.*Its id: "video_code2video_words_in_motion"/s.test(told[1]) && !/ready-made cards now/.test(told[0]), 'the agent is told of the cards, and the person’s message is as they wrote it');
            await comfyq({ ready: true });

            // 2. Opened: the form is filled in once, and shown. The film gives its colours, its size and its length.
            await press(h, '.film-shot:nth-child(1) .film-shot-head'); await until(h, (s) => !s.jobs.length && s.film.shots[0].comfyq.of); const one = await form(h);
            h.eq(one.first, { prompt: 'Lina arrive\nen *ville*', style: 'letter by letter (Letter by letter)' }, 'few fields'); h.eq([one.more.each, one.more.hold, one.more.shape, one.more.font, one.more.flip], ['1.5', '1', 'wide 1920 x 1080 (Wide, 1920 × 1080)', 'Inter', false]);
            h.eq([(await booked()).length, (await calls('upload')).length, (await filled()).length], [0, 0, 1]); h.assert(one.says.includes('It takes about 20 s. Its machine now: free.') && one.says.includes('From your film: 1920 × 1080, 4 s, its colours. The letters are the card’s own: it does not have those of your film.'), JSON.stringify(one.says)); await shot(h, 'k62-a-filled');
            await h.reload(); await h.view('motion'); await until(h, (s) => s.checked && s.film); await press(h, '.film-shot:nth-child(1) .film-shot-head'); await h.waitFor(() => document.querySelector('.film-cd-book:not(:disabled)') || null); await tick(); h.eq([(await form(h)).first, (await filled()).length], [one.first, 1], 'once: the form is kept');

            // Corrected by the person. An empty field is said, and nothing leaves.
            await fill(h, '[data-key="prompt"]', ''); await press(h, '.film-cd-book'); await h.waitFor(() => (/Still empty: “Your words/.test(document.querySelector('.film-cd-says')?.textContent || '') ? true : null)); h.eq((await booked()).length, 0);
            await fill(h, '[data-key="prompt"]', 'Lina est\nen *ville*'); await h.eval(() => { /** @type {any} */ (document.querySelector('.film-cd-more')).open = true; return true; }); await fill(h, '[data-key="hold"]', '0.5'); await fill(h, '[data-key="ground"]', '#102030'); await shot(h, 'k62-b-corrected'); const two = await form(h); h.eq(two.more.each, '1.7', 'the shot’s length, shared again');

            // 3. Booked, stopped, booked again.
            await comfyq({ status: 'scheduled', ahead: 2, estimatedStart: 'in about 4 min' }); await press(h, '.film-cd-book'); await until(h, (s) => s.jobs.some((/** @type {any} */ j) => j[1] === 'waiting')); await h.waitFor(() => (/2 before you/.test(document.querySelector('.film-shot:nth-child(1) .film-why')?.textContent || '') ? true : null)); await shot(h, 'k62-c-waiting');
            const sent = (await booked())[0]; h.eq([sent.card.split('@')[0], sent.name, sent.prompt, sent.files], [WORDS, 'LlmOnLan', 'Lina est\nen *ville*', undefined]); const { more, first } = two;
            h.eq(sent.settings, { style: first.style, each: Number(more.each), hold: 0.5, flip: false, shape: more.shape, ground: '#102030', ink: more.ink, accent: more.accent, font: 'Inter', weight: 800 }, 'what goes is what the form shows'); h.eq(Object.keys(sent).sort(), ['card', 'name', 'prompt', 'settings', 'wait_seconds']);
            await press(h, '.film-cq-stop'); await until(h, (s) => !s.jobs.length); h.eq([(await calls('comfyq_cancel')).length, (await st(h)).film.shots[0].file], [1, undefined]);
            await comfyq(null); await press(h, '.film-cd-book'); const made = await until(h, (s) => s.checked && !s.jobs.length && s.film.shots[0].file === 'clip-1.mp4' && s.states[0][1] === 'made'); h.eq([made.faults, (await booked()).length], [[], 2]);
            await fill(h, '[data-key="style"]', 'slam (Each line lands)'); await press(h, '.film-cd-book'); await until(h, (s) => s.checked && !s.jobs.length && s.film.shots[0].file === 'clip-2.mp4'); h.eq([(await booked()).length, (await booked())[2].settings.style, await h.eval(() => [...document.querySelectorAll('.film-take option')].map((o) => o.textContent))], [3, 'slam (Each line lands)', ['Clip 1', 'Clip 2']], 'made again, and the first is still there');

            // A card that has lost an input: said by its name, and nothing is sent. The next press sends the form of today.
            await comfyq({ ready: true, lost: ['hold'] }); await press(h, '.film-cd-book'); await until(h, (s) => s.jobs.some((/** @type {any} */ j) => j[1] === 'failed')); h.eq([await why(1), (await booked()).length], ['Nothing was sent: this card has no field “Extra seconds on the last one” any more. Read its form again, then press Book.', 3]);
            await h.waitFor(() => (!document.querySelector('[data-key="hold"]') && document.querySelector('.film-cd-book:not(:disabled)') ? true : null)); await shot(h, 'k62-d-a-lost-field'); await press(h, '.film-cd-book'); await until(h, (s) => s.checked && !s.jobs.length && s.film.shots[0].file === 'clip-3.mp4'); const last = (await booked())[3]; h.eq(['hold' in last.settings, last.settings.each, (await st(h)).film.shots[0].comfyq.fields.hold], [false, 2, undefined]);

            // The sentence changes: said, and nothing is filled in again without a press.
            await fill(h, '.film-shot:nth-child(1) .film-ask', 'Le titre « Lina part ».'); await h.waitFor(() => ([...document.querySelectorAll('.film-comfyq > .chat-proj-note')].some((e) => /sentence has changed/.test(e.textContent || '')) ? true : null)); await tick(); h.eq((await filled()).length, 1);
            await h.mock.state({ codeReply: JSON.stringify({ prompt: 'Lina part', style: 'slam (Each line lands)', flip: false }) }); await press(h, '.film-cd-fill'); await until(h, (s) => !s.jobs.length && s.film.shots[0].comfyq.fields.prompt === 'Lina part'); const again = await form(h); h.eq([again.first.prompt, again.more.ground, again.more.style, (await filled()).length], ['Lina part', '#102030', 'slam (Each line lands)', 2], 'a colour they chose stays');

            // 4. The chart: chosen in the menus, by the person. The table is taken by its name; its rows are in no question to the model, and leave at Book. It is given as a person
            //    gives one, and kept by main's own store (tables.ts); one of its rows is marked.
            const marked = async () => [(await comfyq(undefined)).slice(had).filter((/** @type {any} */ c) => /MARKROW/.test(JSON.stringify(c))).map((/** @type {any} */ c) => c.name), /MARKROW/.test(JSON.stringify(await h.mock.log()))];
            await press(h, '.film-table-give'); await h.waitFor(() => (document.querySelector('.film-table-paste') ? true : null)); await fill(h, '.film-table-paste', 'Mois;Visiteurs\njanvier;120\nMARKROW février;340\nmars;98,5'); await press(h, '.chat-dialog-ok'); await until(h, (s) => s.tables.length === 1); h.eq(await marked(), [[], false], 'kept, and sent to nobody');
            await press(h, '.film-shot:nth-child(2) .film-shot-head'); await fill(h, '.film-maker', 'comfyq'); await h.waitFor(() => document.querySelector('.film-cd-what') || null); h.eq(await h.eval(() => [...document.querySelectorAll('.film-cd-what option')].map((o) => o.textContent)), ['A picture, then a movement', 'Make animated typography from your own words', 'Turn a table into an animated chart', 'Move a camera slowly through a still picture'], 'the one that needs a video is not offered');
            await h.mock.state({ codeReply: JSON.stringify({ prompt: 'Les visiteurs', chart: 'auto (Automatic)', unit: '', source: '', numbers: 'auto (Work it out)' }) }); await fill(h, '.film-cd-what', CHART); await until(h, (s) => !s.jobs.length && s.film.shots[1].comfyq && s.film.shots[1].comfyq.of); await h.waitFor(() => (document.querySelectorAll('[data-key="table"] option').length === 2 ? true : null));
            await press(h, '.film-cd-book'); await h.waitFor(() => (/Still empty: “Your table/.test(document.querySelector('.film-cd-says')?.textContent || '') ? true : null)); h.eq(await h.eval(() => [...document.querySelectorAll('[data-key="table"] option')].map((o) => o.textContent)[1]), 'Table 1'); await fill(h, '[data-key="table"]', 'table-1'); await tick(); h.eq(await marked(), [[], false], 'chosen, and not booked'); await shot(h, 'k62-e-a-chart'); h.assert(!/février|340/.test(JSON.stringify((await filled()).map((/** @type {any} */ r) => r.body))), 'no row of the table goes to the model'); h.assert(!/février|340/.test(JSON.stringify((await st(h)).film)), 'nor in the film’s list');
            await press(h, '.film-cd-book'); await until(h, (s) => s.checked && !s.jobs.length && s.film.shots[1].file === 'clip-1.mp4'); const chart = (await booked())[4]; h.eq([chart.card.split('@')[0], chart.prompt, chart.settings.table, chart.settings.seconds], [CHART, 'Les visiteurs', 'Mois\tVisiteurs\njanvier\t120\nMARKROW février\t340\nmars\t98.5', 5]);
            h.eq(await marked(), [['comfyq_generate'], false], 'at Book, in the one booking, and in nothing that the farm’s model got'); h.assert(!/MARKROW/.test(JSON.stringify((await st(h)).film) + fs.readFileSync(path.join(h.tmpDir, 'shot-jobs.json'), 'utf8') + await h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg')].map((x) => x.textContent).join())), 'nor in the film’s list, the jobs that are kept, or the chat');

            // A picture of the film: the one of its folder, sent under no name of its own.
            const dir = await h.eval(async () => (await window.LolChat.app.projects.path(window.LolChat.debug.film.state().projectId)).path); fs.mkdirSync(path.join(dir, 'refs'), { recursive: true }); fs.copyFileSync(path.join(import.meta.dirname, '..', '..', 'docs-pictures', 'files', 'plage.png'), path.join(dir, 'refs', 'plage.png'));
            await h.view('computer'); await h.view('motion'); await until(h, (s) => s.checked && s.paths.includes('refs/plage.png')); if (!await h.eval(() => !!document.querySelector('.film-shot:nth-child(2) .film-edit'))) await press(h, '.film-shot:nth-child(2) .film-shot-head');
            await h.mock.state({ codeReply: JSON.stringify({ move: 'to the right (To the right)', strength: 'medium (Medium)', loop: false }) }); await fill(h, '.film-cd-what', CAMERA); await until(h, (s) => !s.jobs.length && s.film.shots[1].comfyq.card === 'video_code2video_camera_move_in_picture' && s.film.shots[1].comfyq.of); await fill(h, '[data-key="source_image"]', 'refs/plage.png'); await h.waitFor(() => { const i = /** @type {any} */ (document.querySelector('.film-cd-pic')); return i && !i.hidden && i.naturalWidth > 0 ? true : null; }); await shot(h, 'k62-f-a-picture');
            h.eq((await calls('upload')).length, 0); await press(h, '.film-cd-book'); await until(h, (s) => s.checked && !s.jobs.length && s.film.shots[1].file === 'clip-2.mp4'); const cam = (await booked())[5]; h.eq([cam.card.split('@')[0], 'prompt' in cam, Object.keys(cam.files), cam.settings, (await calls('upload')).map((/** @type {any} */ u) => u.file)], [CAMERA, false, ['source_image'], { move: 'to the right (To the right)', strength: 'medium (Medium)', seconds: 5, loop: false, shape: 'wide 1920 x 1080 (Wide, 1920 × 1080)' }, ['llmonlan.png']]);

            // The card is closed: what was written is still there, and nothing can be booked. And back to an ordinary shot of ComfyQ.
            await comfyq({ ready: false }); await h.reload(); await h.view('motion'); await until(h, (s) => s.checked && s.film); await press(h, '.film-shot:nth-child(2) .film-shot-head'); await h.waitFor(() => (document.querySelector('.film-cd-retry') ? true : null)); const closed = await form(h); await shot(h, 'k62-g-closed');
            h.eq([closed.first.source_image, await h.eval(() => /** @type {any} */ (document.querySelector('.film-cd-book')).disabled)], ['refs/plage.png', true]); h.assert(closed.says.some((/** @type {string} */ x) => /^No ComfyQ machine has the card “Move a camera/.test(x)), JSON.stringify(closed.says)); await fill(h, '.film-cd-what', ''); await h.waitFor(() => document.querySelector('.film-cq-picture') || null); await tick(); h.eq((await booked()).length, 6);
            h.eq(await marked(), [['comfyq_generate'], false], 'and to the end: once, to the card, and never to the farm’s model');
            await comfyq({ ready: false, lost: [] });
        },
    },
];
