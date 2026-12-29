// A small relay that adds the door (its words and its four tools) to every chat request without tools of its own: the same
// quality check, with and without the door. node inject.mjs <port> [gate]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const apps = JSON.parse(fs.readFileSync(path.join(here, 'apps-suggest.json'))); const src = fs.readFileSync(path.join(here, 'door.mjs'), 'utf8');
const words = `${/const RULES = `([\s\S]*?)`;/.exec(src)[1]}\n\nInstalled:\n${apps.map((a) => `- ${a.name} (${a.id}, ${a.on ? 'on' : 'off'}): ${a.what}`).join('\n')}`;
const tools = new Function('S', `return ${/const TOOLS = (\[[\s\S]*?\n\]);/.exec(src)[1]}`)((o, required) => ({ type: 'object', properties: o, required })).map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.inputSchema } }));
const gate = new URL(process.argv[3] || 'http://127.0.0.1:4780'); let called = 0;
http.createServer((req, res) => { const b = []; req.on('data', (c) => b.push(c)); req.on('end', () => {
  let body = Buffer.concat(b);
  if (req.url.endsWith('/chat/completions')) { const j = JSON.parse(body); if (!j.tools) { j.tools = tools; const s = j.messages.find((m) => m.role === 'system'); if (s) s.content = `${s.content}\n\n${words}`; else j.messages.unshift({ role: 'system', content: words }); called++; } body = Buffer.from(JSON.stringify(j)); }
  if (req.url === '/count') { res.end(String(called)); return; }
  const p = http.request({ host: gate.hostname, port: gate.port, path: req.url, method: req.method, headers: { ...req.headers, host: gate.host, 'content-length': body.length } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  p.on('error', (e) => { res.writeHead(502); res.end(String(e)); }); p.end(body);
}); }).listen(Number(process.argv[2]), '127.0.0.1', () => console.log('ready'));
