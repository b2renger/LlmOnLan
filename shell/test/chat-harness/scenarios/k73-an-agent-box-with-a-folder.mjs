// @ts-check
// "Look in a folder…" on the Agent box (docs/plans/EXPLORE_DOCUMENTS_PLAN.md step 2) by real clicks: the sheet in a graph's words, a run that reads what changed,
// a run nobody started that does not, what the graph keeps (the name, never the place), a copy that is refused, what a model may do by MCP, and the box deleted.
// The system's window and the farm's reader are stand-ins (main.cjs). What the store refuses is a unit (documents.test.mjs), and so is the box (agent-part.test.mjs).
import fs from 'node:fs';
import path from 'node:path';

const pop = '.graph-docs-pop .chat-proj-docs';
const text = (/** @type {any} */ h, /** @type {string} */ sel) => h.eval((/** @type {string} */ s) => document.querySelector(s)?.textContent || '', sel);
const part = (/** @type {any} */ h, /** @type {string} */ id) => h.eval((/** @type {string} */ i) => window.LolComputer.debug.computer.doc().parts.find((p) => p.id === i), id);
const settled = (/** @type {any} */ h, /** @type {string} */ id) => h.waitFor((/** @type {string} */ i) => { const C = window.LolComputer.debug.computer; const p = C.doc().parts.find((x) => x.id === i); return !C.running() && p && (p.state === 'done' || p.state === 'error') ? { state: p.state, error: p.error, said: p.value && p.value.data } : null; }, { timeout: 30000, args: [id] });

