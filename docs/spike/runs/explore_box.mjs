// The French bench's questions asked of LOL Computer's Agent box with a folder of documents (docs/plans/EXPLORE_DOCUMENTS_PLAN.md step 2), through the client's own code:
// the box (graph/parts/agent.mjs), its door (agent-folder.mjs), the ask ladder, and main's documents.js. Two things stand in: the farm's reader, which answers with the
// texts a farm gave for these files (its key is not ours to read), and the sandbox of run_code, a function in Node.
//   FARM=http://host:4000/v1 UNDER=<the model's own name> node explore_box.mjs <renderer/chat> <build/main/documents.js> <doc-bench folder> <texts.json> <answers.json> <W01,W02,…>
// One question at a time, one time each. The rule of the bench marks the answers; what it does not pass, and each question with no answer, is printed to be read by a person.
process.on('uncaughtException', (e) => { console.log('STOPPED', e.stack); process.exit(1); });
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const [chat, docsJs, bench, textsAt, out, want] = process.argv.slice(2).map((a, i) => (i < 5 ? path.resolve(a) : a));
const from = (/** @type {string} */ f) => import(pathToFileURL(path.join(chat, f)).href);
const [{ createAsk }, { createGovernor }, { createBus }, { agentPart, MAX_STEPS, lastSteps }] = await Promise.all([from('app/ask.mjs'), from('net/governor.mjs'), from('core/events.mjs'), from('graph/parts/agent.mjs')]);
const D = createRequire(import.meta.url)(docsJs); const FARM = String(process.env.FARM); const UNDER = process.env.UNDER || 'assistant'; const WINDOW = Number(process.env.CTX) || 65536;
const read = (/** @type {string} */ f) => JSON.parse(fs.readFileSync(f, 'utf8')); const Q = read(path.join(bench, 'questions.json')); const SRC = read(path.join(bench, 'sources.json')); const TEXT = read(textsAt);
const byFile = Object.fromEntries(SRC.filter((/** @type {any} */ s) => TEXT[s.id]).map((/** @type {any} */ s) => [s.file, TEXT[s.id]]));

