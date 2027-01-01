'use strict';
// A stand-in ComfyQ for the client's own tests (comfyq-shots.test.mjs, the harness): its two machines on loopback, over what ComfyQ's
// code says of its cards (docs/spike/runs/owui_comfyq_files_set.js), whose jobs are where the test puts them. It books nothing anywhere.
//   const q = await standIn({ picture, film });  q.hosts  q.calls  q.now = { status: 'scheduled', ahead: 2, estimatedStart: 'in about 4 min' };  q.close()
const http = require('http'); const path = require('path');
const RUNS = path.join(__dirname, '..', '..', 'docs', 'spike', 'runs');
const { ALL, makeStandIn } = require(path.join(RUNS, 'owui_comfyq_files_set.js'));
const HELLO = require(path.join(RUNS, 'comfyq_cards_2026-12-30.json')).own;
const READY = require(path.join(__dirname, 'fixtures', 'comfyq-ready-cards.json'));
/** Why ComfyQ would not take this booking of a ready-made card; '' when it would: its server/mcp/local.js ▸ bookingValues, as far as these cards go. @param {any} g the guide @param {any} a */
function refused(g, a) {
    const files = a.files || {}; const settings = a.settings || {}; const of = (/** @type {boolean} */ file) => g.inputs.filter((/** @type {any} */ i) => !!i.file === file);
    const odd = Object.keys(settings).filter((k) => !of(false).some((/** @type {any} */ i) => i.key === k)); if (odd.length) return `Unknown setting(s): ${odd.join(', ')}. This card's settings: ${of(false).map((/** @type {any} */ i) => i.key).join(', ')}.`;
    const strange = Object.keys(files).filter((k) => !of(true).some((/** @type {any} */ i) => i.key === k)); if (strange.length) return `Unknown file input(s): ${strange.join(', ')}.`;
    for (const i of of(false)) {
        const v = settings[i.key]; if (v === undefined || v === null || v === '') continue;
        if (i.type === 'number' && !Number.isFinite(Number(v))) return `${i.label} must be a number.`; if (i.type === 'on/off' && typeof v !== 'boolean') return `${i.label} is on or off (true or false).`;
        if (i.choices && !i.choices.some((/** @type {string} */ c) => c === v || c.startsWith(`${v} (`))) return `${i.label} is one of: ${i.choices.join(', ')}.`; if (i.type === 'text' && String(v).length > 50000) return `${i.label} is too long (at most 50000 characters).`;
    }
    const words = of(false).find((/** @type {any} */ i) => i.isThePrompt); if (words && !String(a.prompt || settings[words.key] || '').trim()) return 'This card needs a prompt: say what to make.';
    const missing = of(true).filter((/** @type {any} */ i) => i.required && !files[i.key]); return missing.length ? `Still missing: ${missing.map((/** @type {any} */ i) => `${i.label} (${i.key})`).join(' · ')}. Upload it and pass the reference in “files”.` : String(a.name || '').trim() ? '' : 'A name is needed: ask the person for the name to book under (it is shown on the queue).';
}

