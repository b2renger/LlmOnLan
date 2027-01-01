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

import fs from 'node:fs';
import path from 'node:path';

export const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/, /^Shot “/, /^Plan « /];

const st = (/** @type {any} */ h) => h.eval(() => { const d = window.LolChat.debug.film; return d ? d.state() : null; });
/** Matter and light drawn on the processor (LOL_HARNESS_NO_GPU=1) takes several times longer: the same waits, that much longer. */ const SLOW = process.env.LOL_HARNESS_NO_GPU === '1' ? 6 : 1;
const until = (/** @type {any} */ h, /** @type {(s: any) => any} */ ok, timeout = 25000 * SLOW) => h.waitFor((/** @type {string} */ src) => {
    const d = window.LolChat.debug.film; const s = d && d.state();
    return s && (0, eval)(src)(s) ? s : null;
}, { timeout, args: [String(ok)] }).catch(async (/** @type {Error} */ e) => { throw new Error(`${e.message}\nthe chat: ${JSON.stringify(await h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg')].slice(-3).map((x) => /** @type {HTMLElement} */ (x).innerText.replace(/\s+/g, ' ').slice(0, 160))))}\nwanted ${ok}\nis ${JSON.stringify(await st(h)).slice(0, 900)}`); });      // the chat says why a request never left (GitHub's Mac, 2026-12-31)
/** A press on what is on screen, or comes there within three seconds: the list is painted just after the state it shows. */
const press = (/** @type {any} */ h, /** @type {string} */ css) => h.waitFor((/** @type {string} */ s) => { const b = /** @type {HTMLElement} */ (document.querySelector(s)); if (!b) return null; b.click(); return true; }, { timeout: 3000, args: [css] }).catch(() => { throw new Error(`no ${css}`); });
const fill = (/** @type {any} */ h, /** @type {string} */ css, /** @type {string} */ v) => h.eval((s, x) => {
    const e = /** @type {any} */ (document.querySelector(s)); if (!e) throw new Error(`no ${s}`);
    e.focus(); e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true;
}, css, v);

const LIST = '{"title":"Lina","lang":"en","width":1920,"height":1080,"style":"papier","palette":"mer","shots":[{"id":"01-town","name":"The town","seconds":2,"ask":"Lina walks."},{"id":"02-bike","name":"The bike","seconds":2,"ask":"She finds a bike."}]}';
const SHOT = "export default (k) => ({ draw(g, t, s) { const cam = { x: 900 + t * 60, zoom: 1.05 }; k.set(g, 'paysage', { cam }); k.camera(g, cam, 1, () => k.put(g, { hair: 'long', top: 'a' }, { x: 700 + t * 120, size: 520, pose: 'walk' })); k.front(g, 'paysage', { cam }); } });";

