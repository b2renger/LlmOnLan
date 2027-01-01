// A reverse proxy on 127.0.0.1 in front of one farm, for Cline's OpenAI-compatible requests: /r/<run>/v1/... goes to the farm, one at
// a time (the rest wait here; atOnce is what was asked). One line per request: sizes, top-level field names and counts, no text of a prompt or a reply.
//   node gate.js <port> <farm ip | silent | stub> [log]   KEEP=1 keeps each run's first body in logs/ (on this computer only)
const http = require('http'), fs = require('fs'), path = require('path');
const [,, port, ip, log = path.join(__dirname, 'logs', 'gate-' + ip + '.jsonl')] = process.argv;
const ONE = 1; let inflight = 0; const wait = []; const asked = {}; const kept = {};
const next = () => { if (wait.length && inflight < ONE) { inflight++; wait.shift()(); } };
const slot = () => new Promise((r) => { if (inflight < ONE) { inflight++; r(); } else wait.push(r); });
const put = (rec) => fs.appendFileSync(log, JSON.stringify(rec) + '\n');
http.createServer(async (req, res) => {
  const m = req.url.match(/^\/r\/([^/]+)(\/.*)$/); const run = m ? m[1] : '-'; const url = m ? m[2] : req.url;
  const chunks = []; for await (const c of req) chunks.push(c); const body = Buffer.concat(chunks);
  let b = {}; try { b = JSON.parse(body); } catch {}
  const rec = { t: new Date().toISOString().slice(11, 23), run, m: req.method, url, bytes: body.length, ua: req.headers['user-agent'] };
  if (b.messages) {
    const sys = b.messages.filter((x) => x.role === 'system'); const len = (x) => JSON.stringify(x).length;
    Object.assign(rec, { fields: Object.keys(b), headers: Object.keys(req.headers), model: b.model, max: b.max_tokens ?? b.max_completion_tokens, temp: b.temperature, stream: !!b.stream, effort: b.reasoning_effort, tools: (b.tools || []).map((t) => t.function?.name), toolsChars: b.tools ? len(b.tools) : 0, systemChars: sys.length ? len(sys) : 0, msgs: b.messages.length, img: (body.toString().match(/"type":"image_url"/g) || []).length || undefined });
    if (process.env.KEEP && !kept[run]) { kept[run] = 1; fs.writeFileSync(path.join(__dirname, 'logs', `body-${run}.json`), body); }
  }
  if (ip === 'silent') { rec.silent = true; put(rec); return; } // takes the request and never answers
  if (ip === 'stub') { rec.status = 200; put(rec); if (!b.messages) { res.writeHead(200, { 'content-type': 'application/json' }); return res.end('{"object":"list","data":[{"id":"assistant","object":"model"}]}'); }
    res.writeHead(200, { 'content-type': 'text/event-stream' }); const s = (o) => res.write('data: ' + JSON.stringify({ id: 'x', object: 'chat.completion.chunk', created: 1, model: 'assistant', ...o }) + '\n\n');
    s({ choices: [{ index: 0, delta: { role: 'assistant', content: 'Bonjour.' }, finish_reason: null }] }); s({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 2, total_tokens: 12 } }); res.write('data: [DONE]\n\n'); return res.end(); }
  asked[run] = (asked[run] || 0) + 1; rec.atOnce = asked[run]; const t0 = Date.now(); await slot(); rec.waitedMs = Date.now() - t0; const t1 = Date.now(); let done = false;
  const end = () => { if (done) return; done = true; inflight--; asked[run]--; rec.s = +((Date.now() - t1) / 1000).toFixed(1); put(rec); next(); };
  const h = { ...req.headers, host: ip + ':4000' }; delete h['accept-encoding']; delete h['transfer-encoding']; h['content-length'] = body.length;
  const up = http.request({ host: ip, port: 4000, method: req.method, path: url, headers: h }, (r) => { rec.status = r.statusCode; res.writeHead(r.statusCode, r.headers); let tail = '', head = '';
    r.on('data', (d) => { if (rec.firstS === undefined) rec.firstS = +((Date.now() - t1) / 1000).toFixed(1); const s = d.toString(); if (head.length < 4000) head += s; tail = (tail + s).slice(-4000); if (/"reasoning(_content)?":"/.test(s)) rec.thought = true; res.write(d); });
    r.on('end', () => { const g = (k) => { const a = [...(head + tail).matchAll(new RegExp(`"${k}":\\s*(\\d+)`, 'g'))].map((x) => +x[1]); return a.length ? Math.max(...a) : undefined; };
      rec.in = g('prompt_tokens'); rec.cached = g('cached_tokens'); rec.out = g('completion_tokens'); rec.finish = (tail.match(/"finish_reason":"(\w+)"/) || [])[1]; if (r.statusCode >= 400) rec.err = (head || tail).slice(0, 400); res.end(); end(); }); r.on('error', end); });
  up.on('error', (e) => { rec.err = e.message; try { res.writeHead(502); } catch {} res.end(); end(); }); res.on('close', () => { up.destroy(); end(); }); up.end(body);
}).listen(+port, '127.0.0.1', () => console.log('gate', port, '->', ip));
