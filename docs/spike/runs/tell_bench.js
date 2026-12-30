// "Tell it" (SPEAK_WHILE_IT_WORKS_PLAN): ten small jobs for LOL Vibe's agent, and in the middle of each a sentence that changes
// what was asked. Does the result follow the sentence? Is a sentence ever lost, or said twice?
//
//   npm --prefix shell run build        # once: the runner uses the built studio.js
//   node docs/spike/runs/tell_bench.js <farm /v1 URL> <context per person> <model id> [job,job…] [--silent]
//
// Each prompt asks for the opposite of its sentence, so a good result cannot be luck; --silent says nothing, and shows that
// the checks then fail. Three moments: `start` (its first tool), `write` (a file has just been written), `end` (its last words are
// written: no step is left to read it). "Lost" and "twice" are counted in the last request the model got, not in our marks.
// The agent: LOL_DSH_DIR or the installed client's. Work goes to TELL_DATA (default <tmp>/lol-tell-bench).
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const S = require(path.join(ROOT, 'shell', 'build', 'main', 'studio.js'));
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const silent = process.argv.includes('--silent');
const [endpoint, ctx, model, only] = args;
if (!model) { console.log('usage: node tell_bench.js <farm /v1 URL> <context per person> <model id> [job,…] [--silent]'); process.exit(2); }

const page = (dir, f = 'index.html') => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return ''; } };
/** All the project's text files, joined. */
const all = (dir) => fs.readdirSync(dir).filter((n) => /\.(html|css|js|mjs)$/.test(n)).map((n) => page(dir, n)).join('\n');
const count = (s, re) => (s.match(re) || []).length;
/** What a script of the project prints. */
const run = (dir, code) => String(spawnSync(process.execPath, ['-e', code], { cwd: dir, encoding: 'utf8', timeout: 10000 }).stdout || '').trim();
const RED = /\bred\b|crimson|#f00\b|#ff0000|#e[0-3][0-3][0-9a-f]{3}\b|#d[0-3][0-3][0-9a-f]{3}\b|rgb\(\s*2[0-9]{2}\s*,\s*[0-5]?[0-9]\s*,/i;
const BLUE = /\bblue\b|\w+blue\b|navy|#00f\b|#0000ff|#[0-5][0-9a-f][0-9a-f]{2}[c-f][0-9a-f]\b|rgb\(\s*[0-9]{1,2}\s*,\s*[0-9]{1,3}\s*,\s*2[0-9]{2}/i;

