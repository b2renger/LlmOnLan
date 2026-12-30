// The creative apps for real (src/main/appsDoor.ts), on the computer this runs on: for each id given, is it found, does its
// Test connection answer, and does VectorCraft draw a star and export it into the chat's folder? .github/workflows/mac-apps.yml
// runs it on a Mac after installing them. By hand, from shell/ after `npm run build`: node test/real-apps.cjs vectorcraft pdfcraft
const fs = require('fs'); const os = require('os'); const path = require('path');
const { makeAppsDoor, APPS } = require('../build/main/appsDoor.js');
const ids = process.argv.slice(2).length ? process.argv.slice(2) : APPS.filter((r) => r.args).map((r) => r.id);
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-real-apps-'));
const door = makeAppsDoor({ root: () => root, on: () => true, suggest: () => true, askFile: async () => 'open', secret: 'x', base: 'http://127.0.0.1:1' });
(async () => {
    let bad = 0;
    for (const id of ids) {
        const row = door.list().find((r) => r.id === id); const t0 = Date.now();
        const r = row ? await door.test(id) : { ok: false, why: 'no such app' };
        let job = '';
        if (r.ok && id === 'vectorcraft') {
            const run = (tool, args) => door.face('real-apps').call('run_tool', { app: id, tool, arguments: args });
            const said = [await run('draw_shape', { shape: 'star', cx: 200, cy: 200, radius1: 150, radius2: 60, points: 5, fill: '#e0533d', stroke: 'none' }), await run('export', { path: 'star.svg', format: 'svg' })];
            const file = fs.readdirSync(root, { recursive: true }).map(String).find((f) => f.endsWith('star.svg'));
            const svg = file ? fs.readFileSync(path.join(root, file), 'utf8') : '';
            job = /<(path|polygon)/.test(svg) ? `; star.svg, ${svg.length} characters` : `; NO DRAWING: ${said.map((s) => s.text.slice(0, 400)).join(' | ')}`;
            if (!/<(path|polygon)/.test(svg)) { r.ok = false; r.why = 'it answers, and drew nothing'; }
        }
        if (!r.ok) bad++;
        console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${id}: ${r.ok ? `${r.version}, ${r.tools} tools` : r.why}${job} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
    }
    await door.stop(); fs.rmSync(root, { recursive: true, force: true });
    process.exit(bad ? 1 : 0);
})();
