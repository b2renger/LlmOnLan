// @ts-check
// "LOL Chat's notes and workspace" in Documents (docs/plans/EXPLORE_DOCUMENTS_PLAN.md step 4) by real clicks: off at first; on and off in a project, beside a folder;
// on an Agent box: a run by hand looks there and names the note, a run nobody started does not, a copy of the graph is refused, a model by MCP cannot switch it
// on, and an Open WebUI that has changed switches it off in words. Open WebUI is a stand-in (mock-owui-notes.cjs, main.cjs): `owui-notes.json` says how it is, and
// `owui-notes.jsonl` is what it was asked. What may leave is a unit (chat-door.test.mjs).
import fs from 'node:fs';
import path from 'node:path';

const text = (/** @type {any} */ h, /** @type {string} */ sel) => h.eval((/** @type {string} */ s) => document.querySelector(s)?.textContent || '', sel);
const has = (/** @type {any} */ h, /** @type {string} */ sel, /** @type {string} */ words, timeout = 15000) => h.waitFor((/** @type {string} */ s, /** @type {string} */ w) => ((document.querySelector(s)?.textContent || '').includes(w) ? true : null), { args: [sel, words], timeout })
    .catch(async (/** @type {any} */ e) => { throw new Error(`${e.message}: “${words}” is not in ${sel}: ${await text(h, sel)}`); });
const ticked = (/** @type {any} */ h, /** @type {string} */ sel, /** @type {boolean} */ want) => h.waitFor((/** @type {string} */ s, /** @type {boolean} */ w) => { const b = /** @type {any} */ (document.querySelector(s)); return b && !b.disabled && b.checked === w ? true : null; }, { args: [sel, want] });
const part = (/** @type {any} */ h, /** @type {string} */ id) => h.eval((/** @type {string} */ i) => window.LolComputer.debug.computer.doc().parts.find((p) => p.id === i), id);
const settled = (/** @type {any} */ h, /** @type {string} */ id) => h.waitFor((/** @type {string} */ i) => { const C = window.LolComputer.debug.computer; const p = C.doc().parts.find((x) => x.id === i); return !C.running() && p && (p.state === 'done' || p.state === 'error') ? { state: p.state, error: p.error, said: p.value && p.value.data } : null; }, { timeout: 30000, args: [id] });

