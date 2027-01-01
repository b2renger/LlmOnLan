// server.mjs — the small web server of an app exported from LlmOnLan. Node alone, nothing to install: node server.mjs
// It gives the page its files, and passes its questions to the AI written in settings.json: the page never sees that file.
// It answers this computer only, unless settings.json says "network": true.

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const MAX_BODY = 24 * 1024 * 1024;   // a few photos, as the page makes them small
const TYPES = {
  html: 'text/html; charset=utf-8', htm: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', txt: 'text/plain; charset=utf-8', md: 'text/markdown; charset=utf-8', csv: 'text/csv; charset=utf-8',
  glsl: 'text/plain; charset=utf-8', frag: 'text/plain; charset=utf-8', vert: 'text/plain; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', ico: 'image/x-icon',
  wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg', mp4: 'video/mp4', webm: 'video/webm', ttf: 'font/ttf', otf: 'font/otf', woff2: 'font/woff2',
  glb: 'model/gltf-binary', gltf: 'model/gltf+json', wasm: 'application/wasm',
};
/** The addresses of ours a page loads, and the folder each is in. Everything else is the page's own. */
const OURS = { 'lol-engine': 'engine', 'lol-graphs': 'graphs' };

/** settings.json, read each time the app starts. Throws a sentence. */
export function readSettings(dir) {
  let s;
  try { s = JSON.parse(fs.readFileSync(path.join(dir, 'settings.json'), 'utf8').replace(/^\uFEFF/, '')); } catch (e) { throw new Error(`settings.json cannot be read: ${e.message}`); }
  let address = '';
  try { const u = new URL(String(s.address)); if (u.protocol === 'http:' && !u.username) address = u.href.replace(/\/+$/, ''); } catch { /* said below */ }
  if (!address) throw new Error('In settings.json, "address" must be like http://127.0.0.1:11434/v1');
  if (!s.model) throw new Error('In settings.json, "model" is empty: write the name of the model there.');
  if (/[:-]cloud$/i.test(s.model)) throw new Error(`In settings.json, ${s.model} is a model of Ollama's cloud, on the internet. This app works with a model on a computer of yours.`);
  return { name: String(s.name || 'This app'), address, model: String(s.model), key: String(s.key || ''), port: Number(s.port) || 0, network: s.network === true };
}

