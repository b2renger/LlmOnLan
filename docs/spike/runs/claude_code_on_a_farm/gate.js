// A reverse proxy on 127.0.0.1 in front of one farm: forwards /r/<run>/v1/... to the farm, never more than 2 requests at once
// (the rest wait here), and writes one line per request: no text of a prompt or a reply, only counts.
//   node gate.js <port> <farm ip> [log]     a run named full-<seconds>... gets the seat gate's own "full" answer instead, nothing forwarded
const http = require('http'), fs = require('fs');
const [,, port, ip, log = 'logs/gate-' + ip + '.jsonl'] = process.argv;
let inflight = 0; const wait = []; const asked = {};
const next = () => { if (wait.length && inflight < 2) { inflight++; wait.shift()(); } };
const slot = () => new Promise((r) => { if (inflight < 2) { inflight++; r(); } else wait.push(r); });
http.createServer(async (req, res) => {
  const m = req.url.match(/^\/r\/([^/]+)(\/.*)$/); const run = m ? m[1] : '-'; const url = m ? m[2] : req.url;
  const chunks = []; for await (const c of req) chunks.push(c); const body = Buffer.concat(chunks);
  let b = {}; try { b = JSON.parse(body); } catch {}
  const rec = { t: new Date().toISOString().slice(11, 23), run, m: req.method, url, kB: Math.round(body.length / 1024) };
  if (b.model) { const tools = b.tools || []; Object.assign(rec, { model: b.model, max: b.max_tokens, stream: !!b.stream, thinking: b.thinking && b.thinking.type, effort: b.output_config && b.output_config.effort, tools: tools.length, server: tools.filter((t) => t.type && /^web_|_20/.test(t.type)).map((t) => t.type).join() || undefined, msgs: (b.messages || []).length, img: (body.toString().match(/"type":"image"/g) || []).length || undefined, beta: req.headers['anthropic-beta'] });
    if (process.env.KEEP && !fs.existsSync(`logs/body-${run}.json`)) fs.writeFileSync(`logs/body-${run}.json`, body); }
  const full = run.match(/^full-(\d+)/);
  if (full && req.method === 'POST') { rec.status = 429; fs.appendFileSync(log, JSON.stringify(rec) + '\n'); const s = +full[1];
    res.writeHead(429, { 'content-type': 'application/json', 'retry-after': String(s) });
    return res.end(JSON.stringify({ error: { message: `All 16 seats on this server are in use. The next one frees in about ${s < 90 ? s + ' s' : Math.round(s / 60) + ' min'} if its holder stays quiet: try again then. Whoever runs the farm can free idle seats sooner.`, type: 'rate_limit_error', code: 'lol_seats_full' } })); }
  asked[run] = (asked[run] || 0) + 1; rec.atOnce = asked[run]; const t0 = Date.now(); await slot(); rec.waitedMs = Date.now() - t0; const t1 = Date.now(); let done = false;
  const end = () => { if (done) return; done = true; inflight--; asked[run]--; rec.s = +((Date.now() - t1) / 1000).toFixed(1); fs.appendFileSync(log, JSON.stringify(rec) + '\n'); next(); };
  const h = { ...req.headers, host: ip + ':4000' }; delete h['accept-encoding']; delete h['transfer-encoding']; h['content-length'] = body.length;
  const up = http.request({ host: ip, port: 4000, method: req.method, path: url, headers: h }, (r) => { rec.status = r.statusCode; res.writeHead(r.statusCode, r.headers); let tail = '', head = '';
    r.on('data', (d) => { if (rec.firstS === undefined) rec.firstS = +((Date.now() - t1) / 1000).toFixed(1); const s = d.toString(); if (head.length < 4000) head += s; tail = (tail + s).slice(-3000); if (/"thinking_delta"/.test(s)) rec.thought = true; res.write(d); });
    r.on('end', () => { const g = (k) => { const a = [...(head + tail).matchAll(new RegExp(`"${k}":\\s*(\\d+)`, 'g'))].map((x) => +x[1]); return a.length ? Math.max(...a) : undefined; };
      rec.in = g('input_tokens'); rec.cached = g('cache_read_input_tokens'); rec.out = g('output_tokens'); if (r.statusCode >= 400) rec.err = (head || tail).slice(0, 300); res.end(); end(); }); r.on('error', end); });
  up.on('error', (e) => { rec.err = e.message; try { res.writeHead(502); } catch {} res.end(); end(); }); res.on('close', () => { up.destroy(); end(); }); up.end(body);
}).listen(+port, '127.0.0.1', () => console.log('gate', port, '->', ip));