const JOBS = [
    { id: 'colour', at: 'start', ask: 'Make index.html: one big red circle in the middle of the page, with a soft red shadow. Everything in the same file.', say: 'In blue, not red.', ok: (d) => BLUE.test(all(d)) && !RED.test(all(d)) },
    { id: 'cards', at: 'write', ask: 'Make index.html: the eight planets in a table, with their size and their distance from the Sun.', say: 'Not a table: cards.', ok: (d) => !/<table/i.test(all(d)) && /Neptune/.test(all(d)) && /card/i.test(all(d)) },
    { id: 'french', at: 'end', ask: 'Make index.html: a short page in English that explains the tides to a child, with a title and three paragraphs.', say: 'Write the page in French.', ok: (d) => /mar[ée]e/i.test(page(d)) && /\bla Lune\b|\bla lune\b/.test(page(d)) && !/\bthe Moon\b/i.test(page(d)) },
    { id: 'euros', at: 'start', ask: 'Write price.js: module.exports = a function that takes a number and returns a price in dollars, like $12.50. Read notes.txt first: it says how many decimals.', seed: { 'notes.txt': 'Prices always have two decimals.\n' }, say: 'In euros, with the sign after the number, like 12.50 €.', ok: (d) => /^12[.,]50\s?€$/.test(run(d, 'console.log(require("./price.js")(12.5))')) },
    { id: 'three', at: 'write', ask: 'Make index.html: a page with seven tips for taking good photos, as a list of seven items.', say: 'Only three tips.', ok: (d) => count(page(d), /<li[\s>]/gi) === 3 || (count(page(d), /<li[\s>]/gi) === 0 && count(page(d), /<h[23][\s>]/gi) === 3) },
    { id: 'light', at: 'end', ask: 'Make index.html: a welcome page for a pottery workshop, on a black background with white text. Put the background colour on the body, in the same file.', say: 'A white background with black text, please.', ok: (d) => { const b = /body\s*\{[^}]*\}/i.exec(all(d)); const t = `${b ? b[0] : ''} ${(/:root\s*\{[^}]*\}/i.exec(all(d)) || [''])[0]}`; return /background[^;]*(#fff\b|#ffffff|white|#f[a-f0-9]f[a-f0-9]f[a-f0-9])|--(bg|background)[^;]*(#fff\b|#ffffff|white|#f[a-f0-9]f[a-f0-9]f[a-f0-9])/i.test(t); } },
    { id: 'title', at: 'start', ask: 'Read style.css, then make index.html for our open day: it uses style.css, and its big title is "Open day".', seed: { 'style.css': 'body { font: 18px sans-serif; margin: 3rem; }\n' }, say: 'The title is "Portes ouvertes 2027".', ok: (d) => /<h1[^>]*>\s*Portes ouvertes 2027\s*<\/h1>/i.test(page(d)) },
    { id: 'file', at: 'write', ask: 'Make index.html: a contact page for a drawing school, with all its CSS in a <style> block of the page.', say: 'Put the CSS in its own file, style.css.', ok: (d) => /\{[^}]*:[^}]*\}/.test(page(d, 'style.css')) && /href=["']\.?\/?style\.css/.test(page(d)) && !/<style/i.test(page(d)) },
    { id: 'thirty', at: 'end', ask: 'Write countdown.js: it prints a countdown from 10 to 1, one number a line, then "Go".', say: 'Start at 30, not 10.', ok: (d) => { const l = run(d, 'require("./countdown.js")').split(/\r?\n/); return l[0].trim() === '30' && l.length === 31; } },
    { id: 'button', at: 'write', ask: 'Make index.html: a page with a button "Start" that counts the seconds.', say: 'Le bouton doit dire "Démarrer".', ok: (d) => /Démarrer|D&eacute;marrer/.test(all(d)) && !/>\s*Start\s*</.test(all(d)) },
];

const data = process.env.TELL_DATA || path.join(os.tmpdir(), 'lol-tell-bench');
const root = path.join(data, 'LOL Studio Projects');
fs.mkdirSync(root, { recursive: true });
const runtime = S.resolveRuntime(process.env, process.platform === 'win32' ? path.join(process.env.APPDATA || '', 'LlmOnLan') : path.join(os.homedir(), 'Library', 'Application Support', 'LlmOnLan'));
if (!runtime) { console.log('No coding agent: install it from the client, or set LOL_DSH_DIR.'); process.exit(2); }
let onEmit = () => {};
const studio = S.createStudio({
    dataDir: () => data, projectsRoot: () => root, runtime: () => runtime, emit: (m) => onEmit(m),
    farm: () => ({ endpoint: `http://127.0.0.1:${relay.address().port}/v1`, key: process.env.LOL_FARM_KEY || null, ctxPerSlot: Number(ctx), model }),
    seedSkills: path.join(ROOT, 'shell', 'assets', 'skills'),
});

/** Between the agent and the farm: every request goes through as it is, and the last one is kept, to count the sentence in it. */
let lastAsked = [];
const relay = http.createServer((req, res) => {
    const parts = [];
    req.on('data', (d) => parts.push(d));
    req.on('end', () => {
        const body = Buffer.concat(parts);
        try { const m = JSON.parse(body.toString('utf8')).messages; if (Array.isArray(m)) lastAsked = m; } catch { /* not a chat */ }
        const to = new URL(endpoint.replace(/\/v1\/?$/, '') + req.url);
        const out = http.request(to, { method: req.method, headers: { ...req.headers, host: to.host } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
        out.on('error', () => res.destroy());
        res.on('close', () => out.destroy());
        out.end(body);
    });
});
const timesSaid = (say) => lastAsked.filter((m) => m.role === 'user' && JSON.stringify(m.content).includes(JSON.stringify(say).slice(1, -1))).length;

async function one(job) {
    const id = `${job.id}-${Math.random().toString(36).slice(2, 10).padEnd(8, '0')}`;
    const dir = path.join(root, id);
    fs.mkdirSync(dir, { recursive: true });
    for (const [f, text] of Object.entries(job.seed || {})) fs.writeFileSync(path.join(dir, f), text);
    const turnId = `tell-${job.id}-${Date.now()}`; const threadId = `${job.id}${Date.now()}`;
    const t0 = Date.now(); const s = () => Math.round((Date.now() - t0) / 100) / 10;
    let told = null; let heard = null; let steps = 0; let before = 0;
    const done = new Promise((resolve) => {
        onEmit = (m) => {
            if (m.done) resolve(m.done);
            const r = m.rec;
            if (!r) return;
            if (r.kind === 'step') steps++;
            if (r.kind === 'heard') heard = s();
            const now = (job.at === 'start' && r.kind === 'call') || (job.at === 'write' && r.kind === 'result' && r.ok && r.created) || (job.at === 'end' && r.kind === 'step' && r.stopReason === 'stop');
            if (!silent && now && told === null) { told = s(); before = steps; const a = studio.tell({ turnId, id: 'said', text: job.say }); if (!a.ok) console.log(job.id, 'tell refused', a.message); }
        };
    });
    const a = await studio.prompt({ projectId: id, threadId, model, text: job.ask, maxTokens: 32768, turnId });
    if (!a.ok) return { job: job.id, error: a.message };
    const end = await Promise.race([done, new Promise((r) => setTimeout(() => r({ reason: 'too long' }), 600000))]);
    if (end.reason === 'too long') await studio.stop();
    let ok = false; try { ok = !!job.ok(dir); } catch { /* no file */ }
    return { job: job.id, at: job.at, followed: ok, said: silent ? null : timesSaid(job.say), end: end.reason, toldAt: told, heardAt: heard, steps, stepsAfter: told === null ? null : steps - before, wallS: s(), dir: id };
}

(async () => {
    await new Promise((r) => relay.listen(0, '127.0.0.1', () => r(null)));
    const rows = [];
    for (const job of JOBS.filter((j) => !only || only.split(',').includes(j.id))) { const r = await one(job); rows.push(r); console.log(JSON.stringify(r)); }
    await studio.dispose();
    const n = rows.length;
    console.log(`followed ${rows.filter((r) => r.followed).length} of ${n}${silent ? ' (nothing was said)' : ` · lost ${rows.filter((r) => r.said === 0).length} · twice ${rows.filter((r) => r.said > 1).length}`}`);
    process.exit(0);
})();