// The person's folder: a file for each text, under its own name. The web page is read here, as it is; the others hold nothing, since the reader is a stand-in.
const top = fs.realpathSync.native(fs.mkdtempSync(path.join(process.env.WORK || os.tmpdir(), 'explore-box-'))); const dir = path.join(top, 'home', 'Cours 2026'); fs.mkdirSync(dir, { recursive: true }); fs.mkdirSync(path.join(top, 'data'));
for (const f of Object.keys(byFile)) { const at = path.join(bench, 'files', f); if (f.endsWith('.html')) fs.copyFileSync(at, path.join(dir, f)); else fs.writeFileSync(path.join(dir, f), 'x'); }
const documents = D.createDocuments({ dataDir: () => path.join(top, 'data'), home: path.join(top, 'home'), own: () => [], pick: async () => dir, reader: () => ({ url: 'http://stand-in', key: 'k' }), there: () => null,
  fetch: async (/** @type {string} */ _u, /** @type {any} */ o) => { const pages = byFile[decodeURIComponent(o.headers['X-Filename'])]; return { ok: true, status: 200, json: async () => pages.map((/** @type {string} */ t, /** @type {number} */ i) => ({ page_content: pages.length > 1 && !/^\[Page/.test(t) ? `[Page ${i + 1}]\n${t}` : t, metadata: { page: i + 1 } })) }; } });
/** @type {any} */ const doors = {}; D.installDocuments(documents, { not: () => 'no', forgot: async () => ({ ok: true }), open: () => {} }, (/** @type {string} */ c, /** @type {any} */ fn) => { doors[c.replace('lol:documents:', '')] = fn; });
const GRAPH = '0bench0000000000a'; const BOX = '0bench0000000000b'; const KEY = `box-${GRAPH}-${BOX}`; const none = async () => ({ ok: true });
let given = 0;
/** @type {any} */ (globalThis).window = { lol: { studio: { prompt: none, stop: none, status: none, serve: none, onEvent: () => {}, documents: async (/** @type {string} */ what, /** @type {any[]} */ ...a) => { const r = await doors[what](...a); if (what === 'ask' && r.ok) given += r.text.length; return structuredClone(r); } } } };
const c = await doors.choose(KEY); if (!c.ok) throw new Error(c.message); await doors.accept(KEY); while (documents.state(KEY).folder.reading) await new Promise((r) => setTimeout(r, 20));
console.log(documents.state(KEY).folder.files.map((/** @type {any} */ f) => `${f.name} ${f.why || f.what}${f.pages ? ` ${f.pages}p` : ''}`).join(' · '));

const caps = { present: true, id: 'f', baseUrl: FARM, proxyRoot: FARM.replace(/\/v1$/, ''), requiresKey: true, keyMissing: false, defaultModel: 'assistant', models: [{ id: 'assistant', underlying: UNDER, default: true }], seats: null, budget: WINDOW };
/** @type {any} */ const app = { bus: createBus(), now: () => Date.now(), state: { threadId: null, visible: true, pageVisible: true, storeMode: 'idb' }, repo: { kvGet: async (/** @type {string} */ _k, /** @type {any} */ d) => d, kvSet: async () => {} },
  farm: { get: () => caps, headers: () => ({ Authorization: 'Bearer lol' }), modelInfo: () => caps.models[0], cap: () => 'yes' }, host: { session: { docId: () => GRAPH } } };
app.gov = createGovernor(app); const { api } = createAsk(app); let asked = 0; const ask = { ...api, json: (/** @type {any} */ call) => { asked += 1; return api.json(call); } };
const sandbox = async () => ({ compute: async (/** @type {any} */ o) => { try { return { ok: true, json: JSON.stringify(new Function('inputs', o.code)(o.inputs)) }; } catch (e) { return { ok: false, error: { message: String(/** @type {any} */ (e).message) } }; } } });
const todo = want.split(',').map((id) => Q.find((/** @type {any} */ q) => q.id === id)); const have = fs.existsSync(out) ? read(out) : {};
for (const q of todo) {
  if (have[q.id]) continue; const t0 = Date.now(); given = 0; asked = 0; /** @type {any} */ let row;
  const part = { id: BOX, type: 'agent', settings: { ...agentPart.defaults(), task: q.q, folder: 'Cours 2026', maxSteps: MAX_STEPS } };
  try { const v = await agentPart.run(/** @type {any} */ ({ part, inputs: {}, labels: {}, app, ask, sandbox, signal: new AbortController().signal, run: { id: 'r', mode: 'all', person: true } })); row = { text: v.data }; } catch (e) { row = { text: '', error: String(/** @type {any} */ (e).message) }; }
  have[q.id] = { id: q.id, ...row, s: Math.round((Date.now() - t0) / 100) / 10, asked, given, steps: lastSteps(BOX).map((s) => [s.tool, s.query || '', s.document || 0, s.passage || 0, s.result && !s.result.ok ? s.result.error.slice(0, 200) : '']) };
  fs.writeFileSync(out, JSON.stringify(have, null, 1)); console.log(`${new Date().toLocaleTimeString('en-GB')} ${q.id} ${have[q.id].s}s, asked ${asked}, ${given} characters, ${row.error || ''} ${have[q.id].steps.map((/** @type {any[]} */ s) => s.slice(0, 4).filter(Boolean).join(' ') + (s[4] ? ` [${s[4].slice(0, 80)}]` : '')).join(' ; ')}`);
  if (/HTTP|fetch failed|farm/i.test(row.error || '')) { delete have[q.id]; fs.writeFileSync(out, JSON.stringify(have, null, 1)); console.log('the farm did not answer: stopped, this question is not counted'); break; }
}
fs.rmSync(top, { recursive: true, force: true });
const plain = (/** @type {string} */ t) => t.split('\n---\n')[0].replace(/\*\*|`/g, '').replace(/\u2019/g, "'").replace(/(?<=\d)[ \u00a0\u202f\u2009.,](?=\d{3}(?!\d))/g, '').replace(/\s+/g, ' ').trim(); let yes = 0; const toRead = [];
for (const q of todo) { const a = have[q.id]; if (!a) continue; if (q.kind !== 'none' && !q.read && q.must.every((/** @type {string} */ m) => new RegExp(m, 'iu').test(plain(a.text)))) yes += 1; else toRead.push([q, a]); }
for (const [q, a] of toRead) console.log(`\n### ${q.id} (${q.kind})\nQ: ${q.q}\nEXPECTED: ${q.a}\nANSWER: ${a.error || a.text.split('\n---\n')[0]}`);
console.log(`\n${yes} right by the rule, of ${yes + toRead.length} asked; ${toRead.length} to read above: ${toRead.map(([q]) => q.id).join(', ')}`);
