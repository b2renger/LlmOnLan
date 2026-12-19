// @ts-check
// TEST_AUTOMATION_PLAN step 2: the client against a REAL farm, where the mock hides behaviour.
//
// Run only with `node test/chat-harness/run.js --real-farm` and a scratch farm already listening on the slot's ports
// (slot 0: its proxy.port 4009, its beacon.httpPort 41987, beacon off), serving one vision model on Ollama with
// document reading on: the skill lol-scratch-farm, and docs/plans/TEST_AUTOMATION_PLAN.md for the config used.
// Every other run leaves these scenarios out (run.js: needsFarm:'real').
//
// What a real farm answers and the mock cannot: the seat gate, LiteLLM and Ollama in the path of a streamed reply and
// of a Stop; a picture made by Chromium's own intake read by a real vision model; and a PDF read by the farm's
// document reader, through its text layer and through the model when the page is a scan. A model's words vary, so
// each check asks for something a working model cannot miss (a colour, a number painted on the page).

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const LONG = 240000;   // the first request loads the model into the card

/** The farm's own snapshot, read from Node as the harness bridge reads it. */
const self = async (/** @type {any} */ h) => (await fetch(`http://127.0.0.1:${h.ports.self}/lol/self`)).json();

/** Fail loudly when a module this file needs was faked. */
const requireReal = (/** @type {any} */ h, /** @type {string[]} */ keys) => h.eval((want) => {
    const failed = Object.assign({}, (window.LolChat && window.LolChat.failed) || {}, (window.LolComputer && window.LolComputer.failed) || {});
    const missing = want.filter((k) => failed[k]);
    if (missing.length) throw new Error(`needs the REAL modules, but the loader faked: ${missing.map((k) => `${k} (${failed[k].error})`).join('; ')}`);
    return true;
}, keys);

/** Wait until the farm reached the page and the picker lists its model. */
const waitForFarmModel = (/** @type {any} */ h, /** @type {string} */ model) => h.waitFor((m) => {
    const select = /** @type {HTMLSelectElement|null} */ (document.getElementById('chat-model'));
    return !!(window.__lolFarm && select && Array.prototype.some.call(select.options, (o) => o.value === m)) || null;
}, { args: [model], timeout: 30000 });

/** The last assistant row, once it has stopped moving. */
const waitSettled = (/** @type {any} */ h, /** @type {number} */ timeout) => h.waitFor(() => {
    const rows = document.querySelectorAll('.chat-msg.assistant');
    const row = rows[rows.length - 1];
    if (!row) return null;
    const status = row.getAttribute('data-status');
    if (!status || status === 'streaming') return null;
    const body = row.querySelector('.chat-body');
    const stats = row.querySelector('.chat-stats');
    return { status, text: body ? body.textContent : row.textContent, stats: stats ? stats.textContent.trim() : '' };
}, { timeout });

/** The last assistant record, straight out of the store. */
const lastRecord = (/** @type {any} */ h) => h.eval(async () => {
    const app = window.LolChat.app;
    if (!app.state.threadId) return null;
    const path = await app.repo.getPath(app.state.threadId);
    for (let i = path.length - 1; i >= 0; i--) if (path[i].role === 'assistant') return path[i];
    return null;
});

/** Send into the current thread, as a person does. */
const sendHere = (/** @type {any} */ h, /** @type {string} */ text) => h.eval((v) => {
    const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input'));
    const form = /** @type {HTMLFormElement} */ (document.getElementById('chat-form'));
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
    if (setter && setter.set) setter.set.call(input, v); else input.value = v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    form.requestSubmit();
    return true;
}, text);

/** The Computer, shown, with a document open. */
async function openComputer(/** @type {any} */ h) {
    await h.view('computer');
    await requireReal(h, ['host', 'ask', 'intake', 'media']);
    await h.waitFor(() => (window.LolComputer.debug.computer.docId() ? true : null), { timeout: 20000 });
}

/** A thread answered by the farm, then the Computer panel open on it (a panel with no thread refuses to place). */
async function openGraph(/** @type {any} */ h, /** @type {string} */ model) {
    await requireReal(h, ['controller', 'composer', 'picker']);
    await waitForFarmModel(h, model);
    await h.submit('Answer with one English word: what colour is snow?');
    h.eq((await waitSettled(h, LONG)).status, 'done', 'a thread to hang a program on');
    await h.eval(async () => {
        const app = window.LolChat.app;
        const rows = await app.repo.listThreads();
        return app.controller.selectThread(rows[0].id);
    });
    await h.graph.open();
    await h.waitFor(() => (window.LolComputer.debug.computer.docId() ? true : null), { timeout: 20000 });
}

/** One part's run state. */
const stateOf = (/** @type {any} */ h, /** @type {string} */ id) => h.eval((pid) => {
    const p = window.LolComputer.debug.computer.state().parts.find((x) => x.id === pid);
    return p ? { state: p.state, error: p.error, value: p.value } : null;
}, id);

/** Wait until no run is going (a real model takes its time). */
const settled = (/** @type {any} */ h) => h.waitFor(() => (window.LolComputer.debug.computer.running() ? null : true), { timeout: LONG });

/** A JPEG painted in the page, as a data URL: `paint` is 'halves' (red | blue) or a line of text, black on white. */
const paintJpeg = (/** @type {any} */ h, /** @type {number} */ w, /** @type {number} */ ht, /** @type {string} */ paint) =>
    h.eval(async (width, tall, what) => {
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = tall;
        const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d'));
        if (what === 'halves') {
            ctx.fillStyle = '#e01010';
            ctx.fillRect(0, 0, width / 2, tall);
            ctx.fillStyle = '#1030e0';
            ctx.fillRect(width / 2, 0, width / 2, tall);
        } else {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, width, tall);
            ctx.fillStyle = '#000000';
            ctx.font = `bold ${Math.round(tall / 4)}px Arial, sans-serif`;
            ctx.textBaseline = 'middle';
            ctx.fillText(what, Math.round(width / 12), Math.round(tall / 2));
        }
        const blob = await new Promise((done) => canvas.toBlob(done, 'image/jpeg', 0.92));
        return new Promise((done) => {
            const reader = new FileReader();
            reader.onload = () => done(String(reader.result || ''));
            reader.readAsDataURL(/** @type {Blob} */ (blob));
        });
    }, w, ht, paint);

