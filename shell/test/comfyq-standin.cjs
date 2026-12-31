'use strict';
// A stand-in ComfyQ for the client's own tests (comfyq-shots.test.mjs, the harness): its two machines on loopback, over what ComfyQ's
// code says of its cards (docs/spike/runs/owui_comfyq_files_set.js), whose jobs are where the test puts them. It books nothing anywhere.
//   const q = await standIn({ picture, film });  q.hosts  q.calls  q.now = { status: 'scheduled', ahead: 2, estimatedStart: 'in about 4 min' };  q.close()
const http = require('http'); const path = require('path');
const RUNS = path.join(__dirname, '..', '..', 'docs', 'spike', 'runs');
const { ALL, makeStandIn } = require(path.join(RUNS, 'owui_comfyq_files_set.js'));
const HELLO = require(path.join(RUNS, 'comfyq_cards_2026-12-30.json')).own;

async function standIn(/** @type {{picture: Buffer, film: Buffer}} */ { picture, film }) {
    const servers = ALL.list.machines.map(() => http.createServer()); await Promise.all(servers.map((s) => new Promise((r) => s.listen(0, '127.0.0.1', () => r(null)))));
    const hosts = servers.map((s) => `127.0.0.1:${/** @type {any} */ (s.address()).port}`);
    const q = makeStandIn(picture, { hosts: Object.fromEntries(ALL.list.machines.map((m, i) => [m.machine, hosts[i]])), made: { png: picture, mp4: film } });
    /** `now`: where every job is (null: done; { refuse: 'why' }: it takes no job). `calls`: the tools asked for, and the files received. */
    const me = { hosts, calls: /** @type {any[]} */ ([]), now: /** @type {any} */ (null), close: () => { for (const s of servers) { s.closeAllConnections(); s.close(); } } };
    const said = (/** @type {any} */ o) => ({ content: [{ type: 'text', text: JSON.stringify(o) }] });
    /** @param {any} r */ const answer = (r) => {
        const { name, arguments: a = {} } = r.params; me.calls.push({ name, a });
        if (name === 'comfyq_cancel') { me.now = { status: 'cancelled', reason: 'cancelled' }; return said({ job: a.job, status: 'cancelled' }); }
        if (name === 'comfyq_generate' && me.now && me.now.refuse) return { isError: true, content: [{ type: 'text', text: me.now.refuse }] };
        if (name === 'comfyq_generate') { const out = q.mcp(r); return out.isError ? out : said({ job: JSON.parse(out.content[0].text).job, status: 'scheduled', ahead: 0 }); }
        return name === 'comfyq_job' && me.now ? said({ job: a.job, ...me.now }) : q.mcp(r);
    };
    servers.forEach((s, i) => s.on('request', async (req, res) => {
        const parts = []; for await (const c of req) parts.push(c); const body = Buffer.concat(parts);
        const json = (/** @type {any} */ o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
        if (req.url === '/mcp') { const r = JSON.parse(body.toString()); return json({ jsonrpc: '2.0', id: r.id, result: r.method === 'initialize' ? HELLO.hello : r.method === 'tools/list' ? HELLO.tools : r.method === 'tools/call' ? answer(r) : {} }); }
        const sent = req.url === '/upload' ? { body: await new Response(body, { headers: { 'content-type': String(req.headers['content-type']) } }).formData() } : {};
        if (sent.body) { const f = /** @type {any} */ (sent.body.get('file')); me.calls.push({ name: 'upload', a: { file: f.name, size: f.size, machine: i } }); }
        const r = await q.other(`http://${hosts[i]}${req.url}`, sent); const out = Buffer.from(await r.arrayBuffer());
        res.writeHead(r.status, { 'content-type': r.headers.get('content-type') || '', 'content-length': out.length }); res.end(out);
    }));
    return me;
}
module.exports = { standIn };
