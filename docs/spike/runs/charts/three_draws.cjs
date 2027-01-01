// A chart of a person's table, with the farm's real model and the real agent (MOTION_IDEAS_PLAN step 4): three films from one sentence.
//
//   npm --prefix shell run build
//   node docs/spike/runs/charts/three_draws.cjs <farm /v1 URL> <context per person> <model id> [draws]
//
// The agent (LOL_DSH_DIR, or the installed client's) gets what LOL Motion sends for a new film, with the columns of a table of 24 rows, never the rows. Then, from the
// list it wrote: is there a chart, are its columns right, what does each of its figures come from (lol-chart.mjs ▸ chartOf), and did the agent write a figure or a name
// of the table anywhere, which it could only have invented. Work goes to CHART_DATA (default <tmp>/lol-charts): a film a draw, which the client can play.
const fs = require('fs'); const os = require('os'); const path = require('path'); const { pathToFileURL } = require('url');
const ROOT = path.resolve(__dirname, '..', '..', '..', '..'); const SHELL = path.join(ROOT, 'shell'); const S = require(path.join(SHELL, 'build', 'main', 'studio.js'));
const [endpoint, ctx, model, draws = '3'] = process.argv.slice(2); if (!model) { console.log('usage: node three_draws.cjs <farm /v1 URL> <context per person> <model id> [draws]'); process.exit(2); }

const SAY = 'Un film d’une vingtaine de secondes pour la porte ouverte de la bibliothèque : on y vient de plus en plus. Au milieu, un graphique de mon tableau montre le mois le plus fort des deux années.';
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']; const FIGURES = [1312, 1287, 1540, 1475, 1398, 1120, 640, null, 1890, 2214, 2077, 1533, 1610, 1702, 1955, 1848, 1791, 1466, 815, 402, 2431, 2876, 2654, 1987];
const TABLE = { id: 'table-1', name: 'Entrées de la bibliothèque', columns: [{ name: 'Mois', kind: 'date' }, { name: 'Entrées', kind: 'number', unit: '' }, { name: 'Prêts', kind: 'number', unit: '' }], rows: FIGURES.map((v, i) => [`${MONTHS[i % 12]} ${2025 + Math.floor(i / 12)}`, v, v === null ? null : Math.round(v * 0.62) + i]) };

const data = process.env.CHART_DATA || path.join(os.tmpdir(), 'lol-charts'); const root = path.join(data, 'LOL Studio Projects'); fs.mkdirSync(root, { recursive: true });
const runtime = S.resolveRuntime(process.env, process.platform === 'win32' ? path.join(process.env.APPDATA || '', 'LlmOnLan') : path.join(os.homedir(), 'Library', 'Application Support', 'LlmOnLan')); if (!runtime) { console.log('No coding agent: install it from the client, or set LOL_DSH_DIR.'); process.exit(2); }
let onEmit = () => {};
const studio = S.createStudio({ dataDir: () => data, projectsRoot: () => root, runtime: () => runtime, emit: (m) => onEmit(m), farm: () => ({ endpoint, key: process.env.LOL_FARM_KEY || null, ctxPerSlot: Number(ctx), model }), seedSkills: path.join(SHELL, 'assets', 'skills') });
const load = (...p) => import(pathToFileURL(path.join(SHELL, ...p)).href);

