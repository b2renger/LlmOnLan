// @ts-check
// The sheet that a box opens under its button (the boards of a Receive box, the things of a Home box) has the keys as soon as it is there. Left on the button, they
// went to the graph: with the box selected, the first Escape only unselected it, and the words typed to search the home went nowhere.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const LIST = '.graph-board-list';
const gone = (/** @type {any} */ h, /** @type {string} */ whose) => h.waitFor((/** @type {string} */ s) => (document.querySelector(s) ? null : true), { timeout: 3000, args: [LIST] }).catch(() => { throw new Error(`one Escape did not close the sheet of ${whose}`); });
/** Selected as a person does it, by its title; then its button. */
async function open(/** @type {any} */ h, /** @type {string} */ id) {
    const box = `#lolcomputer .graph-part[data-id="${id}"]`; await h.input.click(`${box} .graph-part-title`);
    await h.waitFor((/** @type {string} */ i) => (window.LolComputer.debug.computer.state().selected.includes(i) ? true : null), { args: [id] });
    await h.input.click(`${box} .graph-board-choose`); await h.waitFor((/** @type {string} */ s) => (document.querySelector(`${s} button`) ? true : null), { args: [LIST] });
}

export default [
    {
        name: 'k75-one-escape-closes-the-sheet-of-a-selected-box',
        needsMock: true,
        timeoutMs: 60000,
        allowConsoleErrors: [/Failed to load resource/, /net::ERR_/],
        async run(/** @type {any} */ h) {
            const states = [['light.studio', 'Studio ceiling', 'off'], ['sensor.hall', 'Hall temperature', '19']].map(([entity_id, friendly_name, state]) => ({ entity_id, state, attributes: { friendly_name } }));
            const home = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(q.url === '/api/states' ? states : q.url === '/api/config' ? { location_name: 'School', version: '2026.12' } : [])); });
            await new Promise((ok) => { home.listen(0, '127.0.0.1', () => ok(0)); }); const link = path.join(h.tmpDir, 'home-link.json');
            try {
                fs.writeFileSync(link, JSON.stringify({ url: `http://127.0.0.1:${/** @type {any} */ (home.address()).port}`, token: 'not-a-real-one' }));
                await h.fresh(); await h.view('computer'); await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() ? true : null), { timeout: 20000 });
                await h.eval(() => { Object.defineProperty(navigator, 'serial', { configurable: true, value: { getPorts: async () => [], requestPort: () => { window.dispatchEvent(new Event('harness-serial')); return new Promise(() => {}); } } }); return true; });

                const board = await h.computer.place('receive', 40, 40); await open(h, board); await h.input.key('Escape'); await gone(h, 'the boards');
                const room = await h.computer.place('home', 480, 40); await open(h, room); await h.input.key('Escape'); await gone(h, 'the home');
                await open(h, room); await h.input.type('hall');
                h.eq(await h.eval((/** @type {string} */ s) => [/** @type {any} */ (document.querySelector(`${s} input`)).value, document.querySelectorAll(`${s} .graph-home-row`).length], LIST), ['hall', 1], 'the words typed at once search the home');
                h.eq((await h.computer.doc()).parts.length, 2);
            } finally { fs.rmSync(link, { force: true }); home.close(); }
        },
    },
];
