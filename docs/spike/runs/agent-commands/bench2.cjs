// The real dsh (the product's runtime, read only) with a DSH_HOME of its own and a model that is a script.
const fs = require('fs'), http = require('http'), path = require('path'), { spawn, execFileSync } = require('child_process');
const REPO = process.env.LOL_REPO;
const St = require(REPO + '/shell/build/main/studio.js');
const RT = REPO + '/shell/dsh/build/dsh-runtime';
const NODE = RT + '/node/node.exe', BIN = RT + '/node_modules/@deepseek-ai/dsh/lib/bin.js';
const { pathToFileURL } = require('url');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const WORK = path.join(__dirname, '..', 'w');           // short names; all of the bench's own
/** o: { name, calls:[{name,args}], tools:'stock'|'gate'|'own'|'off', answer(q)->{ok,text,ms}, env, patchMore, path, project(dir), fence, model } */
async function run(o) {
  const base = path.join(WORK, o.name); fs.rmSync(base, { recursive: true, force: true });
  const home = path.join(base, 'home'), dir = path.join(base, 'proj'), tmp = path.join(base, 'tmp');
  for (const d of [home, dir, tmp, path.join(home, 'profiles', 'sdk'), path.join(home, 'skills')]) fs.mkdirSync(d, { recursive: true });
  if (o.project) o.project(dir, base);
  const results = [], events = [], asked = [], offered = new Set(), schemas = {}, requests = [];
  let srv = null, port = 0, url = o.model && o.model.url;
  if (!o.model) {
    srv = http.createServer((req, res) => { let raw = ''; req.on('data', (d) => (raw += d)); req.on('end', () => {
      let b = {}; try { b = JSON.parse(raw); } catch {}
      for (const t of b.tools || []) { offered.add(t.function.name); schemas[t.function.name] = t.function; }
      requests.push(b);
      const n = (b.messages || []).filter((m) => m.role === 'assistant').length;
      let c = o.calls[n]; if (typeof c === 'function') c = c(results);
      const delta = c ? { role: 'assistant', tool_calls: [].concat(c).map((x, i) => ({ index: i, id: `call_${n}_${i}`, type: 'function', function: { name: x.name, arguments: JSON.stringify(x.args) } })) } : { role: 'assistant', content: 'Done.' };
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      for (const [d, end] of [[delta, null], [{}, c ? 'tool_calls' : 'stop']]) res.write(`data: ${JSON.stringify({ id: 'c', object: 'chat.completion.chunk', model: 'm', choices: [{ index: 0, delta: d, finish_reason: end }], ...(end ? { usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } } : {}) })}\n\n`);
      res.end('data: [DONE]\n\n'); }); });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r)); port = srv.address().port; url = `http://127.0.0.1:${port}/v1`;
  }
  let patch = St.buildPatch({ baseUrl: url, model: o.model ? o.model.id : 'm', contextWindow: 65536, skillsDir: path.join(home, 'skills'), hooksConfig: o.fence ? path.join(home, 'hooks.json') : undefined });
  if (o.fence) { fs.writeFileSync(path.join(home, 'fence.mjs'), St.FENCE_JS); fs.writeFileSync(path.join(home, 'hooks.json'), St.fenceHooks(NODE, path.join(home, 'fence.mjs'))); }
  const on = o.tools === 'stock' || o.tools === 'gate';
  if (on) patch = patch.split('\n').filter((l) => !/id: (tool-pwsh|tool-jobs), disabled/.test(l)).join('\n');
  if (o.tools === 'gate' || o.tools === 'own') {
    const f = path.join(home, o.tools === 'own' ? 'lol-shell.mjs' : 'lol-gate.mjs');
    fs.copyFileSync(o.plugin || path.join(__dirname, path.basename(f)), f);
    const row = [`    - id: lol-x`, `      name: ${JSON.stringify(pathToFileURL(f).href)}`];
    patch = /^- insert:$/m.test(patch) ? patch.replace(/^- insert:$/m, ['- insert:', ...row].join('\n')) : patch.trimEnd() + '\n- insert:\n' + row.join('\n') + '\n';
  }
  if (o.patchMore) patch = patch.trimEnd() + '\n' + o.patchMore + '\n';
  fs.writeFileSync(path.join(home, 'profiles', 'sdk', 'cordis.patch.yml'), patch);
  const env = { ...St.runtimeEnv(process.env, { home, key: 'DUMMY-FARM-KEY', mcpToken: 'DUMMY-MCP-TOKEN' }), TEMP: tmp, TMP: tmp, ...(o.env || {}) };
  if (o.model) env.LOL_FARM_KEY = 'lol';
  if (o.path) { delete env.Path; env.PATH = o.path; }
  const child = spawn(NODE, [BIN, '--profile', 'sdk'], { cwd: dir, env, stdio: ['pipe', 'pipe', 'pipe', ...(o.noIpc ? [] : ['ipc'])], windowsHide: true });
  let buf = '', err = '', next = 1, idle; const pend = new Map(); const done = new Promise((r) => (idle = r));
  const t0 = Date.now(); const at = () => Date.now() - t0;
  child.stderr.setEncoding('utf8'); child.stderr.on('data', (d) => (err += d));
  child.stdout.setEncoding('utf8'); child.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l) continue; let m; try { m = JSON.parse(l); } catch { continue; }
    if (m.id != null && !m.method) { pend.get(m.id)?.(m); pend.delete(m.id); continue; }
    if (m.id != null && m.method) events.push({ at: at(), REQUEST_FROM_SERVER: m });
    if (m.method === 'session.event') { const e = m.params.event; events.push({ at: at(), type: e.type, data: e.data });
      if (e.type === 'tool/result') { const c = e.data.message.content; results.push({ at: at(), error: e.data.message.isError === true, text: Array.isArray(c) ? c.map((x) => x.text || '').join('') : String(c) }); } }
    if (m.method === 'session.status') { events.push({ at: at(), status: m.params.status }); if (m.params.status === 'idle' && events.some((e) => e.type === 'tool/call' || e.type === 'turn/end')) idle('idle'); } } });
  child.on('exit', (c) => idle('exit ' + c));
  child.on('message', async (m) => { if (!m || m.lol !== 'shell') return; asked.push({ at: at(), ...m }); const a = await (o.answer ? o.answer(m, asked.length, { child, dir, base }) : { ok: true }); if (a && child.connected) child.send({ lol: 'answer', id: m.id, ...a }); });
  const call = (method, params) => new Promise((r) => { const id = next++; pend.set(id, r); child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n'); setTimeout(() => r({ error: { message: 'no answer in 60 s' } }), 60000).unref(); });
  const init = await call('initialize', { cwd: dir, provider: 'lolfarm', model: o.model ? o.model.id : 'm', maxTokens: 8192 });
  let ended = 'init failed: ' + JSON.stringify(init.error);
  if (!init.error) { const p = await call('session/prompt', { sessionId: 's1', contentBlocks: [{ type: 'text', text: o.text || 'go' }] });
    ended = p.error ? 'prompt refused ' + JSON.stringify(p.error) : await Promise.race([done, new Promise((r) => setTimeout(r, o.maxMs || 90000).unref()).then(() => 'TIME'), ...(o.until ? [o.until({ asked, results, child, sleep })] : [])]); }
  const out = { ended, results, events, asked, offered: [...offered], schemas, requests, stderr: err, dir, base, pid: child.pid, ms: at() };
  if (o.beforeKill) await o.beforeKill(out, child);
  // what the client does at Stop: taskkill /T /F on the runtime (killTree)
  if (child.exitCode == null) try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); } catch {}
  await sleep(300); if (srv) srv.close();
  return out;
}
module.exports = { run, sleep, WORK, NODE, RT };
