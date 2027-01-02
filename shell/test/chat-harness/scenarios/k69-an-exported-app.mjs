// @ts-check
// "Export as an app…" (docs/plans/EXPORT_PROJECT_PLAN.md step 1), whole: three published graphs, a page of LOL Vibe that runs them, the
// export by real clicks, the folder started with Node from where it was put, its page opened in a hidden window of its own, and the
// same answers outside as inside, from the same questions to the model. The list of files, the doors and the sentences are units
// (export-app.test.mjs).
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const COMPLETIONS = '/v1/chat/completions';
const MODEL = 'mock-vision-echo';   // says what it was given: a question that changed on the way is an answer that changed

/** One line, for the mock agent. `go` writes the page's body again, as some pages do between two screens, runs a graph and says all that came of it. */
const PAGE = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Booth</title><link rel="stylesheet" href="style.css"></head><body><h1>Booth</h1><canvas id="c" width="1800" height="900"></canvas><p id="out"></p><script type="module">'
    + 'import { run } from "/lol-computer.mjs";const c=document.getElementById("c"),g=c.getContext("2d");g.fillStyle="#ff2200";g.fillRect(0,0,1800,900);g.fillStyle="#ffffff";g.fillRect(400,200,300,300);'
    + 'window.go=async(m)=>{document.body.innerHTML=document.body.innerHTML;const steps=[];try{const out=await run(m.graph,{...(m.photo?{photo:c}:{}),...(m.text?{text:m.text}:{}),...(m.more||{})},{onStep:(s)=>{if(s.of)steps.push(s)}});document.getElementById("out").textContent=Object.values(out)[0].slice(0,300);return{steps,out}}catch(e){return{error:e.message}}};</script></body></html>';

