// The services listener: the farm snapshot plus the mock's own control API (plan §2.3).
//
// Two listeners share this handler: the services port (default 4011, everything) and the
// `--http-port` one (default 41987 — NOT the live farm's 41997, DISCUSS D-M1), which is
// where the harness bridge reads /lol/self.
'use strict';

const { CORS } = require('./scenario-models');
const { readBody } = require('./proxy');

/**
 * The beacon/self snapshot, built from the LIVE state so POST /mock/state changes it.
 * Field names follow farm/src/snapshot.js so the client's real discovery code reads it.
 */
function snapshot(store, { proxyPort, httpPort, host = '127.0.0.1' } = {}) {
    const s = store.state;
    return {
        v: 1,
        id: s.id,
        name: s.name,
        version: s.version,
        proxyPort,
        httpPort,
        ips: [host],
        endpoint: `http://${host}:${proxyPort}`,
        openaiBaseUrl: `http://${host}:${proxyPort}/v1`,
        requiresKey: !!s.requiresKey,
        coordinator: !!s.coordinator,
        models: s.models,
        backend: s.backend,
        capacity: s.capacity,
        busy: s.busy,
        perf: s.perf,
        usage: s.usage,
        host: s.host,
        health: s.health,
        deployments: s.deployments,
        healthy: !!s.healthy,
        searxngUrl: s.searxngUrl,
        ttsUrl: s.ttsUrl,
        ttsVoice: s.ttsVoice,
        ttsModel: s.ttsModel,
        extract: s.extract,
        classify: s.classify,
        stt: s.stt,
        svg: s.svg,
        bus: s.bus,
        comfyq: s.comfyq ? { machines: 1, models: COMFYQ_MACHINES[0].models.length } : null,
        plugins: s.plugins,
        recommendedClientPlugins: s.recommendedClientPlugins,
        ts: Date.now(),
    };
}

/** The raw bytes of a request body (the OCR route is binary; readBody decodes text). */
function readBytes(req, limit = 64 * 1024 * 1024) {
    return new Promise((resolve) => {
        const chunks = [];
        let size = 0;
        req.on('data', (c) => { if (size <= limit) { chunks.push(c); size += c.length; } });
        req.on('end', () => resolve(Buffer.concat(chunks)));
        req.on('error', () => resolve(Buffer.concat(chunks)));
    });
}

/**
 * The farm's voice (Kokoro) by OpenAI's speech contract: POST /v1/audio/speech {model, voice, input} → sound.
 * The mock answers a 0.3 s, 8 kHz, 16-bit mono WAV of silence (a real, decodable sound) whatever it is asked —
 * unless `state.ttsMsPerChar` is set (Converse, k27): then a quiet 220 Hz tone as long as the text says
 * (that many ms a character), so a person can speak over it. The request's `input`, `voice` and `speed`
 * are kept on its log entry.
 */
async function ttsMock(req, res, store, entry) {
    const raw = await readBytes(req);
    let body = null;
    try { body = JSON.parse(raw.toString('utf8')); } catch { body = null; }
    if (entry && body) { entry.input = String(body.input || ''); entry.voice = body.voice || null; entry.speed = body.speed === undefined ? null : body.speed; }
    const perChar = Number(store && store.state && store.state.ttsMsPerChar) || 0;
    const rate = 8000;
    const samples = perChar > 0 ? Math.max(rate / 10, Math.round(String((body && body.input) || '').length * perChar * rate / 1000)) : 2400;
    const b = Buffer.alloc(44 + samples * 2);
    b.write('RIFF', 0); b.writeUInt32LE(36 + samples * 2, 4); b.write('WAVE', 8); b.write('fmt ', 12);
    b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24);
    b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(samples * 2, 40);
    if (perChar > 0) for (let i = 0; i < samples; i++) b.writeInt16LE(Math.round(6000 * Math.sin(2 * Math.PI * 220 * i / rate)), 44 + i * 2);
    res.writeHead(200, { 'content-type': 'audio/wav', 'access-control-allow-origin': '*' });
    res.end(b);
}

/** Kokoro's voice list (GET /v1/audio/voices, Kokoro-FastAPI v0.5's shape): what Converse's Farm voice offers. */
function ttsVoicesMock(res) {
    return json(res, 200, { voices: ['af_heart', 'ff_siwis', 'bm_george'].map((id) => ({ id, name: id })) });
}

