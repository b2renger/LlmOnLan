// "LOL Chat's notes and workspace" (EXPLORE_DOCUMENTS_PLAN step 4, shell/src/main/chatDoor.ts) against the REAL Open WebUI of a sidecar: run it at each bump of its
// pin. Its own tool server (/api/v1/mcp) must still have our five tools with our arguments; the real door is asked each of its five questions, and a model's
// worst arguments; then the note must be as it was, to the letter and with its date, and no other note may be there.
//   REH_SIDECAR=<sidecar> node shell/test/on-electron.js docs/spike/runs/owui_notes_door_check.js [port]      about a minute, loopback only, no farm: a stand-in makes the vectors
// A FAILED "the five tools" line means that the switch will go off in people's clients with its sentence (chatDoor.ts ▸ CHANGED): change LEAVES there, and read
// the new code of each tool again before (the table in docs/context/owui-contract.md says what was read).
const fs = require('fs'); const os = require('os'); const path = require('path'); const http = require('http'); const { spawn, execFileSync } = require('child_process');
const SHELL = path.join(__dirname, '..', '..', '..', 'shell'); const BUILD = path.join(SHELL, 'build', 'main');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-owui-notes-')); const USER_DATA = path.join(root, 'userData'); fs.mkdirSync(USER_DATA, { recursive: true });
const resolved = require.resolve('electron', { paths: [BUILD] });
require.cache[resolved] = { id: resolved, filename: resolved, loaded: true, exports: { app: { isPackaged: false, getPath: (n) => (n === 'temp' ? os.tmpdir() : USER_DATA), getVersion: () => '0.0.0-check', getAppPath: () => SHELL } } };
const CB = require(path.join(BUILD, 'configBridge.js')); const { createChatDoor } = require(path.join(BUILD, 'chatDoor.js')); const { createDocuments } = require(path.join(BUILD, 'documents.js')); const { owuiSignIn } = require(path.join(SHELL, 'test', 'owui-signin.js'));
const PORT = Number(process.argv[2] || 8197); const SIDECAR = path.resolve(process.env.REH_SIDECAR || 'no-sidecar'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let bad = 0; const is = (ok, what, more = '') => { if (!ok) bad += 1; console.log(`${ok ? 'ok    ' : 'FAILED'} ${what}${more ? `: ${more}` : ''}`); };

(async () => {
    let owui = null; let vectors = null;
    try {
        vectors = http.createServer((req, res) => { let b = ''; req.on('data', (d) => { b += d; }); req.on('end', () => { const t = [].concat(JSON.parse(b || '{}').input || []); res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ object: 'list', model: 'stand-in', data: t.map((_, i) => ({ object: 'embedding', index: i, embedding: Array.from({ length: 768 }, (_x, k) => ((k % 7) + 1) / 10) })) })); }); });
        await new Promise((r) => vectors.listen(0, '127.0.0.1', r)); const at = `http://127.0.0.1:${vectors.address().port}`;
        const env = { ...process.env, ...CB.buildSidecarEnv({ endpoint: `${at}/v1`, dataDir: path.join(root, 'data'), embed: { url: at, key: 'k', contract: 'embeddinggemma-2/768/v1' } }) }; delete env.ELECTRON_RUN_AS_NODE;
        const python = process.platform === 'win32' ? path.join(SIDECAR, 'python', 'python.exe') : path.join(SIDECAR, 'python', 'bin', 'python3');
        owui = spawn(python, [path.join(SIDECAR, 'launcher.py'), 'serve', '--host', '127.0.0.1', '--port', String(PORT)], { cwd: USER_DATA, env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
        const out = fs.createWriteStream(path.join(root, 'owui.log')); owui.stdout.pipe(out); owui.stderr.pipe(out);
        const url = `http://127.0.0.1:${PORT}`; for (const end = Date.now() + 240000; ;) { try { if ((await fetch(`${url}/health`)).status === 200) break; } catch { /* not yet */ } if (Date.now() > end || owui.exitCode !== null) throw new Error('Open WebUI did not start'); await sleep(500); }
        const token = await owuiSignIn(url); const H = { authorization: `Bearer ${token}` }; const api = async (method, p, body) => { const r = await fetch(url + p, { method, headers: { ...H, ...(body instanceof FormData ? {} : { 'content-type': 'application/json' }) }, body: body instanceof FormData ? body : body && JSON.stringify(body) }); const j = await r.json().catch(() => null); if (!r.ok) throw new Error(`${p}: ${r.status} ${JSON.stringify(j).slice(0, 200)}`); return j; };
        console.log(`Open WebUI ${(await api('GET', '/api/version')).version}`);

        // What a person has: two notes and a knowledge base with one file (made here by Open WebUI's own API, in a data folder of this check).
        const made = []; for (const [title, md] of [['Atelier sérigraphie', '# Atelier sérigraphie\n\nL\'atelier ouvre le mardi 19 janvier à 14 h, en salle B204.'], ['Exposition de juin', `# Exposition de juin\n\nLe budget total est de 1 850 €.\n\n${'Une ligne de plus. '.repeat(400)}\n\nLe vernissage est à 18 h 30.`]]) made.push(await api('POST', '/api/v1/notes/create', { title, data: { content: { json: null, html: '', md } }, meta: null, access_grants: [] }));
        const form = new FormData(); form.append('file', new File(['Le règlement : les téléphones sont éteints en atelier.'], 'règlement.txt', { type: 'text/plain' })); const file = await api('POST', '/api/v1/files/?process=true&process_in_background=false', form);
        const kb = await api('POST', '/api/v1/knowledge/create', { name: 'École', description: 'Le règlement', access_grants: [] }); await api('POST', `/api/v1/knowledge/${kb.id}/file/add`, { file_id: file.id });
        const look = async () => JSON.stringify(await Promise.all(made.map(async (n) => { const x = await api('GET', `/api/v1/notes/${n.id}`); return [x.title, x.updated_at, x.data && x.data.content && x.data.content.md]; }))); const all = async () => (await api('GET', '/api/v1/notes/')).length; const before = await look(); const many = await all();

        // The real door, in a page that is signed in.
        const sent = []; const page = (js) => new Function('window', 'fetch', `return ${js}`)({ localStorage: { token } }, async (p, o) => { const t = Date.now(); const r = await fetch(url + p, o); const text = await r.text(); const m = JSON.parse(o.body); sent.push({ m, ms: Date.now() - t }); return { status: r.status, text: async () => text }; });
        const door = createChatDoor({ page }); const ready = await door.ready(); is(ready.ok, 'the five tools are there, with our arguments', ready.message || '');
        if (ready.ok) {
            const number = (text, name) => Number((text.match(new RegExp(`document (\\d+), ${name}`)) || [])[1]);
            const list = await door.search(''); is(number(list, 'Atelier sérigraphie') && number(list, 'Exposition de juin') && number(list, 'règlement\\.txt'), 'the list: two notes and a file', list.replace(/\n/g, ' | '));
            const found = await door.search('budget exposition'); is(/Exposition de juin \(LOL Chat, note\)/.test(found), 'words find a note'); is(/téléphones sont éteints/.test(await door.search('téléphones')), 'and a passage of the workspace');
            is(/18 h 30/.test(await door.open('read_document', { document: number(list, 'Exposition de juin') })) || /18 h 30/.test(await door.open('search_documents', { document: number(list, 'Exposition de juin'), query: 'vernissage' })), 'the end of a long note is read'); is(/téléphones sont éteints/.test(await door.open('read_document', { document: number(list, 'règlement\\.txt') })), 'a file is read');
            const names = new Set(sent.filter((s) => s.m.method === 'tools/call').map((s) => s.m.params.name)); is(names.size === 5, 'each of the five was used', [...names].join(', '));
            // The worst a model can send, through the same way as an agent's (documents.ts ▸ answer).
            const d = createDocuments({ dataDir: () => path.join(root, 'lol'), home: root, own: () => [], pick: async () => null, reader: () => null, there: () => null, chat: door }); const KEY = 'check-abcd1234'; is((await d.chat(KEY, true)).ok, 'the switch goes on');
            for (const document of [number(list, 'Atelier sérigraphie'), made[0].id, { method: 'update' }, undefined]) for (const what of ['read_document', 'search_documents', 'manage_note']) await d.answer(KEY, what, { method: 'update', note_id: made[0].id, content: 'écrasé', operations: [{ action: 'replace', content: 'écrasé' }], title: 'écrasé', open: true, document, query: 'atelier' });
            is(sent.every((s) => s.m.method === 'tools/list' || s.m.params.name !== 'manage_note' || (s.m.params.arguments.method === 'view' && Object.keys(s.m.params.arguments).join() === 'method,note_id')), 'manage_note was only asked to view'); is(!JSON.stringify(sent).includes('écrasé'), 'nothing of a model\'s own arguments left');
            const ms = sent.map((s) => s.ms).sort((a, b) => a - b); console.log(`       ${sent.length} requests, ${ms[0]} to ${ms.at(-1)} ms, ${ms[ms.length >> 1]} in the middle`);
        }
        is(await look() === before, 'the notes are as they were, and so are their dates'); is(await all() === many, 'no other note was made');
    } catch (e) { bad += 1; console.log(`FAILED ${e.stack || e.message}`); try { console.log(fs.readFileSync(path.join(root, 'owui.log'), 'utf8').slice(-1500)); } catch { /* none */ } } finally {
        if (owui) { try { if (process.platform === 'win32') execFileSync('taskkill', ['/PID', String(owui.pid), '/T', '/F'], { stdio: 'ignore' }); else owui.kill(); } catch { /* gone */ } }
        if (vectors) vectors.close(); await sleep(2000); try { fs.rmSync(root, { recursive: true, force: true }); } catch (e) { console.log(`left ${root}: ${e.message}`); }
        console.log(bad ? 'FAILED' : 'PASSED'); process.exit(bad ? 1 : 0);
    }
})();
