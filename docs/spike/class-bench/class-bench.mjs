// A class through a farm's own seat gate, run ON the farm's computer: each simulated person sends from its own
// 127.0.0.<n>, so the gate seats each one. Turn 1: everyone at once on a new ~4,000-token text (from a cold start).
// Turns 2 and 3: each person asks again as soon as the last answer ends, in the same conversation (under way).
// The class rule: the first word within 5 s for 95 % of people, and 15 tokens a second or more for 90 %.
// Usage: node class-bench.mjs <people> <out.json> [url] [model]. Writes nothing else; prints a summary.
import fs from 'node:fs';
import http from 'node:http';

const N = Number(process.argv[2] || 8);
const OUT = process.argv[3] || `class-${N}.json`;
const URL_ = new URL(process.argv[4] || 'http://127.0.0.1:4000/v1/chat/completions');
const MODEL = process.argv[5] || 'assistant';
const TURNS = 3;
const MAX_TOKENS = 400;
const SENTENCES = Number(process.env.SENTENCES || 230);   // 230: about 4,000 tokens, every class in RESULTS

// Varied prose, different for each person (a mixture of experts reads varied text with more experts; a shared text
// would be read once and cached for everyone).
const WORDS = ('light paper studio colour shape motion sound texture print screen model camera frame layer grid type '
    + 'poster book chair table glass wood metal stone water river city street garden window door roof stair bridge tower '
    + 'teacher student lesson project review sketch drawing painting sculpture video music rhythm voice story chapter '
    + 'morning evening winter summer north south market harbour train station museum gallery archive library workshop '
    + 'circle square curve angle shadow surface volume scale pattern contrast balance tension silence noise memory').split(' ');
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }
function text(person) {
    const r = rng(1000 + person * 7919 + Date.now() % 100000);
    const out = [`Notes ${person}-${Date.now()}.`];
    for (let i = 0; i < SENTENCES; i++) {
        const n = 9 + Math.floor(r() * 9);
        const w = Array.from({ length: n }, () => WORDS[Math.floor(r() * WORDS.length)]);
        out.push(w[0][0].toUpperCase() + w[0].slice(1) + ' ' + w.slice(1).join(' ') + '.');
    }
    return out.join(' ');
}

function ask(person, messages) {
    const body = JSON.stringify({ model: MODEL, messages, stream: true, stream_options: { include_usage: true }, max_tokens: MAX_TOKENS,
        chat_template_kwargs: { enable_thinking: false } });
    return new Promise((resolve) => {
        const t0 = performance.now(); let tFirst = null; let tokens = null; let prompt = null; let content = ''; let buf = '';
        const req = http.request({ host: URL_.hostname, port: URL_.port, path: URL_.pathname, method: 'POST', localAddress: `127.0.0.${10 + person}`,
            headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } }, (res) => {
            if (res.statusCode !== 200) { let e = ''; res.on('data', (c) => { e += c; }); res.on('end', () => resolve({ ok: false, status: res.statusCode, error: e.slice(0, 200) })); return; }
            res.setEncoding('utf8');
            res.on('data', (chunk) => {
                buf += chunk; let i;
                while ((i = buf.indexOf('\n')) >= 0) {
                    const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
                    if (!line.startsWith('data:')) continue;
                    const d = line.slice(5).trim(); if (d === '[DONE]') continue;
                    let j; try { j = JSON.parse(d); } catch { continue; }
                    const delta = j.choices && j.choices[0] && j.choices[0].delta;
                    if (delta && (delta.content || delta.reasoning_content || delta.reasoning)) { if (tFirst == null) tFirst = performance.now(); content += delta.content || ''; }
                    if (j.usage && j.usage.completion_tokens != null) { tokens = j.usage.completion_tokens; prompt = j.usage.prompt_tokens ?? null; }
                }
            });
            res.on('end', () => {
                const tEnd = performance.now();
                if (tFirst == null) return resolve({ ok: false, status: 200, error: 'no token' });
                resolve({ ok: true, ttftS: (tFirst - t0) / 1000, prompt, tokens, tps: tokens > 1 ? (tokens - 1) / ((tEnd - tFirst) / 1000) : null, content });
            });
            res.on('error', (e) => resolve({ ok: false, error: String(e.message) }));
        });
        req.on('error', (e) => resolve({ ok: false, error: String(e.message) }));
        req.setTimeout(600000, () => req.destroy(new Error('timeout')));
        req.end(body);
    });
}

const pct = (a, p) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p / 100 * s.length) - 1))]; };
const results = [];
const t0 = Date.now();
await Promise.all(Array.from({ length: N }, async (_, p) => {
    const messages = [{ role: 'user', content: `${text(p)}\n\nIn five sentences, say what these notes are mostly about.` }];
    for (let turn = 1; turn <= TURNS; turn++) {
        const r = await ask(p, messages);
        results.push({ person: p + 1, turn, ...r, content: undefined });
        if (!r.ok) break;
        messages.push({ role: 'assistant', content: r.content }, { role: 'user', content: turn === 1 ? 'Now name three things the notes repeat most.' : 'Say it again in two sentences.' });
    }
}));
const sum = (rows) => {
    const ok = rows.filter((r) => r.ok); const tps = ok.map((r) => r.tps).filter((x) => x != null);
    const s = { requests: rows.length, ok: ok.length, refused: rows.filter((r) => r.status === 429).length, failed: rows.filter((r) => !r.ok && r.status !== 429).length,
        ttftP50: pct(ok.map((r) => r.ttftS), 50), ttftP95: pct(ok.map((r) => r.ttftS), 95), tpsP10: pct(tps, 10), tpsMedian: pct(tps, 50) };
    s.passes = s.failed === 0 && s.refused === 0 && s.ok === rows.length && s.ttftP95 < 5 && s.tpsP10 >= 15;
    return s;
};
const out = { people: N, url: URL_.href, model: MODEL, startedAt: new Date(t0).toISOString(), wallS: (Date.now() - t0) / 1000,
    cold: sum(results.filter((r) => r.turn === 1)), underWay: sum(results.filter((r) => r.turn > 1)), rows: results };
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
const f = (s) => `ok ${s.ok}/${s.requests}${s.refused ? `, ${s.refused} refused` : ''}${s.failed ? `, ${s.failed} failed` : ''} · first word p50 ${s.ttftP50?.toFixed(2)} s, p95 ${s.ttftP95?.toFixed(2)} s · tok/s median ${s.tpsMedian?.toFixed(1)}, slowest tenth ${s.tpsP10?.toFixed(1)} · ${s.passes ? 'PASSES' : 'fails'} the rule`;
console.log(`${N} people, ${out.wallS.toFixed(0)} s`);
console.log(`  from a cold start: ${f(out.cold)}`);
console.log(`  once under way:    ${f(out.underWay)}`);
