// The client's own door (shell/build/main/appsDoor.js, or DOOR=…) as a stdio MCP server, for mcp_stdio_check.mjs.
//   node door-real.mjs <root folder> [files to give through ask_for_file…]
//   ONLY=effectcraft,anicraft: these alone are switched on, and nothing else is named ("let the chat suggest" off).
//   WITHOUT=filmcraft: these are not on this computer (FilmCraft takes 26 MB of the graphics card as it starts, even without a window).
//   NEVER=<a pattern>: a call whose arguments hold it is refused.
//   STANDIN=<a program for node>: it takes the place of every app, given the app's id and then its usual arguments.
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import readline from 'node:readline';
const require = createRequire(import.meta.url); const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const { makeAppsDoor, APPS } = require(process.env.DOOR || path.join(here, '../../../../shell/build/main/appsDoor.js'));
const [root, ...files] = process.argv.slice(2); fs.mkdirSync(root, { recursive: true });
const only = (process.env.ONLY || '').split(',').filter(Boolean); const without = (process.env.WITHOUT || '').split(','); const standin = process.env.STANDIN; const never = process.env.NEVER && new RegExp(process.env.NEVER, 'i');
const door = makeAppsDoor({ root: () => root, on: (id) => !only.length || only.includes(id), suggest: () => !only.length, askFile: async (_folder, _o, keep) => keep(files), secret: 'x'.repeat(32), base: 'http://127.0.0.1:1',
  rows: APPS.filter((r) => !without.includes(r.id)).map((r) => ({ ...r, ...(never && !r.never ? { never } : {}), ...(standin && r.args ? { args: (f) => [standin, r.id, ...r.args(f)] } : {}) })), ...(standin ? { find: () => process.execPath } : {}) });
const face = door.face('one-chat');
const say = (o) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...o }) + '\n');
const rl = readline.createInterface({ input: process.stdin });
rl.on('line', async (l) => { let m; try { m = JSON.parse(l); } catch { return; } if (m.id == null) return;
  try {
    if (m.method === 'initialize') return say({ id: m.id, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'door', version: '1' }, instructions: face.instructions } });
    if (m.method === 'tools/list') return say({ id: m.id, result: { tools: face.tools } });
    if (m.method === 'tools/call') { const r = await face.call(m.params.name, m.params.arguments || {}); return say({ id: m.id, result: { content: [{ type: 'text', text: r.text }, ...(r.content || [])], isError: !!r.isError } }); }
    say({ id: m.id, error: { code: -32601, message: 'no such method' } });
  } catch (e) { say({ id: m.id, error: { code: -1, message: String(e.message || e) } }); } });
rl.on('close', async () => { await door.stop(); process.exit(0); });
