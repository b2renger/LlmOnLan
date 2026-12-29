// The stand-in for APPS_DOOR_PLAN step 0: one stdio MCP server, "Apps on this computer", with four small tools, in front of
// the creative apps' own stdio servers. Nothing of the client is used. An app's server starts at its first use.
//   node door.mjs <apps.json> [--no-list]     apps.json: [{id, name, what, on, server?: [cmd, …args]}]
// --no-list: the same tools, but the instructions do not say which apps there are (the comparison of step 0).
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const apps = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const listed = !process.argv.includes('--no-list');
const RULES = `Creative apps on this person's computer. To work in one: find_tools (its tools, one line each), describe_tools (how to call the ones you need, several at once), then run_tool. When the person asks for a thing one of these apps makes (a file, a picture, a layout, a model, a film), offer that app in one short sentence, or do the work with it if they asked you to; an app that is off is switched on in LlmOnLan, Preferences, Assistant tools. For a question, an explanation, a text or code, answer as usual and do not mention the apps.`;
const line = (a) => `- ${a.name} (${a.id}, ${a.on ? 'on' : 'off'}): ${a.what}`;
const INSTRUCTIONS = listed ? `${RULES}\n\nInstalled:\n${apps.map(line).join('\n')}` : RULES;
const S = (o, required) => ({ type: 'object', properties: o, required });
const TOOLS = [
  { name: 'list_apps', description: 'The creative apps installed on this computer: what each is for, and whether the person has it switched on.', inputSchema: S({}, []) },
  { name: 'find_tools', description: 'The tools of one app, one line each.', inputSchema: S({ app: { type: 'string', description: 'the app\'s id, e.g. photocraft' } }, ['app']) },
  { name: 'describe_tools', description: 'How to call some tools of one app: the whole description and the arguments of each. Ask for several at once.', inputSchema: S({ app: { type: 'string' }, tools: { type: 'array', items: { type: 'string' } } }, ['app', 'tools']) },
  { name: 'run_tool', description: 'Run one tool of one app with its arguments, as describe_tools gives them.', inputSchema: S({ app: { type: 'string' }, tool: { type: 'string' }, arguments: { type: 'object' } }, ['app', 'tool']) },
];

/** One app's stdio server. */
function start(app) {
  const p = spawn(app.server[0], app.server.slice(1), { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
  let buf = ''; let n = 0; const wait = new Map(); let gone = '';
  const end = (why) => { gone = gone || why; for (const f of wait.values()) f({ error: { message: gone } }); wait.clear(); app.live = null; };
  p.on('error', (e) => end(e.message)); p.on('close', (c) => end(`${app.name} stopped (${c})`)); p.stdin.on('error', () => {});
  p.stdout.setEncoding('utf8');
  p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); try { const m = JSON.parse(l); const f = wait.get(m.id); if (f) { wait.delete(m.id); f(m); } } catch { /* a log line */ } } });
  const rpc = (method, params) => new Promise((res) => { if (gone) { res({ error: { message: gone } }); return; } const id = ++n; wait.set(id, res); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); });
  const ready = (async () => {
    const hi = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'LlmOnLan', version: '1' } });
    if (!hi.result) throw new Error(hi.error.message);
    p.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
    return { guide: hi.result.instructions || '', tools: (await rpc('tools/list', {})).result.tools };
  })();
  return { p, rpc, ready };
}
const text = (t, isError = false) => ({ content: [{ type: 'text', text: t }], isError });
const first = (d) => { const s = String(d || '').replace(/\s+/g, ' '); const m = /^.{20,}?[.;](?=\s)/.exec(s); return (m ? m[0] : s).slice(0, 170); };

async function call(name, a) {
  if (name === 'list_apps') return text(apps.map(line).join('\n'));
  const app = apps.find((x) => x.id === String(a.app || '').toLowerCase() || x.name.toLowerCase() === String(a.app || '').toLowerCase());
  if (!app) return text(`No app ${a.app}. Installed: ${apps.map((x) => x.id).join(', ')}.`, true);
  if (!app.on) return text(`${app.name} is switched off. The person switches it on in LlmOnLan, Preferences, Assistant tools.`, true);
  if (!app.server) return text(`${app.name} has its own tool in this chat: the person switches it on with the + button beside the message box, then Tools.`, true);
  app.live = app.live || start(app);
  const { guide, tools } = await app.live.ready;
  if (name === 'find_tools') return text(`${guide ? `${guide}\n\n` : ''}${tools.map((t) => `${t.name}: ${first(t.description)}`).join('\n')}`);
  if (name === 'describe_tools') {
    const want = (Array.isArray(a.tools) ? a.tools : [a.tools]).map(String);
    const hit = tools.filter((t) => want.includes(t.name));
    const miss = want.filter((w) => !hit.some((t) => t.name === w));
    return text(hit.map((t) => `## ${t.name}\n${t.description || ''}\narguments: ${JSON.stringify(t.inputSchema)}`).join('\n\n') + (miss.length ? `\n\nNo tool named ${miss.join(', ')}.` : ''), !hit.length);
  }
  // Three levels meet here (the door's tools, the app's, and the commands many apps keep inside one of theirs): a call at the
  // wrong level is answered with the right call.
  if (TOOLS.some((t) => t.name === a.tool)) return text(`${a.tool} is not a tool of ${app.name}: call ${a.tool} itself, not through run_tool.`, true);
  if (!tools.some((t) => t.name === a.tool)) return text(`${app.name} has no tool ${a.tool}. Its tools: ${tools.map((t) => t.name).join(', ')}.`, true);
  let args = a.arguments || {};
  if (typeof args === 'string') { try { args = JSON.parse(args); } catch { return text('arguments must be an object.', true); } }
  const r = await app.live.rpc('tools/call', { name: a.tool, arguments: args });
  const out = r.result || text(r.error.message, true);
  const said = (out.content || []).map((c) => c.text || '').join(' ');
  const wrong = (out.isError || /"ok":\s*false/.test(said)) && tools.find((t) => t.name !== a.tool && new RegExp(`unknown command\\W+${t.name}\\b`).test(said));
  if (wrong) out.content.push({ type: 'text', text: `\n${wrong.name} is one of ${app.name}'s tools, not a command: run_tool with "tool": "${wrong.name}".` });
  return out;
}

let inbuf = '';
const send = (id, result) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id, result }) + '\n');
process.stdin.setEncoding('utf8');
process.stdin.on('data', (d) => { inbuf += d; let i; while ((i = inbuf.indexOf('\n')) >= 0) { const l = inbuf.slice(0, i); inbuf = inbuf.slice(i + 1); void on(l); } });
process.stdin.on('end', () => { for (const a of apps) if (a.live) a.live.p.kill(); process.exit(0); });
async function on(l) {
  let m; try { m = JSON.parse(l); } catch { return; }
  if (m.id == null) return;
  if (m.method === 'initialize') return send(m.id, { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'apps-door', version: '0' }, instructions: INSTRUCTIONS });
  if (m.method === 'tools/list') return send(m.id, { tools: TOOLS });
  if (m.method === 'tools/call') { try { return send(m.id, await call(m.params.name, m.params.arguments || {})); } catch (e) { return send(m.id, text(String(e.message || e), true)); } }
  return send(m.id, {});
}
