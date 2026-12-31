// Which hosts does the extension's program ask for? A stand-in for the farm answers on 127.0.0.1 (no model, no farm load); every way out goes to a
// CONNECT logger that writes the host's name and REFUSES: nothing leaves this computer. Host names only are kept.
//   node traffic.js <case> <seconds the session stays open>
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'); const { spawn, execFileSync } = require('child_process');
const [,, name, stay = '25'] = process.argv; const C = {
  default:   { env: {} },
  quiet:     { env: { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' } },
  quiet2:    { env: { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1' } },
  fetch:     { env: { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1' }, tool: { name: 'WebFetch', input: { url: 'https://example.com/', prompt: 'title' } } },
  fetchskip: { env: { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1' }, settings: { skipWebFetchPreflight: true }, tool: { name: 'WebFetch', input: { url: 'https://example.com/', prompt: 'title' } } },
  fetchskipuser: { env: { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' }, user: { skipWebFetchPreflight: true }, tool: { name: 'WebFetch', input: { url: 'https://example.com/', prompt: 'title' } } },
  projectenv:{ env: { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' }, project: true },
  noproxy:   { env: { CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL: '1' }, noproxy: true },
}[name]; const hosts = {}; const local = []; const t0 = Date.now(); const at = () => ((Date.now() - t0) / 1000).toFixed(1);
let served = 0; const stub = http.createServer(async (q, r) => { const c = []; for await (const d of q) c.push(d); local.push(`${q.method} ${q.url.split('?')[0]}`); let b = {}; try { b = JSON.parse(Buffer.concat(c)); } catch {}
  if (!/messages$/.test(q.url.split('?')[0])) { r.writeHead(404); return r.end('{}'); } const main = (b.tools || []).length > 3; const tool = main && C.tool && !served++ ? C.tool : null;
  r.writeHead(200, { 'content-type': 'text/event-stream' }); const s = (o) => r.write(`event: ${o.type}\ndata: ${JSON.stringify(o)}\n\n`);
  s({ type: 'message_start', message: { id: 'm' + Date.now(), type: 'message', role: 'assistant', model: 'assistant', content: [], stop_reason: null, usage: { input_tokens: 10, output_tokens: 1 } } });
  if (tool) { s({ type: 'content_block_start', index: 0, content_block: { type: 'tool_use', id: 'toolu_1', name: tool.name, input: {} } }); s({ type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: JSON.stringify(tool.input) } }); }
  else { s({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }); s({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Bonjour.' } }); }
  s({ type: 'content_block_stop', index: 0 }); s({ type: 'message_delta', delta: { stop_reason: tool ? 'tool_use' : 'end_turn' }, usage: { output_tokens: 5 } }); s({ type: 'message_stop' }); r.end(); });
const px = http.createServer((q, r) => { const h = 'http://' + (q.headers.host || '?'); (hosts[h] = hosts[h] || []).push(at()); r.writeHead(403); r.end(); });
px.on('connect', (q, sock) => { (hosts[q.url] = hosts[q.url] || []).push(at()); sock.on('error', () => {}); sock.end('HTTP/1.1 403 Forbidden\r\n\r\n'); });
stub.listen(0, '127.0.0.1', () => px.listen(0, '127.0.0.1', () => { const P = px.address().port;
  const ext = path.join(os.homedir(), '.vscode/extensions'); const BIN = path.join(ext, fs.readdirSync(ext).filter((d) => d.startsWith('anthropic.claude-code-')).sort().pop(), 'resources/native-binary/claude.exe');
  const dir = path.join(__dirname, 'proj/traffic-' + name), cfg = path.join(__dirname, 'cfg/traffic-' + name); for (const d of [dir, cfg]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
  if (C.settings) { fs.mkdirSync(dir + '/.claude'); fs.writeFileSync(dir + '/.claude/settings.local.json', JSON.stringify(C.settings)); } if (C.user) fs.writeFileSync(cfg + '/settings.json', JSON.stringify(C.user));
  const env = {}; for (const [k, v] of Object.entries(process.env)) if (!/^(CLAUDE|ANTHROPIC|ELECTRON_RUN_AS_NODE$|NODE_OPTIONS$|AI_AGENT|VSCODE|.*_PROXY$)/i.test(k)) env[k] = v;
  Object.assign(env, { ANTHROPIC_BASE_URL: `http://127.0.0.1:${stub.address().port}`, ANTHROPIC_AUTH_TOKEN: 'lol', ANTHROPIC_MODEL: 'assistant', ANTHROPIC_DEFAULT_OPUS_MODEL: 'assistant', ANTHROPIC_DEFAULT_SONNET_MODEL: 'assistant', ANTHROPIC_DEFAULT_HAIKU_MODEL: 'assistant', ANTHROPIC_DEFAULT_FABLE_MODEL: 'assistant', CLAUDE_CODE_MAX_CONTEXT_TOKENS: '200000', CLAUDE_CONFIG_DIR: cfg, CLAUDE_CODE_ENTRYPOINT: 'claude-vscode' }, C.noproxy ? {} : { HTTPS_PROXY: `http://127.0.0.1:${P}`, HTTP_PROXY: `http://127.0.0.1:${P}`, NO_PROXY: '127.0.0.1,localhost' }, C.env);
  if (C.project) { const own = {}; for (const k of Object.keys(env)) if (/^(ANTHROPIC|CLAUDE_CODE_(MAX|DISABLE))/.test(k)) { own[k] = env[k]; delete env[k]; } fs.mkdirSync(dir + '/.claude', { recursive: true }); fs.writeFileSync(dir + '/.claude/settings.local.json', JSON.stringify({ env: own, permissions: { deny: ['WebSearch'] } }, null, 1)); }
  const c = spawn(BIN, ['--output-format', 'stream-json', '--verbose', '--input-format', 'stream-json', '--permission-mode', 'acceptEdits', '--allowedTools', 'WebFetch', '--include-partial-messages'], { cwd: dir, env, windowsHide: true }); let out = ''; c.stdout.on('data', (d) => out += d); c.stderr.on('data', () => {});
  c.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: 'Bonjour' } }) + '\n'); const seen = new Set();
  const poll = C.noproxy ? setInterval(() => { try { for (const l of execFileSync('netstat', ['-ano', '-p', 'TCP'], { encoding: 'utf8', windowsHide: true }).split('\n')) { const f = l.trim().split(/\s+/); if (f[4] === String(c.pid) && !/^127\.|^0\.0/.test(f[2])) seen.add(f[2] + ' ' + f[3]); } } catch {} }, 400) : 0;
  setTimeout(() => c.stdin.end(), +stay * 1000); setTimeout(() => c.kill(), (+stay + 15) * 1000);
  c.on('close', () => { clearInterval(poll); const tr = [...out.matchAll(/"tool_result","content":"([^"]{0,300})/g)].map((m) => m[1]); const line = { case: name, stayed: +stay, hosts, outside: C.noproxy ? [...seen] : undefined, toStub: local.reduce((a, x) => (a[x] = (a[x] || 0) + 1, a), {}), toolSaid: tr[0], ok: /"subtype":"success"/.test(out), websearch: /"WebSearch"/.test(out), said: (out.match(/"result":"([^"]{0,120})/)||[])[1] };
    fs.appendFileSync(path.join(__dirname, 'logs/traffic.jsonl'), JSON.stringify(line) + '\n'); console.log(JSON.stringify(line)); process.exit(0); }); }));