/**
 * Ecosystem plan v2 §3.3: the farm's speech-to-text service by the OpenAI contract (farm/src/pysvc/stt_server.py) —
 * POST /v1/audio/transcriptions, Bearer key, multipart `file`. Deterministic: the transcript names the
 * uploaded file and its size, so a scenario can tell WHICH recording was written down.
 */
async function sttMock(req, res, store) {
    const s = store.state;
    if (s.sttDown) return json(res, 503, { detail: 'loading (mock)' });
    const key = (s.stt && s.stt.key) || 'mock-stt-key';
    if ((req.headers.authorization || '') !== 'Bearer ' + key) return json(res, 401, { detail: 'bad key' });
    const body = await readBytes(req);
    const text = body.toString('latin1');
    const m = /filename="([^"]*)"/.exec(text);
    if (!m) return json(res, 400, { detail: 'no file' });
    return json(res, 200, { text: 'Mock transcript of ' + m[1] + ' (' + body.length + ' bytes).', language: 'en', duration: 1, ms: 5 });
}

/**
 * SVG_TRACE_PLAN: the farm's SVG tracer by its gate's contract (farm/src/svg.js) — POST /trace?kind=drawing|photo,
 * Bearer key, the picture's bytes → NDJSON ({tokens} then {svg}). Deterministic: the SVG names the kind and the
 * picture's byte count, so a scenario can tell WHICH picture was traced, and how.
 */