/** `port`: of its first machine, the others follow; without it, any that is free. */
async function standIn(/** @type {{picture: Buffer, film: Buffer, port?: number}} */ { picture, film, port = 0 }) {
    const servers = ALL.list.machines.map(() => http.createServer()); await Promise.all(servers.map((s, i) => new Promise((r) => s.listen(port && port + i, '127.0.0.1', () => r(null)))));
    const hosts = servers.map((s) => `127.0.0.1:${/** @type {any} */ (s.address()).port}`);
    const q = makeStandIn(picture, { hosts: Object.fromEntries(ALL.list.machines.map((m, i) => [m.machine, hosts[i]])), made: { png: picture, mp4: film } });
    /** `now`: where every job is (null: done; { refuse: 'why' }: it takes no job). `calls`: the tools asked for, and the files received. `ready`: it has its ready-made cards too (fixtures/comfyq-ready-cards.json), all, or those whose id has this in it; `lost`: the inputs they have no more. */
    const me = { hosts, calls: /** @type {any[]} */ ([]), now: /** @type {any} */ (null), ready: /** @type {boolean|string} */ (false), lost: /** @type {string[]} */ ([]), close: () => { for (const s of servers) { s.closeAllConnections(); s.close(); } } };
    const mine = new Map(); const said = (/** @type {any} */ o) => ({ content: [{ type: 'text', text: JSON.stringify(o) }] });
    /** @param {any} r */ const answer = (r) => {
        const { name, arguments: a = {} } = r.params; me.calls.push({ name, a });
        if (name === 'comfyq_cancel') { me.now = { status: 'cancelled', reason: 'cancelled' }; return said({ job: a.job, status: 'cancelled' }); }
        if (name === 'comfyq_generate' && me.now && me.now.refuse) return { isError: true, content: [{ type: 'text', text: me.now.refuse }] };
        const own = me.ready ? READY.list.filter((c) => me.ready === true || c.card.includes(String(me.ready))) : []; const full = own.some((c) => c.card === a.card) && /** @type {any} */ (READY.guides)[a.card]; const g = full && { ...full, inputs: full.inputs.filter((/** @type {any} */ i) => !me.lost.includes(i.key)) };
        if (name === 'comfyq_list_cards') { const all = JSON.parse(q.mcp(r).content[0].text); return said({ ...all, cards: [...all.cards, ...own] }); }
        if (g && name === 'comfyq_card_guide') return said(g);
        if (g && name === 'comfyq_generate') { const why = refused(g, a); if (why) return { isError: true, content: [{ type: 'text', text: why }] }; const id = require('crypto').randomUUID(); mine.set(id, a.card); return said({ job: `${id}@${a.card.split('@')[1]}`, card: a.card, status: 'scheduled', ahead: 0 }); }
        const ref = String(a.job || '').split('@'); if (name === 'comfyq_job' && !me.now && mine.has(ref[0])) return said({ job: a.job, card: mine.get(ref[0]), status: 'completed', results: [{ n: 1, kind: 'video', file: 'comfyq_card.mp4', link: `http://${hosts[ALL.list.machines.findIndex((/** @type {any} */ m) => m.machine === ref[1])]}/images/comfyq_card.mp4` }] });
        if (name === 'comfyq_generate') { const out = q.mcp(r); return out.isError ? out : said({ job: JSON.parse(out.content[0].text).job, status: 'scheduled', ahead: 0 }); }
        return name === 'comfyq_job' && me.now ? said({ job: a.job, ...me.now }) : q.mcp(r);
    };
    servers.forEach((s, i) => s.on('request', async (req, res) => {
        const parts = []; for await (const c of req) parts.push(c); const body = Buffer.concat(parts);
        const json = (/** @type {any} */ o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
        if (req.url === '/federation/self') { const m = ALL.list.machines[i]; const [, at] = hosts[i].split(':'); return json({ v: 1, id: m.machine, name: m.name, mode: 'student', apiPort: Number(at), servedWorkflows: [...ALL.list.cards, ...READY.list].filter((/** @type {any} */ c) => c.machine === m.name).map((/** @type {any} */ c) => ({ id: c.card.split('@')[0], title: c.title, summary: c.does, category: c.kind })) }); }      // what a farm reads
        if (req.url === '/mcp') { /** @type {any} */ let r; try { r = JSON.parse(body.toString()); } catch { res.writeHead(400); return res.end(); } return json({ jsonrpc: '2.0', id: r.id, result: r.method === 'initialize' ? HELLO.hello : r.method === 'tools/list' ? HELLO.tools : r.method === 'tools/call' ? answer(r) : {} }); }
        const sent = req.url === '/upload' ? { body: await new Response(body, { headers: { 'content-type': String(req.headers['content-type']) } }).formData() } : {};
        if (sent.body) { const f = /** @type {any} */ (sent.body.get('file')); me.calls.push({ name: 'upload', a: { file: f.name, size: f.size, machine: i } }); }
        const r = await q.other(`http://${hosts[i]}${req.url}`, sent); const out = Buffer.from(await r.arrayBuffer());
        res.writeHead(r.status, { 'content-type': r.headers.get('content-type') || '', 'content-length': out.length }); res.end(out);
    }));
    return me;
}
module.exports = { standIn, refused, READY };
