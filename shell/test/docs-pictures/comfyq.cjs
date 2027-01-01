'use strict';
// A stand-in ComfyQ for the Docs' pictures and for a walk by hand: two machines on this computer that answer as ComfyQ's own
// code does (docs/spike/runs/owui_comfyq_files_set.js), take a file, "make" a picture and a film given here, and book nothing
// anywhere. Give both addresses to a scratch farm: "comfyq": { "enabled": true, "hosts": ["127.0.0.1:4611", "127.0.0.1:4612"] }.
//   node test/docs-pictures/comfyq.cjs <port> <picture.png> <film.mp4> [--ready]      with its ready-made cards too (scene "film-card")
const fs = require('fs'); const http = require('http'); const path = require('path');
const { ALL, makeStandIn } = require('../../../docs/spike/runs/owui_comfyq_files_set.js');
const HELLO = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'docs', 'spike', 'runs', 'comfyq_cards_2026-12-30.json'), 'utf8')).own;
const [base, picture, film] = [Number(process.argv[2] || 4611), process.argv[3], process.argv[4]];
if (process.argv.includes('--ready')) void require('../comfyq-standin.cjs').standIn({ picture: fs.readFileSync(picture), film: fs.readFileSync(film), port: base }).then((s) => { s.ready = true; console.log(`its ready-made cards, on ${s.hosts.join(' and ')}`); });
else start();
function start() {
const machines = ALL.list.machines.map((m, i) => ({ ...m, port: base + i }));
const q = makeStandIn(fs.readFileSync(picture), { hosts: Object.fromEntries(machines.map((m) => [m.machine, `127.0.0.1:${m.port}`])), made: { mp4: fs.readFileSync(film), png: fs.readFileSync(picture) } });
for (const m of machines) {
    http.createServer(async (req, res) => {
        const parts = []; for await (const c of req) parts.push(c); const body = Buffer.concat(parts);
        const json = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
        if (req.url === '/federation/self') return json({ v: 1, id: m.machine, name: m.name, mode: 'student', apiPort: m.port, servedWorkflows: ALL.list.cards.filter((c) => c.machine === m.name).map((c) => ({ id: c.card.split('@')[0], title: c.title, summary: c.does, category: c.kind })) });
        if (req.url === '/mcp') { const r = JSON.parse(body); return json({ jsonrpc: '2.0', id: r.id, result: r.method === 'initialize' ? HELLO.hello : r.method === 'tools/list' ? HELLO.tools : q.mcp(r) }); }
        const sent = req.url === '/upload' ? { body: await new Response(body, { headers: { 'content-type': req.headers['content-type'] } }).formData() } : {};
        if (sent.body) { const f = sent.body.get('file'); console.log(`${m.name} received ${f.name}, ${f.size} bytes`); }
        const r = await q.other(`http://127.0.0.1:${m.port}${req.url}`, sent); const out = Buffer.from(await r.arrayBuffer());
        res.writeHead(r.status, { 'content-type': r.headers.get('content-type'), 'content-length': out.length }); res.end(out);
    }).listen(m.port, '127.0.0.1', () => console.log(`${m.name} on 127.0.0.1:${m.port}`));
}
}