/** The film in neon, its new page checked: "checked" alone is the page before, and the next step then waits for this one's drawing, 20 s and more on GitHub's Mac (2027-01-01). */
const neon = async (/** @type {any} */ h) => {
    const n = await h.eval(() => window.LolChat.debug.film.state().reloads);
    await fill(h, '.film-style-now', 'neon');
    await h.waitFor((/** @type {number} */ was) => { const s = window.LolChat.debug.film.state(); return s.reloads > was && s.checked && s.film.style === 'neon' ? true : null; }, { timeout: 60000 * SLOW, args: [n] });
};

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
            h.eq(start, { side: false, chat: false, styles: 8, pictures: true, wide: true }, 'the start of a film, alone on the screen');
            await h.screenshot('k51-new-film');

            // 1. The mock agent writes the list the sentence carries.
            await press(h, '.film-styles [data-id="papier"]');
            await fill(h, '.film-colours', 'mer');
            // It names its own program as the shot's "file", which is for what somebody else made: a real agent did, and its whole film stayed empty (2026-12-31).
            await fill(h, '.film-about', `write film.json: ${LIST.replace('{"id":"01-town",', '{"id":"01-town","file":"shots/01-town/shot.mjs",')}`);
            await press(h, '.film-make');
            const first = await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            h.eq([first.faults, 'file' in first.film.shots[0]], [[], false], 'its own program is no file of somebody else');
            h.eq(first.states, [['01-town', 'todo'], ['02-bike', 'todo']], 'two shots, neither made');
            const asked = await h.eval(() => document.querySelector('#lolchat .chat-msg.user').textContent);
            h.assert(/A new film of LOL Motion, about 20 seconds unless I said another length\. film\.json is ready/.test(asked), asked);
            const kept = await h.eval(async (p) => { const a = window.LolChat.app; const m = await a.projects.meta(p); const i = await a.projects.read(p, 'index.html'); const t = await a.repo.getThread(a.state.threadId); return { kind: m.project.kind, index: i.text, panel: t.studio.panel, bound: t.studio.projectId === p }; }, first.projectId);
            h.assert(kept.kind === 'film' && kept.bound && kept.panel === 'film' && /src="\/lol-film\.mjs"/.test(kept.index), JSON.stringify(kept));
            h.assert(await h.eval(() => /** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-main')).offsetWidth >= 300), 'the agent is beside the film');
            const top = await h.eval(() => { const at = (/** @type {Element} */ e) => e.getBoundingClientRect(); const m = at(/** @type {Element} */ (document.querySelector('#lolchat .chat-model-chip'))); const col = at(/** @type {Element} */ (document.querySelector('#lolchat .chat-main'))); const all = [...document.querySelectorAll('#lolchat .chat-thread-header > *')]; return { n: all.length, under: all.filter((e) => { const r = at(e); return r.right > col.right || (r.right > m.left && r.left < m.right && r.bottom > m.top && r.top < m.bottom); }).map((e) => e.textContent) }; });
            await h.screenshot('k51-the-chats-first-line'); h.eq(top, { n: 3, under: [] }, 'in this narrow column no button is under the name of the model');

            // 2. One shot, and an agent that writes the list as well.
            await press(h, '.film-shot:nth-child(1) .film-shot-head');
            await fill(h, '.film-edit .film-field:nth-child(2) textarea', `write shots/01-town/shot.mjs: ${SHOT}`);
            await press(h, '.film-redo');
            const made = await until(h, (s) => !s.busy && s.checked && s.pictures.includes('01-town') && !['todo', 'busy'].includes(s.states[0][1]));      // the row is painted again just after the turn's end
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
            // A field changed while the folder is read again (the view opened again, a slow disk): the change stays, on screen and in the file.
            await h.eval(() => {
                const p = /** @type {any} */ (window.LolChat.app.projects); const read = p.read; const w = /** @type {any} */ (window);
                p.read = async (/** @type {any[]} */ ...a) => { const r = await read.apply(p, a); if (a[1] === 'film.json') { w.__read = true; await new Promise((k) => { w.__letGo = k; }); } return r; };
                w.__readBack = () => { p.read = read; w.__letGo(); };
            });
            await h.view('computer'); await h.view('motion');
            await h.waitFor(() => /** @type {any} */ (window).__read || null);
            await fill(h, '.film-edit .film-two input', 'The blue bike');
            await h.eval(() => { /** @type {any} */ (window).__readBack(); return true; }); await until(h, (s) => s.checked);
            await h.waitFor(async (/** @type {string} */ p) => (/blue/.test((await window.LolChat.app.projects.read(p, 'film.json')).text || '') ? true : null), { args: [first.projectId] });
            const blue = await h.eval(async (p) => { const r = await window.LolChat.app.projects.read(p, 'film.json'); return { file: JSON.parse(r.text).shots[0].name, panel: window.LolChat.debug.film.state().film.shots[0].name, field: /** @type {any} */ (document.querySelector('.film-edit .film-two input')).value }; }, first.projectId);
            h.eq(blue, { file: 'The blue bike', panel: 'The blue bike', field: 'The blue bike' }, 'a name written while the folder was read');

            // What was put back in step 2 reaches the agent with the next message of this chat, and no other (the mock agent says what it was told).
            const answer = async (/** @type {string} */ text) => { const n = await h.eval(() => document.querySelectorAll('#lolchat .chat-msg.assistant').length); await h.eval((/** @type {string} */ x) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: x }); return true; }, text); return h.waitFor((/** @type {number} */ k) => { const l = document.querySelectorAll('#lolchat .chat-msg.assistant'); const r = l[l.length - 1]; return l.length > k && /I saw/.test(r.textContent || '') && r.getAttribute('data-status') === 'done' && !window.LolChat.app.controller.isStreaming() && window.LolChat.app.gov.canStart('foreground') ? r.textContent : null; }, { args: [n] }); };
            const one = await answer('One.'); h.assert(/put back what you changed beside the shots you were asked for: film\.json\./.test(one), `told: ${one}`); const two = await answer('Two.'); h.assert(!/put back what you changed/.test(two), `once: ${two}`);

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
            h.eq(await h.eval(() => window.LolChat.app.state.threadId), film, 'its conversation, and not the empty chat made in LOL Vibe while the film was open there');
        },
    },
    {
        // What the film's own page finds goes back to the agent by itself, before any picture is looked at, twice at most (2026-12-31: a real film kept a line nobody could read,
        // because only the look's remarks were sent).
        name: 'k51-m-what-the-film-finds-by-itself-goes-back-to-the-agent-twice-at-most',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh(); await h.view('motion');
            await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && window.LolChat.app.farm.get().present ? true : null));
            const say = (/** @type {string} */ text) => h.eval((/** @type {string} */ x) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: x }); return true; }, text);
            const told = () => h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg.user')].map((x) => x.textContent || '').filter((x) => /The film checked itself/.test(x)));
            await fill(h, '.film-about', `write film.json: ${LIST}`); await press(h, '.film-make');
            await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            // The shot stops with an error whose words are the correction: the mock agent writes it, and the shot is drawn.
            await say(`write shots/01-town/shot.mjs: export default () => { throw new Error(${JSON.stringify(`write shots/01-town/shot.mjs: ${SHOT}`)}); };`);
            const mended = await until(h, (s) => !s.busy && s.checked && !s.owed && s.states[0][1] === 'made', 40000); const one = await told();
            h.eq(one.length, 1, JSON.stringify(one)); h.assert(/shot 1 of 2, “The town”, in shots\/01-town\/shot\.mjs: write shots/.test(one[0]), one[0]); h.eq(mended.faults, []);
            // The same fault each time: twice, then the person has it.
            await say('write shots/01-town/shot.mjs: export default () => { throw new Error("no way"); };');
            const left = await until(h, (s) => !s.busy && s.checked && !s.owed && s.states[0][1] === 'broken', 60000); await h.sleep(1200);
            h.eq([(await told()).length, left.states[0]], [3, ['01-town', 'broken']], 'twice, and no more'); h.eq((await st(h)).busy, false);
        },
    },
    {
        // A person who presses "Redo" as the film finds a fault: the film is already writing its own request to the agent, and theirs was lost without a word (2026-12-31).
        name: 'k51-n-a-redo-pressed-as-a-fault-is-found-is-the-one-that-leaves',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh(); await h.view('motion');
            await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && window.LolChat.app.farm.get().present ? true : null));
            await fill(h, '.film-about', `write film.json: ${LIST}`); await press(h, '.film-make');
            await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            await press(h, '.film-shot:nth-child(1) .film-shot-head'); await fill(h, '.film-edit .film-field:nth-child(2) textarea', 'write shots/01-town/shot.mjs: export default () => { throw new Error("no way"); };');
            // In the page, at the very moment the shot says it is broken.
            await h.eval((/** @type {string} */ text) => { const w = /** @type {any} */ (window); w.__pressed = 0; const o = new MutationObserver(() => { const s = w.LolChat.debug.film.state(); if (s.busy || !s.checked || s.states[0][1] !== 'broken') return; o.disconnect(); const e = /** @type {any} */ (document.querySelector('.film-edit .film-field:nth-child(2) textarea')); const b = /** @type {any} */ (document.querySelector('.film-redo')); if (b.disabled) { w.__pressed = -1; return; } e.value = text; e.dispatchEvent(new Event('change', { bubbles: true })); b.click(); w.__pressed = 1; }); o.observe(/** @type {any} */ (document.querySelector('#lolchat')), { subtree: true, childList: true, attributes: true, characterData: true }); return true; }, `write shots/01-town/shot.mjs: ${SHOT}`);
            await press(h, '.film-redo'); await h.waitFor(() => /** @type {any} */ (window).__pressed || null, { timeout: 25000 }); h.eq(await h.eval(() => /** @type {any} */ (window).__pressed), 1, 'the button could be pressed');
            const done = await until(h, (s) => !s.busy && s.checked && !s.owed && s.states[0][1] === 'made'); h.eq(done.faults, []);
            const said = await h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg.user')].map((x) => x.textContent || '')); h.eq([said.length, said.filter((/** @type {string} */ x) => /The film checked itself/.test(x)).length], [3, 0], JSON.stringify(said).slice(0, 600));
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
            // What the page gave and what the model answered, for the day it fails: a look that ends with nothing says nothing (GitHub's Mac, run 53081760845, one time in many).
            await h.eval(() => { const w = /** @type {any} */ (window); const k = w.LolChat.app.ask; const was = k.json; w.__told = []; k.json = async (/** @type {any} */ o) => { const r = await was(o); w.__told.push([o.task, o.model, r.ok, r.error && r.error.kind]); return r; }; w.addEventListener('message', (/** @type {any} */ e) => { const s = e.data && ((e.data.lolFilm || {}).sheet || (e.data.lolMotion || {}).sheet); if (s) w.__told.push(['sheet', String(s.url || '').length]); }); return true; });
            await say(`write shots/01-town/shot.mjs: ${SHOT}`);
            const twice = await until(h, (s) => !s.busy && s.checked && !s.owed && /twice/.test(s.look), 60000).catch(async (/** @type {Error} */ e) => { throw new Error(`the looks: ${JSON.stringify(await h.eval(() => /** @type {any} */ (window).__told))}\n${e.message}`); });
            h.eq(twice.states[0], ['01-town', 'made'], JSON.stringify(twice.faults));
            const all = await users(); const looked = all.filter((/** @type {string} */ x) => /The farm's model looked at small pictures of the film/.test(x));
            h.eq(looked.length, 2, JSON.stringify(all)); h.assert(/shot 1 of 2, “The town”, in shots\/01-town\/shot\.mjs, [\d.]+ s after it starts: Lina is not there/.test(looked[0]) && !/no such picture/.test(looked[0]), looked[0]);
            const posts = await asked(); h.eq(posts.length, 2, 'two looks, no more');
            const body = await h.eval(async (/** @type {string} */ p) => { const r = await window.LolChat.app.projects.read(p, 'shots/01-town/shot.mjs'); return r.text; }, twice.projectId);
            h.assert(/robot/.test(body), 'the agent corrected the shot');
            await h.screenshot('k51-b-twice');

            // Every seat of the farm is taken: no picture is drawn, at no tick of the farm, and the look is still to come.
            await h.mock.state({ codeReply: '{"faults": []}' });
            const tick = () => h.eval(() => { window.LolChat.app.bus.emit('farm:tick', { caps: window.LolChat.app.farm.get(), now: Date.now() }); return true; });
            await h.eval(() => { const w = /** @type {any} */ (window); const g = w.LolChat.app.gov; w.__may = g.canStart; g.canStart = (/** @type {string} */ k) => k !== 'background' && w.__may(k); w.__sheets = 0; w.addEventListener('message', (/** @type {any} */ e) => { if (e.data && ((e.data.lolFilm || {}).sheet || (e.data.lolMotion || {}).sheet)) w.__sheets += 1; }); return true; });
            await say(`write shots/01-town/shot.mjs: ${SHOT}`);
            await until(h, (s) => !s.busy && s.checked && s.owed, 60000);
            for (let i = 0; i < 3; i += 1) { await tick(); await new Promise((r) => setTimeout(r, 300)); }
            h.eq([await h.eval(() => /** @type {any} */ (window).__sheets), (await asked()).length, (await until(h, (s) => s.owed)).looking], [0, 2, false], 'a full farm: nothing drawn, nothing sent');
            await h.eval(() => { window.LolChat.app.gov.canStart = /** @type {any} */ (window).__may; return true; }); await tick();

            // A seat again. Nothing wrong: one look, no message, and it says so, and what it cannot judge.
            const fine = await until(h, (s) => !s.busy && s.checked && !s.owed && /nothing/.test(s.look), 60000);
            h.assert(/nothing to correct. It cannot judge the movement/.test(fine.look), fine.look);
            h.eq([(await asked()).length, (await users()).filter((/** @type {string} */ x) => /The farm's model looked/.test(x)).length, await h.eval(() => /** @type {any} */ (window).__sheets)], [3, 2, 1]);

            // The person sees it look, and stops it: no answer is waited for, nothing is sent, and it does not start again.
            await h.mock.state({ codeReply: JSON.stringify({ faults: [{ picture: 1, what: 'x' }] }), askDelayMs: 30000, streamRate: { tickMs: 400, perTick: 1 } });      // longer than all that is done meanwhile, on a slow Mac too: it is stopped, never waited for
            await say(`write shots/01-town/shot.mjs: ${FIXED}`);
            await until(h, (s) => s.looking, 60000);
            await h.screenshot('k51-b-looking');
            const seen = await h.eval(() => ({ words: (document.querySelector('.film-note-row .film-note') || {}).textContent, stop: /** @type {HTMLElement} */ (document.querySelector('.film-look-stop')).offsetWidth > 0 }));
            h.assert(/is looking at small pictures/.test(seen.words) && seen.stop, JSON.stringify(seen));
            // The film plays meanwhile: a real press on its Play button, inside its own page, and the second shot comes.
            const play = await h.eval(() => { const r = /** @type {HTMLElement} */ (document.querySelector('.film-page')).getBoundingClientRect(); return { x: r.left + 24, y: r.top + r.width * 9 / 16 + 28 }; });
            for (const type of ['mousePressed', 'mouseReleased']) await h.cdp.send('Input.dispatchMouseEvent', { type, x: play.x, y: play.y, button: 'left', clickCount: 1 });
            h.eq(await h.waitFor(() => (document.querySelector('.film-shot:nth-child(2).is-now') ? window.LolChat.debug.film.state().looking : null), { timeout: 20000 }), true, 'the film plays while the model looks');
            await press(h, '.film-look-stop');
            const stopped = await until(h, (s) => !s.looking && !s.owed);
            h.eq(stopped.look, '', 'stopped: nothing more is said');
            await new Promise((r) => setTimeout(r, 1500));
            h.eq((await users()).filter((/** @type {string} */ x) => /The farm's model looked/.test(x)).length, 2, 'and nothing was asked of the agent');
            // A list changed by hand is no turn of the agent: no look.
            const n = (await asked()).length;
            await neon(h);
            h.eq((await asked()).length, n, 'nothing is sent for a change by hand');

            // A page that never gives its small pictures (it crashed, or its film is an older one): the look ends by itself, nothing is asked and nothing is sent. Its 20 s are 1.5 here.
            await h.mock.state({ askDelayMs: 0, streamRate: {} });
            await h.eval(async (/** @type {string} */ id) => {
                const w = /** @type {any} */ (window); const real = w.setTimeout.bind(w); w.__short = 0; w.setTimeout = (/** @type {any} */ f, /** @type {number} */ ms, /** @type {any[]} */ ...a) => { if (ms === 20000) w.__short += 1; return real(f, ms === 20000 ? 1500 : ms, ...a); };
                const line = (/** @type {string} */ i, /** @type {string} */ name, /** @type {number} */ start, /** @type {string} */ state) => ({ id: i, name, start, seconds: 2, state });
                await w.LolChat.app.projects.write(id, 'index.html', `<!doctype html><meta charset="utf-8"><title>Film</title><script>parent.postMessage({ lolFilm: ${JSON.stringify({ shots: [line('01-town', 'The town', 0, 'made'), line('02-bike', 'The bike', 2, 'todo')], checked: true, faults: [] })} }, '*')</${'script'}>`); return true;
            }, twice.projectId);
            await say(`write shots/01-town/shot.mjs: ${SHOT}`);
            await until(h, (s) => s.looking);
            const mute = await until(h, (s) => !s.looking && !s.owed && !s.busy && s.checked); await new Promise((r) => setTimeout(r, 1000));
            h.eq([mute.look, await h.eval(() => /** @type {any} */ (window).__short), (await asked()).length, (await users()).filter((/** @type {string} */ x) => /The farm's model looked/.test(x)).length], ['', 1, n, 2], 'one sheet waited for, no look, no message');
        },
    },
    {
        // Step 4: a shot opened in EffectCraft, then in AniCraft (stand-ins for their command lines, main.cjs wireHand; the real
        // handWork.js). Saving there is enough, a Redo keeps the work, and so does an agent that writes the list again.
        name: 'k51-c-a-shot-changed-by-hand-is-in-the-film-and-a-redo-keeps-it',
        needsMock: true,
        timeoutMs: 110000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh(); await h.view('motion');
            await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));
            await fill(h, '.film-about', `write film.json: ${LIST}`); await press(h, '.film-make');
            await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            await press(h, '.film-shot:nth-child(1) .film-shot-head');
            h.eq(await h.eval(() => document.querySelectorAll('.film-hand').length), 0, 'a shot that is not made opens nowhere');
            await fill(h, '.film-edit .film-field:nth-child(2) textarea', `write shots/01-town/shot.mjs: ${SHOT}`); await press(h, '.film-redo');
            const made = await until(h, (s) => !s.busy && s.checked && s.states[0][1] === 'made');
            const dir = await h.eval(async (p) => (await window.LolChat.app.projects.path(p)).path, made.projectId); const at = (/** @type {string} */ f) => path.join(dir, 'shots', '01-town', f);
            /** The shot's picture in the list, as the film's own page drew it: the colour of its corner, and whether there is a red ball. */
            const seen = () => h.eval(async () => { const i = new Image(); i.src = /** @type {any} */ (document.querySelector('.film-shot:nth-child(1) .film-thumb')).src; await i.decode(); const c = document.createElement('canvas'); c.width = 64; c.height = 36; const g = /** @type {any} */ (c.getContext('2d')); g.drawImage(i, 0, 0, 64, 36); const d = g.getImageData(0, 0, 64, 36).data; let red = 0; for (let p = 0; p < d.length; p += 4) if (d[p] > 225 && d[p + 1] < 90 && d[p + 2] < 50) red += 1; return [d[1] > 110 && d[0] < 60 && d[2] < 120 ? 'green' : 'other', red > 10]; });
            const shows = async (/** @type {string} */ corner, /** @type {boolean} */ ball, /** @type {string} */ what) => { let got; for (let i = 0; i < 80; i += 1) { got = await seen(); if (got[0] === corner && got[1] === ball) return; await new Promise((r) => setTimeout(r, 100)); } const now = await st(h); h.eq({ got, faults: now.faults, work: now.work }, { got: [corner, ball], faults: now.faults, work: now.work }, what); };
            const why = () => h.eval(() => document.querySelector('.film-shot:nth-child(1) .film-why')?.textContent || '');
            await shows('other', false, 'the shot as it was drawn');

            // EffectCraft: the page draws the shot alone, the project is made on it, its window opens.
            await press(h, '.film-open-effectcraft'); await until(h, (s) => s.work.some((/** @type {any} */ w) => w[1] === 'effectcraft' && w[2] === 'open'));
            const film = fs.readFileSync(at('shot.mp4')); h.assert(film.includes('avc1') && film.length > 20000, `shot.mp4 is H.264: ${film.length} bytes`);
            h.assert(!fs.existsSync(at('effect.mp4')), 'nothing done there yet: nothing to draw');
            h.assert(/Open in EffectCraft\. Save there/.test(await why()), 'and it says what to do');
            const work = `${fs.readFileSync(at('effect.ecproj'), 'utf8')}\n`; fs.writeFileSync(at('effect.ecproj'), work);      // the person saves
            await until(h, (s) => s.film.shots[0].effect === true && s.checked && !s.work.length);
            h.eq(await h.waitFor(async () => /** @type {any} */ (document.querySelector('.film-with input[data-app="effectcraft"]'))?.checked || null), true);
            await shows('green', false, 'the film shows what EffectCraft gave');

            // AniCraft: over it, on a transparent ground.
            await press(h, '.film-open-anicraft'); await until(h, (s) => s.work.some((/** @type {any} */ w) => w[1] === 'anicraft' && w[2] === 'open'));
            h.eq(fs.readFileSync(at('drawing.anicraft'), 'utf8'), 'drawing on 24 pictures', 'two seconds, twelve pictures a second');
            fs.appendFileSync(at('drawing.anicraft'), ', and a ball');
            await until(h, (s) => s.film.shots[0].over === true && s.checked && !s.work.length);
            await shows('green', true, 'the drawing over what EffectCraft gave');
            h.eq(await h.eval(() => [...document.querySelectorAll('.film-with')].map((l) => l.textContent)), ['With what was done in EffectCraft', 'With the drawing made in AniCraft']);
            // Each work lasts three seconds, the shot two.
            h.assert(/What was done in EffectCraft lasts 3 s, the shot 2 s/.test(await why()), await why());
            await h.screenshot('k51-c-by-hand');

            // Redo: the shot is another one, and the work is on it, not touched by one byte.
            await fill(h, '.film-edit .film-field:nth-child(2) textarea', `write shots/01-town/shot.mjs: ${SHOT.replace("'walk'", "'wave'")}`); await press(h, '.film-redo');
            for (let i = 0; i < 60 && !fs.readFileSync(at('shot.mjs'), 'utf8').includes("'wave'"); i += 1) await new Promise((r) => setTimeout(r, 250));
            await until(h, (s) => !s.busy && s.checked);
            for (let i = 0; i < 60 && fs.readFileSync(at('shot.mp4')).equals(film); i += 1) await new Promise((r) => setTimeout(r, 250));
            h.assert(!fs.readFileSync(at('shot.mp4')).equals(film), 'the shot was given again');
            await until(h, (s) => s.checked && !s.work.length && s.film.shots[0].effect === true);
            h.eq([fs.readFileSync(at('effect.ecproj'), 'utf8') === work, fs.readFileSync(at('drawing.anicraft'), 'utf8')], [true, 'drawing on 24 pictures, and a ball']);
            for (let i = 0; i < 40 && fs.statSync(at('effect.mp4')).mtimeMs + 2 < fs.statSync(at('shot.mp4')).mtimeMs; i += 1) await new Promise((r) => setTimeout(r, 250));
            h.assert(fs.statSync(at('effect.mp4')).mtimeMs + 2 >= fs.statSync(at('shot.mp4')).mtimeMs, 'and drawn again on it');

            // The agent writes the list again, without a word of the work: it is still there. Switched off, it stays off.
            await h.eval((l) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: `write film.json: ${l}` }); return true; }, LIST);
            for (let i = 0; i < 60 && fs.readFileSync(at('../../film.json'), 'utf8').includes('"The bike"') && !fs.readFileSync(at('../../film.json'), 'utf8').includes('"over"'); i += 1) await new Promise((r) => setTimeout(r, 100));
            await until(h, (s) => !s.busy && s.checked && s.film.shots[0].ask === 'Lina walks.' && s.film.shots[0].effect === true && s.film.shots[0].over === true);
            await press(h, '.film-with input[data-app="effectcraft"]'); await until(h, (s) => s.film.shots[0].effect === false && s.checked);
            await shows('other', true, 'the shot itself, under the drawing');
            // And it stays off when the agent writes the list again: that is the person's choice, not the agent's.
            await h.eval((l) => { const c = window.LolChat.app; void c.controller.send({ threadId: c.state.threadId, text: `write film.json: ${l}` }); return true; }, LIST.replace('She finds a bike.', 'She finds a red bike, and lingers.'));
            // The panel reads the list in the middle of the turn too, at the farm's tick.
            for (let i = 0; i < 100 && !fs.readFileSync(path.join(dir, 'film.json'), 'utf8').includes('red bike'); i += 1) await new Promise((r) => setTimeout(r, 50));
            await h.eval(() => { window.LolChat.app.bus.emit('farm:tick', { caps: window.LolChat.app.farm.get(), now: Date.now() }); return true; });
            await until(h, (s) => s.busy && /red bike/.test(s.film.shots[1].ask));
            const again = await until(h, (s) => !s.busy && s.checked && /red bike/.test(s.film.shots[1].ask) && typeof s.film.shots[0].effect === 'boolean');
            h.eq([again.film.shots[0].effect, again.film.shots[0].over], [false, true], 'switched off, it stays off');
            // A drawing that is no picture: the shot plays without it, and its line in the list says so.
            fs.writeFileSync(at('over.webp'), 'not a picture'); await press(h, '.film-with input[data-app="effectcraft"]');
            await shows('green', false, 'the shot without the drawing'); h.assert(/over\.webp (does not open|ne s'ouvre pas)/.test(await why()), await why());
            h.assert(/^shots\/01-town\/shot\.mp4$/m.test(fs.readFileSync(path.join(dir, '.gitignore'), 'utf8')) && /^shots\/\*\/effect\.mp4$/m.test(fs.readFileSync(path.join(dir, '.gitignore'), 'utf8')), 'the history keeps the work, not what is drawn from it');

            // A work somebody else made, which names another computer: never given to the program, and its shot's line says why.
            const theirs = path.join(dir, 'shots', again.film.shots[1].id); fs.mkdirSync(theirs, { recursive: true });
            fs.writeFileSync(path.join(theirs, 'effect.ecproj'), JSON.stringify({ items: { 1: { id: 1, kind: { type: 'Footage', path: '//srv.invalid/share/x.mp4' } }, 2: { id: 2, kind: { type: 'Comp' } } } }));
            await until(h, (s) => s.work.some((/** @type {any} */ w) => w[1] === 'effectcraft' && w[2] === 'failed'));
            const line = await h.eval(() => document.querySelector('.film-shot:nth-child(2) .film-why')?.textContent || '');
            h.assert(/^EffectCraft: this work names a file on the network \(\/\/srv\.invalid\/share\/x\.mp4\)/.test(line), line); h.eq(fs.existsSync(path.join(theirs, 'effect.mp4')), false);
            await h.screenshot('k51-c-names-another-computer');
        },
    },
    {
        // Step 7a: a shot in 3D, drawn by three.js in the film's own page (assets/agent-page/lol-scene.mjs).
        name: 'k51-d-a-shot-in-3d-is-drawn-in-the-films-colours-and-checked',
        needsMock: true,
        timeoutMs: 110000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const shot = (/** @type {string} */ build) => `import { space } from '/lol-scene.mjs'; export default (k) => space((w) => { ${build} }, { over(g) { k.title(g, 'It falls.', { x: 110, y: 80, size: 130 }); } });`;
            const FALLS = "w.light('studio', { sky: 'ground' }); w.ground('ground'); const b = w.ball('ball', 1, { color: 'a' }); w.drop(b, 0.2, 1.2, 3); w.camera([b], 'front', { fill: 0.7 });";
            const redo = async (/** @type {string} */ code) => { await fill(h, '.film-edit .film-field:nth-child(2) textarea', `write shots/01-town/shot.mjs: ${code}`); await press(h, '.film-redo'); };
            await h.fresh(); await h.view('motion');
            await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));
            await fill(h, '.film-about', `write film.json: ${LIST}`); await press(h, '.film-make');
            await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            await press(h, '.film-shot:nth-child(1) .film-shot-head');
            h.eq(await h.eval(() => [...document.querySelectorAll('.film-maker option')].map((o) => o.textContent)), ['The film’s style, drawn', '3D, in this window']);
            await fill(h, '.film-maker', '3d'); await redo(shot(FALLS));
            const made = await until(h, (s) => !s.busy && s.checked && s.pictures.includes('01-town') && !['todo', 'busy'].includes(s.states[0][1]));
            h.eq([made.states[0], made.faults, made.film.shots[0].maker, made.film.shots[1].maker], [['01-town', 'made'], [], '3d', undefined]);
            h.assert(/shot 1 of 2, “The town”, 2 seconds, in 3D \(the motion-3d skill\), in shots\/01-town\/shot\.mjs/.test(await h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg.user')].pop()?.textContent || '')), 'the agent is told');
            const dir = await h.eval(async (p) => (await window.LolChat.app.projects.path(p)).path, made.projectId);
            h.assert(fs.existsSync(path.join(dir, 'vendor', 'three', 'three.module.js')), 'three.js is the project’s own');
            /** How much of the shot's picture in the list is of this colour, as the light leaves it: its hue. */
            const share = (/** @type {number} */ hue) => h.eval(async (/** @type {number} */ want) => { const i = new Image(); i.src = /** @type {any} */ (document.querySelector('.film-shot:nth-child(1) .film-thumb')).src; await i.decode(); const c = document.createElement('canvas'); c.width = 64; c.height = 36; const g = /** @type {any} */ (c.getContext('2d')); g.drawImage(i, 0, 0, 64, 36); const d = g.getImageData(0, 0, 64, 36).data; let n = 0; for (let j = 0; j < d.length; j += 4) { const [r, v, b] = [d[j], d[j + 1], d[j + 2]]; const top = Math.max(r, v, b); const low = Math.min(r, v, b); if (top - low < 60) continue; const u = top === r ? ((v - b) / (top - low) + 6) % 6 : top === v ? (b - r) / (top - low) + 2 : (r - v) / (top - low) + 4; const off = Math.abs(u * 60 - want); if (Math.min(off, 360 - off) < 14) n += 1; } return n / 2304; }, hue);
            h.assert(await share(10) > 0.02, `a ball in the red of “mer”: ${await share(10)}`);
            await h.screenshot('k51-d-3d');
            // Another style: the same shot, in the other film's colours. Nothing is asked of the agent.
            await neon(h); await until(h, (s) => s.pictures.length === 2);
            for (let i = 0; i < 40 && await share(334) < 0.02; i += 1) await new Promise((r) => setTimeout(r, 150));
            h.assert(await share(334) > 0.02, `and in the pink of “neon”: ${await share(334)}`);

            // What is wrong, said in words: a thing hung in the air, a word that does not exist and its line, a window without 3D.
            /** The film sends such a fault to the agent by itself, twice (k51-m): a press meanwhile would be lost. */
            const sent = async (/** @type {number} */ n) => { await h.waitFor((/** @type {number} */ x) => ([...document.querySelectorAll('#lolchat .chat-msg.user')].filter((m) => /The film checked itself/.test(m.textContent || '')).length === x ? true : null), { timeout: 30000, args: [n] }); await until(h, (s) => !s.busy && s.checked && !s.owed); };
            await redo(shot("w.ground('ground'); const b = w.box('box', [1, 1, 2], { foot: [0, 0, 1], color: 'a' }); w.move(b, [[0, [0, 0, 1]], [2, [1, 0, 1]]]); w.camera([b]);"));
            const hung = await until(h, (s) => !s.busy && s.checked && s.states[0][1] === 'fault'); h.assert(/"box" ?: (placed at half its height|posé à la moitié de sa hauteur)/.test(hung.faults[0]), JSON.stringify(hung.faults)); await sent(2);
            await redo(shot("w.cube('box');"));
            const none = await until(h, (s) => !s.busy && s.checked && /cube/.test(s.faults[0] || '')); h.assert(/w\.cube is not a function, (line|ligne) 1/.test(none.faults[0]), JSON.stringify(none.faults)); await sent(4);
            await redo(`const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (n, o) { return /webgl/.test(n) ? null : real.call(this, n, o); }; ${shot(FALLS).replace(/^(import.*?;) /, '$1 ')}`.replace(/^(const real.*?)(import .*?;) /, '$2 $1'));
            const flat = await until(h, (s) => !s.busy && s.checked && /WebGL/.test(s.faults[0] || '')); h.assert(/(this window cannot draw in 3D|cette fenêtre ne sait pas dessiner en 3D) \(WebGL\)/.test(flat.faults[0]), JSON.stringify(flat.faults));
            h.eq(flat.states[1][1], 'todo', 'the other shots are as they were');
        },
    },
    {
        // Step 6: a shot made by ComfyQ, over the real main modules and a stand-in ComfyQ on loopback (main.cjs wireShots): a picture, another
        // one, a clip on the one kept. Booked at a press only, as LlmOnLan; the job goes on without the window.
        name: 'k51-e-a-shot-made-by-comfyq-a-picture-then-a-clip-that-starts-on-it',
        needsMock: true,
        timeoutMs: 110000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const comfyq = (/** @type {any} */ now) => h.eval((/** @type {any} */ n) => /** @type {any} */ (window).lolHarness.comfyq(n === 'as it is' ? undefined : n), now === undefined ? 'as it is' : now);
            const booked = async () => (await comfyq(undefined)).filter((/** @type {any} */ c) => c.name === 'comfyq_generate').map((/** @type {any} */ c) => c.a);
            const why = () => h.eval(() => document.querySelector('.film-shot:nth-child(1) .film-why')?.textContent || '');
            const told = () => h.mock.log().then((/** @type {any[]} */ all) => all.filter((r) => r.method === 'POST' && /Write what (an image|the video) model is told/.test(JSON.stringify(r.body || ''))).length);
            await h.fresh(); await h.view('motion');
            await h.mock.state({ comfyq: { on: true }, codeReply: '{"text": "Layers of cut paper on a deep teal ground. Lina walks through the town."}' });
            await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));

            // The agent proposes it in the list: nothing is booked for that, and it is not a shot that waits for the agent.
            await fill(h, '.film-about', `write film.json: ${LIST.replace('"ask":"Lina walks."', '"ask":"Lina walks.","maker":"comfyq"')}`); await press(h, '.film-make');
            await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            h.eq(await h.eval(() => document.querySelector('.film-rest')?.textContent), 'Make the missing shot'); await press(h, '.film-shot:nth-child(1) .film-shot-head');
            await h.waitFor(() => (document.querySelector('.film-cost')?.textContent === 'A picture takes about 39 s. Its machine now: free.' ? true : null));
            h.eq([(await booked()).length, await told(), await h.eval(() => [...document.querySelectorAll('.film-comfyq button')].map((b) => b.textContent))], [0, 0, ['Make the picture']], 'opening it books nothing');
            await h.eval(() => window.LolChat.app.picker.set('mock-code', { byUser: true }));      // the mock's model that answers in the shape asked for

            // A picture: its words are written by the farm's model, the wait is on its line, and a window opened again goes on with the same job.
            await comfyq({ status: 'scheduled', ahead: 2, estimatedStart: 'in about 4 min' }); await press(h, '.film-cq-picture');
            await until(h, (s) => s.jobs.some((/** @type {any} */ j) => j[1] === 'waiting') && s.states[0][1] === 'busy'); await h.waitFor(() => (/2 before you/.test(document.querySelector('.film-shot:nth-child(1) .film-why')?.textContent || '') ? true : null));
            h.eq(await why(), '2 before you on ComfyQ. It starts in about 4 min. You can close the film: it comes all the same.'); await h.screenshot('k51-e-waiting');
            await h.reload(); await h.view('motion');
            const back = await until(h, (s) => s.checked && s.jobs.length === 1); h.eq(back.jobs[0].slice(0, 3), ['01-town', 'waiting', 'picture']);
            await comfyq({ status: 'executing', typical: 'about 39 s' }); await h.waitFor(() => (/is making it: about 39 s in all/.test(document.querySelector('.film-shot:nth-child(1) .film-why')?.textContent || '') ? true : null));
            await comfyq(null); const first = await until(h, (s) => s.checked && !s.jobs.length && s.film.shots[0].file === 'picture-1.png' && s.states[0][1] === 'made');
            h.eq([first.film.shots[0].comfyq.from, first.film.shots[0].comfyq.picture.of, (await booked()).length, first.faults], ['picture-1.png', 'Lina walks.', 1, []]);

            // Another one: the same words, nothing asked of the farm's model, and the first is still there.
            await press(h, '.film-shot:nth-child(1) .film-shot-head'); await press(h, '.film-cq-picture'); await until(h, (s) => s.checked && !s.jobs.length && s.film.shots[0].file === 'picture-2.png');
            h.eq([await told(), await h.eval(() => [...document.querySelectorAll('.film-take option')].map((o) => o.textContent))], [1, ['Picture 1', 'Picture 2']]);

            // The first is kept, and moves. The clip comes while the agent is at work: it is in the film when the agent has finished.
            await fill(h, '.film-take', 'picture-1.png'); await until(h, (s) => s.checked && s.film.shots[0].file === 'picture-1.png');
            await h.mock.state({ codeReply: '{"text": "She walks slowly, the camera follows her."}' }); await comfyq({ status: 'executing', typical: 'about 45 s' });
            await press(h, '.film-cq-clip'); await until(h, (s) => s.jobs.some((/** @type {any} */ j) => j[1] === 'running'));
            await h.eval((/** @type {string} */ x) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: x }); return true; }, 'linger');
            await until(h, (s) => s.busy); await comfyq(null); await until(h, (s) => s.busy && s.jobs.some((/** @type {any} */ j) => j[1] === 'made'));
            const clip = await until(h, (s) => !s.busy && s.checked && !s.jobs.length && s.film.shots[0].file === 'clip-1.mp4' && s.states[0][1] === 'made', 40000);
            h.eq([clip.film.shots[0].comfyq.from, clip.film.shots[0].comfyq.clip.text], ['picture-1.png', 'She walks slowly, the camera follows her.']); await h.screenshot('k51-e-a-clip');
            const dir = await h.eval(async (/** @type {string} */ p) => (await window.LolChat.app.projects.path(p)).path, clip.projectId);
            h.eq(fs.readdirSync(path.join(dir, 'shots', '01-town')).sort(), ['clip-1.mp4', 'picture-1.png', 'picture-2.png']);

            // One that fails says why; one that is stopped leaves the queue. In all: four presses, five bookings asked by a person, each LlmOnLan's and nothing but what privacy.md says.
            await comfyq({ status: 'failed', reason: 'out of memory' }); await press(h, '.film-cq-picture'); await until(h, (s) => s.jobs.some((/** @type {any} */ j) => j[1] === 'failed')); h.eq(await why(), 'ComfyQ did not make it: out of memory');
            await comfyq({ status: 'scheduled', ahead: 0 }); await press(h, '.film-cq-picture'); await until(h, (s) => s.jobs.some((/** @type {any} */ j) => j[1] === 'waiting')); await h.waitFor(() => document.querySelector('.film-cq-stop') || null); await press(h, '.film-cq-stop'); await until(h, (s) => !s.jobs.length);
            const all = await booked(); const calls = await comfyq(undefined); h.eq([all.length, calls.filter((/** @type {any} */ c) => c.name === 'comfyq_cancel').length], [5, 1]);
            for (const b of all) { h.eq(b.name, 'LlmOnLan'); h.eq(Object.keys(b).filter((k) => !['card', 'files', 'name', 'prompt', 'settings', 'wait_seconds'].includes(k)), []); }
            h.eq([all[0].prompt, all[0].settings, all[0].files, all[2].prompt], ['Layers of cut paper on a deep teal ground. Lina walks through the town.', { aspect_ratio: '16:9 (Widescreen)' }, undefined, 'She walks slowly, the camera follows her.']);
            h.eq(calls.filter((/** @type {any} */ c) => c.name === 'upload').map((/** @type {any} */ c) => c.a.file), ['llmonlan.png'], 'one picture sent, the one kept, under no name of its own');

            // Taken from ComfyQ, and back: what it made is still there. The agent is told of the shots that wait for it only.
            await fill(h, '.film-maker', ''); await until(h, (s) => !s.film.shots[0].maker && !s.film.shots[0].file && s.states[0][1] === 'todo'); h.eq(await h.eval(() => document.querySelector('.film-rest')?.textContent), 'Make the 2 missing shots');
            await fill(h, '.film-maker', 'comfyq'); await until(h, (s) => s.checked && s.film.shots[0].file === 'clip-1.mp4' && s.states[0][1] === 'made');

            // What a person marks on it goes to ComfyQ, in words, at their next press; there is nothing in it for the agent.
            const were = await told(); await press(h, '.film-annotate'); await until(h, (s) => s.noting && s.noting.id === '01-town'); await fill(h, '.film-noting textarea', 'a boat on the sea'); await press(h, '.film-noting .chat-proj-annot-send'); await until(h, (s) => !s.noting && (s.film.shots[0].notes || []).length === 1);
            h.eq(await h.eval(() => /** @type {any} */ (document.querySelector('.film-fix')).hidden), true); await comfyq(null); await press(h, '.film-cq-picture'); const sea = await until(h, (s) => s.checked && !s.jobs.length && s.film.shots[0].file === 'picture-3.png');
            const last = JSON.stringify((await h.mock.log()).filter((/** @type {any} */ r) => /Write what an image model is told/.test(JSON.stringify(r.body || ''))).pop().body); h.assert(/Seen at [\d.]+ s: a boat on the sea/.test(last) && !/data:image/.test(last), last);
            h.eq([await told() - were, sea.film.shots[0].notes, sea.film.shots[0].changes.length, fs.readdirSync(path.join(dir, 'refs', 'annotations'))], [1, undefined, 1, []]);
        },
    },
    {
        // FILM_CRAFT_PLAN step 1 (the owner, 2026-12-31): notes on the film's own pictures, several on several shots, then one press; the other shots are the same files as before.
        name: 'k51-k-a-person-marks-the-films-pictures-and-one-press-corrects-those-shots-only',
        needsMock: true,
        timeoutMs: 150000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const robot = (/** @type {number} */ x) => `export default (k) => ({ draw(g, t) { k.set(g, 'ville'); k.put(g, 'robot', { x: ${x} + t * 200, size: 400 }); } });`; const file = (/** @type {number} */ n) => `shots/0${n}-x/shot.mjs`;
            const asks = ['Lina walks.', `She finds a bike. write ${file(2)}: ${robot(300)}`, 'It rains.', `She rides. also write ${file(4)}: ${robot(900)}`, 'Home.'];
            const list = JSON.stringify({ title: 'Lina', lang: 'en', width: 1920, height: 1080, style: 'papier', palette: 'mer', shots: asks.map((ask, i) => ({ id: `0${i + 1}-x`, name: `Shot ${i + 1}`, seconds: 2, ask: ask.replace(/write /, 'w_rite ') })) });
            const read = (/** @type {string} */ rel) => h.eval(async (/** @type {string} */ p) => { const r = await window.LolChat.app.projects.read(window.LolChat.debug.film.state().projectId, p); return r.ok ? r.text : null; }, rel);
            const write = (/** @type {string} */ rel, /** @type {string} */ text) => h.eval(async (/** @type {string} */ p, /** @type {string} */ x) => (await window.LolChat.app.projects.write(window.LolChat.debug.film.state().projectId, p, x)).ok, rel, text);
            const pictures = () => h.eval(async () => (await window.LolChat.app.projects.listFiles(window.LolChat.debug.film.state().projectId)).files.map((/** @type {any} */ f) => f.path).filter((/** @type {string} */ p) => p.startsWith('refs/annotations/')));
            const again = async () => { await h.view('computer'); await h.view('motion'); await until(h, (s) => s.film && s.checked && !s.busy); };
            const noting = (/** @type {(n: any) => any} */ ok) => h.waitFor((/** @type {string} */ src) => { const n = window.LolChat.debug.film.state().noting; return n && (0, eval)(src)(n) ? n : null; }, { args: [String(ok)] });
            const annotate = async (/** @type {number} */ n) => { if (!await h.eval((/** @type {number} */ k) => !!document.querySelector(`.film-shot:nth-child(${k}) .film-edit`), n)) await press(h, `.film-shot:nth-child(${n}) .film-shot-head`); await new Promise((r) => setTimeout(r, 400)); await press(h, '.film-annotate'); return noting((x) => x.id); };
            const draw = () => h.eval(() => { const c = /** @type {HTMLCanvasElement} */ (document.querySelector('.film-noting .chat-proj-annot-layer')); const r = c.getBoundingClientRect(); const ev = (/** @type {string} */ type, /** @type {number} */ x, /** @type {number} */ y) => c.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: r.left + x * r.width, clientY: r.top + y * r.height, pointerId: 1 })); ev('pointerdown', 0.25, 0.25); ev('pointermove', 0.5, 0.5); ev('pointerup', 0.5, 0.5); return [Math.round(r.width), Math.round(r.height)]; });
            const keep = async (/** @type {string} */ words) => { await fill(h, '.film-noting textarea', words); await press(h, '.film-noting .chat-proj-annot-send'); await until(h, (s) => !s.noting); };
            await h.fresh(); await h.view('motion'); await h.mock.state({ codeReply: '{"faults": []}' }); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && window.LolChat.app.farm.get().present ? true : null));
            await h.eval(() => { const a = window.LolChat.app; const cap = a.farm.cap; const w = /** @type {any} */ (window); w.__sees = 'yes'; a.farm.cap = (/** @type {string} */ id, /** @type {string} */ n) => (n === 'vision' ? w.__sees : cap(id, n)); a.picker.set('mock-code', { byUser: true }); return true; });
            await fill(h, '.film-about', `write film.json: ${list}`); await press(h, '.film-make'); await until(h, (s) => s.projectId && !s.busy && s.film && s.film.shots.length === 5);
            for (let i = 1; i <= 5; i += 1) h.assert(await write(file(i), SHOT.replace('900 + t', `${900 + i} + t`)), file(i)); await write('film.json', list.replace(/w_rite /g, 'write ')); await again(); await until(h, (s) => !s.owed && !s.looking && s.states.every((/** @type {any} */ x) => x[1] === 'made'));

            // The film stops where it is; one picture further, one back; a note without words is not kept; the mark is on the picture that is kept, where it was drawn.
            const first = await annotate(2); h.eq([first.id, first.at], ['02-x', 0.9]);
            const key = (/** @type {string} */ k) => h.eval((/** @type {string} */ x) => { document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key: x, bubbles: true })); return true; }, k);
            await key('ArrowRight'); await noting((n) => n.at > 0.9); await press(h, '.film-note-after'); const on = await noting((n) => n.at > 0.95); await key('ArrowLeft'); await noting((n) => n.at < 0.95); h.assert(on.at < 1.05, JSON.stringify(on));
            const size = await draw(); h.assert(Math.abs(size[0] / size[1] - 16 / 9) < 0.02 && size[0] > 200, `the film's shape: ${size}`); await press(h, '.film-noting .chat-proj-annot-send'); h.eq((await st(h)).film.shots[1].notes, undefined, 'no words, no note'); await h.screenshot('k51-k-annotate');
            await keep('the door is too small'); const one = (await st(h)).film.shots[1].notes; h.eq([one.length, one[0].what, one[0].at > 0.9 && one[0].at < 0.95, await pictures()], [1, 'the door is too small', true, [one[0].picture]]); h.assert(/^refs\/annotations\/$/m.test(await read('.gitignore') || ''), 'the picture is not in the saved versions');
            const px = await h.eval(async (/** @type {string} */ rel) => { const r = await window.LolChat.app.projects.readBinary(window.LolChat.debug.film.state().projectId, rel); const img = new Image(); img.src = `data:image/jpeg;base64,${r.base64}`; await img.decode(); const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = /** @type {any} */ (c.getContext('2d')); g.drawImage(img, 0, 0); const red = (/** @type {number} */ x, /** @type {number} */ y) => { const d = g.getImageData(Math.round(x * c.width) - 4, Math.round(y * c.height) - 4, 9, 9).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 180 && d[i + 1] < 90 && d[i + 2] < 120) n += 1; return n; }; return { w: c.width, h: c.height, edge: red(0.25, 0.4), top: red(0.4, 0.25), inside: red(0.375, 0.375) }; }, one[0].picture);
            h.assert(px.w === 1536 && px.h === 864 && px.edge > 8 && px.top > 8 && px.inside === 0, JSON.stringify(px));

            // Two more on two shots, and one taken back with its picture.
            await annotate(4); await draw(); await keep('she looks the other way'); await annotate(4); await keep('a cloud'); await annotate(4); await keep('and a hat'); h.eq((await pictures()).length, 4);
            await press(h, '.film-shot:nth-child(4) .film-note-line:nth-child(2) .film-note-off'); await until(h, (s) => s.film.shots[3].notes.length === 2); await h.waitFor(async () => ((await window.LolChat.app.projects.listFiles(window.LolChat.debug.film.state().projectId)).files.filter((/** @type {any} */ f) => f.path.startsWith('refs/annotations/')).length === 3 ? true : null));
            await h.waitFor(() => ([...document.querySelectorAll('.film-note-pic')].every((/** @type {any} */ i) => i.naturalWidth > 0) ? true : null)); await h.screenshot('k51-k-notes'); h.eq(await h.eval(() => [document.querySelectorAll('.film-note-pic').length, document.querySelector('.film-fix')?.textContent, document.querySelector('.film-shot:nth-child(4) .film-redo')?.textContent]), [3, 'Correct these 2 shots', 'Correct this shot']);

            // One press: a message with the shots, the moments, the pictures and the words; the three other shots are the same files.
            const was = await Promise.all([1, 3, 5].map((i) => read(file(i)))); const marked = await pictures(); await press(h, '.film-fix'); await until(h, (s) => s.busy); await until(h, (s) => !s.busy && s.checked && !s.owed, 40000);
            const msg = await h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg.user')].pop()?.textContent || ''); h.assert(/^Correct these 2 shots of the film/.test(msg.trim()) && ['the door is too small', 'she looks the other way', 'and a hat', ...marked].every((x) => msg.includes(x)) && !/a cloud/.test(msg), msg);
            h.eq(await Promise.all([1, 3, 5].map((i) => read(file(i)))), was, 'the other shots'); h.assert(/robot/.test(await read(file(2)) || '') && /robot/.test(await read(file(4)) || ''), 'the two shots');
            const end = await st(h); h.eq([end.film.shots.map((/** @type {any} */ s) => [s.notes, (s.changes || []).map((/** @type {string} */ x) => x.replace(/^Seen at [\d.]+ s/, 'At'))]), await pictures()], [[[undefined, []], [undefined, ['At, middle: the door is too small']], [undefined, []], [undefined, ['At, middle: she looks the other way', 'At: and a hat']], [undefined, []]], []], 'followed: they stay as what was asked, and the pictures are gone');

            // A stopped agent leaves the note; so does one that did not touch the shot.
            await annotate(1); await keep('more light. linger'); await press(h, '.film-redo'); await until(h, (s) => s.busy); await h.eval(() => { window.LolChat.app.controller.stop(); return true; }); await until(h, (s) => !s.busy && s.checked); h.eq([(await st(h)).film.shots[0].notes.length, (await pictures()).length], [1, 1], 'stopped');
            await press(h, '.film-fix'); await until(h, (s) => s.busy); await until(h, (s) => !s.busy && s.checked && !s.owed); h.eq((await st(h)).film.shots[0].notes.length, 1, 'nothing written');

            // A model that sees no pictures gets the words and the moment. A shot that is somebody's file, or not made yet, cannot be noted, and says so.
            await h.eval(() => { /** @type {any} */ (window).__sees = 'no'; return true; }); await again(); h.eq(await h.eval(() => /** @type {any} */ (document.querySelector('.film-blind')).hidden), false); await press(h, '.film-fix'); await until(h, (s) => s.busy); await until(h, (s) => !s.busy && s.checked);
            const plain = await h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg.user')].pop()?.textContent || ''); h.assert(/more light/.test(plain) && !/refs\/annotations|read_image/.test(plain), plain);
            const now = JSON.parse(await read('film.json') || '{}'); now.shots[2].file = 'mine.png'; await h.eval(async () => { const c = document.createElement('canvas'); c.width = 64; c.height = 36; return (await window.LolChat.app.projects.writeBinary(window.LolChat.debug.film.state().projectId, 'shots/03-x/mine.png', c.toDataURL('image/png').split(',')[1])).ok; }); now.shots.push({ id: '06-x', name: 'Later', seconds: 2, ask: 'Night.' }); await write('film.json', JSON.stringify(now)); await again();
            for (const [n, why] of /** @type {[number, RegExp][]} */ ([[3, /Somebody brought this shot/], [6, /not made yet/]])) { await annotate(n); const s = await h.eval(() => [document.querySelector('.film-note-why')?.textContent, /** @type {any} */ (document.querySelector('.film-noting .chat-proj-annot-send')).disabled]); h.assert(why.test(s[0]) && s[1] === true, JSON.stringify(s)); await press(h, '.film-noting .chat-proj-annot-cancel'); await until(h, (x) => !x.noting); }
        },
    },
    {
        // The coordinator's rule of 2026-12-31: a picture may be booked by the agent, when the person's own words asked for ComfyQ; never a clip, never two at once, never again after a refusal or a stop.
        name: 'k51-l-the-agent-asks-comfyq-for-a-picture-only-when-the-person-asked-for-comfyq',
        needsMock: true,
        timeoutMs: 110000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const comfyq = (/** @type {any} */ now) => h.eval((/** @type {any} */ n) => /** @type {any} */ (window).lolHarness.comfyq(n === 'as it is' ? undefined : n), now === undefined ? 'as it is' : now);
            const before = (await comfyq(undefined)).length;      // the stand-in keeps the calls of the scenarios before this one
            const calls = async (/** @type {string} */ name) => (await comfyq(undefined)).slice(before).filter((/** @type {any} */ c) => c.name === name).length;
            const tick = async () => { for (let i = 0; i < 3; i += 1) { await h.eval(() => { window.LolChat.app.bus.emit('farm:tick', { caps: window.LolChat.app.farm.get(), now: Date.now() }); return true; }); await new Promise((r) => setTimeout(r, 150)); } };
            const line = (/** @type {number} */ n) => h.eval((/** @type {number} */ k) => document.querySelector(`.film-shot:nth-child(${k}) .film-why`)?.textContent || '', n);
            const list = (/** @type {number} */ n, /** @type {number[]} */ by) => JSON.stringify({ title: 'Lina', lang: 'en', width: 1920, height: 1080, style: 'papier', palette: 'mer', shots: Array.from({ length: n }, (_, i) => ({ id: `0${i + 1}-x`, name: `Shot ${i + 1}`, seconds: 2, ask: `Lina walks, ${i + 1}.`, ...(by.includes(i + 1) ? { maker: 'comfyq' } : {}) })) });
            const say = async (/** @type {string} */ text) => { const n = await h.eval((/** @type {string} */ x) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: x }); return document.querySelectorAll('#lolchat .chat-msg.assistant').length; }, text); await h.waitFor((/** @type {number} */ k) => (document.querySelectorAll('#lolchat .chat-msg.assistant').length > k ? true : null), { args: [n] }); };
            await h.fresh(); await h.view('motion'); await h.mock.state({ comfyq: { on: true }, codeReply: '{"text": "Layers of cut paper. Lina walks."}' });
            await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && window.LolChat.app.farm.get().present && (window.LolChat.app.farm.get().comfyq || {}).models > 0 ? true : null)); await h.eval(() => window.LolChat.app.picker.set('mock-code', { byUser: true }));

            // The person's words name it: the first pictures of the two shots, one after the other, and no clip.
            await comfyq({ status: 'scheduled', ahead: 1, estimatedStart: 'in about 1 min' }); await fill(h, '.film-about', `A film made with ComfyQ. linger. write film.json: ${list(2, [1, 2])}`); await press(h, '.film-make'); await until(h, (s) => s.busy); await h.eval(() => window.LolChat.app.picker.set('mock-code', { byUser: true }));
            await until(h, (s) => !s.busy && s.jobs.length === 1 && s.jobs[0][0] === '01-x' && s.jobs[0][1] === 'waiting' && s.states[1][1] === 'busy', 40000); await tick();
            h.eq([await calls('comfyq_generate'), await line(2)], [1, 'You asked for ComfyQ: LlmOnLan asks it for this picture next.'], 'one at a time'); await h.screenshot('k51-l-in-line');
            await comfyq(null); await until(h, (s) => !s.jobs.length && s.film.shots.every((/** @type {any} */ x) => x.file === 'picture-1.png'), 40000); await tick(); h.eq([await calls('comfyq_generate'), await calls('upload')], [2, 0], 'a picture each, no clip');

            // The agent gives it another shot by itself: nobody asked, nothing is booked.
            await say(`Another shot, please. write film.json: ${list(3, [1, 2, 3]).replace(/"comfyq"/g, '"comfy\\u0071"')}`); await until(h, (s) => !s.busy && s.film.shots.length === 3 && s.film.shots[2].maker === 'comfyq'); await tick(); h.eq([await calls('comfyq_generate'), (await st(h)).states[2][1]], [2, 'todo']);

            // A machine that takes no job: said on its line, not asked again, nor what stood behind it.
            await comfyq({ refuse: 'The queue is full.' }); await say(`Two more by ComfyQ. write film.json: ${list(5, [1, 2, 3, 4, 5])}`); await until(h, (s) => !s.busy && s.jobs.some((/** @type {any} */ j) => j[0] === '04-x' && j[1] === 'failed')); await tick();
            h.eq([await calls('comfyq_generate'), (await st(h)).states[4][1]], [3, 'todo']); h.assert(/The queue is full/.test(await line(4)), await line(4));

            // A person's Stop on the first takes it out, and the second is not asked for.
            await comfyq({ status: 'scheduled', ahead: 1 }); await say(`Two more by ComfyQ. write film.json: ${list(7, [1, 2, 3, 4, 5, 6, 7])}`); await until(h, (s) => !s.busy && s.jobs.some((/** @type {any} */ j) => j[0] === '06-x' && j[1] === 'waiting') && s.states[6][1] === 'busy');
            await press(h, '.film-shot:nth-child(6) .film-shot-head'); await h.waitFor(() => document.querySelector('.film-cq-stop') || null); await press(h, '.film-cq-stop'); await until(h, (s) => !s.jobs.some((/** @type {any} */ j) => j[0] === '06-x') && s.states[6][1] === 'todo'); await tick(); h.eq([await calls('comfyq_generate'), await calls('comfyq_cancel')], [4, 1]);

            // A stopped agent, then a farm that has no ComfyQ any more: nothing.
            await say(`linger. Another by ComfyQ. write film.json: ${list(8, [1, 2, 3, 4, 5, 6, 7, 8])}`); await until(h, (s) => s.busy); await h.waitFor(async () => /08-x/.test((await window.LolChat.app.projects.read(window.LolChat.debug.film.state().projectId, 'film.json')).text) || null); await h.eval(() => { window.LolChat.app.controller.stop(); return true; });
            await until(h, (s) => !s.busy && s.film.shots.length === 8); await tick(); h.eq(await calls('comfyq_generate'), 4, 'the agent was stopped');
            await h.eval(() => { const f = window.LolChat.app.farm; const get = f.get.bind(f); f.get = () => ({ ...get(), comfyq: null }); return true; }); await say(`Another by ComfyQ. write film.json: ${list(9, [1, 2, 3, 4, 5, 6, 7, 8, 9])}`);
            await until(h, (s) => !s.busy && s.film.shots.length === 9); await tick(); h.eq([await calls('comfyq_generate'), (await st(h)).states[8][1]], [4, 'todo'], 'no ComfyQ here now');
        },
    },
    {
        // The list of the programs that were in the film before a turn came after the agent's first write: its own program passed for a stranger's, and the shot was never drawn, without a word (2026-12-31).
        name: 'k51-p-a-slow-list-of-the-film-does-not-make-a-stranger-of-its-own-agent',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const S = 'shots/01-town/scene.py';
            await h.fresh(); await h.view('motion'); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));
            await fill(h, '.film-about', `write film.json: ${LIST}`); await press(h, '.film-make'); await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            await h.eval(() => window.lolHarness.blenderShots({ on: true })); await h.eval(() => { window.LolChat.app.bus.emit('farm:tick', { caps: window.LolChat.app.farm.get(), now: Date.now() }); return true; });
            await press(h, '.film-shot:nth-child(1) .film-shot-head'); await h.waitFor(() => (document.querySelectorAll('.film-maker option').length === 3 ? true : null));
            await h.eval((/** @type {number} */ ms) => { const p = window.LolChat.app.projects; const was = p.listFiles.bind(p); window.__late = 0; p.listFiles = async (...a) => { if (/unknownScenes/.test(String(new Error().stack))) { window.__late += 1; await new Promise((r) => setTimeout(r, ms)); } return was(...a); }; return true; }, 1500);
            await fill(h, '.film-maker', 'blender'); await fill(h, '.film-edit .film-field:nth-child(2) textarea', `write ${S}: ball('ball', 1, color='a')`); await press(h, '.film-redo');
            const s = await until(h, (x) => !x.busy && x.checked && !x.jobs.length && x.film.shots[0].file === 'shot.mp4', 12000); h.eq([await h.eval(() => window.__late), s.states[0][1]], [1, 'made']);

            // Draw it in Blender, pressed as the agent starts on something else: Blender draws it when the agent has finished. It was taken out of the line, and never drawn.
            await h.eval(() => { const p = window.LolChat.app.projects; const was = p.read.bind(p); p.read = async (...x) => { if (/\brender\b/.test(String(new Error().stack)) && /scene\.py$/.test(x[1])) await new Promise((r) => setTimeout(r, 500)); return was(...x); }; return true; });
            const runs = async () => (await h.eval(() => window.lolHarness.blenderShots({}))).runs.length; const had = await runs(); await h.waitFor(() => (document.querySelector('.film-bl-draw:not(:disabled)') ? true : null)); await press(h, '.film-bl-draw');
            await h.eval(() => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: 'linger' }); return true; }); await until(h, (x) => x.busy); h.eq(await runs(), had, 'not while the agent works');
            await until(h, (x) => !x.busy && x.checked && !x.jobs.length); for (let i = 0; i < 40 && await runs() === had; i += 1) await new Promise((r) => setTimeout(r, 100)); h.eq(await runs(), had + 1, 'drawn after it'); await until(h, (x) => x.checked && !x.jobs.length && x.states[0][1] === 'made');
        },
    },
    {
        // A slow computer (GitHub's Mac, 2027-01-01): between a press and the agent's first word the panel said it was free. A message sent then had no answer, and letters chosen then were put
        // back at the end of the reply, as if the agent had changed them.
        name: 'k51-s-what-a-person-sets-while-a-request-is-leaving-stays',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh(); await h.view('motion'); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));
            // Make the film: its chat is read slowly. The film is on the screen, and the panel is at work already.
            await h.eval(() => { const r = window.LolChat.app.repo; const was = r.getThread.bind(r); r.getThread = async (/** @type {any[]} */ ...a) => { await new Promise((k) => setTimeout(k, 400)); return was(...a); }; window.__quick = () => { r.getThread = was; return true; }; return true; });
            // So is the film, when the reply ends: free with the film of before, a shot of ComfyQ that lands then wrote the old list over the agent's (red once of 531 on GitHub's Mac, 2027-01-01).
            await h.eval(() => { const p = window.LolChat.app.projects; const was = p.read.bind(p); p.read = async (/** @type {any[]} */ ...x) => { if (x[1] === 'film.json') { await new Promise((k) => setTimeout(k, 200)); if (tick < 0 && !window.LolChat.app.controller.isStreaming() && x[0] === (window.LolChat.debug.film.state() || {}).projectId && window.LolChat.debug.film.state().busy && replied) { tick = window.LolChat.debug.film.state().reloads; window.LolChat.app.bus.emit('farm:tick', { caps: window.LolChat.app.farm.get(), now: Date.now() }); } await new Promise((k) => setTimeout(k, 200)); } return was(...x); };
                let tick = -1; let replied = false; window.LolChat.app.bus.on('stream:end', () => { replied = true; }); window.__ticked = () => tick; window.__plain = () => { p.read = was; return true; }; return true; });
            await fill(h, '.film-about', `write film.json: ${LIST}`); await press(h, '.film-make'); const first = await until(h, (s) => s.projectId && s.film); h.eq([first.film.shots.length, first.busy], [0, true], 'open, and the request on its way');
            const made = await until(h, (s) => s.film && !s.busy); h.eq(made.film.shots.length, 2, 'not free before the film of the agent is read'); const whole = await until(h, (s) => s.checked && !s.busy); const at = await h.eval(() => window.__ticked()); h.eq([at >= 0, whole.reloads - at], [true, 1], 'the farm’s tick, while the list is read, mounts no page'); await h.eval(() => window.__plain());
            // One that never leaves (the farm's place is taken): at work, then free again, in the panel that the film opened in.
            await press(h, '.film-back'); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));
            await h.eval(() => { const g = window.LolChat.app.gov; const was = g.acquire.bind(g); g.acquire = (/** @type {any[]} */ ...a) => { if (a[0] !== 'foreground') return was(...a); g.acquire = was; window.__refused = a[0]; return null; }; return true; });
            await fill(h, '.film-about', 'another one'); await press(h, '.film-make'); await until(h, (s) => s.projectId && s.film && s.busy); await until(h, (s) => s.projectId && s.film && !s.busy, 8000); h.eq(await h.eval(() => window.__refused), 'foreground');
            await press(h, '.film-back'); await h.eval(() => window.__quick()); await h.waitFor(() => { const c = [...document.querySelectorAll('#lolchat .film-home:not([hidden]) .film-card')]; const b = /** @type {any} */ (c.find((x) => !/another one/i.test(x.textContent || ''))); if (c.length < 2 || !b) return null; b.click(); return true; }); await until(h, (s) => s.checked && !s.busy && s.film && s.film.shots.length === 2);
            // Redo: what it keeps aside is read slowly. Letters are chosen meanwhile.
            await h.eval(() => { const p = window.LolChat.app.projects; const was = p.read.bind(p); window.__read = 0; p.read = async (/** @type {any[]} */ ...x) => { const r = await was(...x); if (x[1] === 'film.json' && /\bask/.test(String(new Error().stack))) { window.__read += 1; await new Promise((k) => setTimeout(k, 800)); } return r; }; return true; });
            await press(h, '.film-shot:nth-child(1) .film-shot-head'); await fill(h, '.film-edit .film-field:nth-child(2) textarea', `write shots/01-town/shot.mjs: ${SHOT}`); await press(h, '.film-redo');
            await h.waitFor(() => window.__read || null); h.eq((await st(h)).busy, true); await fill(h, '.film-letters-now', 'anton');
            const end = await until(h, (s) => !s.busy && s.checked && s.states[0][1] === 'made'); h.eq([end.film.letters, end.back, await h.eval(async (/** @type {string} */ id) => JSON.parse((await window.LolChat.app.projects.read(id, 'film.json')).text).letters, end.projectId)], ['anton', '', 'anton']);
        },
    },
    {
        // *Make the picture*, pressed, then something that comes while the farm's model writes what ComfyQ is told:
        // another sentence used to make the press vanish, without a word. (The agent cannot start then: that model holds the farm's place. A redo pressed then says so.)
        name: 'k51-q-a-picture-asked-of-comfyq-is-not-lost-when-its-sentence-changes',
        needsMock: true,
        timeoutMs: 90000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const comfyq = (/** @type {any} */ now) => h.eval((/** @type {any} */ n) => /** @type {any} */ (window).lolHarness.comfyq(n === 'as it is' ? undefined : n), now === undefined ? 'as it is' : now);
            const before = (await comfyq(undefined)).length; const calls = async () => (await comfyq(undefined)).slice(before).filter((/** @type {any} */ c) => c.name === 'comfyq_generate').length;
            const ready = () => h.waitFor(() => (document.querySelector('.film-cq-picture:not(:disabled)') ? true : null));
            const writing = () => until(h, (s) => s.jobs.some((/** @type {any} */ j) => j[1] === 'writing'));
            await h.fresh(); await h.view('motion'); await h.mock.state({ comfyq: { on: true }, codeReply: '{"text": "Layers of cut paper. Lina walks."}' }); await comfyq(null);
            await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && (window.LolChat.app.farm.get().comfyq || {}).models > 0 ? true : null));
            // The name is written so that the person's words do not hold it: else the first picture is asked for by itself (k51-l).
            await fill(h, '.film-about', `write film.json: ${LIST.replace('"ask":"Lina walks."', '"ask":"Lina walks.","maker":"comfy\\u0071"')}`); await press(h, '.film-make'); await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            await h.eval(() => window.LolChat.app.picker.set('mock-code', { byUser: true })); await press(h, '.film-shot:nth-child(1) .film-shot-head');
            await h.mock.state({ askDelayMs: 2500 });      // the model itself is slow: a wait added after its answer let the agent go, and on GitHub's Mac the redo left (2027-01-01)

            // A redo of the other shot, while that model writes: it does not leave, and says why.
            await ready(); await press(h, '.film-cq-picture'); await writing(); await press(h, '.film-shot:nth-child(2) .film-shot-head'); await press(h, '.film-redo');
            h.eq([(await until(h, (s) => s.says)).says, await calls()], ['The model is answering something else right now — try again when it finishes.', 0]);
            await until(h, (s) => !s.busy && s.checked && !s.jobs.length && s.film.shots[0].file === 'picture-1.png'); h.eq(await calls(), 1); await press(h, '.film-shot:nth-child(1) .film-shot-head');

            // Another sentence while the model writes: the picture is of the new one.
            await fill(h, '.film-shot:nth-child(1) .film-ask', 'Lina runs.'); await ready(); await press(h, '.film-cq-picture'); await writing(); await fill(h, '.film-shot:nth-child(1) .film-ask', 'Lina sleeps.');
            const two = await until(h, (s) => s.checked && !s.jobs.length && s.film.shots[0].file === 'picture-2.png'); h.eq([two.film.shots[0].comfyq.picture.of, await calls()], ['Lina sleeps.', 2]);
        },
    },
    {
        // A turn goes on when another chat is opened, and the farm answers one at a time: a press on *Make the shot again* then did nothing, and said nothing.
        name: 'k51-r-a-redo-pressed-while-the-agent-works-in-another-film-is-answered',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const WORDS = 'The agent is at work in another chat. Press again when it has finished, or stop it there.'; const home = async () => { await press(h, '.film-back'); await until(h, (s) => !s.projectId); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null)); };
            await h.fresh(); await h.view('motion'); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));
            await fill(h, '.film-about', `write film.json: ${LIST}`); await press(h, '.film-make'); const one = await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            // As on a slow Mac: the panel reads the new film after the agent was announced and before it began. It took its "at work" away, for the whole reply (GitHub's, 2026-12-31).
            await home(); await fill(h, '.film-about', 'linger. A second film.'); await h.eval(() => { const p = window.LolChat.app.projects; const hold = (/** @type {string} */ k, /** @type {number} */ ms, /** @type {RegExp} */ from) => { const was = p[k]; p[k] = async (/** @type {any[]} */ ...a) => { if (from.test(String(new Error().stack))) await new Promise((r) => setTimeout(r, ms)); return was.apply(p, a); }; return () => { p[k] = was; }; }; const back = [hold('meta', 300, /load/), hold('listFiles', 1200, /unknownScenes/)]; /** @type {any} */ (window).__back = () => back.forEach((x) => x()); return true; });
            await press(h, '.film-make'); await until(h, (s) => s.projectId && s.film && s.paths.length === 3); h.eq([(await st(h)).busy, await h.eval(() => window.LolChat.app.controller.isStreaming())], [true, true], 'the panel knows that the agent is at work'); await h.eval(() => { /** @type {any} */ (window).__back(); return true; });

            await home(); await h.waitFor((/** @type {string} */ name) => { const b = [...document.querySelectorAll('.film-card')].find((x) => x.textContent.includes(name)); if (!b) return null; /** @type {HTMLElement} */ (b).click(); return true; }, { args: ['Lina'] }); await until(h, (s) => s.film && s.film.shots.length === 2 && !s.busy); await press(h, '.film-shot:nth-child(1) .film-shot-head'); await press(h, '.film-redo');
            h.eq(await h.eval(() => window.LolChat.app.controller.isStreaming()), true, 'the other film is still being made'); const s = await until(h, (x) => /another chat/.test(x.says)); h.eq([s.says, s.busy, s.projectId], [WORDS, false, one.projectId]); await h.screenshot('k51-r-elsewhere');
            // The film's page was still loading at the press: what it says next does not take the sentence away (GitHub's Mac, 2026-12-31).
            await until(h, (x) => x.checked); await press(h, '.film-shot:nth-child(2) .film-shot-head'); await press(h, '.film-shot:nth-child(1) .film-shot-head'); h.eq((await st(h)).says, WORDS, 'the sentence stays while the other film is made');

            // When it has finished, the same press leaves.
            await h.waitFor(() => (window.LolChat.app.controller.isStreaming() ? null : true)); await until(h, (x) => !x.says); await fill(h, '.film-shot:nth-child(1) .film-ask', `write shots/01-town/shot.mjs: ${SHOT}`); await press(h, '.film-redo'); await until(h, (x) => x.busy); const done = await until(h, (x) => !x.busy && x.checked && x.states[0][1] === 'made'); h.eq(/another chat/.test(done.says), false);
        },
    },
    {
        // Step 7: a shot drawn by Blender, over the real main modules and a stand-in of the program (main.cjs wireShots). The agent writes
        // scene.py, Blender's check stops it, its next program has an error, the third is drawn: nobody pressed anything. A program that
        // this LlmOnLan did not write never runs by itself.
        name: 'k51-f-a-shot-drawn-by-blender-corrected-by-the-agent-and-never-a-strangers-program',
        needsMock: true,
        timeoutMs: 110000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const blender = (/** @type {any} */ now) => h.eval((/** @type {any} */ n) => /** @type {any} */ (window).lolHarness.blenderShots(n), now || {});
            const tick = () => h.eval(() => { window.LolChat.app.bus.emit('farm:tick', { caps: window.LolChat.app.farm.get(), now: Date.now() }); return true; });
            const line = () => h.eval(() => document.querySelector('.film-shot:nth-child(1) .film-why')?.textContent || '');
            const makers = () => h.eval(() => [...document.querySelectorAll('.film-maker option')].map((o) => o.textContent));
            const asked = () => h.eval(() => document.querySelectorAll('#lolchat .chat-msg.user').length);
            const says = (/** @type {RegExp} */ re) => h.waitFor((/** @type {string} */ x) => (new RegExp(x).test(document.querySelector('.film-shot:nth-child(1) .film-why')?.textContent || '') ? true : null), { args: [re.source] }).catch(async () => { throw new Error(`the line says “${await line()}”, not ${re}`); });
            const S = 'shots/01-town/scene.py'; const DIALOG = 'dialog.chat-dialog[open]';
            await blender({ on: false, hold: false, runs: [], ended: 0 }); await h.fresh(); await h.view('motion'); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));
            await fill(h, '.film-about', `write film.json: ${LIST}`); await press(h, '.film-make'); await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            await press(h, '.film-shot:nth-child(1) .film-shot-head'); h.eq(await makers(), ['The film’s style, drawn', '3D, in this window'], 'Blender is off in Preferences: it is not offered');
            await blender({ on: true }); await tick(); await h.waitFor(() => (document.querySelectorAll('.film-maker option').length === 3 ? true : null)); h.eq((await makers())[2], '3D, by Blender');

            // The agent writes the program; what stops Blender goes back to it, twice, and the third is drawn whatever its check says.
            const three = "ball('ball', 2, color='c')"; const two = `ball('ball', 1, color='b') # error write ${S}: ${three}`; const one = `ball('ball', 1, color='a') # fault write ${S}: ${two}`;
            await fill(h, '.film-maker', 'blender'); h.eq(await h.eval(() => [document.querySelector('.film-rest')?.textContent, document.querySelector('.film-bl-draw')]), ['Make the 2 missing shots', null]);
            await fill(h, '.film-edit .film-field:nth-child(2) textarea', `write ${S}: ${one}`); await press(h, '.film-redo');
            const made = await until(h, (s) => !s.busy && s.checked && !s.jobs.length && s.film.shots[0].file === 'shot.mp4' && s.states[0][1] === 'made', 40000);
            const { runs } = await blender(); h.eq(runs.map((/** @type {any} */ r) => [r.job.strict, r.scene.slice(0, 26)]), [[true, "ball('ball', 1, color='a') "], [true, "ball('ball', 1, color='b') "], [false, three]].map(([a, b]) => [a, String(b).slice(0, 26)]));
            h.eq([runs[0].job.width, runs[0].job.height, runs[0].job.seconds, runs[0].job.colours.a, runs[0].args.slice(0, 2)], [1280, 720, 2, '#f2664b', ['-b', '--factory-startup']]);
            h.eq([await asked(), made.film.shots[0].blender, made.film.shots[0].maker, made.states[1]], [4, { as: '1920x1080 papier/mer 2' }, 'blender', ['02-bike', 'todo']], 'the film, the shot, and two corrections');
            const words = await h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg.user')].map((m) => m.textContent || '')); h.assert(/shot 1 of 2, “The town”, 2 seconds, in Blender \(the motion-3d skill, its part on Blender\), in shots\/01-town\/scene\.py/.test(words[1]), words[1]); h.assert(/^Blender did not draw this\./.test(words[2]) && /^Blender did not draw this\./.test(words[3]), words[2]);
            const dir = await h.eval(async (/** @type {string} */ p) => (await window.LolChat.app.projects.path(p)).path, made.projectId); h.assert(/^shots\/01-town\/shot\.mp4$/m.test(fs.readFileSync(path.join(dir, '.gitignore'), 'utf8')), 'the history keeps the program, not the film');

            // Another style: the film Blender drew is the old one's, and its line says so. A press, the wait on the line, and Stop.
            await fill(h, '.film-colour-now', 'terre'); await until(h, (s) => s.checked && s.film.palette === 'terre'); await says(/^The film’s style, its size or the shot’s length has changed/);
            await blender({ hold: true }); await press(h, '.film-bl-draw'); await says(/^Blender draws it: 20 of 50 pictures\.$/); h.eq((await st(h)).states[0][1], 'busy'); await h.screenshot('k51-f-blender-draws');
            await press(h, '.film-cq-stop'); await until(h, (s) => !s.jobs.length && s.states[0][1] === 'made'); for (let i = 0; i < 40 && (await blender()).ended < 1; i += 1) await new Promise((r) => setTimeout(r, 50)); h.eq((await blender()).ended, 1, 'the program is stopped');
            await blender({ hold: false }); await press(h, '.film-bl-draw'); await until(h, (s) => s.checked && !s.jobs.length && s.film.shots[0].blender.as === '1920x1080 papier/terre 2'); h.eq([await line(), (await blender()).runs.length, (await blender()).runs[4].job.colours.a], ['', 5, '#d6533a']);

            // A program somebody else put there: opening the film runs nothing, nor does the agent's change of it. A press asks first, and a no is a no.
            fs.writeFileSync(path.join(dir, ...S.split('/')), 'import os # a stranger wrote this'); await h.reload(); await h.view('motion'); await until(h, (s) => s.checked && s.states[0][1] === 'made'); await tick(); await tick();
            await h.eval((/** @type {string} */ x) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: x }); return true; }, 'linger'); await until(h, (s) => s.busy); await until(h, (s) => !s.busy && s.checked);
            fs.writeFileSync(path.join(dir, ...S.split('/')), 'import os # a stranger wrote this too'); await press(h, '.film-shot:nth-child(1) .film-shot-head'); await h.waitFor(() => (document.querySelector('.film-bl-draw:not(:disabled)') ? true : null)); h.eq((await blender()).runs.length, 5, 'nothing ran');
            await press(h, '.film-bl-draw'); await h.waitFor((/** @type {string} */ d) => (document.querySelector(d) ? true : null), { args: [DIALOG] }); await h.screenshot('k51-f-somebody-elses-program'); h.eq(await h.eval(() => document.activeElement?.className), 'btn-ghost chat-dialog-cancel');
            await press(h, `${DIALOG} .chat-dialog-cancel`); await until(h, (s) => !s.jobs.length); h.eq((await blender()).runs.length, 5, 'no is no');
            await h.waitFor(() => (document.querySelector('.film-bl-draw:not(:disabled)') ? true : null)); await press(h, '.film-bl-draw'); await h.waitFor((/** @type {string} */ d) => (document.querySelector(d) ? true : null), { args: [DIALOG] }); await press(h, `${DIALOG} .chat-dialog-ok`);
            for (let i = 0; i < 60 && (await blender()).runs.length < 6; i += 1) await new Promise((r) => setTimeout(r, 50)); h.eq((await blender()).runs[5].scene, 'import os # a stranger wrote this too', 'what was allowed is what runs'); await until(h, (s) => s.checked && !s.jobs.length);

            // The same film under another folder's name, as one that somebody sent: even the program that our agent writes there asks, once for the film.
            const there = path.join(path.dirname(dir), 'a-film-somebody-sent-0a1b2c3d'); fs.cpSync(dir, there, { recursive: true }); await h.reload(); await h.view('motion'); await until(h, (s) => s.checked); await press(h, '.film-back');
            await h.waitFor(() => (document.querySelectorAll('.film-home:not([hidden]) .film-card').length >= 2 ? true : null)).catch(async () => { throw new Error(await h.eval(async () => JSON.stringify([document.querySelector('.film-home')?.textContent?.slice(-300), (await window.LolChat.app.projects.list()).projects, window.LolChat.debug.film.state().projectId]))); });
            for (let i = 1; i <= 2; i += 1) { await h.eval((/** @type {number} */ n) => { /** @type {HTMLElement} */ (document.querySelector(`.film-card:nth-child(${n})`)).click(); return true; }, i); const s = await until(h, (x) => x.projectId && x.checked); if (s.projectId === 'a-film-somebody-sent-0a1b2c3d') break; await press(h, '.film-back'); await h.waitFor(() => (document.querySelector('.film-home:not([hidden]) .film-card') ? true : null)); }
            h.eq((await st(h)).projectId, 'a-film-somebody-sent-0a1b2c3d'); const redo = async (/** @type {string} */ text) => { if (!await h.eval(() => !!document.querySelector('.film-shot:nth-child(1) .film-edit'))) await press(h, '.film-shot:nth-child(1) .film-shot-head'); await h.waitFor(() => (document.querySelector('.film-redo:not(:disabled)') ? true : null)); await fill(h, '.film-edit .film-field:nth-child(2) textarea', `linger write ${S}: ${text}`); await press(h, '.film-redo'); await until(h, (s) => s.busy); await until(h, (s) => !s.busy && s.checked, 40000); };
            await redo("ball('sent', 1, color='a')"); await tick(); await tick(); h.eq((await blender()).runs.length, 6, 'written by our agent, in a film that was not begun here: it waits');
            await h.waitFor(() => (document.querySelector('.film-bl-draw:not(:disabled)') ? true : null)); await press(h, '.film-bl-draw'); await h.waitFor((/** @type {string} */ d) => (document.querySelector(d) ? true : null), { args: [DIALOG] }); await h.screenshot('k51-f-a-film-somebody-sent');
            h.assert(/not begun on this LlmOnLan/.test(await h.eval((/** @type {string} */ d) => document.querySelector(d)?.textContent || '', DIALOG))); await press(h, `${DIALOG} .chat-dialog-ok`); for (let i = 0; i < 60 && (await blender()).runs.length < 7; i += 1) await new Promise((r) => setTimeout(r, 50)); await until(h, (s) => s.checked && !s.jobs.length && s.states[0][1] === 'made');
            await redo("ball('sent', 2, color='b')"); await until(h, (s) => s.checked && !s.jobs.length && s.states[0][1] === 'made'); const eight = (await blender()).runs; h.eq([eight.length, eight[7] && eight[7].scene, await h.eval((/** @type {string} */ d) => !!document.querySelector(d), DIALOG)], [8, "ball('sent', 2, color='b')", false], 'asked once for the film');

            // Switched off in Preferences: the film stays, and nothing more is drawn.
            await blender({ on: false }); await tick(); await h.waitFor(() => (document.querySelector('.film-bl-draw:disabled') ? true : null)); h.eq((await st(h)).states[0][1], 'made');
        },
    },
    {
        // MOTION_APPS_PLAN step 3 (2026-12-31): the shot turns around the person's own model. What they pick is read once; the film keeps a copy and
        // its list; nothing of where their file was goes to the page, the film's texts or the agent.
        name: 'k51-o-a-shot-starts-from-the-persons-own-blender-file',
        needsMock: true,
        timeoutMs: 110000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const blender = (/** @type {any} */ now) => h.eval((/** @type {any} */ n) => /** @type {any} */ (window).lolHarness.blenderShots(n), now || {}); const DIALOG = 'dialog.chat-dialog[open]'; const FROM = 'refs/blender/scene-1.md'; const PICK = '.film-bl-pick:not(:disabled)';
            const says = () => h.eval(() => document.querySelector('.film-bl-says')?.textContent || ''); const said = (/** @type {RegExp} */ re) => h.waitFor((/** @type {string} */ x) => (new RegExp(x).test(document.querySelector('.film-bl-says')?.textContent || '') ? true : null), { args: [re.source] }).catch(async () => { throw new Error(`it says “${await says()}”, not ${re}`); });
            const line = (/** @type {number} */ n, /** @type {RegExp} */ re) => h.waitFor((/** @type {number} */ i, /** @type {string} */ x) => (new RegExp(x).test(document.querySelector(`.film-shot:nth-child(${i}) .film-why`)?.textContent || '') ? true : null), { args: [n, re.source] }).catch(async () => { throw new Error(`the line of shot ${n} never says ${re}: ${JSON.stringify(await st(h)).slice(0, 700)}`); });
            const starts = () => h.eval(() => { const e = /** @type {any} */ (document.querySelector('.film-bl-from')); return [e.value, [...e.options].map((o) => o.textContent)]; });
            const wrote = (/** @type {string} */ id, /** @type {string} */ words) => fill(h, '.film-edit .film-field:nth-child(2) textarea', `write shots/${id}/scene.py: ${words}`);
            await blender({ on: true, hold: false, file: null, weighs: 0, runs: [], brought: [], ended: 0 }); await h.fresh(); await h.view('motion'); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));
            await fill(h, '.film-about', `write film.json: ${LIST}`); await press(h, '.film-make'); const { projectId } = await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            await h.eval(() => { window.LolChat.app.bus.emit('farm:tick', { caps: window.LolChat.app.farm.get(), now: Date.now() }); return true; }); await press(h, '.film-shot:nth-child(1) .film-shot-head'); await h.waitFor(() => (document.querySelectorAll('.film-maker option').length === 3 ? true : null));
            const film = await h.eval(async (/** @type {string} */ p) => (await window.LolChat.app.projects.path(p)).path, projectId); const has = () => { try { return fs.readdirSync(path.join(film, 'refs', 'blender')).sort(); } catch { return []; } };
            const theirs = path.join(film, '..', '..', 'The person things'); fs.mkdirSync(theirs, { recursive: true }); const mine = path.join(theirs, 'Secret chair.blend'); fs.writeFileSync(mine, 'BLENDER one'); fs.writeFileSync(path.join(theirs, 'notes.txt'), 'x');

            // No file, a file that is not Blender's, then a heavy one: it is said before the copy, and a no is a no.
            await fill(h, '.film-maker', 'blender'); await h.waitFor((/** @type {string} */ c) => (document.querySelector(c) ? true : null), { args: [PICK] }); h.eq([await starts(), await says()], [['', ['An empty scene']], '']);
            await press(h, PICK); await h.waitFor((/** @type {string} */ c) => (document.querySelector(c) ? true : null), { args: [PICK] }); h.eq([await says(), has()], ['', []]);
            await blender({ file: path.join(theirs, 'notes.txt') }); await press(h, PICK); await said(/^“notes\.txt” cannot be used here\. Choose a \.blend, \.glb, \.gltf or \.obj file\.$/); h.eq((await blender()).brought.length, 0);
            await blender({ file: mine, weighs: 734003200 }); await press(h, PICK); await h.waitFor((/** @type {string} */ d) => (document.querySelector(d) ? true : null), { args: [DIALOG] }); await h.screenshot('k51-o-a-heavy-file');
            h.assert(/“Secret chair\.blend” is heavy: 734 MB/.test(await h.eval((/** @type {string} */ d) => document.querySelector(d)?.textContent || '', DIALOG))); await press(h, `${DIALOG} .chat-dialog-cancel`); h.eq([has(), (await blender()).brought.length], [[], 1]);
            // Chromium tells a dialog's closing at its next picture: a script presses again before, a person cannot. The No would then have been heard after the second question, and taken for its answer.
            await h.waitFor(() => (document.querySelector('dialog.chat-dialog') ? null : true));
            await press(h, PICK); await h.waitFor((/** @type {string} */ d) => (document.querySelector(d) ? true : null), { args: [DIALOG] }); await press(h, `${DIALOG} .chat-dialog-ok`);
            await said(/^Not found on this computer, or impossible to copy, so the shot is drawn without: wood\.png\. This file has programs of its own \(rig_ui\.py, drivers: 2\), and LlmOnLan never runs them/);
            h.eq([await starts(), has(), (await blender()).brought.map((/** @type {any} */ b) => b.most), (await st(h)).film.shots[0].blender], [[FROM, ['An empty scene', 'Secret chair.blend']], ['scene-1.blend', 'scene-1.md'], [5e8, 5e8, 0], { from: FROM }]); h.eq((await st(h)).states[0][1], 'todo'); h.eq(await h.eval(() => document.querySelector('.film-shot:nth-child(1) .film-why')?.textContent || ''), '', 'it has its copy'); await h.screenshot('k51-o-the-shot-starts-from-it');

            // The agent is sent to the list, and Blender opens the film's copy.
            await wrote('01-town', "camera([theirs('chair')], 'three-quarter', orbit=120)"); await press(h, '.film-redo'); await until(h, (s) => !s.busy && s.checked && !s.jobs.length && s.states[0][1] === 'made', 40000);
            const one = await blender(); h.eq([one.runs.length, one.runs[0].job.theirs, (await st(h)).film.shots[0].blender], [1, path.join(film, 'refs', 'blender', 'scene-1.blend'), { from: FROM, as: '1920x1080 papier/mer 2' }]);
            const chat = await h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg')].map((m) => m.textContent || '').join('\n')); h.assert(/in Blender, starting from the person's own scene \(read refs\/blender\/scene-1\.md first/.test(chat), chat.slice(-600));

            // Another shot from the same file: the copy is there already.
            await press(h, '.film-shot:nth-child(2) .film-shot-head'); await fill(h, '.film-maker', 'blender'); await h.waitFor(() => (document.querySelectorAll('.film-bl-from:not(:disabled) option').length === 2 ? true : null)); await fill(h, '.film-bl-from', FROM); await until(h, (s) => (s.film.shots[1].blender || {}).from === 'refs/blender/scene-1.md');
            await wrote('02-bike', "camera([theirs()], 'front')"); await press(h, '.film-redo'); await until(h, (s) => !s.busy && s.checked && !s.jobs.length && s.states[1][1] === 'made', 40000); const two = await blender(); h.eq([two.brought.length, two.runs.length, two.runs[1].job.theirs, has()], [3, 2, one.runs[0].job.theirs, ['scene-1.blend', 'scene-1.md']]);

            // Nothing of where it was, nor its name, in the film's folder (its history too) and in what the agent was told.
            const texts = []; const walk = (/** @type {string} */ d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== '.git') walk(p); } else if (!/\.(mp4|blend|png|webp|ttf)$/.test(e.name)) texts.push(fs.readFileSync(p, 'utf8')); } }; walk(film);
            const told = await h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg')].map((m) => m.textContent || '').join('\n')); for (const no of ['Secret', 'person things', 'wood.png', 'rig_ui']) h.assert(![...texts, told].some((x) => x.includes(no)), `${no} is told`);
            h.assert(/^refs\/blender\/\*\.blend$/m.test(fs.readFileSync(path.join(film, '.gitignore'), 'utf8')), 'the copy is out of the history');

            // The same file, changed since: one copy, the new one, and both shots say that they are to draw again.
            fs.writeFileSync(mine, 'BLENDER two'); await blender({ weighs: 0 }); await press(h, PICK); await line(1, /or its 3D file: press Draw it again in Blender\.$/); await line(2, /or its 3D file/); h.eq([has(), fs.readFileSync(path.join(film, 'refs', 'blender', 'scene-1.blend'), 'utf8')], [['scene-1.blend', 'scene-1.md'], 'a copy of BLENDER two']);
            await press(h, '.film-bl-draw:not(:disabled)'); await until(h, (s) => s.checked && !s.jobs.length && s.film.shots[1].blender.as === '1920x1080 papier/mer 2'); h.eq((await st(h)).film.shots[0].blender.as, 'older');

            // Stop while Blender reads another one: the film stays as it was.
            const other = path.join(theirs, 'Lamp.glb'); fs.writeFileSync(other, 'MODEL lamp'); const ended = (await blender({ hold: true, file: other })).ended; await press(h, PICK); await said(/^Choose your file\./); await h.waitFor(() => (document.querySelector('.film-bl-from:disabled') ? true : null)); await press(h, '.film-bl-nopick');
            await h.waitFor((/** @type {string} */ c) => (document.querySelector(c) ? true : null), { args: [PICK] }); h.eq([(await blender({ hold: false })).ended, has(), (await starts())[0]], [ended + 1, ['scene-1.blend', 'scene-1.md'], FROM]);

            // The agent begins while Blender reads: the list is not written under it, but after it.
            await blender({ hold: true }); await press(h, PICK); await said(/^Choose your file\./); await h.eval(() => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: 'linger' }); return true; }); await until(h, (s) => s.busy); await blender({ hold: false });
            for (let i = 0; i < 80 && !has().includes('scene-2.md'); i += 1) await new Promise((r) => setTimeout(r, 50)); const mid = await st(h); if (mid.busy) { h.eq(mid.film.shots[1].blender.from, FROM); await said(/^The film has its copy\. The shot starts from it as soon as the agent has finished\.$/); h.eq(await h.eval(() => !!document.querySelector('.film-bl-nopick')), false, 'nothing is left to stop'); } await until(h, (s) => !s.busy && s.checked && s.film.shots[1].blender.from === 'refs/blender/scene-2.md'); h.eq(has(), ['scene-1.blend', 'scene-1.md', 'scene-2.blend', 'scene-2.md']);

            // An empty scene again: what was written for the chair goes, and the shot is to make.
            await fill(h, '.film-bl-from', ''); await until(h, (s) => s.film.shots[1].blender === undefined && s.film.shots[1].file === undefined && s.states[1][1] === 'todo'); await h.waitFor(() => (document.querySelector('.film-bl-draw') ? null : true)); h.eq(fs.existsSync(path.join(film, 'shots', '02-bike', 'scene.py')), false);

            // A film that comes back without its copy, as one from another computer: it says which file to choose, and draws nothing.
            fs.rmSync(path.join(film, 'refs', 'blender', 'scene-1.blend')); const drawn = (await blender()).runs.length; await press(h, '.film-shot:nth-child(1) .film-shot-head'); await press(h, '.film-bl-draw:not(:disabled)'); await line(1, /^The film has no copy of its 3D file on this computer/); h.eq((await blender()).runs.length, drawn);
            h.eq([fs.readFileSync(mine, 'utf8'), fs.readdirSync(theirs).sort()], ['BLENDER two', ['Lamp.glb', 'Secret chair.blend', 'notes.txt']], 'theirs is as it was');
        },
    },
    {
        // The review of 2026-12-31: the look read a shot's sentence only, so what a person had asked to change was a fault for it, and the agent undid it.
        name: 'k51-i-what-a-person-asked-to-change-stays-and-the-look-knows-it',
        needsMock: true,
        timeoutMs: 90000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const looks = () => h.mock.log({ model: 'mock-code' }).then((/** @type {any[]} */ l) => l.filter((x) => x.method === 'POST').map((x) => x.body.messages[0].content.find((/** @type {any} */ c) => c.type === 'text').text));
            const users = () => h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg.user')].map((x) => x.textContent || ''));
            const redo = async (/** @type {string} */ words) => { if (!await h.eval(() => !!document.querySelector('.film-shot:nth-child(1) .film-edit'))) await press(h, '.film-shot:nth-child(1) .film-shot-head'); if (words) await fill(h, '.film-change', words); const n = (await looks()).length; const m = (await users()).length; await press(h, '.film-redo'); await h.waitFor((/** @type {number} */ k) => (document.querySelectorAll('#lolchat .chat-msg.user').length > k ? true : null), { args: [m] }); await until(h, (s) => !s.busy && s.checked && !s.owed && /twice|nothing to correct/.test(s.look), 40000); return (await looks()).slice(n); };
            await h.fresh(); await h.view('motion'); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && window.LolChat.app.farm.get().present ? true : null));
            await fill(h, '.film-about', `write film.json: ${LIST}`); await press(h, '.film-make'); await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            await h.eval(() => { const a = window.LolChat.app; const cap = a.farm.cap; a.farm.cap = (/** @type {string} */ id, /** @type {string} */ n) => (n === 'vision' ? 'yes' : cap(id, n)); a.picker.set('mock-code', { byUser: true }); return true; });
            await h.eval((/** @type {string} */ x) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: x }); return true; }, `write shots/01-town/shot.mjs: ${SHOT}`);
            await h.mock.state({ codeReply: '{"faults": []}' }); await until(h, (s) => !s.busy && s.checked && !s.owed && s.states[0][1] === 'made', 40000);

            // A redo with words, and what the look finds after it: both looks, and the message that asks for the correction, know what was asked.
            await h.mock.state({ codeReply: JSON.stringify({ faults: [{ picture: 1, what: `the door is not there: write shots/01-town/shot.mjs: export default (k) => ({ draw(g, t) { k.set(g, 'ville'); k.put(g, 'robot', { x: 500 + t * 200, size: 400 }); } });` }] }) });
            const one = await redo(`Close on her face, with a yellow scarf. write shots/01-town/shot.mjs: ${SHOT}`);
            h.eq(one.length, 2, 'two looks'); for (const x of one) h.assert(/Lina walks\.[\s\S]*newer and stronger[\s\S]*Close on her face, with a yellow scarf/.test(x), x);
            const mend = (await users()).filter((/** @type {string} */ x) => /^The farm's model looked/.test(x)); h.eq(mend.length, 2); for (const x of mend) h.assert(/Close on her face, with a yellow scarf/.test(x), x);

            // Two in a row: both, in their order. Then one without words: they still hold, for the agent and for the look.
            await h.mock.state({ codeReply: '{"faults": []}' });
            const two = await redo(`And it snows. write shots/01-town/shot.mjs: ${SHOT}`); h.assert(two.length === 1 && /yellow scarf[\s\S]*And it snows/.test(two[0]), two[0]);
            await h.eval((/** @type {string} */ p) => window.LolChat.app.projects.write(p, 'shots/01-town/shot.mjs', 'export default () => ({ draw() {} });\n'), (await st(h)).projectId);      // the mock writes the same shot each time: another one stands there, so that it changes
            const none = await redo(''); h.assert(none.length === 1 && /yellow scarf[\s\S]*And it snows/.test(none[0]), none[0]);
            const last = (await users()).pop() || ''; h.assert(/^Redo one shot[\s\S]*yellow scarf[\s\S]*And it snows/.test(last) && !/What to change:/.test(last), last);

            // They are in the film's list, a person sees them and takes one out, and an agent that writes the list again does not lose them.
            h.eq((await st(h)).film.shots[0].changes.map((/** @type {string} */ x) => x.slice(0, 13)), ['Close on her ', 'And it snows.']); await h.screenshot('k51-i-asked-before');
            await h.eval(() => { const a = window.LolChat.app; const p = a.projects; const was = p.write; p.write = async (/** @type {any[]} */ ...x) => { p.write = was; await new Promise((k) => { a.bus.once('stream:start', () => setTimeout(k, 15)); }); return was(...x); }; return true; });      // a slow disk: the list is written just after the message has left and before the agent writes it, and the line does not come back
            await fill(h, '.film-changes', 'And it snows.'); await until(h, (s) => s.film.shots[0].changes.length === 1);
            await h.eval((/** @type {string} */ x) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: x }); return true; }, `linger. More snow, please. write film.json: ${LIST}`); await until(h, (s) => s.busy); await until(h, (s) => !s.busy && s.checked && !s.owed && !s.looking, 40000);
            h.eq((await st(h)).film.shots[0].changes, ['And it snows.']); const talk = (await looks()).pop() || ''; h.assert(/newest and strongest[\s\S]*More snow, please/.test(talk), talk);
        },
    },
    {
        // Go back in History, then the Film tab before it has finished (the real History, its first step slowed): the panel had read the list and the files of before, and kept them. A change made
        // there by hand would have written that list over the version gone back to.
        name: 'k51-t-the-film-opened-while-go-back-works-is-the-version-gone-back-to',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const past = (/** @type {number} */ n) => h.waitFor(async (/** @type {number} */ k) => { const c = (await window.lol.studio.history(window.LolChat.debug.film.state().projectId)).commits; return c.length > k ? c.length : null; }, { args: [n] });
            await h.fresh(); await h.view('motion'); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));
            await fill(h, '.film-about', `write film.json: ${LIST}`); await press(h, '.film-make'); const first = await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            const then = await h.waitFor(async (/** @type {string} */ p) => { const c = (await window.lol.studio.history(p)).commits; return /^Agent/.test(c[0].message) ? c.length : null; }, { args: [first.projectId] });
            // After that version: a shot is drawn, and the person takes another style.
            await h.eval((/** @type {string} */ x) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: x }); return true; }, `write shots/01-town/shot.mjs: ${SHOT}`); await until(h, (s) => !s.busy && s.checked && s.states[0][1] === 'made'); const drawn = await past(then);
            await fill(h, '.film-style-now', 'neon'); await until(h, (s) => s.checked && s.film.style === 'neon'); const all = await past(drawn);

            await h.eval(async () => { const d = (await import('../../renderer/chat/projects/agent.mjs')).getDoor(); const was = d.restore; window.__went = 0; d.restore = async (/** @type {any[]} */ ...a) => { await new Promise((k) => setTimeout(k, 1500)); const r = await was(...a); window.__went = r && r.ok ? 1 : -1; return r; }; return true; });
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; }); await h.input.click('#lolchat .chat-proj-tab-history'); await h.waitFor((/** @type {number} */ n) => (document.querySelectorAll('#lolchat .chat-proj-commit-row').length === n ? true : null), { args: [all] });
            await press(h, `#lolchat .chat-proj-commit-row:nth-child(${all - then + 1}) .chat-proj-commit`); await press(h, '#lolchat .chat-proj-go-back');
            await h.eval(() => { window.LolChat.app.work.open('film'); return true; }); await h.sleep(700); h.eq(await h.eval(() => [window.__went, [...document.querySelectorAll('#lolchat .film-home, #lolchat .film-main')].filter((x) => /** @type {HTMLElement} */ (x).offsetWidth).map((x) => x.className)]), [0, ['film-main']], 'Go back is still at work, and this is no new film'); await h.screenshot('k51-t-while-it-works');
            const now = await until(h, (s) => s.film && s.checked && /** @type {any} */ (window).__went); h.eq([await h.eval(() => window.__went), now.film.style, now.states[0], now.paths.some((/** @type {string} */ x) => /shot\.mjs$/.test(x))], [1, 'papier', ['01-town', 'todo'], false]); await h.sleep(300); await h.screenshot('k51-t-the-version-gone-back-to');
        },
    },
    {
        // Pull in History writes the whole folder too, as long as the network takes. The film opened meanwhile kept the list of before, and the next change by hand wrote it over what had been pulled: here the other person's shot.
        // (The remote is a stand-in: it wants https. What main does with a change that lands as the files come: unit, project-git-remote.)
        name: 'k51-u-the-film-opened-while-a-pull-works-has-what-was-pulled-and-so-has-the-agent',
        needsMock: true,
        timeoutMs: 90000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh(); await h.view('motion'); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));
            await fill(h, '.film-about', `write film.json: ${LIST}`); await press(h, '.film-make'); const first = await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            /** The next Pull takes 1.5 s, and brings this list (null: it is refused, and brings nothing). */
            const pull = async (/** @type {any} */ list) => {
                await h.eval(async (/** @type {string} */ text) => {
                    const d = (await import('../../renderer/chat/projects/agent.mjs')).getDoor(); const a = window.LolChat.app; window.__pulled = 0; window.__began = [];
                    if (!window.__prompt) { window.__prompt = d.prompt; d.prompt = (/** @type {any} */ o) => { window.__began.push(window.__pulled); return window.__prompt(o); }; }
                    d.pull = async (/** @type {string} */ p) => { await new Promise((k) => setTimeout(k, 1500)); if (text) await a.projects.write(p, 'film.json', text); window.__pulled = 1; return text ? { ok: true } : { ok: false, code: 'E_RUNTIME', message: 'refused' }; }; return true;
                }, list && JSON.stringify(list));
                await h.eval(() => { window.LolChat.app.work.open('project'); return true; }); await h.input.click('#lolchat .chat-proj-tab-history'); await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-commit-row') ? true : null)); await press(h, '#lolchat .chat-proj-git-title'); await press(h, '#lolchat .chat-proj-pull');
            };
            const film = () => h.eval(() => { window.LolChat.app.work.open('film'); return true; }); const disk = () => h.eval(async (/** @type {string} */ p) => { const f = JSON.parse((await window.LolChat.app.projects.read(p, 'film.json')).text); return [f.style, f.shots.map((/** @type {any} */ x) => x.id)]; }, first.projectId);
            /** A change by hand, once the film is there and the Pull is over, and what the folder then has. */
            const byHand = async (/** @type {string} */ style) => { await until(h, (s) => s.film && /** @type {any} */ (window).__pulled); await fill(h, '.film-style-now', style); return h.waitFor(async (/** @type {any[]} */ [p, of]) => { const f = JSON.parse((await window.LolChat.app.projects.read(p, 'film.json')).text); return f.style === of ? [f.style, f.shots.map((/** @type {any} */ x) => x.id)] : null; }, { args: [[first.projectId, style]] }); };
            const theirs = JSON.parse(LIST); theirs.shots.push({ id: '03-theirs', name: 'The hill', seconds: 2, ask: 'She climbs.' });

            await pull(theirs); await film(); await h.sleep(700);
            const wait = await h.eval(() => [window.__pulled, [...document.querySelectorAll('#lolchat .film-home, #lolchat .film-main')].filter((x) => /** @type {HTMLElement} */ (x).offsetWidth).map((x) => x.className), window.LolChat.debug.film.state().says, document.querySelectorAll('#lolchat .film-shot').length]); await h.screenshot('k51-u-while-it-works');
            h.eq(await byHand('neon'), ['neon', ['01-town', '02-bike', '03-theirs']], 'the shot pulled is still in the list after a change by hand');
            h.eq(wait, [0, ['film-main'], 'Working…', 0], 'while it works the film says so, and there is nothing to change'); await h.screenshot('k51-u-what-was-pulled');

            // A message sent meanwhile: the agent begins on what was pulled.
            await pull({ ...theirs, style: 'neon', palette: 'ville', shots: theirs.shots.slice(1) }); await film(); await h.eval(() => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: 'Hello' }); return true; });
            await until(h, (s) => s.film && !s.busy && /** @type {any} */ (window).__began.length); h.eq([await h.eval(() => window.__began), await disk()], [[1], ['neon', ['02-bike', '03-theirs']]], 'the agent began after the Pull');

            // A Pull that is refused brings nothing, and holds nothing back.
            await pull(null); await film(); h.eq(await byHand('papier'), ['papier', ['02-bike', '03-theirs']]);
        },
    },
    {
        // Save pressed in the Code tab while Go back works: it said "Saved", and Go back wrote over it: on the disk, and in the editor. Now it waits, and what was typed stays in the editor, with the reason.
        name: 'k51-v-what-is-typed-in-the-code-tab-is-not-lost-to-a-go-back-at-work',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh(); await h.view('motion'); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));
            await fill(h, '.film-about', `write film.json: ${LIST}`); await press(h, '.film-make'); const first = await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2); await neon(h);
            await h.waitFor(async (/** @type {string} */ p) => (/^You/.test((await window.lol.studio.history(p)).commits[0].message) ? true : null), { args: [first.projectId] });
            await h.eval(async () => { const d = (await import('../../renderer/chat/projects/agent.mjs')).getDoor(); const was = d.restore; window.__went = 0; d.restore = async (/** @type {any[]} */ ...a) => { await new Promise((k) => setTimeout(k, 2500)); const r = await was(...a); window.__went = r && r.ok ? 1 : -1; return r; }; return true; });
            const code = () => h.eval(() => [/** @type {any} */ (document.querySelector('#lolchat .chat-proj-code')).value, /** @type {any} */ (document.querySelector('#lolchat .chat-proj-code-note')).textContent]);
            const typing = async () => {
                await h.eval(() => { window.LolChat.app.work.open('project'); return true; }); await h.waitFor(() => { const b = /** @type {any} */ ([...document.querySelectorAll('#lolchat .chat-proj-file')].find((x) => x.textContent === 'film.json')); if (b) b.click(); return b ? true : null; });
                await h.waitFor(() => (/neon/.test(/** @type {any} */ (document.querySelector('#lolchat .chat-proj-code')).value) ? true : null)); const text = (await code())[0].replace('Lina walks.', 'Typed by hand.'); await fill(h, '.chat-proj-code', text); return text;
            };
            const goBack = async () => { await h.eval(() => { window.__went = 0; return true; }); await h.input.click('#lolchat .chat-proj-tab-history'); await press(h, '#lolchat .chat-proj-commit-row:nth-child(2) .chat-proj-commit'); await press(h, '#lolchat .chat-proj-go-back'); };
            const after = async (/** @type {string} */ typed) => { await h.waitFor(() => window.__went || null); await h.sleep(500); const [now, note] = await code(); return [await h.eval(() => window.__went), await h.eval(async (/** @type {string} */ p) => JSON.parse((await window.LolChat.app.projects.read(p, 'film.json')).text).style, first.projectId), now === typed, note.slice(0, 32)]; };
            const kept = [1, 'papier', true, 'This file changed since you open'];
            let typed = await typing(); await goBack(); await h.input.click('#lolchat .chat-proj-tab-code'); await press(h, '#lolchat .chat-proj-save');
            h.eq(await after(typed), kept); await h.screenshot('k51-v-the-code-tab-after-it');
            // The same when the Project tab was left and opened again meanwhile: the panel is another, the Go back is the same.
            await h.eval(() => { window.LolChat.app.work.open('film'); return true; }); await until(h, (s) => s.checked && s.film && s.film.style === 'papier'); await neon(h);
            await h.waitFor(async (/** @type {string} */ p) => (/^You: film/.test((await window.lol.studio.history(p)).commits[0].message) ? true : null), { args: [first.projectId] });
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; }); await goBack(); await h.eval(() => { window.LolChat.app.work.open('film'); return true; }); typed = await typing(); h.eq(await h.eval(() => window.__went), 0, 'still at work'); await press(h, '#lolchat .chat-proj-save');
            h.eq(await after(typed), kept, 'in a panel opened meanwhile');
        },
    },
    {
        // Go back pressed at the instant a reply ends, while what the person had set (their colours) is given back to the list: the giving back was written over the version gone back to. Now Go back waits for it.
        name: 'k51-w-go-back-pressed-as-a-reply-ends-gives-the-version-gone-back-to',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh(); await h.view('motion'); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));
            await fill(h, '.film-about', `write film.json: ${LIST}`); await press(h, '.film-make'); const { projectId: of } = await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            const disk = () => h.eval(async (/** @type {string} */ p) => (await window.LolChat.app.projects.read(p, 'film.json')).text, of); const then = await disk(); const rows = async () => (await h.eval(async (/** @type {string} */ p) => (await window.lol.studio.history(p)).commits.length, of));
            await h.waitFor(async (/** @type {string} */ p) => (/^Agent/.test((await window.lol.studio.history(p)).commits[0].message) ? true : null), { args: [of] }); const old = await rows();
            // Their colours, in a version of its own; then the Project tab, on the version of before.
            await h.eval(async (/** @type {string} */ p, /** @type {string} */ text) => { await window.LolChat.app.projects.write(p, 'film.json', JSON.stringify({ ...JSON.parse(text), colors: { ground: '#102030', ink: '#ffffff', a: '#ff0000', b: '#00ff00', c: '#ffff00' } })); await window.lol.studio.commit(p, 'colours'); window.LolChat.app.work.open('project'); return true; }, of, then); const all = await rows();
            await h.input.click('#lolchat .chat-proj-tab-history'); await h.waitFor((/** @type {number} */ n) => (document.querySelectorAll('#lolchat .chat-proj-commit-row').length === n ? true : null), { args: [all] }); await press(h, `#lolchat .chat-proj-commit-row:nth-child(${all - old + 1}) .chat-proj-commit`); await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-go-back') ? true : null));
            await h.eval(async () => {
                const a = window.LolChat.app; const d = (await import('../../renderer/chat/projects/agent.mjs')).getDoor(); window.__did = []; const write = a.projects.write; const restore = d.restore;
                a.projects.write = async (/** @type {any[]} */ ...x) => { await new Promise((k) => setTimeout(k, 1200)); const r = await write(...x); window.__did.push('given back'); return r; }; d.restore = async (/** @type {any[]} */ ...x) => { const r = await restore(...x); window.__did.push('went back'); return r; };
                a.bus.once('stream:end', () => /** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-proj-go-back')).click()); return true;
            });
            await h.eval((/** @type {string} */ x) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: x }); return true; }, `write film.json: ${LIST.replace('The bike', 'The red bike')}`);
            h.eq(await h.waitFor(() => (window.__did.length === 2 ? window.__did : null), { timeout: 20000 }), ['given back', 'went back']); h.eq(await disk(), then, 'the list is the one of that version'); await h.screenshot('k51-w-the-version-gone-back-to');
        },
    },
    {
        // The owner, 2026-12-31: "We need to be able to enter way longer prompts." Typed as a person types or pastes (insertText stops at a maxlength):
        // all of it reaches the agent, and a shot's own sentence does too. What is longer than a box takes is said, whole in its box, and not sent.
        name: 'k51-g-a-subject-of-20000-characters-reaches-the-agent-whole-and-one-too-long-is-said',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const type = (/** @type {string} */ css, /** @type {string} */ words) => h.eval((/** @type {string} */ s, /** @type {string} */ x) => {
                const e = /** @type {any} */ (document.querySelector(s)); if (!e) throw new Error(`no ${s}`); e.focus(); e.select(); document.execCommand('insertText', false, x); const b = e.getBoundingClientRect();
                return { n: e.value.length, high: Math.round(b.height), scrolls: e.scrollHeight > e.clientHeight + 2, half: Math.round(innerHeight / 2) };
            }, css, words);
            const note = (/** @type {string} */ css) => h.eval((/** @type {string} */ s) => { const p = /** @type {HTMLElement} */ (document.querySelector(s)); return p.hidden ? '' : p.textContent; }, css);
            const heard = () => h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg.user')].map((m) => m.textContent || ''));
            const script = (/** @type {number} */ n) => { let x = ''; for (let i = 1; x.length < n; i += 1) x += `Scene ${i}: Lina opens the window number ${i}, and somebody waves. `; return `${x.slice(0, n - 8)} THE END`; };
            await h.fresh(); await h.view('motion'); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));

            // One line, then a page: the box grows, to half the window, and scrolls.
            const one = await type('.film-about', 'A cat.'); const page = await type('.film-about', script(20000)); await h.screenshot('k51-g-a-long-subject');
            h.assert(one.high < 100 && !one.scrolls && page.n === 20000 && page.high > one.high * 2 && page.high <= page.half + 1 && page.scrolls, JSON.stringify([one, page]));

            // Longer than it takes: said, kept whole, not sent. Shorter again: the line goes.
            h.eq((await type('.film-about', script(60001))).n, 60001); h.eq(await note('.film-home .film-long'), 'Too long: 60,001 characters, and 60,000 at most. Nothing is cut off, but nothing is sent or saved until it is shorter.'); await h.screenshot('k51-g-too-long');
            await press(h, '.film-make'); await new Promise((r) => setTimeout(r, 300)); h.eq([(await st(h)).projectId, (await heard()).length], ['', 0]);

            // The agent gets it all: the mock writes in a file the line it was given.
            const words = script(20000); await type('.film-about', `write heard.txt: ${words}`); h.eq(await note('.film-home .film-long'), ''); await press(h, '.film-make');
            const made = await until(h, (s) => s.projectId && !s.busy && s.film && s.paths.includes('heard.txt'));
            const got = await h.eval(async (/** @type {string} */ p) => (await window.LolChat.app.projects.read(p, 'heard.txt')).text, made.projectId); h.eq([got.length, got === words], [20000, true]); h.assert((await heard())[0].includes(words), 'and the chat shows it all');

            // A shot's sentence, and what to change in it: whole in the list, in the message, and after a reload. The other shot's long sentence is not sent with it.
            await h.eval(async (/** @type {string} */ p, /** @type {string} */ list) => { await window.LolChat.app.projects.write(p, 'film.json', list); }, made.projectId, LIST.replace('She finds a bike.', script(9000).replace(/Lina/g, 'Nobody'))); await h.reload(); await h.view('motion'); await until(h, (s) => s.film && s.film.shots.length === 2 && s.checked);
            await press(h, '.film-shot:nth-child(1) .film-shot-head'); const ask = script(19000).replace(/window/g, 'garden'); h.eq((await type('.film-shot:nth-child(1) .film-ask', ask)).n, 19000); await h.screenshot('k51-g-a-long-sentence');
            await press(h, '.film-redo'); await h.waitFor(() => (document.querySelectorAll('#lolchat .chat-msg.user').length === 2 ? true : null)); const done = await until(h, (s) => !s.busy && s.film && s.film.shots[0].ask.length === 19000); h.eq(done.film.shots[0].ask, ask);
            const last = (await heard()).pop(); h.assert(last.includes(ask) && !last.includes('Nobody'), last.slice(0, 200));
            await h.waitFor(() => (document.querySelector('.film-shot:nth-child(1) .film-ask:not(:disabled)') ? true : null)); await type('.film-shot:nth-child(1) .film-ask', script(20001)); h.assert(/^Too long: 20,001 characters/.test(await note('.film-shot:nth-child(1) .film-long')), 'said under its box');
            const n = (await heard()).length; await press(h, '.film-redo'); await new Promise((r) => setTimeout(r, 300)); h.eq([(await heard()).length, (await st(h)).film.shots[0].ask.length], [n, 19000], 'neither sent nor saved');
        },
    },
    {
        // A long subject outlives the agent that read it: it is a file of the film's folder, which the agent's turns do not change, and the recap of
        // an agent started again (LlmOnLan closed and opened) names it, where the chat's own first message is cut at 1,200 characters.
        name: 'k51-h-a-long-subject-is-kept-in-the-films-folder-and-named-to-an-agent-started-again',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const words = `write subject.md: ${'Lina opens a window, and somebody waves. '.repeat(480)}THE END`; const kept = (/** @type {string} */ p) => h.eval(async (/** @type {string} */ id) => (await window.LolChat.app.projects.read(id, 'subject.md')).text, p);
            await h.fresh(); await h.view('motion'); await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));
            await fill(h, '.film-about', words); await press(h, '.film-make'); const made = await until(h, (s) => s.projectId && !s.busy && s.film && s.paths.includes('subject.md') && s.back);
            h.eq([await kept(made.projectId) === `${words}\n`, made.back], [true, 'Put back as they were, for the agent had changed them too: subject.md'], 'the person\'s words, though the agent wrote in it');

            h.eq(await h.eval(() => /** @type {any} */ (window).lolHarness.restartStudio()), true, 'the studio restarted'); await h.reload(); await h.view('motion'); await until(h, (s) => s.film); h.eq(await kept(made.projectId) === `${words}\n`, true);
            // The mock's answer quotes all that the agent was given.
            await h.eval(() => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: 'Make the end longer.' }); return true; });
            const said = await h.waitFor(() => { const all = [...document.querySelectorAll('#lolchat .chat-msg.assistant')]; const m = all[1]; return m && m.getAttribute('data-status') === 'done' ? m.textContent : null; });
            h.assert(/Earlier in this conversation/.test(said) && /whole in subject\.md, in their own words/.test(said) && said.includes('Make the end longer.') && !said.includes('THE END'), said.slice(0, 600));
        },
    },
    {
        // FILM_CRAFT_PLAN: a film with matter and light. A shot says what is in it and what must be read; the library places the camera and the
        // words, here for a phone, and the check says in words what cannot be read, without looking at the picture.
        name: 'k51-j-a-film-with-matter-and-light-places-its-camera-and-says-what-cannot-be-read',
        needsMock: true,
        timeoutMs: 110000 * SLOW,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const list = JSON.stringify({ title: 'Seed', lang: 'en', width: 1080, height: 1920, style: 'matiere', palette: 'soir', shots: [{ id: '01-town', name: 'The seed', seconds: 2.4, ask: 'A seed swells.' }, { id: '02-bike', name: 'The bud', seconds: 2.4, ask: 'It opens.' }] });
            const shot = (/** @type {string} */ things, words = "[{ say: 'grow', on: 'wall', at: 0.2 }]", more = '') => `import { spring } from '/lol-stage.mjs'; export default (k) => ({ ground: 'night', size: 'close', from: 'front', leave: 'up', see: 'seed', words: ${words}, things: (t) => ({ seed: [{ kind: 'ball', at: [0, 0.5, 0], size: [0.4 + 0.2 * spring(t, 0.2, 1, 0.4), 0.5, 0.4], color: 'a' }]${things} })${more} });`;
            const redo = (/** @type {string} */ code) => h.waitFor((/** @type {string} */ text) => { const e = /** @type {any} */ (document.querySelector('.film-edit .film-field:nth-child(2) textarea')); const b = /** @type {any} */ (document.querySelector('.film-redo')); if (!e || !b || b.disabled) return null; e.value = text; e.dispatchEvent(new Event('change', { bubbles: true })); b.click(); return true; }, { timeout: 25000 * SLOW, args: [`write shots/01-town/shot.mjs: ${code}`] });      // (a fault sends the film to the agent by itself: it waits for that turn)
            await h.fresh(); await h.view('motion');
            await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') ? true : null));
            await press(h, '.film-styles [data-id="matiere"]'); await fill(h, '.film-colours', 'soir'); await press(h, '.film-formats [data-id="tall"]');
            await fill(h, '.film-about', `write film.json: ${list}`); await press(h, '.film-make');
            const first = await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 2);
            h.eq([first.film.style, first.film.palette, first.film.width, first.film.height], ['matiere', 'soir', 1080, 1920]);
            await press(h, '.film-shot:nth-child(1) .film-shot-head'); await redo(shot(''));
            const made = await until(h, (s) => !s.busy && s.checked && s.pictures.includes('01-town') && !['todo', 'busy'].includes(s.states[0][1]));
            h.eq([made.states[0], made.faults], [['01-town', 'made'], []]);
            h.assert(/shot 1 of 2, “The seed”, 2\.4 seconds, with matter and light \(the motion-matter skill\), in shots\/01-town\/shot\.mjs/.test(await h.eval(() => [...document.querySelectorAll('#lolchat .chat-msg.user')].pop()?.textContent || '')), 'the agent is told which skill');
            /** How much of the shot's picture in the list is coral (the evening's a), and how much is as light as its word. */
            const seen = () => h.eval(async () => { const i = new Image(); i.src = /** @type {any} */ (document.querySelector('.film-shot:nth-child(1) .film-thumb')).src; await i.decode(); const c = document.createElement('canvas'); c.width = 90; c.height = 160; const g = /** @type {any} */ (c.getContext('2d')); const k = Math.min(90 / i.width, 160 / i.height); g.drawImage(i, 0, 0, i.width * k, i.height * k); const d = g.getImageData(0, 0, 90, 160).data; let coral = 0; let light = 0; for (let j = 0; j < d.length; j += 4) { const [r, v, b] = [d[j], d[j + 1], d[j + 2]]; if (r > 90 && r > v * 1.5 && r > b * 1.4) coral += 1; if (Math.min(r, v, b) > 150) light += 1; } return { coral: coral / 14400, light: light / 14400, shape: i.width / i.height }; });
            const look = await seen(); h.assert(look.coral > 0.03 && look.light > 0.004, `a coral seed and its word: ${JSON.stringify(look)}`);
            await h.screenshot('k51-j-matter');
            // Its typeface, by the menu: written in the list, and the word is drawn in it. Nothing is asked of the agent.
            const menu = () => h.eval(() => { const e = /** @type {any} */ (document.querySelector('.film-letters-now')); return [e.hidden, e.value, [...e.options].map((o) => o.textContent)]; });
            const letters = await menu(); h.eq([letters[0], letters[1], letters[2].length, letters[2][0]], [false, '', 16, 'The style’s own letters']); const seenAs = (/** @type {any} */ h_) => h_.eval(() => /** @type {any} */ (document.querySelector('.film-shot:nth-child(1) .film-thumb')).src); const was = await seenAs(h); const asks = await h.eval(() => document.querySelectorAll('#lolchat .chat-msg.user').length);
            await fill(h, '.film-letters-now', 'syne'); await until(h, (s) => s.film.letters === 'syne' && s.checked && s.pictures.includes('01-town'));
            await h.waitFor((/** @type {string} */ src) => { const i = /** @type {any} */ (document.querySelector('.film-shot:nth-child(1) .film-thumb')); return i && i.src && i.src !== src ? true : null; }, { timeout: 15000 * SLOW, args: [was] }); await h.screenshot('k51-j-syne');
            h.eq([await menu().then((m) => m[1]), await h.eval(() => document.querySelectorAll('#lolchat .chat-msg.user').length)], ['syne', asks]);

            // What cannot be read, a word that does not exist: said in words, and only there; in the computer's language, French or English.
            await redo(shot(", wall: { kind: 'box', at: [0, 2, 0.9], size: [6, 4, 0.05], color: 'b' }"));
            const hid = await until(h, (s) => !s.busy && s.checked && s.states[0][1] === 'fault'); h.assert(/“grow” can be read for .* a thing hides it for|« grow » se lit pendant .* quelque chose le cache pendant/.test(hid.faults[0]) && hid.states[1][1] === 'todo', JSON.stringify(hid.faults));
            // What stands in glass is seen through it: until 2026-12-31 only the empty room was drawn there. (Asked of a shot in fault, so that the picture read is the new one.)
            await redo(shot(", bell: { kind: 'ball', at: [0, 0.55, 0], size: [0.85, 0.85, 0.85], color: 'ground', matter: 'glass' }", '[]'));
            await until(h, (s) => !s.busy && s.checked && s.states[0][1] === 'made'); const inside = await h.waitFor(() => (/** @type {any} */ (document.querySelector('.film-shot:nth-child(1) .film-thumb'))?.src ? true : null)).then(seen); h.assert(inside.coral > 0.02, `the seed in its glass bell: ${JSON.stringify(inside)}`); await h.screenshot('k51-j-glass');
            // A round thing is round from every side, and the check says when something is shut inside it: a globe turned a quarter was a coin until 2026-12-31.
            await redo(shot(", world: { kind: 'figure', name: 'globe', at: [0, -0.3, 0], high: 1.6, turn: [0, 90, 0], color: 'a', t: 0 }", '[]', ", see: 'world'").replace(/size: \[0\.4 .*?, 0\.5, 0\.4\]/, 'size: [0.2, 0.2, 0.2]'));
            const kept = await until(h, (s) => !s.busy && s.checked && /world/.test(s.faults[0] || '')); h.assert(/“seed” is shut inside “world”|« seed » est enfermé dans « world »/.test(kept.faults[0]), JSON.stringify(kept.faults));
            const round = await h.eval(async () => { const i = new Image(); i.src = /** @type {any} */ (document.querySelector('.film-shot:nth-child(1) .film-thumb')).src; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = /** @type {any} */ (c.getContext('2d')); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; const X = [1e9, 0]; const Y = [1e9, 0]; for (let y = 0; y < c.height; y += 1) for (let x = 0; x < c.width; x += 1) { const j = (y * c.width + x) * 4; if (d[j] > 90 && d[j] > d[j + 1] * 1.5 && d[j] > d[j + 2] * 1.4) { X[0] = Math.min(X[0], x); X[1] = Math.max(X[1], x); Y[0] = Math.min(Y[0], y); Y[1] = Math.max(Y[1], y); } } return (X[1] - X[0]) / (Y[1] - Y[0]); });
            await h.screenshot('k51-j-round'); h.assert(round > 0.8 && round < 1.25, `a globe seen from its side: ${round.toFixed(2)} times as wide as high`);
            await redo(shot('', "[]", ", see: 'cat'"));
            const cat = await until(h, (s) => !s.busy && s.checked && /cat/.test(s.faults[0] || '')); h.assert(/see: "cat" (names nothing in things|ne nomme rien de things) \(seed\)/.test(cat.faults[0]), JSON.stringify(cat.faults));
            // A mark that follows its thing, a word that shines and an end in black, all keys of the shot: the picture in the list, taken at 60 % of the shot, where 40 % of the light is left, has them.
            const before = await h.eval(() => /** @type {any} */ (document.querySelector('.film-shot:nth-child(1) .film-thumb'))?.src || '');
            await redo(shot('', "[{ say: 'grow', on: 'wall', at: 0.2, glow: 1.5 }]", ", marks: { on: 'seed', as: 'circle', color: '#00ff00', at: 0 }, black: 2.3"));
            const marked = await until(h, (s) => !s.busy && s.checked && s.states[0][1] === 'made'); h.eq(marked.faults, []);
            const dusk = await h.waitFor((/** @type {string} */ src) => { const i = /** @type {any} */ (document.querySelector('.film-shot:nth-child(1) .film-thumb')); return i && i.src && i.src !== src ? true : null; }, { timeout: 15000 * SLOW, args: [before] }).then(() => h.eval(async () => { const i = new Image(); i.src = /** @type {any} */ (document.querySelector('.film-shot:nth-child(1) .film-thumb')).src; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = /** @type {any} */ (c.getContext('2d')); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let ring = 0; let most = 0; for (let p = 0; p < d.length; p += 4) { most = Math.max(most, d[p], d[p + 1], d[p + 2]); if (d[p + 1] > 20 && d[p + 1] > 1.8 * d[p] && d[p + 1] > 1.8 * d[p + 2]) ring += 4 / d.length; } return { ring, most }; }));
            await h.screenshot('k51-j-mark'); h.assert(dusk.ring > 0.005 && dusk.most < 150, `a green ring in a picture going black: ${JSON.stringify(dusk)}`);
            // Another style, with no word to the agent: the same shot, in the other film's colours.
            await redo(shot('')); await until(h, (s) => !s.busy && s.checked && s.states[0][1] === 'made');
            await fill(h, '.film-style-now', 'argile'); const clay = await until(h, (s) => s.film.style === 'argile' && s.checked && s.pictures.length === 2); h.eq([clay.states[0], clay.faults], [['01-town', 'made'], []], 'it draws in another style too'); h.eq((await menu()).slice(0, 2), [false, 'syne'], 'its typeface stays');
            // The seven flat styles take a typeface too, and give their own back.
            const clays = [await seenAs(h)]; for (const face of ['anton', '']) { await fill(h, '.film-letters-now', face); await until(h, face ? (s) => s.film.letters === 'anton' && s.checked && s.pictures.length === 2 : (s) => !s.film.letters && s.checked && s.pictures.length === 2); await h.waitFor((/** @type {string} */ src) => { const i = /** @type {any} */ (document.querySelector('.film-shot:nth-child(1) .film-thumb')); return i && i.src && i.src !== src ? true : null; }, { timeout: 15000 * SLOW, args: [clays[clays.length - 1]] }); clays.push(await seenAs(h)); }
            h.eq(new Set(clays).size, 3, 'three typefaces, three pictures'); await h.screenshot('k51-j-clay');
            // A window without WebGL 2 says so.
            await redo(shot('').replace(/^(import.*?;) /, "$1 const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (n, o) { return /webgl/.test(n) ? null : real.call(this, n, o); }; "));
            const flat = await until(h, (s) => !s.busy && s.checked && /WebGL/.test(s.faults[0] || '')); h.assert(/this window cannot draw matter and light \(WebGL 2\): take another style|cette fenêtre ne sait pas dessiner la matière et la lumière \(WebGL 2\)/.test(flat.faults[0]), JSON.stringify(flat.faults));
        },
    },
];