/** A one-page PDF, built here with no dependency: a text layer (`text`), or one JPEG filling the page (a scan). */
function makePdf(/** @type {{text?: string, jpeg?: Buffer, w?: number, h?: number}} */ o) {
    const W = o.w || 595, H = o.h || 842;
    /** @type {(string|Buffer)[]} */ const objs = [];
    objs.push('<< /Type /Catalog /Pages 2 0 R >>');
    objs.push('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    let content;
    if (o.jpeg) {
        objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
        objs.push(Buffer.concat([
            Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${W} /Height ${H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${o.jpeg.length} >>\nstream\n`),
            o.jpeg, Buffer.from('\nendstream'),
        ]));
        content = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
    } else {
        objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>`);
        objs.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
        // Render mode 3: the text layer of an OCR'd PDF, there for a reader and never painted. A page read by the vision
        // model shows nothing, so the words come back only through the text layer.
        content = `BT 3 Tr /F1 24 Tf 72 760 Td (${String(o.text).replace(/[()\\]/g, '')}) Tj ET`;
    }
    objs.push(`<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`);
    /** @type {Buffer[]} */ const parts = [Buffer.from('%PDF-1.4\n')];
    let at = parts[0].length;
    const offsets = [];
    objs.forEach((body, i) => {
        offsets.push(at);
        const piece = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), Buffer.isBuffer(body) ? body : Buffer.from(body), Buffer.from('\nendobj\n')]);
        parts.push(piece);
        at += piece.length;
    });
    const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}`;
    parts.push(Buffer.from(`${xref}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${at}\n%%EOF\n`));
    return Buffer.concat(parts);
}

/** Put a PDF in a new Document box (placed from the ＋ menu, the file dropped on it), read it on the farm, return its text. */
async function readOnFarm(/** @type {any} */ h, /** @type {string} */ name, /** @type {Buffer} */ pdf) {
    const docId = await h.computer.add('document');
    h.assert(!!docId, 'clicking "Document" in the ＋ menu placed a box');
    const out = await h.computer.dropFiles([{ name, mime: 'application/pdf', base64: pdf.toString('base64') }], null,
        `#lolcomputer .graph-part[data-id="${docId}"] .graph-doc`);
    h.eq(out.defaultPrevented, true, 'the box took the drop');
    await h.waitFor((id) => {
        const p = window.LolComputer.debug.computer.state().parts.find((x) => x.id === id);
        return p && p.settings && p.settings.fileId ? true : null;
    }, { args: [docId], timeout: 8000 });
    await h.computer.runFrom(docId);
    await settled(h);
    const doc = await stateOf(h, docId);
    h.eq(doc && doc.state, 'done', `the Document box finished: ${(doc && doc.error) || ''}`);
    return String(doc.value && doc.value.data);
}

