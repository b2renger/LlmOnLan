// @ts-check
// MOTION_IDEAS_PLAN step 3, in the real page with the real runner, the real tables of main (src/main/tables.ts) and the real film page, over the mock
// dsh: a person gives a table to a film. A pupil's name and a file's name are marked, and at the end neither is in anything that the agent or the farm
// got, in the film's folder, in its History or in what LlmOnLan keeps of the chat: the table's own file is the one place. How a table is read, and what
// main keeps and serves: tables.test.mjs, film-tables.test.mjs.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/, /^Shot “/, /^Plan « /];
const MARK = /MARK(PUPIL|FILE)/;
const st = (/** @type {any} */ h) => h.eval(() => { const d = window.LolChat.debug.film; return d ? d.state() : null; });
const until = (/** @type {any} */ h, /** @type {(s: any) => any} */ ok, timeout = 25000) => h.waitFor((/** @type {string} */ src) => {
    const d = window.LolChat.debug.film; const s = d && d.state(); return s && (0, eval)(src)(s) ? s : null;
}, { timeout, args: [String(ok)] }).catch(async (/** @type {Error} */ e) => { throw new Error(`${e.message}\nwanted ${ok}\nis ${JSON.stringify(await st(h)).slice(0, 900)}`); });
const see = (/** @type {any} */ h, /** @type {string} */ css, timeout = 5000) => h.waitFor((/** @type {string} */ s) => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.textContent || ' ' : null; }, { timeout, args: [css] }).catch(() => { throw new Error(`${css} is not shown`); });
const gone = (/** @type {any} */ h, /** @type {string} */ css) => h.waitFor((/** @type {string} */ s) => { const e = document.querySelector(s); return e && e.getClientRects().length ? null : true; }, { timeout: 5000, args: [css] }).catch(() => { throw new Error(`${css} is still shown`); });
const text = (/** @type {any} */ h, /** @type {string} */ css) => h.eval((s) => [...document.querySelectorAll(s)].map((x) => (x.textContent || '').replace(/[\u00a0\u202f]/g, ' ')), css);
const value = (/** @type {any} */ h, /** @type {string} */ css) => h.eval((s) => /** @type {any} */ (document.querySelector(s)).value, css);
/** A real click in the field, then its text as a paste puts it there. */
const paste = async (/** @type {any} */ h, /** @type {string} */ css, /** @type {string} */ words) => { await h.input.click(css); await h.input.key('a', { ctrl: true }); await h.eval((s, x) => { const e = /** @type {any} */ (document.querySelector(s)); e.focus(); return document.execCommand('insertText', false, x) && e.value === x; }, css, words).then((/** @type {boolean} */ ok) => h.eq(ok, true, `${css} has it`)); };
/** The yes of a box that has just opened over the film. The film is a page of another process, and a click in the first moment still goes to it (2026-12-31: no event at all in this page, 1 of 2). */
const yes = async (/** @type {any} */ h) => { await h.sleep(300); await h.input.click('.chat-dialog-ok'); };
const okOff = (/** @type {any} */ h) => h.eval(() => /** @type {any} */ (document.querySelector('.chat-dialog-ok')).disabled);
/** One request to the film's own small server. @returns {Promise<{status: number, body: string}>} */
const ask = (/** @type {string} */ url) => new Promise((ok, no) => { http.get(url, (r) => { let body = ''; r.setEncoding('utf8'); r.on('data', (d) => { body += d; }); r.on('end', () => ok({ status: r.statusCode || 0, body, key: (/desc="(\w+)"/.exec(String(r.headers['server-timing'] || '')) || [])[1] || '' })); }).on('error', no); });

const LIST = '{"title":"Visiteurs","lang":"fr","width":1920,"height":1080,"style":"papier","palette":"mer","shots":[{"id":"01-a","name":"La porte","seconds":2,"ask":"La porte s\'ouvre."}]}';
const SHOT = "export default (k) => ({ draw(g, t) { k.set(g, 'paysage', { cam: { x: 900 + t * 60, zoom: 1.05 } }); k.title(g, 'Visiteurs', { y: 90, size: 190 }); } });";
const PUPILS = 'Élève\tMois\tVisiteurs\nMARKPUPIL\tjanvier\t1 234\nTom\tfévrier\t212\nLéa\tmars\t';