const send = (/** @type {any} */ h, /** @type {string} */ text) => h.eval((/** @type {string} */ v) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: v }); return true; }, text);
const other = (/** @type {any} */ h, /** @type {string} */ op, /** @type {string} */ arg = '') => h.eval((/** @type {string} */ o, /** @type {string} */ a) => /** @type {any} */ (window).lolHarness.otherComputer(o, a), op, arg);
const go = (/** @type {any} */ h, /** @type {any} */ m) => other(h, 'eval', `window.go(${JSON.stringify(m)})`);
/** What came out, without the pictures' letters. */
const said = (/** @type {any} */ x) => JSON.stringify(x).replace(/base64,[^"]+/g, 'base64,…');
const box = '#lolchat .chat-proj-export';

async function publish(/** @type {any} */ h, /** @type {string} */ name) {
    if (!await h.eval(() => !!document.querySelector('#lolcomputer .comp-pub-on'))) await h.click('#lolcomputer .comp-pub-open');
    await h.waitFor(() => (document.querySelector('#lolcomputer .comp-pub-on') ? true : null));
    await h.eval((/** @type {string} */ v) => { const el = /** @type {any} */ (document.querySelector('#lolcomputer .comp-pub .comp-pub-field input')); el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); }, name);
    await h.click('#lolcomputer .comp-pub-on');
    await h.waitFor(() => (document.querySelector('#lolcomputer .comp-pub-ok') ? true : null));
    await h.computer.save();
}

export default [
    {
        name: 'k69-an-exported-app-answers-outside-as-inside',
        needsMock: true,
        timeoutMs: 240000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh(); await h.view('computer');
            await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() && window.LolComputer.app.published ? true : null), { timeout: 20000 });
            /** Boxes one after the other, then their arrows: [type, settings], and [from, to, port] by their place in the list. */
            const graph = async (/** @type {[string, any][]} */ boxes, /** @type {[number, number, string][]} */ wires) => {
                const ids = []; for (const [i, [type, set]] of boxes.entries()) { const id = await h.computer.place(type, 40 + 320 * (i % 4), 40 + 340 * Math.floor(i / 4)); await h.computer.set(id, set); ids.push(id); }
                for (const [a, b, port] of wires) h.eq((await h.computer.wire(ids[a], ids[b], port)).ok, true, `${boxes[a][0]} → ${boxes[b][0]}`);
            };
            const another = async (/** @type {string} */ title) => {
                const was = await h.eval(() => window.LolComputer.debug.computer.docId()); await h.eval((/** @type {string} */ name) => window.LolComputer.debug.library.create(name), title);
                await h.waitFor((/** @type {string} */ id) => { const now = window.LolComputer.debug.computer.docId(); return now && now !== id ? true : null; }, { timeout: 10000, args: [was] });
            };
            // "Sort": every box that works outside and is in neither of the two others. The voice left at home is in the third.
            await graph([['note', { text: 'PRIVATE: my list' }], ['split', { mode: 'lines' }], ['filter', { mode: 'contains', text: 'pl' }], ['collect', { mode: 'bullets' }], ['condition', { branch: 'yes', mode: 'text' }], ['toggle', { on: true }], ['timer', { seconds: 0.2, repeats: 1 }], ['render', { mode: 'markdown', width: 320, height: 240 }],
                ['repeat', { times: 3, template: '' }], ['collect', { mode: 'bullets' }]],
            [[0, 1, 'text'], [1, 2, 'items'], [2, 3, 'items'], [3, 4, 'in'], [4, 5, 'in'], [5, 6, 'in'], [6, 7, 'in'], [0, 8, 'value'], [8, 9, 'items']]);
            await publish(h, 'Sort'); await another('Words');
            // "Words": a text, an Instruction, a Code box and the page it draws. "Look at it": a picture, an Instruction, a picture out, and a voice at its end.
            await graph([['note', { text: 'PRIVATE: what I tried it with' }], ['ask', { instruction: 'Say it again.', model: MODEL }], ['code', { code: 'return `<h1>${String(inputs.in[0]).length}</h1><div style="width:60%;height:60px;background:#2255cc"></div>`;' }], ['preview', { mode: 'html' }]],
                [[0, 1, 'in'], [1, 2, 'in'], [2, 3, 'content']]);
            await publish(h, 'Words'); await another('Look at it');
            // A picture of their own in the second Image box, which the page does not fill: it goes with the graph, and the export says so.
            await graph([['image', {}], ['ask', { instruction: 'What is it?', model: MODEL }], ['image', { dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', name: 'my class.png', w: 1, h: 1 }], ['speak', {}]], [[0, 1, 'in'], [0, 2, 'file'], [1, 3, 'in']]);
            await publish(h, 'Look at it');
            // The answer is the Instruction's, and the voice, its end, is not ticked; "photo" is the name the page gives.
            await h.eval(() => {
                const change = (/** @type {any} */ el, /** @type {any} */ set) => { Object.assign(el, set); el.dispatchEvent(new Event('change', { bubbles: true })); };
                const rows = () => [...document.querySelectorAll('#lolcomputer .comp-pub-doors')].map((d) => [...d.querySelectorAll('.comp-pub-row')]);
                change(rows()[0][0].querySelector('.comp-pub-name'), { value: 'photo' });
                const tick = (/** @type {RegExp} */ re, /** @type {boolean} */ on) => { const r = rows()[1].find((x) => re.test(x.textContent || '')); const c = /** @type {any} */ (r).querySelector('input[type=checkbox]'); if (c.checked !== on) { c.checked = on; c.dispatchEvent(new Event('change', { bubbles: true })); } };
                tick(/What is it/, true);
            });
            await h.waitFor(() => { const c = document.querySelector('#lolcomputer .comp-pub-code'); return c && /photo \}/.test(c.textContent || '') ? true : null; });
            await h.computer.save();

            // The project: a page, its style, and three files that are nobody else's business.
            await h.view('chat'); await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => { /** @type {any} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'Booth'; /** @type {any} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit(); });
            const { projectId: id, serveUrl } = await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? s : null; }, { timeout: 15000 });
            const dir = path.join(h.tmpDir, 'projects', id);
            await send(h, `write index.html: ${PAGE}`);
            await h.waitFor(() => (!window.LolChat.app.controller.isStreaming() && document.querySelector('#lolchat .chat-msg.assistant') ? true : null), { timeout: 30000 });
            fs.writeFileSync(path.join(dir, 'style.css'), 'body { font: 16px system-ui; margin: 2rem } canvas { width: 24rem } * { box-sizing: border-box } body > * { max-width: 20rem } div { padding: 20px } iframe { max-width: 100%; border: 4px solid }');   // a page's own rules, which must not reach the closed frame outside
            fs.writeFileSync(path.join(dir, 'passwords.txt'), 'PRIVATE'); fs.writeFileSync(path.join(dir, 'speech.txt'), 'for the opening'); fs.mkdirSync(path.join(dir, 'refs'), { recursive: true }); fs.writeFileSync(path.join(dir, 'refs', 'note.md'), 'PRIVATE');

            // Inside, as "Open in browser" shows it: a person says yes once to each graph.
            const ASKS = [{ graph: 'words', text: 'bonjour' }, { graph: 'sort', text: 'yes, a plum\nno pear\nan apple' }, { graph: 'look_at_it', photo: true }, { graph: 'words' }, { graph: 'look_at_it', photo: true, more: { mood: 'sad' } }];
            const all = async () => { await h.mock.reset(); const out = []; for (const m of ASKS) out.push(await go(h, m)); return { out, bodies: (await h.mock.log({ path: COMPLETIONS })).map((/** @type {any} */ r) => ({ ...r.body, seed: 0 })) }; };
            await other(h, 'open', serveUrl);
            /** @type {any} */ let over = null; const answer = all().then((x) => { over = x; return x; });
            for (let i = 0; i < 3; i += 1) { await h.waitFor(() => (document.querySelector('dialog.chat-dialog[open] .chat-dialog-ok') ? true : null), { timeout: 20000 }).catch((/** @type {any} */ e) => { throw new Error(over ? `no question: ${said(over.out)}` : e.message); }); await h.input.click('dialog.chat-dialog[open] .chat-dialog-ok'); await h.waitFor(() => (document.querySelector('dialog.chat-dialog[open]') ? null : true)); }
            const inside = await answer;
            h.assert(inside.out.slice(0, 3).every((/** @type {any} */ x) => !x.error), said(inside.out.slice(0, 3).map((/** @type {any} */ x) => x.error || x.out))); h.note(`Sort gives ${said(inside.out[1].out)}`); h.eq(inside.bodies.length, 2, 'two questions to the model');

            // The button, and what it says before anything is written.
            await h.input.click('#lolchat .chat-proj-more'); await h.input.click('#lolchat .chat-proj-export-btn');
            await h.waitFor((/** @type {string} */ b) => (document.querySelector(`${b} .chat-proj-export-write`) ? true : null), { args: [box] });
            const told = await h.eval((/** @type {string} */ b) => ({ not: [...document.querySelectorAll(`${b} .chat-proj-export-not li`)].map((x) => x.textContent), go: [...document.querySelectorAll(`${b} .chat-proj-export-files`)].map((d) => [...d.querySelectorAll('.chat-proj-skill-name')].map((x) => x.textContent)), graphs: document.querySelector(`${b} .chat-proj-export-graphs`).textContent, own: [...document.querySelectorAll(`${b} .chat-proj-export-own li`)].map((x) => x.textContent) }), box);
            h.eq(told.go, [['index.html', 'style.css'], ['passwords.txt', 'speech.txt']], 'the files that go, and those that stay');
            h.assert(told.not.length === 1 && /Look at it/.test(told.not[0]) && /stays here/.test(told.not[0]), JSON.stringify(told.not)); h.assert(/“Words”/.test(told.graphs) && /“Look at it”/.test(told.graphs), told.graphs);
            h.eq(told.own, ['“Image: my class.png”, in the graph “Look at it”'], 'what of theirs goes is named; the texts that the page gives are not');
            h.assert(!fs.existsSync(path.join(h.tmpDir, 'exported')), 'nothing is written yet');
            await h.eval((/** @type {string} */ b) => { /** @type {any} */ (document.querySelectorAll(`${b} .chat-proj-export-files`)[1]).open = true; return true; }, box);
            for (const theme of ['dark', 'light']) { await h.eval((/** @type {string} */ name) => { document.documentElement.className = name; return true; }, theme); await h.screenshot(`k69-export-${theme}`); }

            // The farm, its address as the app knows it; a file ticked; the folder (the system's window is a stand-in).
            await h.input.click(`${box} .chat-proj-export-tick[value="speech.txt"]`); await h.input.click(`${box} input[value="farm"]`);
            h.assert(await h.eval((/** @type {string} */ b) => /** @type {any} */ (document.querySelector(`${b} .chat-proj-export-address`)).value === window.LolChat.app.farm.get().baseUrl, box), 'the address of the farm is there');
            await h.eval((/** @type {string} */ b, /** @type {string} */ m) => { /** @type {any} */ (document.querySelector(`${b} .chat-proj-export-model`)).value = m; return true; }, box, MODEL);
            await h.input.click(`${box} .chat-proj-export-write`);
            const done = await h.waitFor((/** @type {string} */ b) => { const s = document.querySelector(`${b} .chat-proj-export-status`)?.textContent || ''; return /^Done|could not|changed/.test(s) ? s : null; }, { timeout: 20000, args: [box] });
            h.assert(/“booth”/.test(done), done);
            const app = path.join(h.tmpDir, 'exported', 'booth');
            h.eq(fs.readdirSync(path.join(app, 'page')).sort(), ['index.html', 'speech.txt', 'style.css'], 'the list, and nothing else');
            for (const f of /** @type {string[]} */ (fs.readdirSync(app, { recursive: true }))) { const at = path.join(app, f); if (fs.statSync(at).isFile()) h.assert(!fs.readFileSync(at).includes('PRIVATE'), `${f} holds something of the person's`); }

            // Outside: Node, the folder, and a window that knows nothing of LlmOnLan.
            const child = spawn(process.execPath, ['server.mjs', '--no-open'], { cwd: app, windowsHide: true }); let words = ''; child.stdout.on('data', (d) => { words += d; }); child.stderr.on('data', (d) => { words += d; });
            try {
                let url = ''; for (let i = 0; i < 100 && !url; i += 1) { await new Promise((ok) => setTimeout(ok, 100)); url = (/is open at (\S+)/.exec(words) || [])[1] || ''; } h.assert(!!url, words);
                await h.eval(() => { window.LolChat.debug.project && window.LolChat.app.work.close && window.LolChat.app.work.close(); return true; });
                await other(h, 'open', url); const outside = await all();
                h.eq(outside.out.slice(0, 2), inside.out.slice(0, 2), 'the same answers, pictures and steps'); h.eq(outside.out[2].out, inside.out[2].out, 'the same answer and the same picture'); h.eq([inside.out[2].steps.length, outside.out[2].steps.length], [8, 6], 'the voice stayed at home: two steps less'); h.eq(outside.bodies, inside.bodies, 'from the same questions'); h.eq(outside.out[3], inside.out[3], 'the same sentence for a missing text');
                h.assert(/does not take: mood/.test(outside.out[4].error) && !/Publish/.test(outside.out[4].error), outside.out[4].error);
                h.assert(/^data:image\/png/.test(Object.values(outside.out[0].out).find((x) => String(x).startsWith('data:'))), 'the drawing of a Preview box came out');
                const loaded = await other(h, 'eval', 'performance.getEntriesByType("resource").map((e) => [new URL(e.name).origin === location.origin, e.responseStatus, e.name])'); h.assert(loaded.length > 100 && loaded.every((/** @type {any} */ x) => x[0] && x[1] < 400), JSON.stringify(loaded.filter((/** @type {any} */ x) => !x[0] || x[1] >= 400)));
                h.note(`${loaded.length} files asked, all from the app itself; the window says: ${words.trim().replace(/\s+/g, ' ')}`);
                await other(h, 'close');
            } finally { child.kill(); }
        },
    },
];
