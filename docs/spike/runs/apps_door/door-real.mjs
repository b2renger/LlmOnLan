// The client's own door (shell/build/main/appsDoor.js, or DOOR=…) as a stdio MCP server, for mcp_stdio_check.mjs.
//   node door-real.mjs <root folder> [files to give through ask_for_file…]     LIST=on|off (suggest)
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path'; import readline from 'node:readline';
const require = createRequire(import.meta.url); const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const { makeAppsDoor } = require(process.env.DOOR || path.join(here, '../../../../shell/build/main/appsDoor.js'));
const [root, ...files] = process.argv.slice(2); fs.mkdirSync(root, { recursive: true });
const door = makeAppsDoor({ root: () => root, on: () => true, suggest: () => true, pick: async () => files, secret: 'x'.repeat(32), base: 'http://127.0.0.1:1' });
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
