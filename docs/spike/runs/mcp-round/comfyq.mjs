// ComfyQ as the client gives it (shell/build/main/comfyqOwn.js, or OWN=…), as a stdio MCP server for ../mcp_stdio_check.mjs, READING ONLY: what
// would book, cancel or send a file is stopped here, before the network, and said to the model as refused.
//   node comfyq.mjs <folder> [http://<farm>:41997]            serves
//   node comfyq.mjs --run <out folder> [q1,q2x3,…] [gate]     the three requests on that model
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import readline from 'node:readline'; import { fileURLToPath } from 'node:url';
const here = import.meta.dirname; const require = createRequire(import.meta.url); const READS = ['comfyq_list_cards', 'comfyq_card_guide', 'comfyq_job', 'comfyq_wait'];
const ASKS = {
  q1: 'Dans ComfyQ, quelles cartes peuvent agrandir une photo un peu floue ? Laquelle me conseilles-tu pour une photo de 800 pixels, et que demande-t-elle ? Ne lance rien.',
  q2: 'With ComfyQ, I want a clip of about 5 seconds from a drawing of mine. Which card suits, what do I have to give it, and how long would I wait? Do not start it.',
  q3: 'Quelle machine ComfyQ est libre en ce moment, et est-ce qu\'une carte peut faire un objet 3D à imprimer à partir d\'une photo ?',
};
if (process.argv[2] === '--run') {
  const [outArg, list = 'q1,q2,q3', gate = 'http://10.10.16.84:4000/v1'] = process.argv.slice(3); const out = path.resolve(outArg); fs.mkdirSync(out, { recursive: true });
  for (const x of list.split(',')) { const [, id, times = '1'] = /^(q\d)(?:x(\d+))?$/.exec(x); for (let i = 0; i < Number(times); i++) {
    let n = 1; while (fs.existsSync(path.join(out, `${id}-${n}`))) n++; const dir = path.join(out, `${id}-${n}`); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'task.json'), JSON.stringify({ server: [process.execPath, fileURLToPath(import.meta.url), dir], ask: ASKS[id], steps: 40, seconds: 300, max: 32768 }));
    await new Promise((r) => spawn(process.execPath, [path.join(here, '../mcp_stdio_check.mjs'), path.join(dir, 'task.json'), dir, gate], { stdio: ['ignore', fs.openSync(path.join(dir, 'log.txt'), 'w'), 'ignore'], windowsHide: true }).on('close', r));
    const r = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8')); const row = { id, n, seconds: r.seconds, calls: r.calls.map((c) => c.tool.replace('comfyq_', '')).join(' '), wrote: r.calls.filter((c) => !READS.includes(c.tool)).map((c) => c.tool), refused: r.calls.filter((c) => c.bad).length, out: r.tokens.out, largest: r.tokens.largest, answered: r.answer != null, error: r.error || '' };
    fs.appendFileSync(path.join(out, 'rows.jsonl'), `${JSON.stringify(row)}\n`); console.log(JSON.stringify(row)); } }
  process.exit(0);
}
const [folder, self = 'http://10.10.16.84:41997'] = process.argv.slice(2); let kept = null;
const { makeComfyqOwn } = require(process.env.OWN || path.join(here, '../../../../shell/build/main/comfyqOwn.js'));
// The last hand on the door: nothing but the hello, the lists and the guides goes out.
const only = async (url, init = {}) => { const u = String(url); if (u.endsWith('/lol/comfyq')) return fetch(url, init); const m = u.endsWith('/mcp') ? JSON.parse(init.body) : {}; if (/^(initialize|tools\/list)$/.test(m.method) || (m.method === 'tools/call' && READS.includes(m.params.name))) return fetch(url, init); throw new Error(`stopped by the trial: ${m.params ? m.params.name : u}`); };
const own = makeComfyqOwn({ farm: () => ({ self }), resultsDir: () => path.join(folder, 'results'), secret: 'x'.repeat(32), base: 'http://127.0.0.1:1', fetch: only, kept: () => kept, keep: (a) => { kept = a; }, askFile: async () => ({ text: 'The file window is off for this trial.', isError: true }), fit: async () => null });
const say = (o) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...o })}\n`);
readline.createInterface({ input: process.stdin }).on('line', async (l) => { let m; try { m = JSON.parse(l); } catch { return; } if (m.id == null) return; const face = await own.open('one-chat');
  if (m.method === 'initialize') return say({ id: m.id, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'comfyq', version: '1' }, instructions: face.instructions } });
  if (m.method === 'tools/list') return say({ id: m.id, result: { tools: face.tools } });
  if (m.method === 'tools/call') { const r = READS.includes(m.params.name) ? await face.call(m.params.name, m.params.arguments || {}) : { text: 'Reading only in this chat: nothing can be booked, sent or cancelled from here.', isError: true }; return say({ id: m.id, result: { content: [{ type: 'text', text: r.text }], isError: !!r.isError } }); }
  say({ id: m.id, error: { code: -32601, message: 'no such method' } }); }).on('close', () => process.exit(0));
