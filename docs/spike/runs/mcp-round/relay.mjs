// A loopback road to a farm of the network, on the two ports a slot of the client's harness listens for (--real-farm): the gate as it is,
// and /lol/self cut to the fields the page needs. Nothing is kept or printed.
//   node relay.mjs <host of the farm> <slot> [its gate's port, default 4000]        KEY=<the farm's key>
import http from 'node:http';
const [host, slot, gate = '4000'] = process.argv.slice(2); const at = 20 * Number(slot); const proxy = 4009 + at; const self = 41987 + at;
http.createServer((req, res) => {
  const up = http.request({ host, port: Number(gate), path: req.url, method: req.method, headers: { ...req.headers, host: `${host}:${gate}`, authorization: `Bearer ${process.env.KEY || 'lol'}` } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  up.on('error', (e) => { if (!res.headersSent) res.writeHead(502); res.end(String(e.message)); }); res.on('close', () => up.destroy()); req.pipe(up);
}).listen(proxy, '127.0.0.1');
http.createServer(async (req, res) => {
  const cors = { 'access-control-allow-origin': '*', 'content-type': 'application/json' }; if (req.url !== '/lol/self') { res.writeHead(404, cors); return res.end('{}'); }
  try { const j = await (await fetch(`http://${host}:41997/lol/self`, { signal: AbortSignal.timeout(5000) })).json(); const keep = ['v', 'id', 'name', 'models', 'healthy', 'version', 'recommendedClientPlugins', 'deployments', 'health', 'backend', 'capacity', 'busy', 'perf', 'ts'];
    res.writeHead(200, cors); res.end(JSON.stringify({ ...Object.fromEntries(keep.map((k) => [k, j[k]])), proxyPort: proxy, httpPort: self, requiresKey: false, ips: ['127.0.0.1'], endpoint: `http://127.0.0.1:${proxy}/v1`, openaiBaseUrl: `http://127.0.0.1:${proxy}/v1` })); } catch { res.writeHead(502, cors); res.end('{}'); }
}).listen(self, '127.0.0.1', () => console.log(`gate ${proxy}, self ${self}`));
