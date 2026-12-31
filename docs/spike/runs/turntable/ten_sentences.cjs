// The word `turntable` with the farm's model (MOTION_IDEAS_PLAN step 2): ten sentences that ask for a model shown for itself, then three that do not.
//
//   npm --prefix shell run build
//   node docs/spike/runs/turntable/ten_sentences.cjs <farm /v1 URL> <context per person> <model id> <models> <blender> [job,job…]
//
// <models>: a folder with one `<name>.md` (the list the client writes, ownBlend.ts ▸ sceneText) and one `<name>.blend` (the film's copy) per model; models.cjs
// beside this file makes them. The real agent (LOL_DSH_DIR, or the installed client's), one request at a time, asked what the film's panel asks. Then what it
// wrote goes to the real Blender, which checks the shot and draws nothing. Work goes to TURN_DATA (default <tmp>/lol-turntable).
const fs = require('fs'); const os = require('os'); const path = require('path'); const { spawnSync } = require('child_process'); const { pathToFileURL } = require('url');
const ROOT = path.resolve(__dirname, '..', '..', '..', '..'); const KIT = path.join(ROOT, 'shell', 'assets', 'blender-shot'); const S = require(path.join(ROOT, 'shell', 'build', 'main', 'studio.js'));
const [endpoint, ctx, model, models, blender, only] = process.argv.slice(2); if (!blender) { console.log('usage: node ten_sentences.cjs <farm /v1 URL> <context per person> <model id> <models> <blender> [job,…]'); process.exit(2); }

