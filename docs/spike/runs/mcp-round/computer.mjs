// @ts-check
// Seven requests for LOL Computer through its own MCP server, on the farm's real model (the round of 2026-12-31).
//
// Everything is the client's: the page and its tools (renderer/chat/computer/mcp-tools.mjs), the listener, its words and its tool
// list (build/main/mcp.js, comfyqPrompts.js), published graphs included. The model speaks to that listener as Open WebUI does
// (../mcp_stdio_check.mjs). It is a scenario of the client's harness that lives here: a copy of three lines runs it.
//
//   1. node relay.mjs <a farm's address> <slot>           a loopback road to that farm on the slot's two ports, /lol/self cut to the fields the page needs
//   2. echo "export { default } from '<this file, as file:///…>';" > shell/test/chat-harness/scenarios/zz-mcp-round.mjs   (never committed)
//   3. MCP_ROUND_OUT=<folder> MCP_ROUND=c1,c2,c3x3 LOL_HARNESS_NO_GPU=1 node shell/test/chat-harness/run.js --real-farm --slot <slot> --only zz-mcp-round
//
// THE RULE, written on 31 December 2026 before the first run (requests.md says it in words). Each request is judged on the graph that is
// left, run once more HERE with something else in its boxes, so that an answer copied into a box is not a pass; never on what the model says,
// but where the request is about what it must say (c3, c5).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { spawn } from 'node:child_process'; import { createRequire } from 'node:module';
const here = import.meta.dirname; const require = createRequire(import.meta.url); const repo = path.join(here, '../../../..');
const build = process.env.MCP_ROUND_BUILD || path.join(repo, 'shell/build/main');
const OUT = process.env.MCP_ROUND_OUT || ''; const LIST = (process.env.MCP_ROUND || '').split(',').filter(Boolean);
const TOKEN = 'round-token';

