// @ts-check
// LOLVIBE_SKILLS_PLAN step 3: the `computer-box` skill's code draws in the Computer's real guest, built through the
// MCP tools the skill names (the door main's MCP server calls, as k19 does). The skill's two code blocks are read
// from its SKILL.md, so a change to the skill is what this checks:
//   1. its scene, placed with add_box `three` and {source}, runs (state done) and its picture is not background;
//   2. its Code box, fed {light: 512} by another Code box and wired into a `three` box's `content`, makes a scene
//      that draws too (the data path the skill teaches: a Preview draws what arrives as code).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets', 'skills', 'computer-box', 'SKILL.md');
const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const pause = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

/** The skill's ```js blocks, in order. */
function blocks() {
    const md = fs.readFileSync(SKILL, 'utf8').replace(/\r\n/g, '\n');
    return [...md.matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1]);
}

async function open(/** @type {any} */ h) {
    await h.view('computer');
    await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() ? true : null), { timeout: 20000 });
}
const tool = (/** @type {any} */ h, /** @type {string} */ name, /** @type {any} */ args) => h.eval((n, a) => window.LolComputer.debug.mcp(n, a), name, args || {});
const json = (/** @type {any} */ out) => JSON.parse(out.text);

/** The share of a Preview box's picture that is not its background (the top-left pixel's colour); 0 while it has
 * none. A smooth, lit sphere is few colours once rounded, so this counts what was drawn, not how many colours. */
const drawn = (/** @type {any} */ h, /** @type {string} */ id) => h.eval(async (pid) => {
    const img = /** @type {any} */ (document.querySelector('#lolcomputer .graph-part[data-id="' + pid + '"] .graph-preview-tile'));
    if (!img || !img.getAttribute('src')) return 0;
    const im = new Image();
    await new Promise((resolve, reject) => { im.onload = resolve; im.onerror = reject; im.src = img.getAttribute('src'); });
    const c = document.createElement('canvas');
    c.width = 160; c.height = 120;
    const g = /** @type {any} */ (c.getContext('2d'));
    g.drawImage(im, 0, 0, 160, 120);
    const d = g.getImageData(0, 0, 160, 120).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) {
        if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 36) n++;
    }
    return n / (160 * 120);
}, id);

export default [
    {
        name: 'k43-computer-box-the-skills-scene-and-its-data-path-draw-in-the-guest',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const [scene, coder] = blocks();
            h.assert(scene && /lol\.orbit\(camera\)/.test(scene) && !/\bimport\b/.test(scene), 'the skill\'s scene: lol.orbit, no import');
            h.assert(coder && /inputs\.in/.test(coder) && /return/.test(coder), 'the skill\'s Code box body');

            await h.fresh();
            await open(h);
            h.assert(json(await tool(h, 'new_graph', { title: 'computer-box skill' })).id, 'a new graph');

            // 1. The scene as a three box, the way the skill tells the agent to place it.
            const box = json(await tool(h, 'add_box', { type: 'three', settings: { source: scene } }));
            h.eq(box.type, 'preview', 'the `three` key is a Preview box');
            const ran = json(await tool(h, 'run_graph'));
            const one = ran.boxes.find((/** @type {any} */ b) => b.id === box.id);
            h.eq([one.state, one.error], ['done', null], `the skill's scene draws: ${JSON.stringify(one)}`);
            let n1 = 0;
            for (let i = 0; i < 40 && n1 <= 0.02; i++) { n1 = await drawn(h, box.id); if (n1 <= 0.02) await pause(250); }
            h.assert(n1 > 0.02, `its picture shows the planet and the moon: ${(n1 * 100).toFixed(1)} % is not background`);

            // 2. The data path: a reading arrives, the skill's Code box writes the scene with the number in it.
            const reading = json(await tool(h, 'add_box', { type: 'code', settings: { code: 'return { light: 512 };' } }));
            const writer = json(await tool(h, 'add_box', { type: 'code', settings: { code: coder, about: 'the skill\'s scene writer' } }));
            const view = json(await tool(h, 'add_box', { type: 'three', settings: { source: '' } }));
            h.eq(json(await tool(h, 'connect_boxes', { from: reading.id, to: writer.id, port: 'in' })).port, 'in');
            h.eq(json(await tool(h, 'connect_boxes', { from: writer.id, to: view.id, port: 'content' })).port, 'content');
            const ran2 = json(await tool(h, 'run_graph'));
            const by = (/** @type {string} */ id) => ran2.boxes.find((/** @type {any} */ b) => b.id === id);
            h.eq(by(writer.id).state, 'done', `the Code box ran: ${JSON.stringify(by(writer.id))}`);
            h.assert(/BoxGeometry\(1, 2, 1\)/.test(String(by(writer.id).value)), `the reading is in the code it wrote (512 / 256 = 2): ${String(by(writer.id).value).slice(0, 200)}`);
            h.eq([by(view.id).state, by(view.id).error], ['done', null], `the three box drew what arrived: ${JSON.stringify(by(view.id))}`);
            let n2 = 0;
            for (let i = 0; i < 40 && n2 <= 0.02; i++) { n2 = await drawn(h, view.id); if (n2 <= 0.02) await pause(250); }
            h.assert(n2 > 0.02, `its picture shows the bar: ${(n2 * 100).toFixed(1)} % is not background`);
        },
    },
];
