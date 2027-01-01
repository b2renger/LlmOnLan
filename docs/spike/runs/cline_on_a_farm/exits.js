// Every way out goes here (HTTP_PROXY, HTTPS_PROXY): the host's name is written and the request refused. Nothing leaves.
//   node exits.js <port> <log>
const http = require('http'), fs = require('fs'); const [,, port, log] = process.argv;
const put = (host) => fs.appendFileSync(log, JSON.stringify({ t: new Date().toISOString().slice(11, 23), host }) + '\n');
const s = http.createServer((q, r) => { put('http ' + (q.headers.host || '?')); r.writeHead(403); r.end(); });
s.on('connect', (q, sock) => { put(q.url); sock.on('error', () => {}); sock.end('HTTP/1.1 403 Forbidden\r\n\r\n'); });
s.listen(+port, '127.0.0.1', () => console.log('exits', port));
