// @ts-check
// A page of LOL Vibe runs a published graph (COMPUTER_BACKEND_PLAN step 3), whole: the project's own Preview server
// (build/main/studio.js + pageGraphs.js), the page's library (assets/agent-page/lol-computer.mjs) in the real Preview frame,
// the question to the person, the Computer hidden, the run. The rules are unit-tested (computer-publish, studio).
//   1. A page that asks as it loads: the person is asked once (the hidden page check asks nothing), No is an answer, and the
//      page can't put the question back on the screen at once.
//   2. Yes to another graph: a picture goes in, a text and a picture come out, with the steps; the next time nothing is asked.
//   3. The page's Stop; two at once; another site.
//   4. In the Computer: what a page runs, with its Stop; armed outputs; the yes, shown and taken back. The camera is LlmOnLan's
//      own window.

import * as http from 'node:http';

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const COMPLETIONS = '/v1/chat/completions';
const DIALOG = 'dialog.chat-dialog[open]';

const send = (/** @type {any} */ h, /** @type {string} */ text) => h.eval((v) => {
    const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input'));
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
    if (setter && setter.set) setter.set.call(input, v); else input.value = v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    /** @type {HTMLFormElement} */ (document.getElementById('chat-form')).requestSubmit();
    return true;
}, text);

/** One line: the mock agent writes what follows "write index.html: ". It runs "redis" as it loads, then does what it is told. */
const PAGE = '<!doctype html><html lang="fr"><head><meta charset="utf-8"></head><body><canvas id="c" width="2000" height="1000"></canvas><script type="module">'
    + 'import { run, takePicture } from "/lol-computer.mjs";const c=document.getElementById("c"),g=c.getContext("2d");g.fillStyle="#ff2200";g.fillRect(0,0,2000,1000);'
    + 'const noisy=()=>{const n=document.createElement("canvas");n.width=3000;n.height=2000;const q=n.getContext("2d"),d=q.createImageData(3000,2000);for(let i=0;i<d.data.length;i++)d.data[i]=i%4===3?255:Math.random()*256;q.putImageData(d,0,0);return n.toDataURL("image/png")};'
    + 'let ctl=null;const go=async(m)=>{const steps=[],mine=new AbortController();ctl=mine;const o={signal:mine.signal,onStep:(s)=>steps.push(s)};'
    + 'try{const out=m.camera?await takePicture(o):await run(m.graph,{...(m.photo?{photo:m.photo==="url"?noisy():c}:{}),...(m.text?{text:m.text}:{})},o);parent.postMessage({k46:{id:m.id,steps,out}},"*")}'
    + 'catch(e){parent.postMessage({k46:{id:m.id,steps,error:e.message,name:e.name}},"*")}};'
    + 'addEventListener("message",(e)=>{if(e.data&&e.data.go)go(e.data.go);if(e.data&&e.data.stop)ctl.abort()});go({id:"load",graph:"redis",text:"bonjour"});</script></body></html>';

const tell = (/** @type {any} */ h, /** @type {any} */ msg) => h.eval((m) => {
    /** @type {any} */ (document.querySelector('#lolchat .chat-proj-frame')).contentWindow.postMessage(m, '*');
}, msg);
const answer = (/** @type {any} */ h, /** @type {string} */ id, timeout = 10000) => h.waitFor((k) => /** @type {any} */ (window).__k46.find((/** @type {any} */ x) => x.id === k), { timeout, args: [id] }).catch(async (/** @type {any} */ e) => { throw new Error(`no answer for "${id}" (${JSON.stringify(await status(h))}; ${JSON.stringify(await h.eval(() => /** @type {any} */ (window).__k46.map((/** @type {any} */ x) => [x.id, x.error || typeof x.out])))}): ${e.message}`); });
const dialog = (/** @type {any} */ h) => h.waitFor((sel) => { const d = document.querySelectorAll(sel); return d.length ? { n: d.length, text: d[0].textContent } : null; }, { timeout: 10000, args: [DIALOG] });
const noDialog = (/** @type {any} */ h) => h.eval((sel) => document.querySelectorAll(sel).length, DIALOG);
const status = (/** @type {any} */ h) => h.eval(() => ({ running: window.LolComputer.app.published.running(), executing: window.LolComputer.app.published.executing() }));

