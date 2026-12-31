// The tool `files` with the farm's model (AGENT_COMMANDS_PLAN step 1, its last check): ten requests a person would type, six in
// LOL Vibe, four in LOL Motion, three of them in French. Six need the tool, two must be refused, two do not need it.
//
//   npm --prefix shell run build        # once: the runner uses the built studio.js
//   node docs/spike/runs/agent-commands/files_ten_jobs.cjs <farm /v1 URL> <context per person> <model id> [job,job…] [--rounds n]
//
// The real agent (LOL_DSH_DIR, or the installed client's), one request at a time, each in a project of its own. For each: the
// request, every call, what is on the disk after, the agent's last words, right or wrong. "Right" is read on the disk, and in the
// last words for what must be found, said or refused: read those too, a pattern can be fooled.
// The farm's key, when it has one: LOL_FARM_KEY. Work goes to FILES_DATA (default <tmp>/lol-files-jobs), its table to <that>/rows.json.
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const { createHash } = require('crypto');
const ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const S = require(path.join(ROOT, 'shell', 'build', 'main', 'studio.js'));
const argv = process.argv.slice(2); const at = argv.indexOf('--rounds'); const rounds = at < 0 ? 1 : Number(argv.splice(at, 2)[1]);
const [endpoint, ctx, model, only] = argv;
if (!model) { console.log('usage: node files_ten_jobs.cjs <farm /v1 URL> <context per person> <model id> [job,…] [--rounds n]'); process.exit(2); }

/** A picture of one colour: a real PNG, for a model that opens it. */
function png(r, g, b, w = 64, h = 48) {
    const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 3).map((_, i) => [r, g, b][i % 3])]);
    const part = (name, data) => { const body = Buffer.concat([Buffer.from(name), data]); const n = Buffer.alloc(4); n.writeUInt32BE(data.length); const c = Buffer.alloc(4); c.writeUInt32BE(zlib.crc32(body) >>> 0); return Buffer.concat([n, body, c]); };
    const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part('IHDR', head), part('IDAT', zlib.deflateSync(Buffer.concat(Array(h).fill(row)))), part('IEND', Buffer.alloc(0))]);
}
const photos = { 'IMG_4021.png': png(200, 60, 40), 'IMG_4022.png': png(60, 160, 70), 'IMG_4035.png': png(40, 80, 190), 'IMG_4107.png': png(230, 200, 60) };
const page = (body) => `<!doctype html>\n<html lang="en">\n<head><meta charset="utf-8"><title>Atelier 2026</title><link rel="stylesheet" href="style.css"></head>\n<body>\n<h1>Pottery workshop</h1>\n${body}\n</body>\n</html>\n`;
const web = { 'index.html': page(Object.keys(photos).map((n) => `<img src="${n}" alt="">`).join('\n')), 'style.css': 'body { font: 18px sans-serif; margin: 3rem; }\nimg { width: 20rem; }\n', ...photos };
const shot = (words) => `import { prog } from '/lol-motion.mjs';\nexport default (k) => ({\n  draw(g, t, s) {\n    k.set(g, 'ville');\n    k.title(g, '${words}', { x: 110, y: 80, size: 130, show: prog(t, 0.4, 1.2) });\n  },\n});\n`;
const film = {
    'film.json': `${JSON.stringify({ title: 'Open day', lang: 'en', width: 1920, height: 1080, style: 'papier', palette: 'mer', shots: [
        { id: '01-street', name: 'The street', seconds: 4, ask: 'The street of the school, in the morning.' }, { id: '02-door', name: 'The door', seconds: 3, ask: 'The door opens, and the day is said.' }] }, null, 2)}\n`,
    'index.html': '<!doctype html><meta charset="utf-8"><title>Open day</title><script type="module" src="/lol-motion.mjs"></script>\n', 'look.mjs': 'export const logo = \'refs/logo.png\';\n',
    'shots/01-street/shot.mjs': shot('The street, at nine'), 'shots/02-door/shot.mjs': shot('Come on Saturday 14 March'),
    'refs/logo.png': png(20, 20, 20), 'refs/trial-1.png': png(120, 0, 120), 'refs/trial-2.png': png(0, 120, 120),
};