async function svgMock(req, res, store, url) {
    const s = store.state;
    if (s.svgDown) return json(res, 503, { loading: true });
    const key = (s.svg && s.svg.key) || 'mock-svg-key';
    if ((req.headers.authorization || '') !== 'Bearer ' + key) return json(res, 401, { error: 'bad key', code: 'key' });
    if (!/^image\/(png|jpeg|webp|gif|bmp)$/.test(String(req.headers['content-type'] || '').split(';')[0])) return json(res, 415, { error: 'not a picture', code: 'type' });
    const body = await readBytes(req);
    const kind = /[?&]kind=photo(&|$)/.test(String(url || '')) ? 'photo' : 'drawing';
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
    res.write(JSON.stringify({ tokens: 7 }) + '\n');
    if (Number(s.svgSlowMs) > 0) {
        const gone = await new Promise((resolve) => {
            const t = setTimeout(() => resolve(false), Number(s.svgSlowMs));
            res.on('close', () => { clearTimeout(t); resolve(true); });
        });
        if (gone) return;
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 40"><rect width="120" height="40" fill="#2e75b6"/><text x="4" y="26" fill="#fff">mock ${kind} ${body.length} bytes</text></svg>`;
    res.end(JSON.stringify({ svg, tokens: 42, seconds: 0.1, kind }) + '\n');
}

/**
 * Ecosystem plan v2 §3.2: the farm's Laya service by its own contract (farm/src/pysvc/classify_server.py) —
 * POST /classify, Bearer key, {items, question:{instructions, options}} -> {answers:[{choice, confidence,
 * probabilities}], ms, model}. Deterministic: the first option whose name appears in the item wins at
 * 0.9; otherwise the LAST option at 0.4 (so a scenario sees both sure and unsure answers).
 */
async function classifyMock(req, res, store) {
    const s = store.state;
    if (s.classifyDown) return json(res, 503, { detail: 'warming up (mock)' });
    const key = (s.classify && s.classify.key) || 'mock-classify-key';
    if ((req.headers.authorization || '') !== `Bearer ${key}`) return json(res, 401, { detail: 'bad key' });
    let body = null;
    try { body = JSON.parse((await readBytes(req)).toString('utf8')); } catch { body = null; }
    const items = body && Array.isArray(body.items) ? body.items : null;
    const options = body && body.question && Array.isArray(body.question.options) ? body.question.options.map(String) : null;
    // What was ASKED (never the items): a scenario checks the question a model wrote reached Laya.
    const entry = store.log[store.log.length - 1];
    if (entry && entry.path === '/classify/classify' && body && body.question) entry.question = body.question;
    if (!items || !options || options.length < 2) return json(res, 400, { detail: 'bad body' });
    const answers = items.map((it) => {
        const text = (typeof it === 'string' ? it : JSON.stringify(it)).toLowerCase();
        const hit = options.find((o) => text.includes(o.toLowerCase()));
        const choice = hit || options[options.length - 1];
        const confidence = hit ? 0.9 : 0.4;
        return { choice, confidence, probabilities: { [choice]: confidence } };
    });
    return json(res, 200, { answers, ms: 5 * items.length, model: s.classifyModel || 'mock-laya' });
}

/**
 * K6 kickoff (LOLCHAT_PLAN 2.6 KF-10): the farm's document extractor, by its own contract
 * (farm/src/pysvc/server.py:312) - PUT /process, `Authorization: Bearer <key>`, `X-Filename`,
 * raw bytes -> a JSON list of {page_content, metadata:{page, source, engine}}. The page count is
 * `X-Mock-Pages`, else `state.ocrPages`, else a decoded `X-Filename` like `pages-<N>.pdf`, else
 * ceil(bytes / 1000). Each page says which page of which file it is, so a scenario can find it.
 */
async function ocrProcess(req, res, store) {
    const s = store.state;
    const body = await readBytes(req);
    const entry = store.log[store.log.length - 1];
    if (entry && entry.path === '/ocr/process') entry.bytes = body.length;
    if (s.extractDown) return json(res, 503, { detail: 'extractor down (mock)' });
    const key = (s.extract && s.extract.key) || 'mock-extract-key';
    if ((req.headers.authorization || '') !== `Bearer ${key}`) return json(res, 401, { detail: 'Unauthorized' });
    if (!body.length) return json(res, 400, { detail: 'Empty request body.' });
    let name = 'upload';
    try { name = decodeURIComponent(String(req.headers['x-filename'] || 'upload')); } catch { name = String(req.headers['x-filename'] || 'upload'); }
    const type = String(req.headers['content-type'] || '').toLowerCase();
    let pages = 0;
    if (type.includes('wordprocessingml')) pages = 1;
    else if (type === 'application/pdf' || /\.pdf$/i.test(name)) {
        const forced = Number(req.headers['x-mock-pages']) || Number(s.ocrPages) || 0;
        const named = /pages-(\d+)\.pdf$/i.exec(name);
        pages = forced || (named ? Number(named[1]) : Math.ceil(body.length / 1000));
    } else {
        return json(res, 415, { detail: `Unsupported file type: ${type || 'unknown'}` });
    }
    pages = Math.max(1, Math.min(pages, 2000));
    const perPage = s.ocrDelayMs !== null && Number.isFinite(Number(s.ocrDelayMs)) ? Number(s.ocrDelayMs) : 200;
    const wait = Math.min(3000, Math.max(0, perPage * pages));
    let closed = false;
    res.on('close', () => { closed = true; });
    await new Promise((r) => setTimeout(r, wait));
    if (closed) return undefined;
    const out = [];
    // Like the real farm (farm/src/pysvc/server.py _extract_pdf), a multi-page document heads
    // every page's content with "[Page N]" on its own line.
    for (let i = 1; i <= pages; i++) {
        out.push({
            page_content: `${pages > 1 ? `[Page ${i}]\n` : ''}Page ${i} of ${name}. The mock farm read this page; its words stand in for the real text.`,
            metadata: { page: i, source: name, engine: 'text' },
        });
    }
    return json(res, 200, out);
}

// COMFYQ_PLAN: one stand-in ComfyQ machine, as the farm relays it (farm/src/comfyq.js listFrom / guideFrom / jobView).
const COMFYQ_KEY = '127.0.0.1:3999';
const COMFYQ_MACHINES = [{
    key: COMFYQ_KEY, name: 'MOCK-COMFYQ',
    models: [
        { id: 'flux-dev', title: 'Flux Dev', summary: 'A picture from words', kind: 't2i', seconds: 20, busy: false },
        { id: 'qwen-edit', title: 'Qwen Image Edit', summary: 'Change a picture with words', kind: 'image-edit', seconds: 40, busy: true },
    ],
}];
const COMFYQ_GUIDES = {
    'flux-dev': {
        description: 'Draws one picture from a description.',
        guides: [{ label: 'Flux prompting', url: 'https://example.org/flux', tip: 'Describe the subject first, then the light.' }],
        inputs: [
            { key: 'prompt', type: 'textarea', label: 'Prompt', required: true, default: null, options: null },
            { key: 'steps', type: 'number', label: 'Steps', required: false, default: 20, options: null },
        ],
    },
    'qwen-edit': {
        description: 'Changes the picture you give it as your words say.',
        guides: [{ label: null, url: null, tip: 'Say what to change, not the whole picture.' }],
        inputs: [
            { key: 'image', type: 'image', label: 'Your picture', required: true, default: null, options: null },
            { key: 'prompt', type: 'textarea', label: 'What to change', required: true, default: null, options: null },
            { key: 'seed', type: 'number', label: 'Seed', required: false, default: 7, options: null },
        ],
    },
};
// A 1×1 red PNG: the stand-in's result (a real picture the client stores and shows).
const COMFYQ_PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');

/**
 * GET/POST /lol/comfyq* as the farm answers them. A job moves one step at each GET of its state: waiting (one job
 * ahead), running (10 of 20), then done with one picture; "cancel" ends it. `state.comfyq` null → 404 everywhere.
 */
async function comfyqMock(req, res, store, pathOnly, method, q, entry) {
    if (!store.state.comfyq) return json(res, 404, { error: 'ComfyQ is off on this farm.' });
    const known = (m) => m === COMFYQ_KEY;
    if (pathOnly === '/lol/comfyq' && method === 'GET') return json(res, 200, { machines: COMFYQ_MACHINES });
    if (pathOnly === '/lol/comfyq/guide' && method === 'GET') {
        const model = COMFYQ_MACHINES[0].models.find((m) => m.id === q.get('model'));
        if (!known(q.get('machine')) || !model) return json(res, 404, { error: 'That model is not listed now.' });
        return json(res, 200, { machine: 'MOCK-COMFYQ', model: model.id, title: model.title, summary: model.summary, kind: model.kind, seconds: model.seconds, ...COMFYQ_GUIDES[model.id] });
    }
    if (pathOnly === '/lol/comfyq/upload' && method === 'POST') {
        const bytes = await readBytes(req, 31 * 1048576);
        if (entry) entry.bytes = bytes.length;
        if (!known(q.get('machine'))) return json(res, 404, { ok: false, error: 'No such machine.' });
        return json(res, 200, { ok: true, file: `comfyq_session__${store.comfyqJobs.size + 1}__llmonlan.png` });
    }
    if (pathOnly === '/lol/comfyq/book' && method === 'POST') {
        let body = null;
        try { body = JSON.parse(await readBody(req)); } catch { body = null; }
        if (entry) entry.body = body;
        if (!body || !known(body.machine)) return json(res, 404, { ok: false, error: 'No such machine.' });
        const id = `mock-job-${store.comfyqJobs.size + 1}`;
        store.comfyqJobs.set(id, { polls: 0, cancelled: false, body });
        return json(res, 200, { ok: true, job: id });
    }
    if (pathOnly === '/lol/comfyq/cancel' && method === 'POST') {
        let body = null;
        try { body = JSON.parse(await readBody(req)); } catch { body = null; }
        const j = body && store.comfyqJobs.get(body.job);
        if (!j) return json(res, 404, { ok: false, error: 'No such job.' });
        j.cancelled = true;
        return json(res, 200, { ok: true });
    }
    const j = store.comfyqJobs.get(q.get('job') || '');
    if (pathOnly === '/lol/comfyq/job' && method === 'GET') {
        if (!j) return json(res, 404, { error: 'ComfyQ does not know this job (any more).' });
        const n = j.polls++;
        const base = { phase: null, progress: null, startsAt: null, ahead: null, outputs: [], error: null };
        if (j.cancelled) return json(res, 200, { ...base, status: 'cancelled' });
        if (n === 0) return json(res, 200, { ...base, status: 'scheduled', ahead: 1, startsAt: Date.now() + 60e3 });
        if (n === 1) return json(res, 200, { ...base, status: 'processing', phase: 'sampling', progress: { done: 10, total: 20 }, ahead: 0 });
        return json(res, 200, { ...base, status: 'completed', outputs: [{ kind: 'image', mime: 'image/png', file: 'out/mock-result.png', bytes: COMFYQ_PNG.length }] });
    }
    if (pathOnly === '/lol/comfyq/output' && method === 'GET') {
        if (!j || q.get('file') !== 'out/mock-result.png') return json(res, 404, { error: 'No such result.' });
        res.writeHead(200, { 'content-type': 'image/png', 'x-content-type-options': 'nosniff', 'content-disposition': 'attachment', ...CORS });
        return res.end(COMFYQ_PNG);
    }
    return json(res, 404, { error: `no mock route for ${method} ${pathOnly}` });
}

function json(res, status, obj) {
    res.writeHead(status, { 'content-type': 'application/json', ...CORS });
    res.end(obj === undefined ? '' : JSON.stringify(obj));
}

/**
 * @param {object} opts
 * @param {any} opts.store
 * @param {() => object} opts.snapshotFn
 * @param {'services'|'http'} opts.role
 */
function createServicesHandler({ store, snapshotFn, role }) {
    return async function handler(req, res) {
        const url = req.url || '/';
        const method = (req.method || 'GET').toUpperCase();
        const q = new URLSearchParams(url.includes('?') ? url.slice(url.indexOf('?') + 1) : '');
        const pathOnly = url.split('?')[0];

        if (method === 'OPTIONS') { res.writeHead(200, CORS); return res.end(); }

        // Control traffic is deliberately NOT logged: a test that asserts on the log would
        // otherwise see its own h.mock.log() call.
        const isControl = pathOnly.startsWith('/mock/');
        let logged = null;
        if (!isControl) {
            logged = store.push({
                role, method, path: pathOnly,
                query: q.toString(),
                headers: {
                    authorization: req.headers.authorization || null,
                    'content-type': req.headers['content-type'] || null,
                    'x-filename': req.headers['x-filename'] || null,
                },
                body: null, model: null, status: 200,
            });
        }

        if (pathOnly === '/lol/self') return json(res, 200, snapshotFn());

        if (pathOnly === '/mock/health') return json(res, 200, { ok: true, beacon: !!store.beacon });

        if (pathOnly === '/mock/log') {
            const since = Number(q.get('since') || 0);
            const wantPath = q.get('path');
            const wantModel = q.get('model');
            const wantRole = q.get('role');
            const entries = store.log.filter((e) => e.ts >= since
                && (!wantPath || e.path === wantPath)
                && (!wantModel || e.model === wantModel)
                && (!wantRole || e.role === wantRole));
            // A bare JSON ARRAY: h.mock.log() hands it straight to the scenario.
            return json(res, 200, entries);
        }

        if (pathOnly === '/mock/last-body') {
            // The RAW text of the last completion POST, verbatim (null when there was none).
            res.writeHead(200, { 'content-type': 'application/json', ...CORS });
            return res.end(store.lastBody === null || store.lastBody === undefined ? 'null' : store.lastBody);
        }

        if (pathOnly === '/mock/warnings') return json(res, 200, store.warnings.slice());

        if (pathOnly === '/mock/reset' && method === 'POST') {
            store.reset();
            return json(res, 200, { ok: true });
        }

        if (pathOnly === '/mock/state') {
            if (method === 'POST') {
                const raw = await readBody(req);
                let patch = null;
                try { patch = raw ? JSON.parse(raw) : null; } catch { patch = null; }
                if (patch === null) return json(res, 400, { ok: false, error: 'body must be a JSON object' });
                store.merge(patch);
                return json(res, 200, store.state);
            }
            return json(res, 200, store.state);
        }

        if (pathOnly === '/ocr/health') return json(res, 200, { status: 'ok', model: 'mock-ocr', docling: false });
        if (pathOnly === '/ocr/process' && method === 'PUT') return ocrProcess(req, res, store);
        if (pathOnly === '/classify/classify' && method === 'POST') return classifyMock(req, res, store);
        if (pathOnly === '/stt/v1/audio/transcriptions' && method === 'POST') return sttMock(req, res, store);
        if (pathOnly === '/svg/trace' && method === 'POST') return svgMock(req, res, store, url);
        if (pathOnly === '/tts/v1/audio/speech' && method === 'POST') return ttsMock(req, res, store, logged);
        if (pathOnly === '/tts/v1/audio/voices' && method === 'GET') return ttsVoicesMock(res);
        if (pathOnly === '/lol/comfyq' || pathOnly.startsWith('/lol/comfyq/')) return comfyqMock(req, res, store, pathOnly, method, q, logged);

        return json(res, 404, { ok: false, error: `no mock route for ${method} ${pathOnly}` });
    };
}

module.exports = { createServicesHandler, snapshot };