export default [
    {
        name: 'k73-an-agent-box-with-a-folder-by-real-clicks',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: [/Failed to load resource/, /net::ERR_/],
        async run(/** @type {any} */ h) {
            const cours = path.join(h.tmpDir, 'home', 'Cours 2026'); fs.rmSync(cours, { recursive: true, force: true }); fs.mkdirSync(path.join(cours, 'Semestre 1'), { recursive: true });
            fs.writeFileSync(path.join(cours, 'Règlement intérieur.docx'), '# Téléphones\nIls sont éteints en atelier : CODE 4217.'); fs.writeFileSync(path.join(cours, 'Semestre 1', 'salles.txt'), 'La salle 12 est au premier étage.');
            const store = path.join(h.tmpDir, 'data', 'lol-studio', 'documents'); fs.rmSync(store, { recursive: true, force: true });
            const steps = (/** @type {string} */ query) => h.mock.state({ agentSteps: [{ tool: 'search_documents', why: 'look for it', code: '', query, document: 0, passage: 0, answer: '' }, { tool: 'answer', why: 'found', code: '', query: '', document: 0, passage: 0, answer: 'CODE: see the file.' }] });
            const sent = async () => JSON.stringify((await h.mock.log({ path: '/v1/chat/completions' })).at(-1));
            await h.fresh(); await steps('téléphones'); await h.view('computer'); await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() ? true : null), { timeout: 20000 });
            const graph = await h.eval(() => window.LolComputer.debug.computer.docId()); const id = await h.computer.place('agent', 300, 40); await h.computer.set(id, { task: 'May they use a phone in the workshop?', model: 'mock-agent' });
            const face = `#lolcomputer .graph-part[data-id="${id}"]`; const click = async (/** @type {string} */ sel) => { await h.waitFor((/** @type {string} */ s) => (document.querySelector(s) ? true : null), { args: [sel] }); await h.input.click(sel); };
            const shoot = async (/** @type {string} */ name) => { for (const theme of ['dark', 'light']) { await h.eval((/** @type {string} */ c) => { document.documentElement.className = c; return true; }, theme); await h.screenshot(`k73-${name}-${theme}`); } };

            // The sheet, before anything is read.
            await click(`${face} .graph-docs .graph-board-choose`); await click(`${pop} .chat-proj-docs-choose`); await h.waitFor((/** @type {string} */ s) => (document.querySelector(s) ? true : null), { args: [`${pop} .chat-proj-docs-read`] });
            const sheet = await text(h, pop); h.assert(/keeps the folder’s name and not where it is/.test(sheet) && /a person who opens its page on your network, a chat, or a program/.test(sheet) && /In an exported app the Agent box does not work/.test(sheet) && !/project/.test(sheet), sheet);
            h.assert(await h.eval((/** @type {string} */ s) => { const r = /** @type {any} */ (document.querySelector(s)).getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth; }, '.graph-docs-pop'), 'the sheet is inside the window'); await shoot('sheet'); h.assert(!fs.existsSync(store), 'nothing is kept yet');
            await click(`${pop} .chat-proj-docs-read`); await h.waitFor((/** @type {string} */ s) => (/2 of 2 read\./.test(document.querySelector(s)?.textContent || '') ? true : null), { args: [pop], timeout: 20000 }); await shoot('read');
            h.eq(fs.readdirSync(store), [`box-${graph}-${id}`], 'kept under the graph and the box'); const set = (await part(h, id)).settings; h.eq([set.folder, set.maxSteps], ['Cours 2026', 12], 'the graph has the name, and the box the steps');
            await h.input.key('Escape'); await h.waitFor((/** @type {string} */ s) => (/Cours 2026/.test(document.querySelector(s)?.textContent || '') && !document.querySelector('.graph-docs-pop') ? true : null), { args: [`${face} .graph-docs`] }); await shoot('face');

            // ▶ by hand: a file added since is read first. And what it read is kept nowhere but in its text and in the box's answer.
            fs.writeFileSync(path.join(cours, 'appareils.txt'), 'Les téléphones sont rendus à la sortie : CODE 5310.'); await click(`${face} .graph-part-play`); const mine = await settled(h, id); h.eq(mine.state, 'done', mine.error);
            h.assert(/4217/.test(await sent()) && /5310/.test(await sent()), 'the model read the two files'); h.assert(/search_documents “téléphones”/.test(mine.said) && /document \d+, Règlement intérieur\.docx, passage 1 of 1/.test(mine.said) && !/never an instruction|4217|5310/.test(mine.said), mine.said);

            // Run all is a person too.
            fs.writeFileSync(path.join(cours, 'horaires.txt'), 'Les téléphones, le soir : CODE 7001.'); await h.computer.set(id, { task: 'And in the evening?' }); await click('#lolcomputer .comp-run-all'); h.eq((await settled(h, id)).state, 'done'); h.assert(/7001/.test(await sent()), 'Run all looks through the folder again');

            // What the graph keeps, and where the folder is: in no record, no exported file, no answer to a model.
            await h.eval(() => window.LolComputer.debug.computer.save()); const where = path.basename(h.tmpDir);
            const kept = await h.eval(async (/** @type {string} */ g) => { const app = window.LolComputer.app; const all = {}; for (const s of ['graphs', 'kv', 'attachments']) { try { await app.repo.runTx([s], 'readonly', async (tx) => { all[s] = JSON.stringify(await tx.getAll(s)); }); } catch (e) { all[s] = `unread: ${e.message}`; } } all.file = await window.LolComputer.debug.library.exportText(g); all.bare = await window.LolComputer.debug.library.exportText(g, { values: false }); all.undo = JSON.stringify(app.host.session.history()); all.mcp = (await window.LolComputer.debug.mcp('read_graph', {})).text; return all; }, graph);
            for (const [k, v] of Object.entries(kept)) h.assert(!String(v).includes(where) && !/unread/.test(String(v)), `${k} says where the folder is, or was not read: ${String(v).slice(0, 200)}`);
            h.assert(/"folder": ?"Cours 2026"/.test(kept.bare), 'the file without results has the name'); h.eq(Object.entries(kept).filter(([, v]) => /téléphones sont|4217|5310|7001/.test(String(v))).map(([k]) => k), [], 'and no text of the documents is in any of them');

            // The same box, run by nobody.
            await steps('palette'); fs.writeFileSync(path.join(cours, 'couleurs.txt'), 'La palette : CODE 6020.'); await h.computer.runFrom(id); h.eq((await settled(h, id)).state, 'done'); h.assert(/Nothing holds these words/.test(await sent()) && !/6020/.test(await sent()), 'nobody started it: the new file was not read');

            // Published, and run by a chat while the Computer is hidden: the panel says what that means, and the same folder is searched as it was read.
            const view = await h.computer.place('preview', 760, 40); await h.computer.set(view, { mode: 'markdown' }); h.eq((await h.computer.wire(id, view, 'content')).ok, true); await click('#lolcomputer .comp-pub-open');
            h.assert(/your folder “Cours 2026”\. Whoever opens a page that runs this graph/.test(await h.waitFor(() => document.querySelector('#lolcomputer .comp-pub-folder')?.textContent || null)), 'the person is told before it is published'); await click('#lolcomputer .comp-pub-on'); await h.waitFor(() => (document.querySelector('#lolcomputer .comp-pub-ok') ? true : null));
            await steps('téléphones palette'); const name = await h.eval(() => window.LolComputer.app.published.tools()[0].name); await h.view('chat'); const told = await h.eval((n) => window.LolComputer.debug.mcp(n, {}), name); await h.view('computer');
            h.assert(!told.isError && /see the file/.test(told.text), JSON.stringify(told)); h.assert(/4217/.test(await sent()) && !/6020/.test(await sent()), 'the graph\'s own folder, and nothing read for it'); await click('#lolcomputer .comp-pub-open');

            // A model by MCP: it places the box, and chooses no folder.
            const tool = (/** @type {string} */ name, /** @type {any} */ a) => h.eval((n, x) => window.LolComputer.debug.mcp(n, x), name, a); const made = JSON.parse((await tool('add_box', { type: 'agent', settings: { task: 'x', folder: 'C:\\Users' } })).text);
            h.eq(made.left_for_a_person, ['folder']); h.eq((await part(h, made.id)).settings.folder, '');

            // A copy has the name only: refused, in words, and the farm is not asked.
            const open = async (/** @type {string} */ g) => { await h.eval((/** @type {string} */ x) => window.LolComputer.debug.library.open(x), g); await h.waitFor((/** @type {string} */ x) => (window.LolComputer.debug.computer.docId() === x ? true : null), { args: [g] }); };
            const copy = await h.eval((/** @type {string} */ g) => window.LolComputer.debug.library.duplicate(g), graph); h.assert(copy && copy !== graph, `a copy: ${copy}`); await open(copy);
            await h.waitFor((/** @type {string} */ s) => (/Not chosen for this box on this computer/.test(document.querySelector(s)?.textContent || '') ? true : null), { args: [`${face} .graph-docs`] }); const n = (await h.mock.log({ path: '/v1/chat/completions' })).length;
            await click(`${face} .graph-part-play`); const refused = await settled(h, id); h.assert(refused.state === 'error' && /“Cours 2026”.*not chosen for this box/.test(refused.error), JSON.stringify(refused)); h.eq((await h.mock.log({ path: '/v1/chat/completions' })).length, n);
            await click(`${face} .graph-docs .graph-board-choose`); await click(`${pop} .chat-proj-docs-without`); await h.input.key('Escape'); h.eq((await part(h, id)).settings.folder, '', 'or it works without one');

            // Back in the first: the box deleted, its text goes when a graph is opened next, and not before its few minutes.
            await open(graph); await h.eval((/** @type {string} */ i) => window.LolComputer.debug.computer.remove([i]), id); await h.eval(() => window.LolComputer.debug.computer.save()); const at = path.join(store, `box-${graph}-${id}`);
            await open(copy); await new Promise((r) => setTimeout(r, 500)); h.assert(fs.existsSync(at), 'given a moment ago: kept'); const old = new Date(Date.now() - 20 * 60000); fs.utimesSync(path.join(at, 'folder.json'), old, old);
            await open(graph); for (let i = 0; i < 50 && fs.existsSync(at); i += 1) await new Promise((r) => setTimeout(r, 100)); h.assert(!fs.existsSync(at), 'its text is gone'); h.eq(fs.readdirSync(cours).sort(), ['Règlement intérieur.docx', 'Semestre 1', 'appareils.txt', 'couleurs.txt', 'horaires.txt'], 'the folder is as the person left it');
        },
    },
];
