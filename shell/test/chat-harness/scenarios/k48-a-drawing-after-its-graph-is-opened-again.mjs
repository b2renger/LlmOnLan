// @ts-check
// Session review n° 50 (2026-12-30): a picture box said "Done" and "Nothing to show yet: … wire something in" as soon as
// another graph had been opened, or the client restarted: its drawing was only in memory. What it was drawn from, and the
// picture it handed on, are in the graph: the box shows them again, and asks the farm for nothing.
const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100"><rect id="kept-drawing" width="200" height="100" fill="#bfe3f2"/></svg>';

const lib = (/** @type {any} */ h, /** @type {string} */ fn, /** @type {any[]} */ ...args) =>
    h.eval((f, a) => window.LolComputer.debug.library[f](...a), fn, args);
const ready = (/** @type {any} */ h) => h.waitFor(() => {
    const d = window.LolComputer && window.LolComputer.debug;
    return d && d.library && d.library.openId() && d.computer && d.computer.docId() ? true : null;
}, { timeout: 20000 });
/** What a box shows: its picture's kind, its words, its one-line note. */
const shows = (/** @type {any} */ h, /** @type {string} */ id) => h.eval((pid) => {
    const box = document.querySelector(`#lolcomputer .graph-part[data-id="${pid}"]`);
    const img = box && box.querySelector('img.graph-preview-tile'); const src = String((img && img.getAttribute('src')) || '');
    const note = box && box.querySelector('.graph-preview-note');
    return { svg: src.startsWith('data:image/svg') ? decodeURIComponent(src) : '', png: src.startsWith('data:image/png') ? src : '',
        text: String((box && box.innerText) || ''), note: note && !note.hidden ? note.textContent : '' };
}, id);

export default [
    {
        name: 'k48-a-drawing-is-shown-again-when-its-graph-is-opened-again-or-the-client-restarts',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.view('computer');
            await ready(h);
            const writer = await h.computer.place('ask', 60, 60);
            const drawing = await h.computer.place('preview', 460, 60);
            const words = await h.computer.place('note', 60, 420);
            const page = await h.computer.place('preview', 460, 420);
            const sketch = await h.computer.place('preview', 900, 60);
            await h.computer.set(writer, { instruction: 'Draw a small SVG picture.', model: 'mock-code' });
            await h.computer.set(drawing, { mode: 'svg' });
            await h.computer.set(words, { text: '## A kept title\n\nIts words.' });
            await h.computer.set(sketch, { mode: 'p5', source: 'function setup(){createCanvas(200,100);noLoop();}\nfunction draw(){background(40);circle(100,50,60);}' });
            const locked = await h.computer.place('preview', 900, 420);
            await h.computer.set(locked, { mode: 'svg', locked: true, source: SVG.replace('kept-drawing', 'my-own-drawing') });
            await h.computer.wire(writer, drawing, 'content');
            await h.computer.wire(writer, locked, 'content');
            await h.computer.wire(words, page, 'content');
            const wired = await h.eval(() => window.LolComputer.app.t('parts.previewWired'));
            h.eq((await shows(h, drawing)).note, wired, 'before its first run, a wired box says what to press');
            await h.mock.state({ codeReply: '```svg\n' + SVG + '\n```' });
            const stamp = (await h.computer.doc()).updatedAt;
            await h.click('#lolcomputer .comp-run-all');
            const ran = await h.waitFor((ids, was) => {
                const dbg = window.LolComputer.debug.computer; const d = dbg.doc();
                const of = ids.map((id) => d.parts.find((p) => p.id === id)).map((p) => (p ? `${p.state} ${p.error || ''}`.trim() : 'gone'));
                return !dbg.running() && d.updatedAt !== was && of.every((s) => /^(done|error|refused)/.test(s)) ? of : null;
            }, { timeout: 15000, args: [[drawing, page, sketch, locked], stamp] });
            h.eq(ran.join(' | '), 'done | done | done | done', 'the four boxes drew');

            const check = async (/** @type {string} */ when) => {
                await h.waitFor((id) => (document.querySelector(`#lolcomputer .graph-part[data-id="${id}"]`) ? true : null), { args: [drawing], timeout: 20000 });
                await h.sleep(600);
                const a = await shows(h, drawing); const b = await shows(h, page); const c = await shows(h, sketch);
                const d = await shows(h, locked);
                h.assert(d.svg.includes('my-own-drawing'), `${when}: a locked box, its own drawing and not what is wired in`);
                h.assert(a.svg.includes('kept-drawing'), `${when}: the drawing a model wrote (its note: "${a.note}")`);
                h.assert(/A kept title/.test(b.text) && /Its words\./.test(b.text), `${when}: the page of text (its note: "${b.note}")`);
                h.assert(c.png.length > 200, `${when}: the sketch's picture (its note: "${c.note}")`);
                for (const s of [a, b, c, d]) h.assert(!/Nothing to show/.test(s.note), `${when}: "${s.note}"`);
            };
            await check('after its run');
            const asked = (await h.mock.log({ path: '/v1/chat/completions' })).length;
            const home = await lib(h, 'openId');

            await lib(h, 'create', 'Another graph');
            h.assert(await lib(h, 'openId') !== home, 'another graph is open');
            await lib(h, 'open', home);
            await check('back from another graph');

            await h.reload();
            await h.view('computer');
            await ready(h);
            h.eq(await lib(h, 'openId'), home, 'the same graph opens after a restart');
            await check('after a restart');
            h.eq((await h.mock.log({ path: '/v1/chat/completions' })).length, asked, 'and no model was asked again');
            await h.screenshot('k48-shown-again');
        },
    },
];