export default [
    {
        name: 'k60-the-rows-of-a-table-stay-on-this-computer',
        needsMock: true,
        timeoutMs: 180000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const tables = path.join(h.tmpDir, 'lol-studio', 'tables'); const kept = () => (fs.existsSync(tables) ? /** @type {string[]} */ (fs.readdirSync(tables, { recursive: true })).map(String).filter((f) => f.endsWith('.json')).map((f) => f.split(path.sep).join('/')).sort() : []);
            await h.fresh(); await h.view('motion'); await see(h, '#lolchat .film-about', 15000); await h.waitFor(() => (window.LolChat.app.farm.get().present ? true : null)); const posts = async () => (await h.mock.log({})).filter((/** @type {any} */ x) => x.method === 'POST');

            // Pasted in the film's sentence: it is said under it, and nothing leaves before the person has answered.
            await paste(h, '#lolchat .film-about', `Un film sur nos visiteurs.\n${PUPILS}\nwrite film.json: ${LIST}\nalso write shots/01-a/shot.mjs: ${SHOT}`);
            h.assert(/^These 4 lines look like a table\./.test(await see(h, '#lolchat .film-new .film-table-offer')), 'the offer'); await h.screenshot('k60-offer');
            const before = [(await h.projects.list()).projects.length, (await posts()).length]; await h.input.click('#lolchat .film-make'); await h.sleep(500); h.eq([(await h.projects.list()).projects.length, (await posts()).length, kept()], [...before, []], 'nothing was made or sent');

            // The box: how each column was read, and the very words that go to the farm's model. A no changes nothing.
            await h.input.click('#lolchat .film-new .film-table-make'); await see(h, '.film-table-room table'); await h.sleep(300); await h.screenshot('k60-box');
            const GOES = 'table-1: 3 rows. Columns: "Élève" (names), "Mois" (names), "Visiteurs" (number).';
            h.eq(await text(h, '.film-table-line'), [GOES]); h.eq(await text(h, '.film-table-room td.is-number, .film-table-room td.is-empty'), ['1 234', '212', '–']); h.eq(await okOff(h), false);
            await h.input.click('.chat-dialog-cancel'); await gone(h, '.film-table'); h.assert(MARK.test(await value(h, '#lolchat .film-about')) && !(await st(h)).tables.length, 'as it was');
            await h.input.click('#lolchat .film-new .film-table-make'); await see(h, '.film-table-room table'); await yes(h); await gone(h, '.film-table-offer');
            const about = await value(h, '#lolchat .film-about'); h.assert(!MARK.test(about) && about.startsWith('Un film sur nos visiteurs.\nwrite film.json'), about.slice(0, 200)); h.eq(await text(h, '#lolchat .film-table-list span'), ['Table 1: Élève, Mois, Visiteurs. 3 rows']); await h.screenshot('k60-home');

            // The film is made, and the table is its own.
            await h.input.click('#lolchat .film-make'); const made = await until(h, (s) => s.projectId && !s.busy && s.checked && s.film && s.film.shots.length === 1 && s.tables.length === 1, 40000); const id = made.projectId; h.eq(kept(), [`${id}/table-1.json`]);
            const origin = await h.eval(async (/** @type {string} */ p) => new URL((await window.lol.studio.serve(p)).url).origin, id); const page = await ask(`${origin}/lol-table/${(await ask(`${origin}/`)).key}/table-1.json`); h.eq((await ask(`${origin}/lol-table/table-1.json`)).status, 404, 'a page that has read its tables, or a program in it, has no key');
            h.eq([page.status, JSON.parse(page.body).columns.length, MARK.test(page.body)], [200, 3, false], 'no chart names a column yet: the film’s page has no cell');

            // In a shot's sentence: the lines are not saved before the answer; left there, they are.
            await h.input.click('#lolchat .film-shot-head'); const was = made.film.shots[0].ask; await paste(h, '#lolchat .film-ask', 'La porte.\na;1\nb;2\nc;3'); await see(h, '#lolchat .film-edit .film-table-offer'); await h.input.click('#lolchat .film-secs'); await h.sleep(400);
            const list = () => JSON.parse(fs.readFileSync(path.join(h.tmpDir, 'projects', id, 'film.json'), 'utf8')).shots[0].ask; h.eq(list(), was, 'not saved'); await h.screenshot('k60-shot');
            await h.input.click('#lolchat .film-edit .film-table-leave'); await until(h, (s) => /c;3$/.test(s.film.shots[0].ask)); await h.waitFor(() => (document.querySelector('.film-table-offer:not([hidden])') ? null : true)); await h.sleep(300); h.eq(list(), 'La porte.\na;1\nb;2\nc;3');

            // In the message box, with Enter: the same. What is kept of the unsent message has lost the lines too.
            const users = () => h.eval(() => document.querySelectorAll('#lolchat .chat-msg.user').length); const n = await users(); await paste(h, '#chat-input', `Montre-les.\n${PUPILS}`); await see(h, '#lolchat .chat-main .film-table-offer'); await h.input.key('Enter'); await h.sleep(500); h.eq(await users(), n, 'not sent'); await h.screenshot('k60-message');
            await h.input.click('#lolchat .chat-main .film-table-make'); await see(h, '.film-table-room table'); h.eq(await text(h, '.film-table-line'), [GOES.replace('table-1', 'table-2')]); await yes(h); await until(h, (s) => s.tables.length === 2); h.eq(await value(h, '#chat-input'), 'Montre-les.');
            await h.input.click('#chat-input'); await h.input.key('Enter'); await h.waitFor((/** @type {number} */ k) => (document.querySelectorAll('#lolchat .chat-msg.user').length > k ? true : null), { args: [n] }); await until(h, (s) => !s.busy, 40000);
            // The same words to the agent while it works.
            await h.waitFor(() => (window.LolChat.app.gov.state().foreground === 'idle' ? true : null)); await paste(h, '#chat-input', 'steps 12'); await h.input.key('Enter'); await see(h, '#chat-tell', 15000); await paste(h, '#chat-input', `Et ceux-ci.\n${PUPILS.replace('212', '213')}`); await h.input.key('Enter'); await h.sleep(500);
            h.assert(MARK.test(await value(h, '#chat-input')), 'not told'); await see(h, '#lolchat .chat-main .film-table-offer'); await h.eval(() => { window.LolChat.app.composer.clear(); return true; }); await gone(h, '#lolchat .chat-main .film-table-offer'); await until(h, (s) => !s.busy, 40000);

            // A file dropped on the chat: Excel's letters, and a number that can be read in two ways. The person says which.
            const csv = Buffer.from('Élève,Visiteurs\r\nMARKPUPIL,"1,234"\r\nZoé,"2,345"\r\n', 'latin1').toString('base64'); await h.drop('#lolchat .chat-main', [{ name: 'MARKFILE.csv', mime: 'text/csv', base64: csv }]);
            await see(h, '.film-table-mark'); h.eq(await text(h, '.film-table-room td.is-open'), ['1,234 ?', '2,345 ?'], 'as they are written'); h.eq([await okOff(h), await text(h, '.film-table-from'), await text(h, '.film-table-mark')], [true, ['MARKFILE.csv, read as windows-1252: it is not UTF-8. Look at the accents.'], ['“1,234” (line 2, Visiteurs) can be read in two ways. Which one is right?1 234: the comma marks the thousands1.234: the comma marks the decimals']]); await h.screenshot('k60-two-ways');
            await h.input.click('.film-table-as'); h.eq([await okOff(h), await text(h, '.film-table-room td.is-number'), await text(h, '.film-table-line')], [false, ['1 234', '2 345'], ['table-3: 2 rows. Columns: "Élève" (names), "Visiteurs" (number).']]);
            await h.input.click('.film-table-name'); await h.input.key('a', { ctrl: true }); await h.input.type('Qui'); await h.input.key('Enter'); h.eq(await text(h, '.film-table-line'), ['table-3: 2 rows. Columns: "Qui" (names), "Visiteurs" (number).'], 'Enter in a name is no yes');
            await yes(h); await until(h, (s) => s.tables.length === 3); h.eq((await text(h, '#lolchat .film-table-list span')).pop(), 'Table 3, MARKFILE.csv: Qui, Visiteurs. 2 rows'); await h.sleep(300); await h.screenshot('k60-film');

            // A note on a picture, and a sent message changed: the two other fields whose words the agent gets.
            await h.input.click('#lolchat .film-annotate'); await until(h, (s) => s.noting); await paste(h, '.film-noting textarea', `Ici.\n${PUPILS}`); await h.input.click('.film-noting .chat-proj-annot-send'); await see(h, '.film-noting .film-table-offer'); h.eq((await st(h)).film.shots[0].notes || [], []); await h.screenshot('k60-note'); await h.input.click('.film-noting .chat-proj-annot-cancel'); await until(h, (s) => !s.noting);
            const sent = await users(); await h.input.click('#chat-input'); await h.input.key('ArrowUp'); await see(h, '.chat-edit-input'); await h.sleep(300); h.assert(await h.eval(() => { const e = /** @type {any} */ (document.querySelector('.chat-edit-input')); const [b, l] = [e, e.closest('.chat-msg').parentElement].map((x) => x.getBoundingClientRect()); return b.top >= l.top && b.bottom <= l.bottom; }), 'the box stays in sight while the messages above it take their height'); await paste(h, '.chat-edit-input', `Encore.\n${PUPILS}`); await h.input.click('.chat-edit .btn-accent'); await see(h, '.chat-edit .film-table-offer'); await h.sleep(300); h.eq(await users(), sent); await h.input.click('.chat-edit-input'); await h.input.key('Escape'); await gone(h, '.chat-edit');

            // One is taken out: its file goes.
            await h.input.click('#lolchat .film-table-list li:nth-child(2) .film-table-out'); await see(h, '.chat-dialog-ok'); h.eq(await text(h, '.chat-dialog-title'), ['Take out Table 2?']); await yes(h); await until(h, (s) => s.tables.length === 2); h.eq(kept(), [`${id}/table-1.json`, `${id}/table-3.json`]);

            // Neither mark is anywhere else: what the farm got, the chat (what the agent got, and what is not sent yet), the film's folder, its History, and every other file of the data folder.
            await h.sleep(700); h.eq(MARK.test(JSON.stringify(await h.mock.log({}))), false, 'the farm'); const chats = await h.eval(async () => { const r = window.LolChat.app.repo; const l = await r.listThreads(); return JSON.stringify([l, await Promise.all(l.map((/** @type {any} */ x) => r.getPath(x.id)))]); }); h.assert(chats.includes('Montre-les.') && !MARK.test(chats), 'the chats');
            const all = (/** @type {string} */ dir) => /** @type {string[]} */ (fs.readdirSync(dir, { recursive: true })).map((f) => path.join(dir, String(f))).filter((f) => { try { return fs.statSync(f).isFile(); } catch { return false; } });
            const inHistory = (/** @type {string} */ f) => /[\\/]\.git[\\/]objects[\\/]/.test(f); const has = (/** @type {string} */ f, what = MARK) => { try { const b = fs.readFileSync(f); return what.test(b.toString('latin1')) || (inHistory(f) && what.test(zlib.inflateSync(b).toString('latin1'))); } catch { return false; } };
            h.assert(all(path.join(h.tmpDir, 'projects', id)).some((f) => inHistory(f) && has(f, /Un film sur nos visiteurs/)), 'a History that can be read');
            const where = all(h.tmpDir).filter((f) => !/[\\/](IndexedDB|Cache|Code Cache|GPUCache|DawnCache|blob_storage)[\\/]/i.test(f) && has(f)).map((f) => path.relative(h.tmpDir, f).split(path.sep).join('/')); h.eq(where.sort(), kept().map((f) => `lol-studio/tables/${f}`), 'the tables’ own files');

            // Its chat deleted, and the film opened again: a new chat that has sent nothing yet holds the lines too, and takes a file.
            await h.eval(async () => { await window.LolChat.app.repo.deleteThread(window.LolChat.app.state.threadId); return true; }); await h.input.click('#lolchat .film-back'); await see(h, '#lolchat .film-card'); await h.eval((/** @type {string} */ p) => { const c = /** @type {HTMLElement[]} */ ([...document.querySelectorAll('#lolchat .film-card')]).find((x) => /Un film sur nos visiteurs/.test(x.textContent || '')); if (c) c.click(); return p; }, id); await until(h, (s) => s.projectId && s.film && s.tables.length === 2 && !s.busy);
            h.eq(await users(), 0, 'a new chat'); await paste(h, '#chat-input', `Montre-les.\n${PUPILS}`); await h.input.key('Enter'); await h.sleep(600); h.eq(await users(), 0, 'not sent from a new chat'); await see(h, '#lolchat .chat-main .film-table-offer'); await h.eval(() => { window.LolChat.app.composer.clear(); return true; });
            await h.drop('#lolchat .chat-main', [{ name: 'MARKFILE.csv', mime: 'text/csv', base64: csv }]); await see(h, '.film-table-mark'); await h.input.key('Escape'); await gone(h, '.film-table');
            // The words of a schedule, in its Project tab: the agent gets them too.
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; }); await see(h, '#lolchat .chat-proj-more', 15000); await h.input.click('#lolchat .chat-proj-more'); await see(h, '#lolchat .chat-proj-sched'); await h.input.click('#lolchat .chat-proj-sched'); await paste(h, '#lolchat .chat-proj-sched-text', PUPILS); await h.input.click('#lolchat .chat-proj-sched-start'); await see(h, '#lolchat .chat-proj-sched-box .film-table-offer'); h.eq(await h.eval(() => /** @type {any} */ (document.querySelector('#lolchat .chat-proj-sched')).getAttribute('aria-pressed')), 'false', 'no schedule'); await h.screenshot('k60-schedule');
            await h.eval(() => { window.LolChat.app.work.open('film'); return true; }); await until(h, (s) => s.film);

            // The film deleted, in the folder of the films: the next time they are listed, nothing of its tables is left.
            await h.input.click('#lolchat .film-back'); await see(h, '#lolchat .film-about'); await h.eval((/** @type {string} */ p) => window.lol.studio.stop && window.lol.studio.stop(p), id).catch(() => null); fs.rmSync(path.join(h.tmpDir, 'projects', id), { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); await h.projects.list(); const waits = path.join(tables, id, 'gone'); h.eq([kept().length > 0, fs.existsSync(waits)], [true, true], 'the film is not found: its tables wait'); fs.writeFileSync(waits, String(Date.now() - 31 * 864e5)); await h.projects.list(); h.eq([kept(), fs.existsSync(path.join(tables, id))], [[], false], 'and go after 30 days');
        },
    },
    {
        name: 'k60-b-a-table-that-is-not-right-says-where',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh(); await h.view('motion'); await see(h, '#lolchat .film-about', 15000); await h.input.click('#lolchat .film-table-give'); await see(h, '.film-table-paste'); h.eq(await okOff(h), true);
            await paste(h, '.film-table-paste', 'Mois;Visiteurs\njanvier;12,5\nfévrier;13;4\nmars;14'); h.eq([await text(h, '.film-table-why'), await okOff(h)], [['Line 3 has 3 cells, and the first line has 2.'], true]);
            await h.input.click('.film-table-told'); h.eq(await h.eval(() => { const a = /** @type {any} */ (document.activeElement); return a.value.slice(a.selectionStart, a.selectionEnd); }), 'février;13;4', 'that line is shown'); await h.screenshot('k60-wrong');
            await h.input.type('février;beaucoup'); h.eq([await text(h, '.film-table-why'), await okOff(h)], [['Line 3, Visiteurs: “beaucoup” is not a number. Correct it above, or say that this column holds names.'], true]);
            await h.eval(() => { const a = /** @type {any} */ (document.querySelector('.film-table-paste')); a.focus(); const at = a.value.indexOf('beaucoup'); a.setSelectionRange(at, at + 8); return true; }); await h.input.type('n/a'); h.eq([await text(h, '.film-table-notes li'), await okOff(h), await text(h, '.film-table-room td.is-number')], [['Line 3, Visiteurs: “n/a” is read as empty.'], false, ['12.5', '14']]);
            // A workbook, and the first line that holds no names.
            await paste(h, '.film-table-paste', 'janvier;12\nfévrier;13'); h.eq([await h.eval(() => /** @type {any} */ (document.querySelector('.film-table-first input')).checked), await text(h, '.film-table-line')], [false, ['table-1: 2 rows. Columns: "Column 1" (names), "Column 2" (number).']]);
            await h.input.key('Escape'); await gone(h, '.film-table'); h.eq((await st(h)).tables, []);
        },
    },
];
