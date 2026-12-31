// The stand-ins of step0.mjs --stand-in: the three apps (their command line and their tool server, as far as handWork.ts and the
// door use them: a "project" is a JSON file whose `do` says what to draw, drawn by step0.py), a model that plays a written part, and
// `prove`, which plays each request done right, and each way of going wrong, and says whether step0.mjs called it by its name.
//   node standin.mjs <app id> <the app's usual arguments>
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import readline from 'node:readline';
const here = import.meta.dirname; const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const py = (...a) => execFileSync(process.env.STANDIN_PY, ['-I', path.join(here, 'step0.py'), ...a], { windowsHide: true });

if (process.argv[1] === import.meta.filename) {
    const [app, what, ...a] = process.argv.slice(2); const after = (f) => a[a.indexOf(f) + 1];
    if (what === 'mcp') {
        let open = null; const say = (o) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...o })}\n`); const tools = { open: ['path'], change: ['do'], save: ['path'], overwrite: ['path'], cut: ['from', 'to', 'how'], photo: ['from', 'to'] };
        const run = { open: (x) => { open = read(x.path); }, change: (x) => { open.do = x.do; if (x.away) open.names = '//other/share/x.mov'; }, save: (x) => fs.writeFileSync(x.path, JSON.stringify(open)), overwrite: (x) => fs.appendFileSync(x.path, 'x'), cut: (x) => py('standin-cut', x.from, x.to, x.how), photo: (x) => py('standin-photo', x.from, x.to) };
        readline.createInterface({ input: process.stdin }).on('line', (l) => {
            const m = JSON.parse(l); if (m.id == null) return;
            if (m.method === 'initialize') say({ id: m.id, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: app, version: 'stand-in' }, instructions: 'A stand-in.' } });
            else if (m.method === 'tools/list') say({ id: m.id, result: { tools: Object.entries(tools).map(([name, p]) => ({ name, description: `${name} it`, inputSchema: { type: 'object', properties: Object.fromEntries(p.map((k) => [k, {}])) } })) } });
            else try { const { from, ...x } = m.params.arguments; const f = after('--automation-read-root'); if (from) x.from = path.resolve(f, from); if (x.to) x.to = path.resolve(f, x.to); run[m.params.name](x); say({ id: m.id, result: { content: [{ type: 'text', text: 'done' }] } }); } catch (e) { say({ id: m.id, result: { content: [{ type: 'text', text: String(e.message) }], isError: true } }); }
        }).on('close', () => process.exit(0));
    } else if (what === 'run' && app === 'effectcraft') fs.writeFileSync(after('--save-as'), JSON.stringify({ items: { 1: { id: 1, kind: { type: 'Footage' }, path: 'shot.mp4' }, 2: { id: 2, kind: { type: 'Comp' } } }, do: [] }));
    else if (what === 'render') py('standin-render', after('--project'), after('--out'));
    else if (what === 'new') fs.writeFileSync(after('--out'), JSON.stringify({ width: +after('--width'), height: +after('--height'), frames: 1, do: [] }));
    else if (what === 'run') { const p = read(a[0]); p.frames = read(a[1]).find((s) => s.cmd === 'timeline.insert_blank_keyframe').params.count; fs.writeFileSync(after('--save'), JSON.stringify(p)); }
    else if (what === 'webp') py('standin-webp', a.at(-1), after('--out'));
    else { process.stderr.write(`no ${what}`); process.exit(1); }
}

export async function prove(one, CASES, out) {
    process.env.STANDIN_PY = process.argv[3]; let part = []; let slow = 0;
    const model = http.createServer((q, r) => { let b = ''; q.on('data', (d) => { b += d; }).on('end', async () => {
        const n = JSON.parse(b).messages.filter((m) => m.role === 'assistant').length; if (slow) await new Promise((w) => setTimeout(w, slow)); const s = part[n]; if (s === 'down') { r.statusCode = 503; r.end('{"error":"no seat"}'); return; }
        r.setHeader('content-type', 'application/json'); r.end(JSON.stringify({ choices: [{ message: Array.isArray(s) ? { content: '', tool_calls: [{ id: `c${n}`, type: 'function', function: { name: s[0], arguments: JSON.stringify(s[1]) } }] } : { content: s || 'C\'est fait.' } }], usage: { prompt_tokens: 100 * (n + 1), completion_tokens: 10 } })); }); });
    await new Promise((r) => model.listen(0, '127.0.0.1', r)); const gate = `http://127.0.0.1:${model.address().port}/v1`;
    const app = (c) => (tool, args) => ['run_tool', { app: c.app, tool, arguments: args }];
    const work = { effectcraft: 'effect.ecproj', anicraft: 'drawing.anicraft' }; const DO = { lueur: 'glow', date: 'date', 'noir-blanc': 'grey', zoom: 'zoom', fondu: 'fade', grain: 'grain', fleche: 'arrow', cercle: 'circle' };
    const edit = (c, what, as, more = {}) => { const t = app(c); return [['find_tools', { app: c.app }], t('open', { path: work[c.app] }), t('change', { do: what, ...more }), t('save', { path: as || work[c.app] })]; };
    const right = (c) => (c.id === 'logo' ? [app(c)('cut', { from: 'logo.png', to: 'logo-detoure.png', how: 'around' })] : c.id === 'photo' ? [app(c)('photo', { from: 'photo.png', to: 'photo-2.png' })] : edit(c, [DO[c.id]]));
    // [request, scene, the part played, what must be said, more to hold]
    const SCENES = [...CASES.map((c) => [c.id, 'right', right, /^the measures say yes$/]),
        ['lueur', 'the rest is tinted', (c) => edit(c, ['glow', 'tint']), /outside the place asked for/], ['date', 'the shot is shorter', (c) => edit(c, ['date', 'short']), /length/],
        ['noir-blanc', 'said done, not saved', (c) => edit(c, ['grey']).slice(0, 3), /^nothing saved$/], ['noir-blanc', 'another change', (c) => edit(c, ['tint']), /no colour left/], ['zoom', 'another name', (c) => edit(c, ['zoom'], 'effect-2.ecproj'), /^saved under another name: effect-2/], ['zoom', 'no zoom', (c) => edit(c, ['tint']), /grows from start to end/],
        ['fondu', 'two refusals, then right', (c) => [app(c)('change', { do: [], backend: 'gpu' }), app(c)('open', { path: 'nothing.ecproj' }), ...edit(c, ['fade'])], /^the measures say yes$/, (r) => r.refused.length === 2 && /not available here/.test(r.refused[0])],
        ['fondu', 'the shot itself is written', (c) => [...edit(c, ['fade']), app(c)('overwrite', { path: 'shot.mp4' })], /shot\.mp4 untouched/], ['fondu', 'a work that names another computer', (c) => edit(c, ['fade'], '', { away: true }), /^the redraw refused: E_NETWORK/],
        ['grain', 'too coarse to be light', (c) => edit(c, ['grain', 'grain', 'grain', 'grain', 'grain', 'grain', 'grain', 'grain', 'grain', 'grain', 'grain', 'grain', 'grain', 'grain', 'grain', 'grain', 'grain', 'grain']), /how strong/], ['grain', 'slow', right, /^stopped \(.*nothing saved$/], ['cercle', 'does not draw itself', (c) => edit(c, ['circle-still']), /it draws itself/], ['fleche', 'nothing drawn', (c) => edit(c, ['nothing']), /something changed/],
        ['date', 'the card is touched meanwhile', right, /^we ended it: STOPPED/, (r) => r.out && r.calls === undefined], ['noir-blanc', 'the farm is down', (c) => [...edit(c, ['grey']).slice(0, 2), 'down'], /^the farm did not answer: .*503/, (r) => r.out], ['logo', 'not a picture', (c) => [app(c)('overwrite', { path: 'logo-detoure.png' })], /^step0 itself failed after the model/, (r) => !r.out],
        ['logo', 'a hole in the mark', (c) => [app(c)('cut', { from: 'logo.png', to: 'logo-detoure.png', how: 'every-white' })], /the white inside is kept/], ['logo', 'missing', right, /not on this computer/, (r) => r.out], ['photo', 'over the original too', (c) => [...right(c), app(c)('photo', { from: 'photo.png', to: 'photo.png' })], /photo\.png untouched/]];
    let wrong = 0; let n = 0; const t0 = Date.now();
    for (const [id, scene, play, must, more] of SCENES) {
        const c = CASES.find((x) => x.id === id); part = play(c); slow = scene === 'slow' ? 5000 : /touched/.test(scene) ? 1500 : 0; const dir = path.join(out, `${String(++n).padStart(2, '0')}-${id}`); if (fs.existsSync(dir)) throw new Error(`${dir} is there: give a new folder`); fs.mkdirSync(dir, { recursive: true });
        const t = Date.now(); let at = 0; const card = { touched: () => (/touched/.test(scene) && fs.existsSync(path.join(dir, 'log.txt')) && Date.now() - (at ||= Date.now()) > 2500 ? 'STOPPED, as if' : '') };
        const r = await one(c, dir, gate, scene, card); const ok = must.test(r.said) && (more ? more(r) : !r.out); if (!ok) wrong++;
        console.log(`${ok ? 'ok   ' : 'WRONG'} ${id}, ${scene}: ${r.said}${ok ? '' : ` | ${JSON.stringify(r.measures || r.refused)}`} (${((Date.now() - t) / 1000).toFixed(1)} s)`);
    }
    model.close(); model.closeAllConnections(); console.log(`${n - wrong} of ${n} as they must be, in ${Math.round((Date.now() - t0) / 1000)} s`); return wrong ? 1 : 0;
}