export default [
    {
        name: 'r1-a-chat-is-answered-by-the-farms-model-through-its-seat-gate',
        needsFarm: 'real',
        timeoutMs: LONG + 30000,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            await requireReal(h, ['controller', 'composer', 'picker']);
            const before = await self(h);
            const model = before.backend.alias;
            await waitForFarmModel(h, model);
            h.eq(await h.eval(() => document.getElementById('chat-model').value), model, 'the farm\'s default model is picked');

            await h.submit('Answer with one English word: what colour is a ripe banana?');
            const reply = await waitSettled(h, LONG);
            h.eq(reply.status, 'done', `the reply finished: ${reply.text.slice(0, 160)}`);
            h.assert(/yellow/i.test(reply.text), `the farm's model answered the question: "${reply.text.slice(0, 160)}"`);
            h.assert(/tok · [\d.]+ tok\/s · first token [\d.]+s$/.test(reply.stats), `the stats line: "${reply.stats}"`);

            const record = await lastRecord(h);
            h.eq(record.status, 'done');
            h.eq(record.farmId, before.id, 'the record names the farm that answered');
            h.eq(record.underlying, before.backend.model, 'and the model it really runs');

            const after = await self(h);
            h.assert(after.capacity.seatsUsed >= 1, `the seat gate gave this client a seat: ${JSON.stringify(after.capacity)}`);
            h.note(`${model}: ${reply.stats}; seats ${after.capacity.seatsUsed}/${after.capacity.slots}`);
        },
    },

    {
        // OLLAMA_LOAD_SIGNALS_PLAN (2026-12-14): the farm's speed reaches LOL Vibe's strip on every engine. On Ollama it
        // was never there (no /metrics); the seat gate now measures it. After a reply of more than 20 tokens, the farm's
        // perf names a speed at its next health tick (10 s), and the strip shows it at the next publish.
        name: 'r1-the-strip-shows-the-farms-speed-after-a-reply',
        needsFarm: 'real',
        timeoutMs: LONG + 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            await requireReal(h, ['controller', 'composer', 'picker']);
            const before = await self(h);
            await waitForFarmModel(h, before.backend.alias);
            await h.submit('Count from 1 to 60, the numbers separated by spaces, nothing else.');
            const reply = await waitSettled(h, LONG);
            h.eq(reply.status, 'done', `the reply finished: ${reply.text.slice(0, 120)}`);
            let farmPerf = null;
            for (let i = 0; i < 40 && !(farmPerf && farmPerf.lastGenTokSec > 0); i++) {
                farmPerf = (await self(h)).perf;
                if (!(farmPerf && farmPerf.lastGenTokSec > 0)) await new Promise((r) => setTimeout(r, 1000));
            }
            h.assert(farmPerf && farmPerf.lastGenTokSec > 0, `the farm measured the reply's speed: ${JSON.stringify(farmPerf)}`);
            // A number, above 0, near the farm's: "0 tok/s" passed the first form of this check once (2026-12-14, a
            // fresh scratch farm on production's vLLM, the farm's speed under 0.5 before this reply), and the strip may
            // show the previous reply's speed until the next publish, so the farm is read again beside it.
            const near = (n, f) => Math.abs(n - f) <= Math.max(2, 0.25 * f);
            let farmNow = farmPerf.lastGenTokSec;
            const shown = await h.waitFor(() => {
                const el = document.querySelector('.chat-strip-field[data-field="tokSec"]');
                const m = el && /(\d+) tok\/s/.exec(el.textContent || '');
                return m && Number(m[1]) > 0 ? el.textContent : null;
            }, { timeout: 30000 });
            const n = Number(/(\d+) tok\/s/.exec(shown)[1]);
            for (let i = 0; i < 10 && !near(n, farmNow); i++) {
                await new Promise((r) => setTimeout(r, 1000));
                farmNow = (await self(h)).perf.lastGenTokSec;
            }
            h.assert(near(n, farmNow) || near(n, farmPerf.lastGenTokSec), `the strip's ${n} tok/s is the farm's speed (${farmPerf.lastGenTokSec}, then ${farmNow})`);
            h.note(`${before.backend.engine}: the farm said ${before.perf ? before.perf.lastGenTokSec : null} before, ${farmPerf.lastGenTokSec} after; the strip "${shown}"`);
        },
    },

    {
        // A25 and A29 of the archive on a real model's answer (k30 runs them on a scripted one): LOL Vibe asked for a
        // page in three files; the answer's Preview runs it with its CSS and its separate script, whose first line,
        // asked for, shows in the Page panel's console; no error; beside the chat, a tab per block.
        name: 'r1-lol-vibe-a-real-models-three-file-page-runs-in-its-preview',
        needsFarm: 'real',
        timeoutMs: 2 * LONG,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            await requireReal(h, ['controller', 'composer', 'picker']);
            const snap = await self(h);
            await waitForFarmModel(h, snap.backend.alias);
            await h.submit('Make me a small web page: a big button that changes the background colour each time it is clicked, and a counter of the clicks. '
                + 'Give index.html, style.css and script.js as three separate code blocks. The first line of script.js must be: console.log(\'ready\');');
            const reply = await waitSettled(h, LONG);
            h.eq(reply.status, 'done', `the reply finished: ${reply.text.slice(0, 160)}`);
            await h.waitFor(() => !!document.querySelector('.chat-page-preview'), { timeout: 10000 });
            await h.eval(() => {
                const fig = /** @type {HTMLElement} */ (document.querySelector('.chat-page-preview')).closest('figure');
                /** @type {HTMLElement} */ (/** @type {HTMLElement} */ (fig).querySelector('[data-tab="preview"]')).click();
            });
            await h.waitFor(() => !!document.querySelector('.chat-page-beside'), { timeout: 10000 });
            await h.eval(() => /** @type {HTMLElement} */ (document.querySelector('.chat-page-beside')).click());
            const d = await h.waitFor(() => {
                const dbg = window.LolChat.app.page.debug();
                const text = (document.querySelector('.chat-pagep-console') || {}).textContent || '';
                return dbg && dbg.runs >= 1 && /ready/.test(text) ? { blocks: dbg.blocks.map((b) => b.name), errors: dbg.errors, console: text } : null;
            }, { timeout: 30000 });
            h.eq(d.errors, [], 'the model\'s page runs with no error');
            for (const name of ['HTML', 'CSS', 'JavaScript']) h.assert(d.blocks.includes(name), `a tab per block, ${name} among them: ${d.blocks}`);
            h.note(`blocks ${d.blocks.join(', ')}; console: ${d.console.trim().slice(0, 80)}`);
        },
    },

    {
        name: 'r1-stop-ends-a-real-answer-and-the-next-one-is-answered',
        needsFarm: 'real',
        timeoutMs: LONG + 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            await requireReal(h, ['controller', 'composer', 'picker']);
            await waitForFarmModel(h, (await self(h)).backend.alias);
            await h.submit('Write the whole numbers from 1 to 600, one per line, and nothing else.');
            // Streaming has really begun: a few lines of numbers are on the screen.
            await h.waitFor(() => {
                const rows = document.querySelectorAll('.chat-msg.assistant');
                const body = rows.length ? rows[rows.length - 1].querySelector('.chat-body') : null;
                return body && /\b12\b/.test(body.textContent || '') ? true : null;
            }, { timeout: LONG });
            await h.click('#chat-stop');
            const stopped = await waitSettled(h, 30000);
            h.eq(stopped.status, 'aborted', 'Stop ends the answer');
            const partial = await lastRecord(h);
            h.assert(!/\b600\b/.test(partial.content), `it stopped before the end: ${partial.content.length} chars kept`);
            h.assert(/\b12\b/.test(partial.content), 'and what came is kept');

            // The seat is not stuck behind the request the person walked away from.
            const t0 = Date.now();
            await sendHere(h, 'Answer with one English word: what colour is grass?');
            await h.waitFor(() => {
                const rows = document.querySelectorAll('.chat-msg.assistant');
                return rows.length >= 2 ? true : null;
            }, { timeout: 10000 });
            const next = await waitSettled(h, 120000);
            h.eq(next.status, 'done', 'the next question is answered');
            h.assert(/green/i.test(next.text), `by the model: "${next.text.slice(0, 120)}"`);
            h.note(`stopped after ${partial.content.length} chars; the next answer took ${((Date.now() - t0) / 1000).toFixed(1)} s`);
        },
    },

    {
        name: 'r1-a-picture-made-in-the-computer-is-read-by-the-farms-model',
        needsFarm: 'real',
        timeoutMs: LONG + 30000,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            await openComputer(h);
            const model = (await self(h)).backend.alias;
            const dataUrl = await paintJpeg(h, 512, 256, 'halves');
            const box = await h.computer.place('image', 60, 120);
            await h.computer.set(box, { dataUrl, name: 'halves.jpg', w: 512, h: 256 });
            const ins = await h.computer.place('ask', 460, 120);
            await h.computer.wire(box, ins, 'in');
            await h.computer.set(ins, {
                instruction: 'This picture has two halves of one colour each. Name the colour of the left half and of the right half, in English, in one short line.',
                model,
            });
            await h.computer.run({});
            await settled(h);
            const pic = await stateOf(h, box);
            const ask = await stateOf(h, ins);
            h.eq(pic.state, 'done', `the Image box ran: ${pic.error || ''}`);
            h.eq(ask.state, 'done', `the Instruction ran on the farm: ${ask.error || ''}`);
            const said = String(ask.value && ask.value.data);
            h.assert(/red/i.test(said) && /blue/i.test(said), `the farm's model saw both colours: "${said.slice(0, 200)}"`);
            h.note(said.slice(0, 120));
        },
    },

    {
        // The owner's question of 2026-11-16 (FIELD_NOTES): a Computer run and a person's chat on one laptop. The
        // person always wins: the run's request is cut at Send, the person is answered, nothing is lost, and the run
        // finishes once pressed again. On a real farm the cut goes through the gate, LiteLLM and Ollama.
        name: 'r1-a-person-s-chat-cuts-a-running-program-and-the-program-finishes-after',
        needsFarm: 'real',
        timeoutMs: 2 * LONG,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            const model = (await self(h)).backend.alias;
            await openGraph(h, model);

            const note = await h.graph.place('note', 40, 40);
            const ask = await h.graph.place('ask', 320, 40);
            const collect = await h.graph.place('collect', 620, 40);
            await h.graph.set(note, { text: 'Lyon' });
            await h.graph.set(ask, { instruction: 'Write a story of about 600 words set in this city, in English.', model });
            await h.graph.set(collect, { mode: 'numbered' });
            h.eq((await h.graph.wire(note, ask, 'in')).ok, true, 'Note feeds Ask');
            h.eq((await h.graph.wire(ask, collect, 'items')).ok, true, 'Ask feeds Collect');

            await h.eval(() => { /** @type {any} */ (window).__r1run = window.LolComputer.debug.computer.run(); return true; });
            // The story is being written: the Ask box runs and its text has begun.
            await h.waitFor((id) => {
                const p = window.LolComputer.debug.computer.state().parts.find((x) => x.id === id);
                return p && p.state === 'running' ? true : null;
            }, { args: [ask], timeout: LONG });
            await h.sleep(400);
            await sendHere(h, 'Answer with one English word: what colour is the sky on a clear day?');
            await h.waitFor(() => (document.querySelectorAll('.chat-msg.assistant').length >= 2 ? true : null), { timeout: 10000 });
            const reply = await waitSettled(h, LONG);
            h.assert(/blue/i.test(reply.text), `the person was answered by the farm's model: "${reply.text.slice(0, 120)}"`);

            const report = await h.eval(() => /** @type {any} */ (window).__r1run);
            h.eq(report.yielded, true, 'the run gave way to the person');
            h.eq(report.errors.length, 0, 'a yield is not a failure');
            h.eq(report.cancelled, false, 'and no one pressed Stop');
            const mid = (await h.graph.state()).parts.find((/** @type {any} */ p) => p.id === ask);
            h.eq(mid.state, 'stale', 'the cut box is due for a re-run, not in error');

            await h.waitFor(() => (window.LolChat.app.gov.state().foreground === 'idle' ? true : null), { timeout: 30000 });
            const t0 = Date.now();
            let again = await h.graph.run();
            // The model may spend its whole thinking budget on the story (Qwen3.6 on vLLM, 1 run in 3, 2026-12-19): the
            // client says so in its own words (computer-gen errCutOffThinking: "… Run it again …"), the model's doing, not
            // the run's giving way. The scenario does what the sentence says, once; any other error still fails it.
            const cutOffThinking = (/** @type {any} */ r) => r.errors.length > 0
                && r.errors.every((/** @type {any} */ e) => /tokens thinking before it finished/.test(String(e && e.message)));
            if (cutOffThinking(again)) {
                h.note('the model used its whole thinking budget on the story: run again, as the message says');
                again = await h.graph.run();
            }
            h.eq(again.yielded, false, 'pressed again, the run is not cut');
            h.eq(again.errors.length, 0, `and ends without an error: ${JSON.stringify(again.errors).slice(0, 200)}`);
            const done = (await h.graph.state()).parts.find((/** @type {any} */ p) => p.id === ask);
            h.eq(done.state, 'done', 'the story was written');
            const story = String(done.value && done.value.data);
            h.assert(story.split(/\s+/).length > 200 && /Lyon/i.test(story), `a story of the city: ${story.split(/\s+/).length} words`);
            h.note(`the run gave way, then wrote ${story.split(/\s+/).length} words in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
        },
    },

    {
        // A26 and A15 of the archive: the Computer's structured answers do not think unless the toolbar's Think all is
        // ticked (owner 2026-11-14). The wire is unit-tested (ask.test.mjs, c1-run-think-first); here a model that
        // thinks by default (gemma4 on Ollama does) shows it in the tokens it spends, reasoning included.
        name: 'r1-think-all-makes-a-real-model-think-and-unticked-it-answers-at-once',
        needsFarm: 'real',
        // The premise: the farm's model thinks when nothing is said about thinking (Qwen3.6 on vLLM and gemma4 on
        // Ollama do; Gemma 4 on vLLM does not: 2 tokens, measured 2026-12-05). Without it Think all has nothing to show.
        async skipIf(snap, ports) {
            const r = await fetch(`http://127.0.0.1:${ports.proxy}/v1/chat/completions`, {
                method: 'POST', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ model: snap.backend.alias, messages: [{ role: 'user', content: 'How many r are in strawberry? Answer with the number.' }], max_tokens: 1500 }),
            });
            const msg = (((await r.json()).choices || [])[0] || {}).message || {};
            const reasoning = msg.reasoning_content || msg.reasoning || (msg.provider_specific_fields && msg.provider_specific_fields.reasoning) || '';
            return reasoning ? null : `${snap.backend.model} does not think unless asked, so Think all has nothing to show`;
        },
        timeoutMs: 2 * LONG,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            const model = (await self(h)).backend.alias;
            await openGraph(h, model);
            const note = await h.graph.place('note', 40, 40);
            const ask = await h.graph.place('ask', 320, 40);
            await h.graph.set(note, { text: 'France' });
            await h.graph.set(ask, { instruction: 'Name three cities in this country.', model, shape: 'list' });
            h.eq((await h.graph.wire(note, ask, 'in')).ok, true, 'Note feeds Ask');

            const think = () => h.eval(() => !!(/** @type {any} */ (document.querySelector('#lolcomputer .graph-think-input'))).checked);
            /** @type {Record<string, number>} */ const tokens = {};
            for (const want of [false, true]) {
                // A fresh profile starts unticked with nothing stored; a click writes the preference.
                if ((await think()) !== want) {
                    await h.click('#lolcomputer .graph-think-input');
                    await h.waitFor((w) => window.LolChat.app.repo.kvGet('pref:computeThink', null).then((v) => (v === w ? true : null)), { args: [want] });
                }
                h.eq(await think(), want, `Think all is ${want ? 'ticked' : 'unticked'}`);
                const report = await h.graph.runFrom(ask);
                h.eq(report.errors.length, 0, JSON.stringify(report.errors).slice(0, 200));
                const p = (await h.graph.state()).parts.find((/** @type {any} */ x) => x.id === ask);
                h.eq(p.state, 'done', `the list was written (Think all ${want ? 'ticked' : 'unticked'})`);
                h.assert(Array.isArray(p.value && p.value.data) ? p.value.data.length >= 3 : true, 'three cities');
                tokens[want ? 'ticked' : 'unticked'] = Number(p.stats && p.stats.tokens) || 0;
                tokens[want ? 'tickedCalls' : 'untickedCalls'] = Number(p.stats && p.stats.calls) || 0;
            }
            // stats.tokens is the farm's total_tokens (graph/runner.mjs): the same prompt both times, so what the ticked
            // run spends above the unticked one is its thinking (measured 2026-12-05: 105 and 181-199; the same request
            // by hand: 30 answer tokens with the off pair, 139 without).
            h.eq(tokens.untickedCalls, 1, 'one generation unticked');
            h.eq(tokens.tickedCalls, 1, 'one generation ticked');
            h.assert(tokens.ticked > tokens.unticked + 30, `ticked, the model thought first: ${JSON.stringify(tokens)}`);
            h.note(`total tokens unticked ${tokens.unticked}, ticked ${tokens.ticked}`);
        },
    },

    {
        // A12 of the archive: a fan on a real model. One list split into five, one generation each, in order, and
        // Collect ends the fan. The mock checks the wiring (c2-fanout-*); here the answers are a model's.
        name: 'r1-a-fan-of-five-items-on-the-farms-model',
        needsFarm: 'real',
        timeoutMs: 2 * LONG,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            const model = (await self(h)).backend.alias;
            await openGraph(h, model);
            const ITEMS = ['apple', 'banana', 'cherry', 'pear', 'plum'];
            const note = await h.graph.place('note', 40, 40);
            const split = await h.graph.place('split', 300, 40);
            const ask = await h.graph.place('ask', 560, 40);
            const collect = await h.graph.place('collect', 860, 40);
            await h.graph.set(note, { text: ITEMS.join('\n') });
            await h.graph.set(split, { mode: 'lines' });
            await h.graph.set(ask, { instruction: 'Name the usual colour of this fruit when ripe, in one English word.', model });
            await h.graph.set(collect, { mode: 'numbered' });
            h.eq((await h.graph.wire(note, split, 'text')).ok, true, 'Note feeds Split');
            h.eq((await h.graph.wire(split, ask, 'in')).ok, true, 'Split feeds Ask: the fan');
            h.eq((await h.graph.wire(ask, collect, 'items')).ok, true, 'Ask feeds Collect: its end');
            const t0 = Date.now();
            const report = await h.graph.run();
            const secs = ((Date.now() - t0) / 1000).toFixed(1);
            h.eq(report.errors.length, 0, `no part failed: ${JSON.stringify(report.errors).slice(0, 200)}`);
            h.eq(report.generations, 5, 'five generations, one an item');
            const doc = await h.graph.doc();
            const a = doc.parts.find((/** @type {any} */ p) => p.id === ask);
            const c = doc.parts.find((/** @type {any} */ p) => p.id === collect);
            h.eq(a.fanout && a.fanout.ok, 5, `every item answered: ${JSON.stringify(a.fanout)}`);
            const answers = a.value.data.map((/** @type {any} */ v) => String(v.data));
            h.eq(answers.length, 5, 'one answer an item');
            h.assert(/yellow/i.test(answers[1]), `in order: the second item, banana, is yellow: ${JSON.stringify(answers)}`);
            h.assert(/^1\. /.test(String(c.value.data)) && /\n5\. /.test(String(c.value.data)), `Collect numbered the five: ${String(c.value.data).slice(0, 160)}`);
            h.note(`five answers in ${secs} s: ${answers.map((s) => s.trim().slice(0, 14)).join(' | ')}`);
        },
    },

    {
        // J21 of the archive (CLASSIFY_VLLM_PLAN): five headlines, English and French, into a Classify box's Items. The
        // farm's Classify service asks the farm's vLLM when it serves Qwen3.6 or Qwen3.8 (farm/src/classify.js), else
        // Laya; the box says who answered.
        name: 'r1-the-classify-box-labels-headlines-and-says-who-answered',
        needsFarm: 'real',
        skipIf: (/** @type {any} */ snap) => (snap.classify && snap.classify.url ? null : 'no Classify on this farm (classify.enabled)'),
        timeoutMs: 2 * LONG,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            const snap = await self(h);
            h.assert(!!(snap.classify && snap.classify.url), 'this farm classifies (classify.enabled)');
            await openComputer(h);
            await h.waitFor(() => {
                const f = window.LolComputer.app.farm.get();
                return f && f.present && f.classify && f.classify.url ? true : null;
            }, { timeout: 15000 });
            const ROWS = [
                ['Real Madrid win the Champions League final in extra time', 'sport'],
                ['Le Parlement adopte la réforme des retraites après un long débat', 'politics'],
                ['Apple quarterly profit rises 12 percent on strong iPhone sales', 'business'],
                ['Le PSG s\'impose 3-0 face à Lyon au Parc des Princes', 'sport'],
                ['The central bank holds interest rates steady as inflation slows', 'business'],
            ];
            const text = await h.computer.place('note', 40, 60);   // the Text box (graph/parts/text.mjs: type 'note')
            await h.computer.set(text, { text: ROWS.map((r) => r[0]).join('\n') });
            const cls = await h.computer.place('classify', 420, 60);
            await h.computer.set(cls, { question: 'What is this headline about?', options: 'sport\npolitics\nbusiness' });
            const w = await h.computer.wire(text, cls, 'items');
            h.eq(w.ok, true, `the headlines go into Items: ${JSON.stringify(w)}`);
            await h.computer.run({});
            await settled(h);
            const box = await stateOf(h, cls);
            h.eq(box.state, 'done', `the Classify box ran: ${box.error || ''}`);
            const out = box.value && box.value.data;
            h.eq(out.labels.length, 5, 'five labels');
            const got = out.labels.map((/** @type {any} */ l) => l.label);
            h.assert(got.every((/** @type {string} */ l) => ['sport', 'politics', 'business'].includes(l)), `each label one of the options: ${got}`);
            const right = got.filter((/** @type {string} */ l, /** @type {number} */ i) => l === ROWS[i][1]).length;
            h.assert(right >= 4, `at least four of five as a person would label them: ${got} (${right}/5)`);
            const viaVllm = snap.backend.engine === 'vllm' && /qwen3[.-]?[68]/i.test(`${snap.backend.model} ${(snap.models || []).map((/** @type {any} */ m) => m.id).join(' ')}`);
            if (viaVllm) h.assert(out.by !== 'laya' && out.by !== 'none', `the farm's vLLM answered, not Laya: by ${out.by}`);
            else h.eq(out.by, 'laya', 'Laya answers when the farm serves no Qwen3.6 or Qwen3.8 on vLLM');
            const status = await h.eval((id) => {
                const el = document.querySelector(`#lolcomputer .graph-part[data-id="${id}"] .graph-classify-status`);
                return el ? el.textContent : null;
            }, cls);
            h.assert(typeof status === 'string' && (viaVllm ? status.endsWith('the farm’s model') : /Laya$/.test(status)), `the box says who answered: ${status}`);
            h.note(`${got.join(', ')} (${right}/5) · ${status}`);
        },
    },

    {
        // A8 of the archive: the "Read the news" template on a real farm, Laya first (k13's mock run, for real). Its
        // shipped copy of the front page (the Fetch box's address refused: no web needed), the farm's own model in the
        // three thinking boxes, the farm's Classify on the 30 stories. Every box runs; Laya labels the stories it is
        // sure of, the model the rest; the code counts all 30; the chart's words carry no digit the model wrote.
        name: 'r1-read-the-news-laya-labels-first-the-model-the-rest-the-code-counts',
        needsFarm: 'real',
        // Where the farm serves Qwen3.6 or Qwen3.8 on vLLM its model answers the Classify box (J21), so every label is
        // the model's and the chart must say so (night n° 38: the count credited Laya with them).
        skipIf: (/** @type {any} */ snap) => (snap.classify && snap.classify.url ? null : 'no Classify on this farm (classify.enabled)'),
        timeoutMs: 4 * LONG,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            await openComputer(h);
            await h.waitFor(() => {
                const f = window.LolComputer.app.farm.get();
                return f && f.present && f.classify && f.classify.url ? true : null;
            }, { timeout: 15000 });
            const before = await h.computer.call('docId');
            await h.computer.tutorial.openTemplate('read-the-news');
            await h.waitFor((was) => {
                const id = window.LolComputer.debug.computer.docId();
                const doc = window.LolComputer.debug.computer.doc();
                return id && id !== was && doc && doc.parts.some((p) => p.type === 'classify') ? id : null;
            }, { timeout: 15000, args: [before] });
            let doc = await h.computer.doc();
            const kinds = ['fetch', 'code', 'ask', 'preview', 'classify'];
            const ids = doc.parts.filter((/** @type {any} */ p) => kinds.includes(p.type)).map((/** @type {any} */ p) => p.id);
            await h.computer.set(doc.parts.find((/** @type {any} */ p) => p.type === 'fetch').id, { url: 'http://127.0.0.1:9/front_page.json' });
            await h.click('#lolcomputer .comp-run-all');
            await h.waitFor((want) => {
                const dbg = window.LolComputer.debug.computer;
                const d = dbg.doc();
                return !dbg.running() && want.every((id) => { const p = d.parts.find((x) => x.id === id); return p && (p.state === 'done' || p.state === 'error'); }) ? true : null;
            }, { timeout: 3 * LONG, args: [ids] });
            doc = await h.computer.doc();
            const bad = doc.parts.filter((/** @type {any} */ p) => kinds.includes(p.type) && p.state !== 'done');
            h.eq(bad.map((/** @type {any} */ p) => `${p.type} ${p.id}: ${p.error}`), [], 'every box ran on the real farm');
            const laya = doc.parts.find((/** @type {any} */ p) => p.type === 'classify');
            const snap = await self(h);
            const viaVllm = snap.backend.engine === 'vllm' && /qwen3[.-]?[68]/i.test(`${snap.backend.model} ${(snap.models || []).map((/** @type {any} */ m) => m.id).join(' ')}`);
            const count = doc.parts.find((/** @type {any} */ p) => p.type === 'code' && /labelledBy/.test(p.settings.code) && /counted HERE/.test(p.settings.code));
            const by = count.value.data.labelledBy || {};
            if (viaVllm) {
                h.assert(!['laya', 'none'].includes(laya.value.data.by), `the farm's model answered the Classify box: by ${laya.value.data.by}`);
                h.eq(by.laya || 0, 0, 'no label is credited to Laya, who answered none');
            } else {
                h.eq(laya.value.data.by, 'laya', 'Laya answered (a farm not on vLLM with Qwen)');
                const sure = laya.value.data.labels.filter((/** @type {any} */ l) => l.sure).length;
                h.assert(sure > 0, `Laya was sure of some stories: ${sure}/30`);
                h.eq(by.laya, sure, 'the stories Laya was sure of keep its label');
            }
            h.eq((by.laya || 0) + (by.model || 0), 30, 'the model labelled the rest: every story has one label');
            h.eq(count.value.data.byTopic.reduce((/** @type {number} */ a, /** @type {any} */ r) => a + r.stories, 0), 30, 'the code counted every story once');
            const svg = await h.eval((id) => {
                const img = document.querySelector(`#lolcomputer .graph-part[data-id="${id}"] img[src^="data:image/svg+xml"]`);
                if (!img) return null;
                const src = String(img.getAttribute('src'));
                const text = decodeURIComponent(src.slice(src.indexOf(',') + 1));
                const texts = [...text.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
                return { rects: (text.match(/<rect/g) || []).length, title: texts[0], subtitle: texts[1], footer: texts[texts.length - 1] };
            }, doc.parts.find((/** @type {any} */ p) => p.type === 'preview').id);
            h.assert(svg && svg.rects >= 2, `the Preview draws the chart: ${JSON.stringify(svg)}`);
            h.assert(new RegExp(`labels: ${by.laya} by Laya, ${by.model || 0} by the model · counts by the code`).test(svg.footer), `the chart says who labelled what: ${svg.footer}`);
            h.assert(!/[0-9]/.test(`${svg.title} ${svg.subtitle}`), `no digit the model wrote in the chart's title and subtitle: "${svg.title}" / "${svg.subtitle}"`);
            h.note(`Laya ${by.laya}, the model ${by.model || 0} · "${svg.title}"`);
        },
    },

    {
        // A14 of the archive, its last line ("its eight generations in a time you accept?"), for the templates a farm
        // alone can run: Research → problematic, Creative coding, and Analyse a dataset from its shipped copy (no web:
        // data.gouv.fr sent to a port nothing listens on, as k21 does). Each runs to its end on the farm's own model:
        // every box done, the generations the run bar announced, the time noted.
        name: 'r1-three-templates-run-to-their-end-on-the-farms-model',
        needsFarm: 'real',
        timeoutMs: 8 * LONG,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            await openComputer(h);
            h.io.map({ 'https://www.data.gouv.fr/': 'http://127.0.0.1:9/', 'https://tabular-api.data.gouv.fr/': 'http://127.0.0.1:9/' });
            const RUNS = ['research-problematic', 'creative-coding', 'analyse-a-dataset'];
            const seen = [];
            for (const id of RUNS) {
                const before = await h.computer.call('docId');
                await h.computer.tutorial.openTemplate(id);
                await h.waitFor((was) => {
                    const now = window.LolComputer.debug.computer.docId();
                    const d = window.LolComputer.debug.computer.doc();
                    return now && now !== was && d && d.parts.length ? now : null;
                }, { timeout: 15000, args: [before] });
                let doc = await h.computer.doc();
                const gens = await h.eval(() => (document.querySelector('#lolcomputer .comp-run-gens') || {}).textContent || '');
                const ran = doc.parts.filter((/** @type {any} */ p) => !['title', 'sticky', 'note'].includes(p.type)).map((/** @type {any} */ p) => p.id);
                const t0 = Date.now();
                await h.click('#lolcomputer .comp-run-all');
                await h.waitFor((want) => {
                    const dbg = window.LolComputer.debug.computer;
                    const d = dbg.doc();
                    return !dbg.running() && want.every((pid) => { const p = d.parts.find((x) => x.id === pid); return p && (p.state === 'done' || p.state === 'error'); }) ? true : null;
                }, { timeout: 3 * LONG, args: [ran] });
                doc = await h.computer.doc();
                // Creative coding's sketch is the model's own code: Qwen3.6's ran 9 times in 10 on 2026-12-07 (the
                // others: a name never declared). Its failure, said with its line, is the model's and is noted; any
                // other box must be done.
                const own = (/** @type {any} */ p) => id === 'creative-coding' && p.type === 'preview' && /\(line \d+\)/.test(String(p.error));
                const bad = doc.parts.filter((/** @type {any} */ p) => ran.includes(p.id) && p.state !== 'done' && !own(p));
                h.eq(bad.map((/** @type {any} */ p) => `${p.type} ${p.id}: ${p.error}`), [], `${id}: every box ran to its end on the farm's model`);
                const sketch = doc.parts.find((/** @type {any} */ p) => ran.includes(p.id) && own(p) && p.state !== 'done');
                const failed = sketch ? `, the model's sketch failed and said so: ${String(sketch.error).split('\n')[0]}` : '';
                const asks = doc.parts.filter((/** @type {any} */ p) => p.type === 'ask').length;
                h.assert(new RegExp(`\\b${asks}\\b`).test(gens), `${id}: the run bar announced its ${asks} generations: "${gens.trim()}"`);
                seen.push(`${id} ${((Date.now() - t0) / 1000).toFixed(0)} s (${asks} generations${failed})`);
            }
            h.note(seen.join(' · '));
        },
    },

    {
        // SKETCH_RETRY_PLAN's measure, kept: Creative coding's FIRST run on the farm's model, again and again, each from
        // a fresh copy of the template (new seeds). It counts the sketches that ran, those that failed on the model's
        // own code (said with their line), the generations each run took (the run bar's chip) and its seconds.
        // LOL_SKETCH_RUNS runs (default 3); the plan's rule is judged on 30: at most 1 failing, none over 2 generations.
        // A failing sketch is the model's and is counted, not failed; any other box must be done.
        name: 'r1-creative-coding-first-runs-on-the-farms-model',
        needsFarm: 'real',
        timeoutMs: (Number(process.env.LOL_SKETCH_RUNS) || 3) * LONG,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            await openComputer(h);
            const N = Number(process.env.LOL_SKETCH_RUNS) || 3;
            /** @type {{ran: number, failed: string[], stalls: string[], gens: Record<string, number>, s: number[], sketches: Set<string>}} */
            const tally = { ran: 0, failed: [], stalls: [], gens: {}, s: [], sketches: new Set() };
            for (let i = 0; i < N; i++) {
                const before = await h.computer.call('docId');
                await h.computer.tutorial.openTemplate('creative-coding');
                await h.waitFor((was) => {
                    const now = window.LolComputer.debug.computer.docId();
                    const d = window.LolComputer.debug.computer.doc();
                    return now && now !== was && d && d.parts.length ? now : null;
                }, { timeout: 15000, args: [before] });
                let doc = await h.computer.doc();
                const ran = doc.parts.filter((/** @type {any} */ p) => !['title', 'sticky', 'note'].includes(p.type)).map((/** @type {any} */ p) => p.id);
                const t0 = Date.now();
                await h.click('#lolcomputer .comp-run-all');
                await h.waitFor((want) => {
                    const dbg = window.LolComputer.debug.computer;
                    const d = dbg.doc();
                    return !dbg.running() && want.every((pid) => { const p = d.parts.find((x) => x.id === pid); return p && (p.state === 'done' || p.state === 'error'); }) ? true : null;
                }, { timeout: 3 * LONG, args: [ran] });
                const s = Math.round((Date.now() - t0) / 1000);
                doc = await h.computer.doc();
                const sketch = doc.parts.find((/** @type {any} */ p) => p.type === 'preview' && ran.includes(p.id));
                // The model's own failure: an error with its line, or (since review n° 30 M2) a sketch that never returned.
                const LOOPED = /did not answer in time/;
                const own = sketch && sketch.state !== 'done' && (/\(line \d+\)/.test(String(sketch.error)) || LOOPED.test(String(sketch.error)));
                const bad = doc.parts.filter((/** @type {any} */ p) => ran.includes(p.id) && p.state !== 'done' && !(own && p === sketch));
                h.eq(bad.map((/** @type {any} */ p) => `${p.type} ${p.id}: ${p.error}`), [], `run ${i + 1}: every box but a sketch the model got wrong ran to its end`);
                const gens = await h.eval(() => (document.querySelector('#lolcomputer .comp-run-gens') || {}).textContent || '');
                const g = (gens.match(/\d+/) || ['?'])[0];
                tally.gens[g] = (tally.gens[g] || 0) + 1;
                tally.s.push(s);
                // Each run's own seed (the run's nonce): the sketches differ; counted to prove it.
                const writer = doc.parts.find((/** @type {any} */ p) => p.type === 'ask' && ran.includes(p.id));
                if (writer && writer.value) tally.sketches.add(String(writer.value.data));
                // Stalls, counted apart (SKETCH_RETRY_PLAN, M2's rule): a first sketch that looped (the box's `fixed`),
                // and a sketch the Preview found looping.
                if (writer && writer.stats && LOOPED.test(String(writer.stats.fixed || ''))) tally.stalls.push(`run ${i + 1}: the first sketch looped`);
                if (own && LOOPED.test(String(sketch.error))) tally.stalls.push(`run ${i + 1}: the Preview's sketch looped`);
                if (own) tally.failed.push(`run ${i + 1}: ${String(sketch.error).split('\n')[0]}`);
                else tally.ran++;
            }
            const sorted = [...tally.s].sort((a, b) => a - b);
            h.note(`${tally.ran} of ${N} sketches ran; failed: ${tally.failed.length ? tally.failed.join(' · ') : 'none'}; stalls: ${tally.stalls.length ? tally.stalls.join(' · ') : 'none'}; generations per run ${JSON.stringify(tally.gens)}; ${tally.sketches.size} different sketches; seconds median ${sorted[Math.floor(N / 2)]}, max ${sorted[N - 1]}`);
        },
    },

    {
        // A3 of the archive: a paste longer than a person's context. The engine refuses it, and the client must read
        // that refusal as "too long", not as a password or a network problem (net/errors.mjs CONTEXT_WORDS): the mock
        // only imitates the words (p1-net-context-overflow). Through the client's own network layer, past the
        // composer's estimate, as a long paste the estimate under-counts would go.
        name: 'r1-a-prompt-longer-than-the-farms-context-is-said-as-too-long',
        needsFarm: 'real',
        skipIf: (/** @type {any} */ snap) => (snap.backend && snap.backend.engine === 'ollama' ? 'Ollama cuts a prompt longer than its context itself: no refusal to read' : null),
        timeoutMs: LONG,
        allowConsoleErrors: [...FARM_ERRORS, /\b400\b/],
        async run(h) {
            const snap = await self(h);
            const ctx = Number(snap.backend.contextPerSlot || snap.backend.contextLength) || 65536;
            await h.waitFor(() => {
                const f = window.LolChat && window.LolChat.app && window.LolChat.app.farm.get();
                return f && f.present ? true : null;
            }, { timeout: 15000 });
            const r = await h.eval(async (opt) => {
                const run = await import('../../renderer/chat/net/run.mjs');
                const req = await import('../../renderer/chat/net/request.mjs');
                const app = window.LolChat.app;
                const caps = app.farm.get();
                const draft = req.draftFromPath([{ id: 'u1', role: 'user', content: opt.text, status: 'done', parts: [], pinned: false }], { model: opt.model, paramLayers: { call: {} } });
                draft.params = req.resolveParams(draft.paramLayers);
                const gen = run.startGeneration({ url: caps.baseUrl + '/chat/completions', headers: app.farm.headers(), requiresKey: caps.requiresKey, body: req.toOpenAIBody(draft, {}) });
                const res = await gen.done;
                return { status: res.status, kind: res.error && res.error.kind, farmMessage: res.error && res.error.farmMessage, contentLen: res.content.length };
            }, { model: snap.backend.alias, text: 'apple '.repeat(ctx * 2) });
            h.eq(r.status, 'error', `twice the context is refused: ${JSON.stringify(r).slice(0, 200)}`);
            h.eq(r.kind, 'context_overflow', `and the client reads it as too long: ${r.farmMessage}`);
            h.eq(r.contentLen, 0, 'nothing was generated');
            // What the chat appends to its own sentence (app/controller.mjs): the engine's words, not LiteLLM's dump around them.
            h.assert(/^This model's maximum context length/.test(String(r.farmMessage)) && !/litellm|fallback|Exception/i.test(String(r.farmMessage)), `the farm's sentence a person reads: ${r.farmMessage}`);
            h.note(`${snap.backend.engine} at ${ctx} tokens a person: "${String(r.farmMessage).slice(0, 110)}"`);
        },
    },

    {
        name: 'r1-a-pdf-is-read-by-the-farms-document-reader-text-layer-and-scan',
        needsFarm: 'real',
        skipIf: (/** @type {any} */ snap) => (snap.extract && snap.extract.url ? null : 'no document reading on this farm (ocr.enabled)'),
        timeoutMs: 2 * LONG,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            const snap = await self(h);
            h.assert(!!(snap.extract && snap.extract.url), 'this farm reads documents (ocr.enabled)');
            await openComputer(h);
            await h.waitFor(() => {
                const f = window.LolComputer.app.farm.get();
                return f && f.present && f.ocr && f.ocr.url ? true : null;
            }, { timeout: 15000 });

            // A page with a text layer (32 characters or more: farm/src/pysvc/server.py PDF_MIN_TEXT_CHARS) is read
            // from it, not by the model. The layer is invisible, so these words can only come from it.
            const words = 'Pomegranate harvest 4729 in the school orchard';
            const typed = await readOnFarm(h, 'typed.pdf', makePdf({ text: words }));
            h.assert(typed.includes(words), `the text layer came back: "${typed.slice(0, 160)}"`);

            // A scan: a page that is only a picture, read by the farm's vision model.
            const jpeg = await paintJpeg(h, 1200, 400, 'HERON 3871');
            const scanned = await readOnFarm(h, 'scan.pdf', makePdf({ jpeg: Buffer.from(jpeg.split(',')[1], 'base64'), w: 1200, h: 400 }));
            h.assert(/3871/.test(scanned) && /heron/i.test(scanned), `the scanned page was read: "${scanned.slice(0, 160)}"`);
            h.note(`typed: ${typed.length} chars; scan: "${scanned.replace(/\s+/g, ' ').slice(0, 80)}"`);
        },
    },
];
