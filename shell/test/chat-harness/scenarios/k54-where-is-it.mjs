// @ts-check
// COMPUTER_SENSES_PLAN step 1, "Where is it?": a picture and a few words in, boxes out, drawn on the picture. The model is the
// stand-in's; what the farm's own model finds is measured by docs/spike/runs/where_is_it.mjs.

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 200"><rect width="400" height="200" fill="#ffffff"/><rect x="40" y="50" width="80" height="100" fill="#20304a"/></svg>';

/** The box's face: its line, and the colours of the drawn picture where the box should be and where nothing should. */
const face = (/** @type {any} */ h, /** @type {string} */ id) => h.eval((pid) => {
    const at = document.querySelector(`#lolcomputer .graph-part[data-id="${pid}"] .graph-ins-found`);
    if (!at || /** @type {any} */ (at).hidden) return null;
    const c = /** @type {any} */ (at.querySelector('canvas'));
    const g = c.getContext('2d');
    const px = (x, y) => Array.from(g.getImageData(Math.round(x * c.width), Math.round(y * c.height), 1, 1).data).slice(0, 3).join(',');
    const r = c.getBoundingClientRect();
    const box = at.closest('.graph-part').getBoundingClientRect();
    return { line: at.querySelector('p').textContent, w: c.width, h: c.height, edge: px(0.1, 0.5), inside: px(0.2, 0.5), away: px(0.8, 0.5), shown: r.height > 60 && r.bottom <= box.bottom + 1, schema: at.parentElement.querySelector('.graph-ins-schema').hidden };
}, id);

export default [
    {
        name: 'k54-where-is-it-draws-the-boxes-on-the-picture',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.view('computer');
            await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() ? true : null), { timeout: 20000 });
            const settle = async (/** @type {string} */ id) => {
                await h.waitFor((pid) => {
                    const dbg = window.LolComputer.debug.computer;
                    const p = dbg.doc().parts.find((x) => x.id === pid);
                    return !dbg.running() && p && (p.state === 'done' || p.state === 'error') ? true : null;
                }, { timeout: 30000, args: [id] });
                return (await h.computer.doc()).parts.find((/** @type {any} */ p) => p.id === id);
            };
            const view = await h.computer.place('preview', 40, 60);
            // As a person finds it: the ＋ menu, by what they want.
            await h.computer.menu.open();
            const rows = await h.computer.menu.search('find');
            h.assert(rows.slice(0, 2).some((/** @type {any} */ r) => r.entry === 'where-is-it'), `"find" puts it at the top: ${rows.map((/** @type {any} */ r) => r.entry)}`);
            const where = await h.computer.menu.pick('where-is-it');
            await h.computer.set(view, { mode: 'svg', source: SVG });
            await h.computer.set(where, { instruction: 'the dark square', model: 'mock-vision-echo' });
            await h.computer.wire(view, where, 'in');

            await h.mock.state({ jsonReply: JSON.stringify({ found: [{ what: 'square', left: 100, top: 250, right: 300, bottom: 750 }] }) });
            await h.click('#lolcomputer .comp-run-all');
            const done = await settle(where);
            h.eq(done.state, 'done', `it ran: ${done.error}`);
            h.eq(JSON.stringify(done.value.data), JSON.stringify({ count: 1, found: [{ what: 'square', x: 0.1, y: 0.25, w: 0.2, h: 0.5 }] }), 'the boxes are parts of the picture');
            const shown = () => h.waitFor((pid) => { const e = /** @type {any} */ (document.querySelector(`#lolcomputer .graph-part[data-id="${pid}"] .graph-ins-found`)); return e && !e.hidden ? true : null; }, { timeout: 5000, args: [where] });
            await shown();
            const seen = await face(h, where);
            h.eq(seen.line, '1 found');
            h.assert(seen.shown, 'and all of it fits in the box as it is placed');
            h.assert(seen.schema, 'the answer shape is not the person\'s to fill in');
            h.eq(seen.away, '255,255,255', 'the picture is under the boxes');
            h.assert(seen.edge !== seen.inside && seen.edge !== '255,255,255', `a line is drawn where the box says: ${JSON.stringify(seen)}`);
            await h.screenshot('k54-where-is-it');

            // Another picture: the old boxes go at once, they are not of this one.
            await h.computer.set(view, { source: SVG.replace('x="40"', 'x="240"') });
            h.eq(await face(h, where), null, 'the boxes of the picture before are gone');

            // Not in the picture is an answer.
            await h.mock.state({ jsonReply: JSON.stringify({ found: [] }) });
            await h.click('#lolcomputer .comp-run-all');
            const none = await settle(where);
            h.eq(JSON.stringify(none.value.data), JSON.stringify({ count: 0, found: [] }));
            await shown();
            h.eq((await face(h, where)).line, 'Not in the picture.');
        },
    },
];