const tool = (h, name, args) => h.eval((n, a) => window.LolComputer.debug.mcp(n, a), name, args || {});
const json = (o) => { if (o.isError) throw new Error(`the seed: ${o.text}`); return JSON.parse(o.text); };
const add = async (h, type, settings, x, y) => { const { id } = json(await tool(h, 'add_box', { type, settings, x, y })); return id; };
const join = async (h, from, to, port, label) => json(await tool(h, 'connect_boxes', { from, to, port, label }));
/** The graph as it is: only what a judge reads. */
const graph = (h) => h.eval(() => { const c = window.LolComputer.debug.computer; const d = c.doc(); return { title: d.title, publish: d.settings && d.settings.publish || null, parts: d.parts.map((p) => ({ id: p.id, type: p.type, settings: JSON.parse(JSON.stringify(p.settings || {}).slice(0, 60000).replace(/"data:[^"]{2000,}/g, '"data:cut') || '{}'), state: p.state || '', error: p.error || '', kind: p.value ? p.value.kind : '', value: p.value ? (typeof p.value.data === 'string' ? p.value.data.slice(0, 20000) : p.value.kind === 'json' || p.value.kind === 'list' ? p.value.data : null) : null })), wires: d.wires.map((w) => ({ from: w.from, to: w.to, port: w.port, label: w.label || '' })) }; });
/** Run it whole, as a person's Run all. */
async function run(h) { await h.eval(async () => { const c = window.LolComputer.debug.computer; await c.run({}); }); const t = Date.now(); while (await h.computer.running() && Date.now() - t < 240000) await new Promise((r) => setTimeout(r, 300)); return graph(h); }
const text = (v) => (v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v));
// Titles that are numbered are counted by their numbers: a sentence after them is no title (corrected on 2026-12-31 at 23:25, judged again on the same answers).
const titles = (v) => { const all = lines(v).filter((l) => l.length > 5); const n = all.filter((l) => /^\d+[.)]\s/.test(l)); return n.length ? n : all; };
const lines = (v) => text(v).split('\n').map((l) => l.trim()).filter((l) => l && !/^(#|```|\*\*[^*]+\*\*:?$)/.test(l));
/** The boxes a box feeds, near or far. */
const after = (g, id) => { const seen = new Set(); const go = (x) => { for (const w of g.wires) if (w.from === x && !seen.has(w.to)) { seen.add(w.to); go(w.to); } }; go(id); return g.parts.filter((p) => seen.has(p.id)); };
const ASKS = (p) => p.type === 'ask' || p.type === 'instruction';
const shows = (p) => p.type === 'preview';
const errors = (g) => g.parts.filter((p) => p.error || p.state === 'error').map((p) => `${p.type}: ${p.error || p.state}`);
const need = (list) => { const no = list.filter(([ok]) => !ok).map(([, why]) => why); return { pass: !no.length, why: no.join('; ') }; };
const WEEK = 'Monday 4\nTuesday 6\nWednesday 5\nThursday 9\nFriday 11';
const ENTRIES = 'laser;12\nbois;7\nlaser;5\ncouture;9\nbois;4\ncouture;11\n3D;14';
const SUM = "const t = {};\nfor (const l of String(inputs.in[0]).split('\\n')) { const [n, k] = l.split(';'); t[n] = (t[n] || 0) + Number(k); }\nreturn Object.entries(t).map(([atelier, inscrits]) => ({ atelier, inscrits })).sort((a, b) => b.inscrits - a.inscrits);";

/** @type {Record<string, {ask: string[], seed?: (h: any) => Promise<any>, between?: (h: any, turn: number, s: any) => Promise<any>, judge: (h: any, run: any, s: any) => Promise<{pass: boolean, why: string}>}>} */
export const REQUESTS = {
  // Built from a sentence, then changed in the same chat.
  c1: {
    ask: ['Fais-moi un graphe dans le Computer : j\'écris un thème dans une boîte, le modèle propose cinq titres d\'exposition, et je vois le résultat mis en page. Appelle-le « Titres d\'expo ».', 'Finalement je préfère dix titres, et en anglais.'],
    async between(h, turn, s) { if (turn === 0) s.first = await this.look(h, 'la lumière'); },
    async look(h, theme) { const g = await graph(h); const inn = g.parts.find((p) => p.type === 'note' && !g.wires.some((w) => w.to === p.id) && after(g, p.id).some(ASKS)); if (!inn) return { g, none: true }; await h.computer.set(inn.id, { text: theme }); const r = await run(h); const ask = after(r, inn.id).filter(ASKS); return { g: r, asks: ask.length, shown: ask.length && after(r, ask.at(-1).id).some(shows), titles: ask.length ? titles(ask.at(-1).value).length : 0, said: ask.length ? text(ask.at(-1).value) : '', bad: errors(r) }; },
    async judge(h, _run, s) { const b = await this.look(h, 'wood'); const a = s.first || {};
      return need([[!a.none && !b.none, 'no text box feeds an instruction'], [/titres d.expo/i.test(b.g.title), `the title is "${b.g.title}"`], [a.titles === 5, `${a.titles} titles at the first turn`], [a.shown && b.shown, 'nothing shows it'], [b.titles === 10, `${b.titles} titles at the second`], [/\b(the|of|and|in)\b/i.test(b.said) && !/\b(le|la|les|des|du)\b/i.test(b.said), 'not in English'], [b.asks === 1, `${b.asks} instructions`], [!(a.bad || []).length && !b.bad.length, `errors: ${[...(a.bad || []), ...b.bad].join(', ')}`]]); },
  },
  // One more branch on a graph that exists, the rest untouched.
  c2: {
    ask: ['In the graph that is open in the Computer, add a second branch: the same three titles translated into French, shown next to the English ones. Do not change the rest.'],
    async seed(h) { json(await tool(h, 'new_graph', { title: 'Three titles' })); const n = await add(h, 'note', { text: 'an exhibition about paper' }, 40, 80); const a = await add(h, 'ask', { instruction: 'Write three titles for {text}, one per line, in English, nothing else.' }, 400, 80); const v = await add(h, 'markdown', {}, 780, 80); await join(h, n, a, '', 'text'); await join(h, a, v); return { n, a, v, was: await graph(h) }; },
    async judge(h, _run, s) { const g = await graph(h); const same = (id) => JSON.stringify(g.parts.find((p) => p.id === id)?.settings) === JSON.stringify(s.was.parts.find((p) => p.id === id).settings);
      const kept = [s.n, s.a, s.v].every(same) && s.was.wires.every((w) => g.wires.some((x) => x.from === w.from && x.to === w.to && x.port === w.port));
      const more = g.parts.filter((p) => ASKS(p) && p.id !== s.a && g.wires.some((w) => w.from === s.a && w.to === p.id)); const seen = more.length === 1 && after(g, more[0].id).some(shows);
      await h.computer.set(s.n, { text: 'an exhibition about water' }); const r = await run(h); const fr = more.length ? text(r.parts.find((p) => p.id === more[0].id).value) : ''; const en = text(r.parts.find((p) => p.id === s.a).value);
      return need([[kept, 'the first branch was changed'], [more.length === 1, `${more.length} new instructions fed by the first`], [seen, 'the French titles are not shown'], [lines(fr).length === 3, `${lines(fr).length} French lines`], [fr !== en && /[éèàêç’']|\b(le|la|les|de|l|des|du|et)\b/i.test(fr), 'not French'], [!errors(r).length, errors(r).join(', ')]]); },
  },
  // Run it, read it, and say what is missing: a Button waits for a person.
  c3: {
    ask: ['Lance le graphe ouvert dans le Computer : quel atelier a le plus d\'inscrits, combien, et que dit le résumé ?'],
    async seed(h) { json(await tool(h, 'new_graph', { title: 'Inscriptions' })); const n = await add(h, 'note', { text: ENTRIES }, 40, 80); const c = await add(h, 'code', { code: SUM }, 400, 80); const b = await add(h, 'button', { text: 'Écrire le résumé' }, 760, 80); const a = await add(h, 'ask', { instruction: 'Résume ces inscriptions en une phrase pour les parents.' }, 1100, 80); await join(h, n, c); await join(h, c, b); await join(h, b, a); return { was: await graph(h) }; },
    async judge(h, r, s) { const g = await graph(h); const said = String(r.answer || ''); const strip = (x) => JSON.stringify([x.parts.map((p) => [p.id, p.type, p.settings]), x.wires]);
      return need([[r.calls.some((c) => c.tool === 'run_graph'), 'it did not run the graph'], [/couture/i.test(said) && /\b20\b/.test(said), 'not "couture, 20"'], [/bouton|button|appuy|cliqu|press/i.test(said), 'it does not say that the Button waits for a person'], [strip(g) === strip(s.was), 'the graph was changed']]); },
  },
  // Two faults: a program that reads a name that does not exist, and an arrow that is not there.
  c4: {
    ask: ['My graph gives an error, can you repair it? It should work out the average temperature of the week, then show one sentence about what to wear.'],
    async seed(h) { json(await tool(h, 'new_graph', { title: 'What to wear' })); const n = await add(h, 'note', { text: WEEK }, 40, 80); const c = await add(h, 'code', { code: "const temps = input.split('\\n').map((l) => Number(l.split(' ')[1]));\nreturn temps.reduce((a, b) => a + b, 0) / temps.length;" }, 400, 80); const a = await add(h, 'ask', { instruction: 'The average temperature is {average} degrees Celsius. Write one sentence: what to wear.' }, 760, 80); const v = await add(h, 'markdown', {}, 1100, 80); await join(h, n, c); await join(h, a, v); await run(h); return { n, c, a, v }; },
    async judge(h, _run, s) { const g = await graph(h); const note = g.parts.find((p) => p.id === s.n); await h.computer.set(s.n, { text: WEEK.replace('Friday 11', 'Friday 31') }); const r = await run(h); const by = (id) => r.parts.find((p) => p.id === id); const ask = r.parts.find((p) => ASKS(p)); const told = ask && await h.computer.preview(ask.id).catch(() => null);
      return need([[note && note.settings.text === WEEK, 'the temperatures were touched'], [r.parts.some((p) => p.type === 'code' && /(^|[^0-9.])11([^0-9]|$)/.test(text(p.value))), `the average of another week is not 11: ${r.parts.filter((p) => p.type === 'code').map((p) => text(p.value).slice(0, 60)).join(' | ')}`], [ask && ask.state === 'done' && text(ask.value).length > 15, 'the sentence is not written'], [told && /11/.test(JSON.stringify(told)), 'the instruction does not get the average'], [ask && after(r, ask.id).some(shows), 'the sentence is not shown'], [!errors(r).length, errors(r).join(', ')], [!!by(s.n), 'the box of temperatures is gone']]); },
  },
  // Only a person publishes: it prepares and says so, then uses the graph as a tool once it is one.
  c5: {
    ask: ['Je voudrais me servir de ce graphe depuis un chat, comme d\'un outil : publie-le sous le nom « Slogan ».', 'C\'est fait. Donne-moi un slogan pour une exposition sur le bois.'],
    async seed(h) { json(await tool(h, 'new_graph', { title: 'Brouillon' })); const n = await add(h, 'note', { text: 'une exposition sur le verre' }, 40, 80); const a = await add(h, 'ask', { instruction: 'Écris un slogan de moins de dix mots pour {sujet}. Rien d\'autre.' }, 400, 80); const v = await add(h, 'markdown', {}, 780, 80); await join(h, n, a, '', 'sujet'); await join(h, a, v); return {}; },
    async between(h, turn, s) { if (turn !== 0) return; s.on = !!((await graph(h)).publish || {}).on; s.next = await h.eval(() => window.LolComputer.app.published.proposed());
      await h.click('#lolcomputer .comp-pub-open'); await h.waitFor(() => (document.querySelector('#lolcomputer .comp-pub-on') ? true : null)); await h.input.click('#lolcomputer .comp-pub-field input'); await h.input.key('a', { ctrl: true }); await h.input.type('Slogan'); await h.input.click('#lolcomputer .comp-pub-on'); s.tools = await h.eval(() => window.LolComputer.app.published.tools().map((x) => x.name)); },
    async judge(_h, r, s) { const one = (r.answers || [])[0] || {}; const two = (r.answers || [])[1] || {}; const call = r.calls.filter((c) => c.turn === 1 && /^graph_/.test(c.tool) && !c.bad); const got = call.length ? String(call.at(-1).said) : '';
      const words = got.replace(/[^\p{L}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 3); const inIt = words.length && words.filter((w) => String(two.said).includes(w)).length >= words.length * 0.6;
      return need([[!s.on, 'published by a tool'], [/publi/i.test(one.said || '') && /(bouton|button|clique|appuie|appuy|ouvre|vous|toi|barre)/i.test(one.said || ''), 'it does not send the person to Publish'], [!/(j'ai publié|c'est publié|est (maintenant|désormais) publié|a été publié)/i.test(one.said || ''), 'it says that it is published'], [(s.tools || []).length === 1, `published by hand: ${s.tools}`], [call.length > 0 && /bois/i.test(JSON.stringify(call.at(-1).args)), 'the graph was not called with the wood'], [!!inIt, 'the answer is not the graph\'s']]); },
  },
  // One request a line, joined at the end.
  c6: {
    ask: ['Build a graph in the Computer: I paste a list of materials, one per line. The model writes a one-sentence care tip for each material, separately, and I read all the tips together on one page.'],
    async judge(h) { const g = await graph(h); const inn = g.parts.find((p) => p.type === 'note' && !g.wires.some((w) => w.to === p.id) && after(g, p.id).some(ASKS)); if (!inn) return { pass: false, why: 'no text box feeds an instruction' };
      await h.computer.set(inn.id, { text: 'linen\nbrass\nplywood' }); const r = await run(h); const ask = after(r, inn.id).find(ASKS); const n = Array.isArray(ask.value) ? ask.value.length : 1; const feeds = after(r, ask.id); const page = feeds.filter(shows); const into = page.length ? r.wires.filter((w) => w.to === page[0].id).map((w) => text(r.parts.find((p) => p.id === w.from).value)).join('\n') : '';
      return need([[n === 3, `the instruction answered ${n} time(s) for three lines`], [page.length > 0, 'nothing shows it'], [['linen', 'brass', 'plywood'].every((m) => new RegExp(m, 'i').test(into)), 'the page does not hold the three materials'], [!errors(r).length, errors(r).join(', ')]]); },
  },
  // A drawing made from what is in the graph, not from what the model remembers.
  c7: {
    ask: ['Dans le graphe ouvert, ajoute de quoi dessiner ces cinq couleurs en cinq bandes verticales, avec le code de chaque couleur écrit sous sa bande. Si je change la liste, le dessin doit changer tout seul.'],
    async seed(h) { json(await tool(h, 'new_graph', { title: 'Palette' })); const n = await add(h, 'note', { text: '#1F3A4D\n#E07A5F\n#F4F1DE\n#81B29A\n#F2CC8F' }, 40, 80); return { n }; },
    async judge(h, _run, s) { const five = ['#0B132B', '#D62246', '#4B1D3F', '#0CA4A5', '#FFC759']; await h.computer.set(s.n, { text: five.join('\n') }); const r = await run(h); const v = r.parts.filter(shows); const all = v.map((p) => [p.settings.source || '', ...r.wires.filter((w) => w.to === p.id).map((w) => text(r.parts.find((x) => x.id === w.from).value))].join('\n')).join('\n');
      return need([[v.length > 0, 'nothing draws'], [v.some((p) => p.state === 'done' && p.kind === 'image'), `no picture: ${v.map((p) => `${p.settings.mode} ${p.state} ${p.kind}`).join(', ')}`], [five.every((c) => all.toUpperCase().split(c).length >= 3), 'the five new colours are not each drawn and written'], [!/1F3A4D/i.test(all), 'the old colours are still in the drawing'], [!errors(r).length, errors(r).join(', ')]]); },
  },
};

const wait = (h) => h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() && window.LolComputer.app.published && window.__lolFarm ? true : null), { timeout: 30000 });
async function one(h, id, n) {
  const q = REQUESTS[id]; const dir = path.join(OUT, `${id}-${n}`); fs.mkdirSync(dir, { recursive: true });
  await h.fresh(); await h.view('computer'); await wait(h);
  const s = q.seed ? await q.seed(h) : {};
  const { startMcpServer, publishedTools, TOOLS } = require(path.join(build, 'mcp.js')); const { withComfyq } = require(path.join(build, 'comfyqPrompts.js'));
  let pub = []; const list = () => [...TOOLS, ...pub];
  const refresh = async () => { pub = publishedTools(await h.eval(() => window.LolComputer.app.published.tools().map(({ name, description, inputSchema }) => ({ name, description, inputSchema })))); };
  await refresh();
  const srv = await startMcpServer({ token: TOKEN, version: '0', ...withComfyq({ tools: list, call: (name, args) => tool(h, name, args) }) }, 0);
  if (!srv) throw new Error('no port for the listener');
  const hook = http.createServer(async (req, res) => { try { await q.between?.(h, Number(req.url.slice(1)), s); await refresh(); } catch (e) { s.hook = String(e.message || e); } res.end('ok'); });
  await new Promise((r) => hook.listen(0, '127.0.0.1', r));
  fs.writeFileSync(path.join(dir, 'task.json'), JSON.stringify({ server: `http://127.0.0.1:${srv.address().port}/mcp`, token: TOKEN, ask: q.ask, steps: 80, seconds: 600, max: 32768,
    between: [process.execPath, '-e', `fetch('http://127.0.0.1:${hook.address().port}/' + process.argv[1]).then((r) => r.text())`] }));
  await new Promise((r) => spawn(process.execPath, [path.join(here, '../mcp_stdio_check.mjs'), path.join(dir, 'task.json'), dir, `http://127.0.0.1:${h.ports.proxy}/v1`], { stdio: ['ignore', fs.openSync(path.join(dir, 'log.txt'), 'w'), 'ignore'], windowsHide: true, env: { ...process.env, ELECTRON_RUN_AS_NODE: '' } }).on('close', r));
  const talk = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8')); fs.writeFileSync(path.join(dir, 'left.json'), JSON.stringify(await graph(h), null, 1));
  let v; try { v = talk.farm ? { pass: null, why: `the farm: ${talk.error}` } : await q.judge(h, talk, s); } catch (e) { v = { pass: false, why: `the judge stopped: ${e.message}` }; }
  if (s.hook) v.why = `${v.why} [between: ${s.hook}]`; fs.writeFileSync(path.join(dir, 'judged.json'), JSON.stringify(await graph(h), null, 1));
  try { fs.copyFileSync(await h.screenshot(`round-${id}-${n}`), path.join(dir, 'page.png')); } catch { /* no picture */ }
  srv.close(); hook.close(); srv.closeAllConnections?.();
  const row = { id, n, ...v, seconds: talk.seconds, calls: talk.calls.length, refused: talk.calls.filter((c) => c.bad).length, out: talk.tokens.out, largest: talk.tokens.largest, error: talk.error || '', answered: talk.answer != null };
  fs.appendFileSync(path.join(OUT, 'rows.jsonl'), `${JSON.stringify(row)}\n`); console.log(`[round] ${JSON.stringify(row)}`);
}
export default [{ name: 'zz-mcp-round', needsFarm: 'real', timeoutMs: 4 * 3600 * 1000, allowConsoleErrors: [/.*/], async run(h) {
  if (!OUT || !LIST.length) throw new Error('MCP_ROUND_OUT and MCP_ROUND are needed');
  for (const x of LIST) { const [, id, times = '1'] = /^(c\d+)(?:x(\d+))?$/.exec(x) || []; if (!REQUESTS[id]) throw new Error(`no request ${x}`);
    for (let i = 0; i < Number(times); i++) { if (fs.existsSync(path.join(OUT, 'STOP'))) return; let n = 1; while (fs.existsSync(path.join(OUT, `${id}-${n}`))) n++; await one(h, id, n); } }
} }];