/** A file of the app, or '' : inside its folder as it is written AND as the disk has it (a link could lead out), no hidden file. */
function fileOf(dir, url) {
  let rel = '';
  try { rel = decodeURIComponent(new URL(url, 'http://x').pathname).slice(1); } catch { return ''; }
  if (!rel || rel.endsWith('/')) rel += 'index.html';
  const parts = rel.split('/');
  if (parts.some((p) => !p || /^\.|[. ]$|[\\:*?"<>|\0-\x1f]/.test(p))) return '';
  const ours = Object.hasOwn(OURS, parts[0]) ? OURS[parts.shift()] : 'page';
  try {
    const top = fs.realpathSync.native(path.join(dir, ours));
    const real = fs.realpathSync.native(path.join(top, ...parts));
    return real.startsWith(top + path.sep) && fs.statSync(real).isFile() ? real : '';
  } catch { return ''; }
}

const isOllama = (s) => new Promise((done) => {
  const r = http.get(new URL('/api/version', s.address), { agent: false, timeout: 3000 }, (a) => { a.resume(); done(a.statusCode === 200); });
  r.on('timeout', () => r.destroy()).on('error', () => done(false));
});
/** What to do about an AI that does not answer, or has not that model. */
const absent = (s) => (/^http:\/\/(127\.0\.0\.1|localhost):/.test(s.address)
  ? 'The AI is not answering on this computer. Start Ollama (get it from ollama.com), then try again.'
  : `The AI is not answering at ${new URL(s.address).host}. Is that computer on, and on the same network? The address is in settings.json.`);
const noModel = (s, ollama) => (ollama ? `The model ${s.model} is not on this computer yet. In a terminal, type: ollama pull ${s.model}` : `The AI at ${new URL(s.address).host} has no model named ${s.model}. The name is in settings.json.`);

/** The page's question, passed on with the model and the key of settings.json, and the answer as it comes. */
async function ask(s, body, req, res, no) {
  const ollama = await isOllama(s);
  body.model = s.model;
  if (ollama && body.think === false) body.reasoning_effort = 'none';   // the farm's word for it is not Ollama's
  const text = JSON.stringify(body);
  const up = http.request(`${s.address}/chat/completions`, {
    method: 'POST', agent: false, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(text), ...(s.key ? { authorization: `Bearer ${s.key}` } : {}) },
  }, (a) => {
    if (a.statusCode === 404) { a.resume(); no(502, noModel(s, ollama)); return; }
    res.writeHead(a.statusCode >= 300 && a.statusCode < 400 ? 502 : a.statusCode, { 'content-type': a.headers['content-type'] || 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    a.pipe(res);
    a.on('error', () => res.destroy());
  });
  up.on('error', () => { if (res.headersSent) res.destroy(); else no(502, absent(s)); });
  res.on('close', () => up.destroy());   // the page hung up: the model stops writing for nobody
  if (!res.destroyed) up.end(text); else up.destroy();
}

/** The server, not listening yet. @param {string} dir the app's folder @param {ReturnType<typeof readSettings>} s */
export function createApp(dir, s) {
  const server = http.createServer((req, res) => {
    const port = server.address() && server.address().port;
    const no = (status, message) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', connection: 'close' }).end(JSON.stringify({ error: { message } })); };
    // Named by an address of its own: a web site that leads its name here is refused.
    const hosts = ['127.0.0.1', 'localhost', ...(s.network ? addresses() : [])].map((h) => `${h}:${port}`);
    if (!hosts.includes(String(req.headers.host))) { no(403, 'Not this address.'); return; }
    if (req.method === 'POST' && req.url === '/lol-ai/chat/completions') {
      if (req.headers.origin !== `http://${req.headers.host}`) { no(403, 'Only this app\'s own page can ask.'); return; }
      if (!/^application\/json\b/i.test(String(req.headers['content-type'] || ''))) { no(415, 'Send JSON.'); return; }
      let got = 0; const parts = [];
      req.on('data', (c) => { got += c.length; if (got <= MAX_BODY) parts.push(c); else if (got > MAX_BODY * 10) req.destroy(); });
      req.on('end', () => {
        if (got > MAX_BODY) { no(413, 'That is too big: 24 MB at most.'); return; }
        let body = null;
        try { body = JSON.parse(Buffer.concat(parts).toString('utf8')); } catch { /* said below */ }
        if (!body || typeof body !== 'object' || Array.isArray(body)) { no(400, 'That is not JSON.'); return; }
        void ask(s, body, req, res, no);
      });
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { allow: 'GET, HEAD' }).end(); return; }
    const file = fileOf(dir, req.url === '/lol-computer.mjs' ? '/lol-engine/page.mjs' : req.url);
    if (!file) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file).slice(1).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    if (req.method === 'HEAD') res.end(); else fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
  return server;
}

const addresses = () => Object.values(os.networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a.address);

/** Is the AI there, and has it the model? A sentence, or '' when all is well. */
export async function check(s) {
  const list = await new Promise((done) => {
    const r = http.get(`${s.address}/models`, { agent: false, timeout: 5000, headers: s.key ? { authorization: `Bearer ${s.key}` } : {} }, (a) => {
      let text = ''; a.setEncoding('utf8').on('data', (c) => { text += c; }).on('end', () => { try { done(JSON.parse(text).data.map((m) => m.id)); } catch { done([]); } });
    });
    r.on('timeout', () => r.destroy()).on('error', () => done(null));
  });
  if (!list) return absent(s);
  return list.includes(s.model) || list.includes(`${s.model}:latest`) ? '' : noModel(s, await isOllama(s));
}

async function main() {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const s = readSettings(dir);
  const server = createApp(dir, s);
  await new Promise((done, failed) => {
    server.once('error', (e) => failed(e.code === 'EADDRINUSE' ? new Error(`Is ${s.name} open already? Port ${s.port} is taken. If it is another program's, change "port" in settings.json.`) : e));
    server.listen(s.port, s.network ? '0.0.0.0' : '127.0.0.1', done);
  });
  const url = `http://127.0.0.1:${server.address().port}/`;
  console.log(`\n  ${s.name} is open at ${url}\n  Keep this window open. To stop, close it.\n`);
  if (s.network) console.log(`  For the others on this network: ${addresses().map((a) => `http://${a}:${server.address().port}/`).join('  ')}\n`);
  if (!process.argv.includes('--no-open')) {
    const [cmd, ...args] = process.platform === 'win32' ? ['cmd', '/c', 'start', '', url] : process.platform === 'darwin' ? ['open', url] : ['xdg-open', url];
    spawn(cmd, args, { stdio: 'ignore', windowsHide: true }).on('error', () => {});
  }
  const why = fs.existsSync(path.join(dir, 'graphs')) ? await check(s) : '';   // a page without a graph asks no AI
  if (why) console.log(`  ${why}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href) main().catch((e) => { console.log(`\n  ${e.message}\n`); process.exitCode = 1; });