/** A red PNG of one pixel. */
const RED = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC';
/** The same request from a page opened in the browser: every line it got. @returns {Promise<string>} */
const fromBrowser = (/** @type {string} */ site, /** @type {any} */ body, origin = site.replace(/\/$/, '')) => new Promise((ok, bad) => {
    const r = http.request(`${site}lol-computer/run`, { method: 'POST', headers: { origin, 'content-type': 'application/json' } }, (res) => {
        let all = '';
        res.setEncoding('utf8').on('data', (d) => { all += d; }).on('end', () => ok(all));
    });
    r.on('error', bad);
    r.end(JSON.stringify(body));
});

/** Publish the open graph from the panel, under a name. */
async function publish(/** @type {any} */ h, /** @type {string} */ name) {
    if (!await h.eval(() => !!document.querySelector('#lolcomputer .comp-pub-on'))) await h.click('#lolcomputer .comp-pub-open');
    await h.waitFor(() => (document.querySelector('#lolcomputer .comp-pub-on') ? true : null));
    await h.eval((v) => {
        const el = /** @type {any} */ (document.querySelector('#lolcomputer .comp-pub .comp-pub-field input'));
        el.value = v;
        el.dispatchEvent(new Event('change', { bubbles: true }));
    }, name);
    await h.click('#lolcomputer .comp-pub-on');
    await h.waitFor(() => (document.querySelector('#lolcomputer .comp-pub-ok') ? true : null));
}