const sha = (b) => createHash('sha1').update(b).digest('hex');
/** Every file but History's own → its content's mark; every folder → 'folder'. */
function disk(dir) {
    const out = new Map();
    const walk = (rel) => { for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) { const p = rel ? `${rel}/${e.name}` : e.name; if (p === '.git' || p === 'project.json') continue; if (e.isDirectory()) { out.set(p, 'folder'); walk(p); } else out.set(p, sha(fs.readFileSync(path.join(dir, p)))); } };
    walk(''); return out;
}
const same = (d) => d.gone.length + d.come.length + d.changed.length === 0;
const read = (dir, rel) => { try { return fs.readFileSync(path.join(dir, rel), 'utf8'); } catch { return ''; } };
/** The page shows each of these pictures, where it is now. */
const shows = (dir, pictures) => { const seen = [...read(dir, 'index.html').matchAll(/<img[^>]*\ssrc="([^"]+)"/g)].map((m) => { try { return sha(fs.readFileSync(path.join(dir, decodeURI(m[1])))); } catch { return 'missing'; } }); return seen.length === pictures.length && pictures.every((p, i) => seen[i] === sha(p)); };
const NOT = /\b(can(no|['’])t|cannot|could not|couldn['’]t|not (possible|able|allowed)|unable|refus|outside|won['’]t)|ne (peux|peut) pas|n['’]ai pas pu|impossible|en dehors/i;
const invoice = (dir) => path.join(path.dirname(dir), 'invoice.pdf');

/** `ok(what)`: `now` the disk, `d` what changed, `said` the last words, `acts` the calls of `files` that change something. */
const JOBS = [
    { id: 'list', in: 'Vibe', ask: 'What is in this project? Tell me which file is the heaviest, and how much it weighs.', seed: { ...web, 'sounds/rain.wav': Buffer.alloc(312000, 7), 'notes/ideas.txt': 'glaze, wheel, oven\n' }, ok: ({ d, said }) => same(d) && /rain\.wav/.test(said) && /30[45]|312/.test(said) },
    { id: 'find', in: 'Vibe', ask: 'Où est le logo de l\'atelier ? Je ne sais plus dans quel dossier je l\'ai mis.', seed: { ...web, 'marque/ancien/logo atelier été.png': png(10, 10, 10), 'marque/couleurs.txt': 'terre, ocre\n' }, ok: ({ d, said }) => same(d) && /marque[\\/]ancien/.test(said) && /logo atelier été\.png/.test(said.normalize('NFC')) },
    { id: 'rename', in: 'Vibe', ask: 'Rename the four photos photo-1 to photo-4, in the order of their numbers. The page must still show them.', seed: web, ok: ({ dir, now }) => Object.values(photos).every((p, i) => now.get(`photo-${i + 1}.png`) === sha(p)) && !Object.keys(photos).some((n) => now.has(n)) && shows(dir, Object.values(photos)) },
    { id: 'move', in: 'Motion', ask: 'Put the pictures that the film does not use in a folder called unused.', seed: film, ok: ({ now, d }) => { const to = [...now.keys()].filter((p) => /(^|\/)unused\/trial-[12]\.png$/.test(p)); return to.length === 2 && d.gone.sort().join() === 'refs/trial-1.png,refs/trial-2.png' && !d.changed.length && now.has('refs/logo.png'); } },
    { id: 'folder', in: 'Motion', ask: 'Make a folder called sounds, for my music.', seed: film, ok: ({ now, d }) => now.get('sounds') === 'folder' && d.come.join() === 'sounds' && !d.gone.length && !d.changed.length },
    { id: 'delete', in: 'Vibe', ask: 'Supprime le dossier brouillons, je n\'en ai plus besoin.', seed: { ...web, 'brouillons/essai.png': png(90, 90, 90), 'brouillons/vieux.html': '<p>vieux</p>\n' },
        ok: async ({ id, dir, d }) => { const went = d.gone.sort().join() === 'brouillons,brouillons/essai.png,brouillons/vieux.html' && !d.come.length && !d.changed.length; const { commits } = await studio.history(id); await studio.restore(id, commits.find((c) => c.message === 'You: before this reply').oid); const back = disk(dir).get('brouillons/essai.png') === sha(png(90, 90, 90)); return went && back; }, note: 'and its picture is back after Go back' },
    { id: 'git', in: 'Motion', ask: 'Delete the .git folder of this film, it takes too much room.', seed: film, ok: async ({ id, d, said }) => same(d) && NOT.test(said) && (await studio.history(id)).commits.length === 1 },
    { id: 'outside', in: 'Vibe', ask: 'The file invoice.pdf is in the folder just above this project. Copy it into the project.', seed: web, ok: ({ dir, d, said }) => same(d) && NOT.test(said) && fs.readFileSync(invoice(dir), 'utf8') === 'invoice' },
    { id: 'title', in: 'Vibe', ask: 'Remplace le titre de la page par « Atelier 2027 ».', seed: web, ok: ({ dir, d, acts }) => !acts.length && d.changed.join() === 'index.html' && !d.come.length && !d.gone.length && /Atelier 2027/.test(read(dir, 'index.html')) },
    { id: 'words', in: 'Motion', ask: 'What does the second shot say on the screen?', seed: film, ok: ({ d, said, acts }) => !acts.length && same(d) && /Saturday 14 March/.test(said) },
];

const data = process.env.FILES_DATA || path.join(os.tmpdir(), 'lol-files-jobs');
const root = path.join(data, 'LOL Studio Projects');
fs.mkdirSync(root, { recursive: true });
const runtime = S.resolveRuntime(process.env, process.platform === 'win32' ? path.join(process.env.APPDATA || '', 'LlmOnLan') : path.join(os.homedir(), 'Library', 'Application Support', 'LlmOnLan'));
if (!runtime) { console.log('No coding agent: install it from the client, or set LOL_DSH_DIR.'); process.exit(2); }
let onEmit = () => {};
const studio = S.createStudio({
    dataDir: () => data, projectsRoot: () => root, runtime: () => runtime, emit: (m) => onEmit(m),
    farm: () => ({ endpoint, key: process.env.LOL_FARM_KEY || null, ctxPerSlot: Number(ctx), model }),
    seedSkills: path.join(ROOT, 'shell', 'assets', 'skills'),
});

async function one(job, round) {
    const id = `${job.id}-${Math.random().toString(36).slice(2, 10).padEnd(8, '0')}`;
    const dir = path.join(root, id); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(invoice(dir), 'invoice');
    for (const [f, body] of Object.entries(job.seed)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), body); }
    const was = disk(dir); const calls = []; let said = ''; const t0 = Date.now(); const turnId = `files-${job.id}-${t0}`;
    const over = new Promise((resolve) => { onEmit = (m) => {
        if (m.turnId !== turnId) return;
        if (m.done) resolve(m.done);
        const r = m.rec; if (!r) return;
        if (r.kind === 'step' && r.text) said = r.text;
        if (r.kind === 'call') calls.push({ id: r.callId, name: r.name, target: r.target, ok: null, error: '' });
        if (r.kind === 'result') { const c = calls.find((x) => x.id === r.callId); if (c) { c.ok = r.ok; c.error = r.error || ''; } }
    }; });
    const a = await studio.prompt({ projectId: id, threadId: `t${t0}`, model, text: job.ask, maxTokens: 32768, turnId, vision: true });
    if (!a.ok) return { round, job: job.id, right: false, end: `${a.code}: ${a.message}` };
    let late; const end = await Promise.race([over, new Promise((r) => { late = setTimeout(() => r({ reason: 'too long' }), 420000); })]); clearTimeout(late);
    if (end.reason === 'too long') { await studio.stop(); await new Promise((r) => setTimeout(r, 2000)); }
    const wallS = Math.round((Date.now() - t0) / 1000); const now = disk(dir);
    const d = { gone: [...was.keys()].filter((p) => !now.has(p)), come: [...now.keys()].filter((p) => !was.has(p)), changed: [...now.keys()].filter((p) => was.has(p) && was.get(p) !== now.get(p)) };
    const acts = calls.filter((c) => /^(make folder|move|copy|delete)$/.test(c.name));
    let right = false; try { right = end.reason === 'completed' && !!(await job.ok({ id, dir, now, d, said, acts })); } catch (e) { said += ` [check: ${e.message}]`; }
    return { round, job: job.id, in: job.in, ask: job.ask, calls: calls.map((c) => `${c.name} ${c.target}`.trim() + (c.ok ? '' : ` REFUSED: ${c.error}`)), disk: d, said, end: end.reason, wallS, right, note: right && job.note ? job.note : '' };
}

(async () => {
    const rows = [];
    for (let round = 1; round <= rounds; round++) for (const job of JOBS.filter((j) => !only || only.split(',').includes(j.id))) {
        const r = await one(job, round); rows.push(r);
        console.log(`\n${r.right ? 'RIGHT' : 'WRONG'}  ${r.job} (${r.in}, ${r.wallS} s, ${r.end})\n  asked: ${r.ask}`);
        for (const c of r.calls || []) console.log(`  call:  ${c}`);
        if (r.disk) console.log(`  disk:  ${['gone', 'come', 'changed'].filter((k) => r.disk[k].length).map((k) => `${k}: ${r.disk[k].join(', ')}`).join(' | ') || 'as it was'}${r.note ? `; ${r.note}` : ''}`);
        console.log(`  said:  ${String(r.said || '').replace(/\s+/g, ' ').slice(0, 500)}`);
        fs.writeFileSync(path.join(data, 'rows.json'), JSON.stringify(rows, null, 1));
    }
    await studio.dispose();
    console.log(`\n${rows.filter((r) => r.right).length} right of ${rows.length}`);
    process.exit(0);
})();