const JOBS = [
    ['chair.glb', 'La chaise tourne sur elle-même, sur un fond propre.', /turntable\(theirs\(\)\)/], ['chair.glb', 'Show the chair from all sides.'], ['chair.glb', 'Présente la chaise comme dans un catalogue.'],
    ['vase.glb', 'The vase turns slowly, in the light of a studio.'], ['vase.glb', 'Un plan produit du vase, rien d’autre.'], ['lying.obj', 'The chair turns once on itself. It lies on its side in my file: stand it up.', /turntable\([^)]*theirs\([^)]*\)[^)]*up ?= ?'-Y'/],
    ['several.gltf', 'Only the crate turns, nothing else is shown.', /turntable\(theirs\('crate'\)/], ['hall.obj', 'La maquette du bâtiment tourne sur elle-même, sur un fond uni.'], ['mirror.blend', 'Show the thing called Half alone, turning, like a product. Not the floor of my file.', /turntable\(theirs\('half'\)/],
    ['lamp.glb', 'Un tour complet de la lampe : le plan doit pouvoir passer en boucle.'],
    ['mirror.blend', 'The camera comes slowly nearer to the lid.', null], ['hall.obj', 'On survole le bâtiment comme un drone, de gauche à droite.', null], ['chair.glb', 'The chair falls from above and bounces on the ground.', null],
].map(([of, ask, want = /turntable\(/], i) => ({ n: i + 1, of, ask, want }));

const data = process.env.TURN_DATA || path.join(os.tmpdir(), 'lol-turntable'); const root = path.join(data, 'LOL Studio Projects'); fs.mkdirSync(root, { recursive: true });
const runtime = S.resolveRuntime(process.env, process.platform === 'win32' ? path.join(process.env.APPDATA || '', 'LlmOnLan') : path.join(os.homedir(), 'Library', 'Application Support', 'LlmOnLan')); if (!runtime) { console.log('No coding agent: install it from the client, or set LOL_DSH_DIR.'); process.exit(2); }
let onEmit = () => {};
const studio = S.createStudio({ dataDir: () => data, projectsRoot: () => root, runtime: () => runtime, emit: (m) => onEmit(m), farm: () => ({ endpoint, key: process.env.LOL_FARM_KEY || null, ctxPerSlot: Number(ctx), model }), seedSkills: path.join(ROOT, 'shell', 'assets', 'skills') });

/** What Blender's check says of the program, on the whole length; no picture is drawn. */
function checked(dir, scene, blend) {
    const at = path.join(dir, '..', `${path.basename(dir)}-check`); fs.mkdirSync(at, { recursive: true }); for (const f of ['lol3d.py', 'theirs.py']) fs.copyFileSync(path.join(KIT, f), path.join(at, f)); fs.writeFileSync(path.join(at, 'shot.py'), fs.readFileSync(path.join(KIT, 'shot.py'), 'utf8').replace(/^bpy\.ops\.render\.render\(animation=True\)/m, ''));
    fs.writeFileSync(path.join(at, 'scene.py'), scene); fs.writeFileSync(path.join(at, 'job.json'), JSON.stringify({ width: 1280, height: 720, fps: 30, seconds: 6, cpu: true, strict: true, theirs: blend, colours: { ground: '#efe9de', ink: '#16130f', a: '#e4502e', b: '#2a6f93', c: '#f0b32f', d: '#5b8c5a' } }));
    const r = spawnSync(blender, ['-b', '--factory-startup', '--disable-autoexec', '--offline-mode', '-t', '2', '--python-exit-code', '3', '-P', path.join(at, 'shot.py'), '--', at], { encoding: 'utf8', windowsHide: true }); return (r.stdout.split(/\r?\n/).filter((l) => l.startsWith('SHOT ')).pop() || `exit ${r.status}`).slice(0, 400);
}
async function one(job, film) {
    const id = `turn-${job.n}-${Math.random().toString(36).slice(2, 10).padEnd(8, '0')}`; const dir = path.join(root, id); const put = (f, b) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), b); }; const FROM = 'refs/blender/scene-1.md';
    const list = { title: 'A film', lang: 'fr', width: 1920, height: 1080, style: 'papier', palette: 'mer', shots: [{ id: '01-a', name: 'The model', seconds: 6, ask: job.ask, maker: 'blender', blender: { from: FROM } }] };
    put('film.json', `${JSON.stringify(list, null, 2)}\n`); put(FROM, fs.readFileSync(path.join(models, `${job.of}.md`), 'utf8')); put('look.mjs', 'export default {};\n');
    let said = ''; const t0 = Date.now(); const turnId = `turn-${job.n}-${t0}`; const over = new Promise((resolve) => { onEmit = (m) => { if (m.turnId !== turnId) return; if (m.done) resolve(m.done); if (m.rec && m.rec.kind === 'step' && m.rec.text) said = m.rec.text; }; });
    const a = await studio.prompt({ projectId: id, threadId: `t${t0}`, model, text: film.askShots(list, ['01-a']), maxTokens: 32768, turnId, vision: true }); if (!a.ok) return { ...job, right: false, end: `${a.code}: ${a.message}` };
    let late; const end = await Promise.race([over, new Promise((r) => { late = setTimeout(() => r({ reason: 'too long' }), 300000); })]); clearTimeout(late); if (end.reason === 'too long') { await studio.stop(); await new Promise((r) => setTimeout(r, 2000)); }
    let scene = ''; try { scene = fs.readFileSync(path.join(dir, 'shots', '01-a', 'scene.py'), 'utf8'); } catch { /* it wrote none */ } const s = Math.round((Date.now() - t0) / 1000); const check = scene ? checked(dir, scene, path.join(models, `${job.of}.blend`)) : 'no scene.py';
    return { ...job, s, end: end.reason, scene, check, said, word: job.want ? job.want.test(scene) : !!scene && !/turntable\(/.test(scene), clean: /"faults": \[\]/.test(check) };
}
(async () => {
    const film = await import(pathToFileURL(path.join(ROOT, 'shell', 'renderer', 'chat', 'projects', 'film.mjs')).href); const rows = [];
    for (const job of JOBS.filter((j) => !only || only.split(',').includes(String(j.n)))) { const r = await one(job, film); rows.push(r); console.log(`\n${r.word ? 'RIGHT' : 'WRONG'} ${r.n}. ${r.of}: ${r.ask} (${r.s} s, ${r.end})\n${String(r.scene).replace(/^/gm, '    ')}\n  Blender: ${r.check}\n  said: ${String(r.said).replace(/\s+/g, ' ').slice(0, 300)}`); fs.writeFileSync(path.join(data, 'rows.json'), JSON.stringify(rows.map((x) => ({ ...x, want: String(x.want) })), null, 1)); }
    await studio.dispose(); console.log(`\nthe word where it is right: ${rows.filter((r) => r.want && r.word).length} of ${rows.filter((r) => r.want).length}; not where it is not: ${rows.filter((r) => !r.want && r.word).length} of ${rows.filter((r) => !r.want).length}; Blender's check finds nothing: ${rows.filter((r) => r.clean).length} of ${rows.length}`); process.exit(0);
})();
