// @ts-check
// SVG_TRACE_PLAN step 2: the Trace box, driven in the real client against the mock farm (test/mock/services.js
// `svgMock`, the gate's contract). An Image box's picture goes to the farm's SVG tracer and the SVG comes back, as
// text with the `svg` format, into a Preview. A farm without the tracer says so, and nothing is sent.

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];

const parts = (/** @type {any} */ h) => h.eval(() => {
    const out = {};
    for (const p of window.LolComputer.debug.computer.state().parts) out[p.id] = { state: p.state, error: p.error, value: p.value };
    return out;
});
const settled = (/** @type {any} */ h) => h.waitFor(() => (window.LolComputer.debug.computer.running() ? null : true), { timeout: 30000 });

/** A real PNG, painted in the page: nothing is fetched. */
const picture = (/** @type {any} */ h) => h.eval(async () => {
    const c = document.createElement('canvas'); c.width = 48; c.height = 32;
    const x = c.getContext('2d'); x.fillStyle = '#2e75b6'; x.fillRect(0, 0, 48, 32); x.fillStyle = '#e67e22'; x.fillRect(8, 8, 12, 20);
    const blob = await new Promise((done) => c.toBlob(done, 'image/png'));
    const url = await new Promise((done) => { const r = new FileReader(); r.onload = () => done(String(r.result || '')); r.readAsDataURL(blob); });
    return { dataUrl: url, name: 'chart.png', w: 48, h: 32 };
});

export default [
    {
        name: 'k31-trace-a-picture-redrawn-as-an-svg-by-the-farm-into-a-preview',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.computer.trace(false);
            await h.view('computer');
            await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() ? true : null), { timeout: 20000 });
            const img = await h.computer.place('image', 60, 80);
            await h.computer.set(img, await picture(h));
            const tr = await h.computer.place('trace', 440, 80);
            h.assert(await h.computer.wire(img, tr, 'in'), 'an Image box wires into a Trace box');
            const view = await h.computer.place('preview', 800, 80);
            await h.computer.set(view, { mode: 'svg' });
            h.assert(await h.computer.wire(tr, view, 'content'), 'and the Trace box into a Preview');

            // No tracer on this farm: a sentence, and nothing sent.
            await h.computer.run({});
            await settled(h);
            let live = await parts(h);
            h.eq(live[tr].state, 'error');
            h.assert(/no SVG tracer/.test(String(live[tr].error)), `says the farm has no SVG tracer: ${live[tr].error}`);
            h.eq((await h.mock.log({ path: '/svg/trace' })).length, 0, 'nothing was sent');

            // With it: the picture goes once, as a drawing; the SVG comes back sanitised, with its format, into the Preview.
            await h.computer.trace(true);
            await h.computer.run({});
            await settled(h);
            live = await parts(h);
            h.eq(live[tr].state, 'done', `traced: ${live[tr].error}`);
            h.eq(live[tr].value.kind, 'text');
            h.eq(live[tr].value.format, 'svg', 'marked as an SVG, so a Preview in automatic draws it');
            h.assert(/^<svg[\s>]/.test(String(live[tr].value.data)) && /mock drawing \d+ bytes/.test(String(live[tr].value.data)), `the farm's SVG for THIS picture: ${String(live[tr].value.data).slice(0, 160)}`);
            h.eq(live[view].state, 'done', `the Preview drew it: ${live[view].error}`);
            h.eq((await h.mock.log({ path: '/svg/trace' })).length, 1, 'one upload');
            const note = await h.eval((id) => {
                const el = document.querySelector(`#lolcomputer .graph-part[data-id="${id}"] .graph-trace-note`);
                return el ? el.textContent : null;
            }, tr);
            h.assert(/Traced in \d+ s \(42 tokens\)/.test(String(note)), `the box says how it went: ${note}`);

            // A photo: the kind travels with the picture.
            await h.computer.set(tr, { kind: 'photo' });
            await h.computer.run({});
            await settled(h);
            live = await parts(h);
            h.eq(live[tr].state, 'done', `traced as a photo: ${live[tr].error}`);
            h.assert(/mock photo \d+ bytes/.test(String(live[tr].value.data)), 'the farm was told it is a photo');

            // Stop while the farm draws (HUMAN_TESTS A36 step 5; COMPUTER_STOP_PLAN): the run ends at once, cancelled,
            // and the next Run all traces again.
            await h.mock.state({ svgSlowMs: 20000 });
            await h.computer.set(tr, { kind: 'drawing' });   // a change, so Run all has a box to run
            await h.eval(() => {
                window.__k31 = null;
                Promise.resolve(window.LolComputer.debug.computer.run({})).then((r) => { window.__k31 = r; }, (e) => { window.__k31 = { error: String((e && e.message) || e) }; });
                return true;
            });
            // The box's live line says the farm is drawing: the picture went, the farm holds the request.
            await h.waitFor(() => {
                const el = document.querySelector('#lolcomputer .graph-part[data-type="trace"] .graph-trace-note');
                return el && /drawing/.test(el.textContent || '') ? true : null;
            }, { timeout: 10000 });
            const stopAt = Date.now();
            await h.computer.stop();
            const stopped = await h.waitFor(() => (window.__k31 === null ? null : window.__k31), { timeout: 10000 });
            const took = Date.now() - stopAt;
            h.eq(stopped.cancelled, true, `Stop ended the run: ${JSON.stringify(stopped).slice(0, 200)}`);
            h.assert(took < 1000, `at once: ${took} ms after Stop, not after the farm's 20 s`);
            await h.mock.state({ svgSlowMs: 0 });
            await h.computer.run({});
            await settled(h);
            live = await parts(h);
            h.eq(live[tr].state, 'done', `and the next Run all traces: ${live[tr].error}`);
        },
    },
];