(async () => {
    const film = await load('renderer', 'chat', 'projects', 'film.mjs'); const charts = await load('renderer', 'chat', 'projects', 'charts.mjs'); const { chartOf } = await load('assets', 'agent-page', 'lol-chart.mjs');
    const heads = [{ id: TABLE.id, name: TABLE.name, columns: TABLE.columns, rows: TABLE.rows.length }]; let good = 0;
    for (let n = 1; n <= Number(draws); n += 1) {
        const id = `chart-${n}-${Math.random().toString(36).slice(2, 10).padEnd(8, '0')}`; const dir = path.join(root, id); fs.mkdirSync(dir, { recursive: true }); const put = (f, b) => fs.writeFileSync(path.join(dir, f), b);
        put('film.json', film.filmText(film.newFilm({ title: 'La bibliothèque', lang: 'fr', style: ['affiche', 'papier', 'matiere'][(n - 1) % 3] }))); put('index.html', film.indexHtml('fr')); put('look.mjs', 'export default {};\n');
        const text = `${film.askFilm(SAY, 20)}\n\n${charts.aboutTables(heads)}`; const t0 = Date.now(); const turnId = `chart-${n}-${t0}`; let said = ''; const over = new Promise((ok) => { onEmit = (m) => { if (m.turnId !== turnId) return; if (m.done) ok(m.done); if (m.rec && m.rec.kind === 'step' && m.rec.text) said = m.rec.text; }; });
        const a = await studio.prompt({ projectId: id, threadId: `t${t0}`, model, text, maxTokens: 32768, turnId, vision: true }); if (!a.ok) { console.log(`${n}. ${a.code}: ${a.message}`); continue; }
        let late; const end = await Promise.race([over, new Promise((r) => { late = setTimeout(() => r({ reason: 'too long' }), 900000); })]); clearTimeout(late); if (end.reason === 'too long') await studio.stop();
        const list = film.readFilm(fs.readFileSync(path.join(dir, 'film.json'), 'utf8')).film || { shots: [] }; const tidy = charts.tidyCharts(list, heads) || list; const shots = tidy.shots || []; const its = shots.filter((s) => s.chart); if (tidy !== list) put('film.json', film.filmText(tidy));
        console.log(`\n${n}. ${((Date.now() - t0) / 1000).toFixed(0)} s, ${end.reason}, ${shots.length} shots, ${its.length} chart(s), style ${tidy.style}\n   said: ${said.replace(/\s+/g, ' ').slice(0, 400)}`);
        const cells = TABLE.rows.flatMap(([name, ...v]) => [name, ...v]).filter((x) => x !== null).map(String); let ok = its.length > 0;
        for (const s of its) {
            const d = chartOf(s.chart, TABLE, { lang: 'fr', fr: true, seconds: Number(s.seconds) }); if (d.broken || d.nothing) { ok = false; console.log(`   ${s.id}: ${JSON.stringify(s.chart)}: ${d.broken || d.nothing}`); continue; }
            const wants = Object.values(d.facts).map((v) => String(Math.round(v))); const big = d.figure ? d.figure.text : ''; const shown = [d.title, big, ...d.rows.filter((r) => r.v !== null).map((r) => d.write(r.v))]; const plain = (x) => x.replace(/[\s\u00a0\u202f]/g, ''); const bad = shown.flatMap((x) => plain(x).match(/\d+/g) || []).filter((x) => ![...cells, ...wants, '2025', '2026'].some((c) => plain(c).includes(x)));
            if (bad.length) ok = false; console.log(`   ${s.id} (${s.seconds} s): ${JSON.stringify(s.chart)}\n      on screen: “${d.title}”, ${d.under}; ${d.rows.length} rows; ${big ? `the figure ${big}${d.figure.of ? ` (${d.figure.of})` : ''}; ` : ''}${bad.length ? `FROM NOWHERE: ${bad}` : 'every figure is of the table'}${d.notes.length ? `; for the person: ${d.notes.join(' ')}` : ''}`);
        }
        // What it wrote itself: a figure there comes from nowhere, since it was given none.
        const wrote = [...shots.map((s) => [`${s.id} in film.json`, JSON.stringify({ name: s.name, ask: s.ask, title: s.chart && s.chart.title })]), ...shots.filter((s) => film.programOf(s)).map((s) => { try { return [film.programOf(s), [...fs.readFileSync(path.join(dir, film.programOf(s)), 'utf8').matchAll(/'([^'\n]*)'|"([^"\n]*)"|`([^`]*)`/g)].map((m) => m[1] || m[2] || m[3] || '').filter((x) => /\d{3}/.test(x) && !/^#|^refs|px|^M-?[\d.]/.test(x)).join(' | ')]; } catch { return [s.id, 'no program']; } })];
        for (const [where, x] of wrote) if (/\d{3,}|no program/.test(x)) console.log(`   written by the agent, ${where}: ${x.slice(0, 300)}`); if (ok) good += 1;
    }
    await studio.dispose(); console.log(`\n${good} of ${draws}: a chart with the right columns, and every figure on screen of the table`); process.exit(0);
})();
