// @ts-check
// "Documents…" (docs/plans/EXPLORE_DOCUMENTS_PLAN.md step 1) by real clicks: the sheet before anything is read, the reading and its Stop, the list of the files,
// what a search gives from it, Forget. The system's window and the farm's reader are stand-ins (main.cjs); the walls are units (documents.test.mjs), and so
// is the agent that asks, on its real runtime (studio.test.mjs).
import fs from 'node:fs';
import path from 'node:path';

const box = '#lolchat .chat-proj-docs';
const words = (/** @type {any} */ h) => h.eval((/** @type {string} */ b) => document.querySelector(b)?.textContent || '', box);

export default [
    {
        name: 'k72-a-folder-of-documents-by-real-clicks',
        timeoutMs: 90000,
        async run(/** @type {any} */ h) {
            const cours = path.join(h.tmpDir, 'home', 'Cours 2026'); fs.rmSync(cours, { recursive: true, force: true }); fs.mkdirSync(path.join(cours, 'Semestre 1'), { recursive: true });
            for (const [name, text] of Object.entries({ 'Règlement intérieur.docx': '# Téléphones\nIls sont éteints en atelier : CODE 4217.', 'Semestre 1/salles.txt': 'La salle 12 est au premier étage.', 'programme.pdf': 'Douze heures de dessin.', 'ancien.doc': 'x', 'photo.jpg': 'x' })) fs.writeFileSync(path.join(cours, name), text);
            await h.fresh(); await h.view('chat'); await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => { /** @type {any} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'Accueil'; /** @type {any} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit(); });
            const id = await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? s.projectId : null; }, { timeout: 15000 });
            const store = path.join(h.tmpDir, 'data', 'lol-studio', 'documents', id);
            const open = async () => { await h.input.click('#lolchat .chat-proj-more'); await h.input.click('#lolchat .chat-proj-docs-btn'); };
            const click = async (/** @type {string} */ cls) => { await h.waitFor((/** @type {string} */ s) => (document.querySelector(s) ? true : null), { args: [`${box} .${cls}`] }); await h.input.click(`${box} .${cls}`); };
            const shoot = async (/** @type {string} */ name) => { for (const theme of ['dark', 'light']) { await h.eval((/** @type {string} */ c) => { document.documentElement.className = c; return true; }, theme); await h.screenshot(`k72-${name}-${theme}`); } };

            await open(); await click('chat-proj-docs-choose');
            await h.waitFor((/** @type {string} */ b) => (document.querySelector(`${b} .chat-proj-docs-read`) ? true : null), { args: [box] }).catch(async (/** @type {any} */ e) => { throw new Error(`${e.message}: ${await words(h)}`); });
            const sheet = await words(h); h.assert(/^Cours 2026: 5 files\.2 are Word, PowerPoint, Excel or PDF files \(1 KB\): the farm turns them into text and keeps nothing\./.test(sheet) && /One is a text or a web page, read here\./.test(sheet) && /2 are of a kind that is not read\./.test(sheet), sheet);
            h.assert(!fs.existsSync(store), 'nothing is kept before "Read them"'); await shoot('sheet');
            await click('chat-proj-docs-cancel'); await h.waitFor((/** @type {string} */ b) => (document.querySelector(`${b} .chat-proj-docs-choose`) ? true : null), { args: [box] }); h.assert(!fs.existsSync(store), 'Cancel keeps nothing');

            await click('chat-proj-docs-choose'); await click('chat-proj-docs-read'); await click('chat-proj-docs-stop');
            await h.waitFor((/** @type {string} */ b) => (/You stopped the reading/.test(document.querySelector(b)?.textContent || '') ? true : null), { args: [box] });
            await click('chat-proj-docs-rest'); await h.waitFor((/** @type {string} */ b) => (/3 of 3 read\./.test(document.querySelector(b)?.textContent || '') && !document.querySelector(`${b} .chat-proj-docs-stop`) ? true : null), { args: [box], timeout: 20000 });
            await h.eval((/** @type {string} */ b) => { /** @type {any} */ (document.querySelector(`${b} details`)).open = true; return true; }, box); await shoot('read');
            h.assert(/Semestre 1\/salles\.txtread/.test(await words(h)) && /2 files are of a kind that is not read: ancien\.doc, photo\.jpg/.test(await words(h)), await words(h));
            const found = await h.eval((/** @type {string} */ i) => /** @type {any} */ (window).lol.studio.documents('state', i), id); h.assert(!JSON.stringify(found).includes(path.basename(h.tmpDir)), 'the page learns no place');

            await click('chat-proj-docs-forget'); await h.waitFor((/** @type {string} */ b) => (/Forgotten\./.test(document.querySelector(b)?.textContent || '') ? true : null), { args: [box] });
            h.assert(!fs.existsSync(store), 'its text is gone'); h.eq(fs.readdirSync(cours).sort(), ['Règlement intérieur.docx', 'Semestre 1', 'ancien.doc', 'photo.jpg', 'programme.pdf'], 'the folder is as it was');
        },
    },
];