export default [
    {
        name: 'k74-the-notes-of-lol-chat-by-real-clicks',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: [/Failed to load resource/, /net::ERR_/],
        async run(/** @type {any} */ h) {
            const cours = path.join(h.tmpDir, 'home', 'Cours 2026'); fs.rmSync(cours, { recursive: true, force: true }); fs.mkdirSync(cours, { recursive: true }); fs.writeFileSync(path.join(cours, 'salles.txt'), 'Le budget des salles : CODE 4217.');
            const store = path.join(h.tmpDir, 'data', 'lol-studio', 'documents'); fs.rmSync(store, { recursive: true, force: true });
            let version = Date.now(); const owui = (/** @type {any} */ o) => { version += 1; fs.writeFileSync(path.join(h.tmpDir, 'owui-notes.json'), JSON.stringify({ version, ...o })); }; owui({});   // another `version`: LlmOnLan started again
            const log = path.join(h.tmpDir, 'owui-notes.jsonl'); fs.rmSync(log, { force: true }); const asked = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []); const tools = () => asked().filter((q) => q.method === 'tools/call').map((q) => q.params);
            const click = async (/** @type {string} */ sel) => { await h.waitFor((/** @type {string} */ s) => (document.querySelector(s) ? true : null), { args: [sel] }); await h.input.click(sel); };
            const shoot = async (/** @type {string} */ name) => { for (const theme of ['dark', 'light']) { await h.eval((/** @type {string} */ c) => { document.documentElement.className = c; return true; }, theme); await h.screenshot(`k74-${name}-${theme}`); } };

            // ---- a project of LOL Vibe ----
            await h.fresh(); await h.view('chat'); await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => { /** @type {any} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'Notes'; /** @type {any} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit(); });
            const id = await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? s.projectId : null; }, { timeout: 15000 });
            const box = '#lolchat .chat-proj-docs'; const tick = `${box} .chat-proj-docs-chat-on`; const at = path.join(store, id); const menu = async () => { await h.input.click('#lolchat .chat-proj-more'); await h.input.click('#lolchat .chat-proj-docs-btn'); };
            await menu(); await ticked(h, tick, false); const sheet = await text(h, box); h.assert(/LOL Chat’s notes and workspace/.test(sheet) && /What it reads goes to the farm’s model\. It changes nothing in them\./.test(sheet), sheet); h.eq(asked().length, 0, 'off: nothing is asked'); await shoot('off');
            owui({ gone: true }); await click(tick); await has(h, `${box} .chat-proj-docs-status`, 'LOL Chat does not answer now'); await ticked(h, tick, false); h.assert(!fs.existsSync(at), 'and nothing is switched on');
            owui({}); await click(tick); await h.waitFor((/** @type {string} */ i) => /** @type {any} */ (window).lol.studio.documents('state', i).then((/** @type {any} */ r) => (r.chat.on ? true : null)), { args: [id] }); await ticked(h, tick, true); h.eq(fs.readdirSync(at), ['chat.json']); await shoot('on');
            await click(`${box} .chat-proj-docs-choose`); await click(`${box} .chat-proj-docs-read`); await has(h, box, '1 of 1 read.'); await ticked(h, tick, true); await shoot('beside-a-folder');
            await click(`${box} .chat-proj-docs-forget`); await has(h, box, 'Forgotten.'); await ticked(h, tick, true); h.eq(fs.readdirSync(at), ['chat.json'], 'a folder forgotten keeps the switch');
            await click(tick); await ticked(h, tick, false); await h.waitFor((/** @type {string} */ i) => /** @type {any} */ (window).lol.studio.documents('state', i).then((/** @type {any} */ r) => (r.chat.on ? null : true)), { args: [id] }); h.eq(tools().length, 0, 'a switch asks for the list of the tools, and uses none');

            // ---- an Agent box of LOL Computer ----
            const steps = (/** @type {string} */ query) => h.mock.state({ agentSteps: [{ tool: 'search_documents', why: 'look for it', code: '', query, document: 0, passage: 0, answer: '' }, { tool: 'answer', why: 'found', code: '', query: '', document: 0, passage: 0, answer: 'See the note.' }] });
            const sent = async () => JSON.stringify((await h.mock.log({ path: '/v1/chat/completions' })).at(-1)); const farm = async () => (await h.mock.log({ path: '/v1/chat/completions' })).length;
            await steps('budget'); await h.view('computer'); await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() ? true : null), { timeout: 20000 });
            const graph = await h.eval(() => window.LolComputer.debug.computer.docId()); const a = await h.computer.place('agent', 300, 40); await h.computer.set(a, { task: 'What is the budget of the show?', model: 'mock-agent' });
            const face = `#lolcomputer .graph-part[data-id="${a}"]`; const pop = '.graph-docs-pop .chat-proj-docs'; const popTick = `${pop} .chat-proj-docs-chat-on`; const open = async () => { await click(`${face} .graph-docs .graph-board-choose`); await h.waitFor((/** @type {string} */ s) => (document.querySelector(s) ? true : null), { args: [popTick] }); }; const close = async () => { await h.input.key('Escape'); await h.waitFor(() => (document.querySelector('.graph-docs-pop') ? null : true)); };
            await open(); await ticked(h, popTick, false); h.assert(/A run that you do not start yourself \(a schedule, a page, a chat, a program\) does not look there/.test(await text(h, pop)), await text(h, pop)); await click(popTick); await ticked(h, popTick, true); await shoot('box');
            h.assert(await h.eval((/** @type {string} */ s) => { const r = /** @type {any} */ (document.querySelector(s)).getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }, '.graph-docs-pop'), 'the sheet is inside the window'); await close();
            await has(h, `${face} .graph-docs .graph-board-name`, 'LOL Chat'); await shoot('face'); const set = (await part(h, a)).settings; h.eq([set.chat, set.folder, set.maxSteps], [true, '', 12]); h.eq(fs.readdirSync(path.join(store, `box-${graph}-${a}`)), ['chat.json']);

            await click(`${face} .graph-part-play`); const mine = await settled(h, a); h.eq(mine.state, 'done', mine.error); h.assert(/1 850/.test(await sent()), 'the model read the note'); h.assert(/document \d+, Exposition de juin \(LOL Chat, note\)/.test(mine.said) && !/1 850/.test(mine.said), mine.said);
            h.assert(tools().length > 0 && tools().every((t) => ['search_notes', 'query_knowledge_files'].includes(t.name)), JSON.stringify(tools()));
            const n = tools().length; const f = await farm(); await h.computer.set(a, { task: 'And the workshop?' }); await h.computer.runFrom(a); const nobody = await settled(h, a); h.assert(nobody.state === 'error' && /only a run that you start yourself/.test(nobody.error), JSON.stringify(nobody)); h.eq([tools().length, await farm()], [n, f], 'nobody started it: not a word leaves');

            // With a folder too, a run nobody started goes on without the notes, and says so.
            await open(); await click(`${pop} .chat-proj-docs-choose`); await click(`${pop} .chat-proj-docs-read`); await has(h, pop, '1 of 1 read.'); await ticked(h, popTick, true); await close(); await has(h, `${face} .graph-docs .graph-board-name`, 'Cours 2026 + LOL Chat');
            await h.computer.runFrom(a); const page = await settled(h, a); h.eq(page.state, 'done', page.error); h.assert(/4217/.test(await sent()) && !/1 850|LOL Chat/.test(await sent()) && /notes and workspace were not looked in: only a run that you start yourself/.test(page.said), page.said); h.eq(tools().length, n);
            await click(`${face} .graph-part-play`); h.eq((await settled(h, a)).state, 'done'); h.assert(/4217/.test(await sent()) && /1 850/.test(await sent()), 'a person: both');

            // Published: the person is told; a model by MCP cannot switch it on; the graph keeps none of the text.
            await click('#lolcomputer .comp-pub-open'); await has(h, '#lolcomputer .comp-pub-chat', 'when you run the graph yourself'); await click('#lolcomputer .comp-pub-open');
            const made = JSON.parse((await h.eval(() => window.LolComputer.debug.mcp('add_box', { type: 'agent', settings: { task: 'x', chat: true } }))).text); h.eq(made.left_for_a_person, ['chat']); h.eq((await part(h, made.id)).settings.chat, false); await h.eval((/** @type {string} */ i) => window.LolComputer.debug.computer.remove([i]), made.id);
            await h.eval(() => window.LolComputer.debug.computer.save()); const kept = await h.eval((/** @type {string} */ g) => window.LolComputer.debug.library.exportText(g), graph); h.assert(!/1 850|B204/.test(kept), 'no text of a note in the graph');

            // A copy of the graph only says that it wants them.
            const go = async (/** @type {string} */ g) => { await h.eval((/** @type {string} */ x) => window.LolComputer.debug.library.open(x), g); await h.waitFor((/** @type {string} */ x) => (window.LolComputer.debug.computer.docId() === x ? true : null), { args: [g] }); };
            const copy = await h.eval((/** @type {string} */ g) => window.LolComputer.debug.library.duplicate(g), graph); await go(copy); await h.computer.set(a, { folder: '' }); const before = await farm(); await click(`${face} .graph-part-play`); const refused = await settled(h, a); h.assert(refused.state === 'error' && /was not switched on for this box on this computer/.test(refused.error), JSON.stringify(refused)); h.eq(await farm(), before);
            await open(); await has(h, pop, 'This graph wants them'); await shoot('copy'); await click(`${pop} .chat-proj-docs-chat-without`); await h.waitFor((/** @type {string} */ i) => (window.LolComputer.debug.computer.doc().parts.find((p) => p.id === i).settings.chat === false ? true : null), { args: [a] }); await close(); await go(graph);

            // Open WebUI brought another version: off, in words, and the folder goes on.
            owui({ renamed: true }); const m = tools().length; await click(`${face} .graph-part-play`); const off = await settled(h, a); h.eq(off.state, 'done', off.error); h.assert(/were not looked in\. Open WebUI, as it is now on this computer, does not give them/.test(off.said), off.said); h.eq(tools().length, m, 'no tool was used');
            await open(); await ticked(h, popTick, false); await has(h, pop, 'so they were switched off'); await shoot('changed'); await close(); await has(h, `${face} .graph-docs .graph-board-note`, 'so they were switched off');

            const left = asked(); for (const q of left) h.assert(q.method === 'tools/list' || (['search_notes', 'manage_note', 'query_knowledge_files', 'search_knowledge_files', 'view_file'].includes(q.params.name) && (q.params.name !== 'manage_note' || q.params.arguments.method === 'view')), JSON.stringify(q));
        },
    },
];