export default [
    {
        name: 'k46-a-page-runs-a-graph-once-the-person-said-yes',
        needsMock: true,
        timeoutMs: 180000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.view('computer');
            await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() && window.LolComputer.app.published ? true : null), { timeout: 20000 });
            // Two graphs: "Redis" (a text in, a text out), "Vois la photo" (a picture in, a text and a picture out).
            const note = await h.computer.place('note', 40, 40);
            const again = await h.computer.place('ask', 360, 40);
            await h.computer.set(note, { text: 'le mien' });
            await h.computer.set(again, { instruction: 'Say it again.', model: 'mock-item' });
            await h.computer.wire(note, again, 'in');
            await publish(h, 'Redis');
            await h.computer.save();
            const redis = await h.eval(() => window.LolComputer.debug.computer.docId());
            await h.eval(() => window.LolComputer.debug.library.create('Vois la photo'));
            await h.waitFor((id) => { const now = window.LolComputer.debug.computer.docId(); return now && now !== id ? true : null; }, { timeout: 10000, args: [redis] });
            const ask = await h.computer.place('ask', 400, 40);
            const copy = await h.computer.place('image', 400, 340);
            const photo = await h.computer.place('image', 40, 40);
            await h.computer.set(ask, { instruction: 'What is it?', model: 'mock-vision-echo' });
            h.eq((await h.computer.wire(photo, ask, 'in')).ok, true, 'the picture feeds the instruction');
            h.eq((await h.computer.wire(photo, copy, 'file')).ok, true, 'and the other picture box');
            await publish(h, 'Vois la photo');
            // "photo", the name the page gives; then what the panel says of it.
            await h.eval(() => {
                const el = /** @type {any} */ (document.querySelector('#lolcomputer .comp-pub-doors .comp-pub-name:not([hidden])'));
                el.value = 'photo';
                el.dispatchEvent(new Event('change', { bubbles: true }));
            });
            const said = await h.waitFor(() => { const c = document.querySelector('#lolcomputer .comp-pub-code'); return c && /photo \}/.test(c.textContent || '') ? { code: c.textContent, ok: document.querySelector('#lolcomputer .comp-pub-ok').textContent } : null; });
            h.eq(said.code, "run('vois_la_photo', { photo })", 'the line a page needs');
            h.assert(/only a page can use it/.test(said.ok), said.ok);
            h.eq(await h.eval(() => window.LolComputer.app.published.has('graph_vois_la_photo')), false, 'a chat has no such tool: it cannot give a picture');
            await h.computer.save();

            // The project and its page, in LOL Vibe: the Computer is hidden from here on.
            await h.view('chat');
            await h.eval(() => {
                /** @type {any} */ (window).__k46 = [];
                addEventListener('message', (e) => { if (e.data && e.data.k46) /** @type {any} */ (window).__k46.push(e.data.k46); });
                window.LolChat.app.work.open('project');
            });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'affiche';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? true : null; }, { timeout: 15000 });
            await h.mock.reset();
            await send(h, `write index.html: ${PAGE}`);

            // 1. It asks as it loads.
            const first = await dialog(h);
            h.assert(/Let this page run a graph\?/.test(first.text) && /“affiche”/.test(first.text) && /“Redis”/.test(first.text) && /text \(a text\)/.test(first.text), first.text);
            await h.screenshot('k46-question');
            h.eq(await h.eval(() => document.activeElement.className), 'btn-ghost chat-dialog-cancel', 'Enter, meant for the chat, is not a yes');
            // The page check runs the page too, hidden: it says what it left out, finds no error, and asks nothing.
            const row = await h.waitFor(() => {
                const r = document.querySelector('#lolchat .chat-msg.assistant');
                const n = r && r.querySelector('.chat-msg-note');
                const fix = /** @type {HTMLElement|null} */ (r && r.querySelector("[data-action='page-fix']"));
                return n && !n.classList.contains('hidden') && n.textContent && !/Checking the page/.test(r.textContent || '') ? { note: n.textContent, fix: !!fix && getComputedStyle(fix).display !== 'none' } : null;
            }, { timeout: 30000 });
            h.assert(/the Computer/.test(row.note) && !row.fix, `the check says the Computer was left out, and offers nothing to fix: ${JSON.stringify(row)}`);
            h.eq(await noDialog(h), 1, 'one question, the visible page\'s');
            await h.input.click(`${DIALOG} .chat-dialog-cancel`);
            const no = await answer(h, 'load');
            h.assert(/You did not let this page run “Redis”/.test(no.error || ''), JSON.stringify(no));
            await tell(h, { go: { id: 'again', graph: 'redis', text: 'encore' } });
            h.assert(/You did not let this page/.test((await answer(h, 'again')).error || ''), 'asked again at once, the page gets the same answer');
            h.eq(await noDialog(h), 0, 'and the person is left alone');
            h.eq((await h.mock.log({ path: COMPLETIONS })).length, 0, 'nothing reached the farm');

            // 2. A picture in, a text and a picture out.
            await tell(h, { go: { id: 'photo', graph: 'vois_la_photo', photo: true } });
            h.assert(/photo \(a picture\)/.test((await dialog(h)).text), 'the question says a picture goes in');
            await h.input.click(`${DIALOG} .chat-dialog-ok`);
            const got = await answer(h, 'photo');
            h.assert(got.out && /images: 1/.test(got.out.answer) && /image\/jpeg/.test(got.out.answer), `the model saw one JPEG: ${JSON.stringify(got).slice(0, 300)}`);
            const size = await h.eval(async (url) => { const i = new Image(); i.src = url; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, got.out.answer_2);
            h.eq(size, [1536, 768], 'the picture comes back, made small on its way in');
            h.assert(got.steps.length >= 3 && got.steps.some((/** @type {any} */ s) => s.of === 3 && /What is it/.test(s.text)), `the steps name the box that runs: ${JSON.stringify(got.steps)}`);
            await tell(h, { go: { id: 'photo2', graph: 'vois_la_photo', photo: true } });
            h.assert((await answer(h, 'photo2')).out, 'the second time it just runs');
            await tell(h, { go: { id: 'url', graph: 'vois_la_photo', photo: 'url' } });   // a photo read with FileReader: 24 MB as it is
            const url = await answer(h, 'url', 30000);
            h.assert(url.out && /images: 1/.test(url.out.answer), `a data URL is made small as a File is: ${JSON.stringify(url).slice(0, 200)}`);
            h.eq(await noDialog(h), 0);
            await tell(h, { go: { id: 'none', graph: 'nothing', text: 'x' } });
            h.assert(/No graph named “nothing” is published/.test((await answer(h, 'none')).error || ''), 'an unknown name says what to do');
            await tell(h, { go: { id: 'empty', graph: 'vois_la_photo', text: 'x' } });
            h.assert(/needs: photo \(a picture\)/.test((await answer(h, 'empty')).error || ''), 'an input left out is named');
            await tell(h, { go: { id: 'extra', graph: 'vois_la_photo', photo: true, text: 'x' } });
            h.assert(/does not take: text\..*What goes in/.test((await answer(h, 'extra')).error || ''), 'an input the graph has no place for is refused, not dropped');

            // 3. The page's Stop; two at once.
            await h.mock.state({ askDelayMs: 4000 });
            await tell(h, { go: { id: 'stopped', graph: 'vois_la_photo', photo: true } });
            await h.waitFor(() => (window.LolComputer.app.published.executing() ? true : null), { timeout: 10000 });
            await tell(h, { stop: 1 });
            h.eq((await answer(h, 'stopped')).name, 'AbortError', 'the page knows it stopped it');
            await h.waitFor(() => (window.LolComputer.app.published.running() ? null : true), { timeout: 2000 });

            // "Open in browser": the page stays up while the person is in the Computer. In the Preview it would not: leaving
            // LOL Vibe takes the frame away (ui/project-panel.mjs, "hidden means idle"), and with it the run.
            const site = (await h.eval(() => window.LolChat.debug.project.state().serveUrl));
            const inBrowser = fromBrowser(site, { graph: 'vois_la_photo', inputs: { photo: RED } });
            await h.waitFor(() => (window.LolComputer.app.published.executing() ? true : null), { timeout: 10000 });
            await tell(h, { go: { id: 'b', graph: 'vois_la_photo', photo: true } });
            h.assert(/one thing at a time/.test((await answer(h, 'b')).error || ''), 'the second is refused, the first goes on');
            h.eq(await status(h), { running: true, executing: true });
            // Any other site open beside it is refused before the Computer hears of it.
            h.assert(/Only the project's own page can ask/.test(await fromBrowser(site, { graph: 'redis' }, 'http://example.com')), 'another site');

            // 4. In the Computer: what runs, with its Stop; armed outputs; the yes, shown and taken back.
            await h.view('computer');
            h.assert(/A page is running “Vois la photo”/.test(await h.eval(() => (document.querySelector('#lolcomputer .comp-published').hidden ? '' : document.querySelector('#lolcomputer .comp-published').textContent))), 'the Computer says what runs');
            await h.input.click('#lolcomputer .comp-published button');
            h.assert(/\{"error":"It was stopped in the Computer\."\}/.test(await inBrowser), await inBrowser);
            await h.mock.state({ askDelayMs: 0 });
            await h.eval(() => window.lol.io.arm(true));
            const armed = await fromBrowser(site, { graph: 'vois_la_photo', inputs: { photo: RED } });
            await h.eval(() => window.lol.io.arm(false));
            h.assert(/outputs are armed/.test(armed), armed);
            h.assert(/"answer":"images: 1/.test(await fromBrowser(site, { graph: 'vois_la_photo', inputs: { photo: RED } })), 'disarmed, it runs, with the Computer in front');

            const listed = await h.waitFor(() => { const r = document.querySelector('#lolcomputer .comp-pub-page'); return r ? r.textContent : null; }, { timeout: 5000 });
            h.assert(/The page of “affiche” may run it\..*Take back/.test(listed), listed);
            await h.screenshot('k46-panel');
            await h.input.click('#lolcomputer .comp-pub-page button');
            await h.waitFor(() => (document.querySelector('#lolcomputer .comp-pub-page') ? null : true));
            await h.eval((id) => { window.LolComputer.app.published.forget(id); /** @type {any} */ (window).__k46 = []; }, redis);   // as deleting the graph does
            await h.view('chat');
            h.assert(/No graph named “redis”/.test((await answer(h, 'load')).error || ''), 'back in LOL Vibe, the page is loaded again');
            await tell(h, { go: { id: 'back', graph: 'vois_la_photo', photo: true } });
            await dialog(h);
            await tell(h, { stop: 1 });
            h.eq((await answer(h, 'back')).name, 'AbortError');
            await h.waitFor((sel) => (document.querySelector(sel) ? null : true), { timeout: 5000, args: [DIALOG] });   // a page that gave up takes its question with it

            // The camera: LlmOnLan's window, with what it sees; the person takes the picture or closes it.
            await tell(h, { go: { id: 'cam', camera: true } });
            const cam = await dialog(h);
            h.assert(/The page of “affiche” asks for a picture/.test(cam.text), cam.text);
            await h.waitFor(() => { const v = /** @type {any} */ (document.querySelector('.comp-page-camera')); return v && v.videoWidth > 0 ? true : null; }, { timeout: 10000 });
            await h.screenshot('k46-camera');
            await h.input.click(`${DIALOG} .chat-dialog-ok`);
            h.assert(/^data:image\/jpeg;base64,/.test((await answer(h, 'cam')).out || ''), 'the page has the picture');
            await tell(h, { go: { id: 'cam2', camera: true } });
            await dialog(h);
            await h.input.click(`${DIALOG} .chat-dialog-cancel`);
            const closed = await answer(h, 'cam2');
            h.eq([closed.out, closed.error], [null, undefined], 'closed: nothing, and no error');
        },
    },
    {
        name: 'k46-b-the-camera-opens-with-its-question-and-a-cancel-stands',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.view('computer');
            await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() && window.LolComputer.app.published ? true : null), { timeout: 20000 });
            await h.eval(async () => {
                const w = /** @type {any} */ (window);
                const page = async (/** @type {string} */ name) => (await w.LolComputer.app.projects.create({ name, kind: 'dom' })).project.id;
                const ids = [await page('un'), await page('deux')];
                w.__cam = []; w.__got = {};
                const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
                navigator.mediaDevices.getUserMedia = (/** @type {any} */ c) => { w.__cam.push(document.querySelectorAll('dialog.chat-dialog[open]').length); return real(c); };
                // as main hands on what a project's page asks
                w.__ask = (/** @type {string} */ id, /** @type {number} */ n) => { w.LolComputer.app.published.page({ id, project: ids[n], inputs: {}, camera: true }, (/** @type {any} */ l) => { if (!l.step) w.__got[id] = l; }); };
            });
            const cams = () => h.eval(() => /** @type {any} */ (window).__cam);
            const got = (/** @type {string} */ id) => h.waitFor((k) => /** @type {any} */ (window).__got[k] || null, { timeout: 8000, args: [id] });
            const ask = (/** @type {string} */ id, n = 0) => h.eval((i, k) => { /** @type {any} */ (window).__ask(i, k); }, id, n);

            await ask('a'); await dialog(h);
            await ask('b', 1);
            await new Promise((r) => setTimeout(r, 700));
            h.eq(await cams(), [0], 'one question on the screen: the camera of the second page is not opened behind it');
            await h.input.click(`${DIALOG} .chat-dialog-cancel`);
            h.eq((await got('a')).out, { picture: null });
            h.assert(/“deux”/.test((await dialog(h)).text), 'then the second page has its question');
            await h.input.click(`${DIALOG} .chat-dialog-cancel`);
            await got('b');

            await ask('c', 1);
            h.eq((await got('c')).out, { picture: null }, 'a page that asks again at once has its answer');
            h.eq([(await cams()).length, await noDialog(h)], [2, 0], 'and the camera stays closed');
            await new Promise((r) => setTimeout(r, 1700));
            await ask('d', 1);
            await dialog(h);
            await h.input.click(`${DIALOG} .chat-dialog-cancel`);
            h.eq((await got('d')).out, { picture: null }, 'a click of the person a moment later opens it');
        },
    },
];
