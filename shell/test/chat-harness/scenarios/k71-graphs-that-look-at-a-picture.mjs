// @ts-check
// The two vision graphs that need no model (owner, 2027-01-01), opened from the Learn shelf by a real click and run by the real Run all:
//   1. "See an edge": four steps, each with its picture; the number of the Text box decides how many lines are left.
//   2. "What changed?": the boxes are where the mug was, where it is, where the small orange was and where the red pen is, and nowhere else.

const idOf = (/** @type {any} */ doc, /** @type {string} */ type, /** @type {number} */ nth = 0) => doc.parts.filter((/** @type {any} */ p) => p.type === type)[nth].id;

async function openTemplate(/** @type {any} */ h, /** @type {string} */ id, /** @type {string} */ title) {
    await h.view('computer');
    await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() ? true : null), { timeout: 20000 });
    if (!await h.eval((x) => { const b = document.querySelector(`[data-template="${x}"]`); return !!(b && b.getClientRects().length); }, id)) await h.click('#lolcomputer .comp-learn');
    await h.click(`[data-template="${id}"]`);
    await h.waitFor((want) => (window.LolComputer.debug.computer.doc().title === want ? true : null), { timeout: 15000, args: [title] });
}

async function runAll(/** @type {any} */ h) {
    await h.click('#lolcomputer .comp-run-all');
    await h.waitFor(() => {
        const dbg = window.LolComputer.debug.computer;
        return !dbg.running() && dbg.doc().parts.every((p) => !['code', 'preview'].includes(p.type) || p.state === 'done' || p.state === 'error') ? true : null;
    }, { timeout: 60000 });
    const doc = await h.computer.doc();
    h.eq(doc.parts.filter((/** @type {any} */ p) => p.state === 'error').map((/** @type {any} */ p) => `${p.settings.about || p.type}: ${p.error}`), [], 'every box ran');
    return doc;
}

/** The part of a box's picture that is darker than 128, 0 to 1. */
const dark = (/** @type {any} */ h, /** @type {string} */ id) => h.eval(async (x) => {
    const p = window.LolComputer.debug.computer.doc().parts.find((q) => q.id === x);
    const url = /href="([^"]+)"/.exec(String(p.value.text || p.value.data || ''))[1]; const img = new Image(); img.src = url; await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d'); c.drawImage(img, 0, 0);
    const d = c.getImageData(0, 0, img.width, img.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 128) n += 1;
    return n / (d.length / 4);
}, id);

export default [
    {
        name: 'k71-see-an-edge-runs-with-no-farm-and-its-number-decides',
        needsMock: true,
        timeoutMs: 120000,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await openTemplate(h, 'see-an-edge', 'See an edge');
            let doc = await runAll(h);
            const shown = await h.eval(() => [...document.querySelectorAll('#lolcomputer .graph-part')].filter((el) => el.querySelector('img[src^="data:image/svg+xml"]')).length);
            h.eq(shown, 4, 'a picture after each of the four steps');
            // The picture has the room: the SVG round a photo is a wall of letters, folded behind "Show code" (it took 2/5 of the box, and the pictures were stamps).
            const faces = await h.eval(() => [...document.querySelectorAll('#lolcomputer .graph-part[data-type="preview"]')].map((el) => ({ letters: [...el.querySelectorAll('textarea')].some((a) => a.getClientRects().length > 0), high: Math.round(el.querySelector('img').getBoundingClientRect().height) })));
            h.assert(faces.every((/** @type {any} */ f) => !f.letters && f.high > 90), `the pictures are large and their code folded: ${JSON.stringify(faces)}`);
            await h.screenshot('k71-see-an-edge');
            const last = idOf(doc, 'code', 3); const number = idOf(doc, 'note');
            const at40 = await dark(h, last);
            h.assert(at40 > 0.01 && at40 < 0.15, `lines, not a stain: ${at40}`);
            await h.computer.set(number, { text: '15' }); doc = await runAll(h); const at15 = await dark(h, last);
            await h.computer.set(number, { text: '120' }); doc = await runAll(h); const at120 = await dark(h, last);
            h.assert(at15 > at40 && at40 > at120 && at120 > 0, `a low number keeps more: ${at15} > ${at40} > ${at120}`);
        },
    },
    {
        name: 'k71-what-changed-boxes-what-moved-and-nothing-else',
        needsMock: true,
        timeoutMs: 120000,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await openTemplate(h, 'what-changed', 'What changed?');
            const doc = await runAll(h);
            await h.screenshot('k71-what-changed');
            const { groups } = doc.parts.find((/** @type {any} */ p) => p.id === idOf(doc, 'code', 2)).value.data;
            h.note && h.note(JSON.stringify(groups));
            // The middles, in parts of the picture, of what we moved in Blender.
            const moved = { 'the small orange that is gone': [0.31, 0.44], 'the mug, where it was': [0.72, 0.57], 'the mug, where it is': [0.47, 0.29], 'the red pen': [0.73, 0.86] };
            const inside = (/** @type {any} */ g, /** @type {number[]} */ [x, y]) => x >= g.x && x <= g.x + g.w && y >= g.y && y <= g.y + g.h;
            h.eq(groups.length, 4, `one box for each change: ${JSON.stringify(groups)}`);
            for (const [what, at] of Object.entries(moved)) h.eq(groups.filter((/** @type {any} */ g) => inside(g, at)).length, 1, `${what} is in a box: ${JSON.stringify(groups)}`);
        },
    },
    {
        name: 'k71-a-heavy-photo-goes-through-and-its-picture-is-handed-on',
        needsMock: true,
        timeoutMs: 120000,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await openTemplate(h, 'what-changed', 'What changed?');
            // All grain: the worst a photo can be, at the size an Image box lets in.
            const grain = await h.eval(() => [0, 1].map((s) => {
                const c = Object.assign(document.createElement('canvas'), { width: 1024, height: 1024 }); const g = /** @type {any} */ (c.getContext('2d')); const d = g.createImageData(1024, 1024);
                for (let i = 0; i < d.data.length; i += 4) { const b = 90 + 60 * Math.sin(i / 9000 + s); for (let k = 0; k < 3; k += 1) d.data[i + k] = b + Math.random() * 90; d.data[i + 3] = 255; }
                g.putImageData(d, 0, 0); return c.toDataURL('image/jpeg', 0.85);
            }));
            h.assert(grain[0].length > 500000, `a heavy photo: ${grain[0].length}`);
            for (const n of [0, 1]) await h.computer.set(idOf(await h.computer.doc(), 'image', n), { dataUrl: grain[n], name: 'grain.jpg', w: 1024, h: 1024 });
            const doc = await runAll(h);
            const last = doc.parts.find((/** @type {any} */ p) => p.id === idOf(doc, 'preview', 3)).value;
            h.eq(last && last.kind, 'image', 'the last picture can be wired into an Instruction, as the green note says');
        },
    },
];
