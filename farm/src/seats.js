// Seat gate — WHO may generate, enforced in FRONT of LiteLLM (owner ask
// 2026-09-04: "if the user hasn't been typing or generating for a certain
// amount of time, its slot should be free... if he starts generating he'll
// need to find a free slot beforehand").
//
// Why a front proxy at all: the farm's Node process never saw chat traffic —
// completions went straight to LiteLLM — so nothing could tell an idle-for-an-
// hour client from an active one, and presence heartbeats can't BLOCK anything
// (OWUI is a black box; the only enforceable point is the serving path).
// With the gate, the public `proxy.port` is OUR listener and LiteLLM binds
// loopback-only behind it. Reading chats / notes / navigating never touches
// this port (all of that is client-local by design), so an evicted idler loses
// exactly one thing: the ability to start a NEW generation while the farm is
// full — which is the point.
//
// A seat is an IP holding the right to generate:
//   • first gated request from an IP claims a free seat (or 429s when none) —
//     only once the farm password checks out (401 and no seat otherwise);
//   • every gated request refreshes the seat's lastActive;
//   • a seat with no in-flight request and no activity for idleReleaseSec is
//     reclaimed LAZILY (pruned on the next admit/view — no sweeper needed);
//   • capacity = the serving engine's "people served at once" (snapshot.js
//     backendInfo().slots: llama.cpp, Ollama, vLLM or external), read through a
//     thunk so panel slot changes apply live without touching the gate.
// IP-keyed on purpose: it needs no client cooperation (raw API users are
// gated too) and the office LAN is NAT-free. Known coarse edges, accepted:
// several people behind one IP share a seat; a coordinator peer farm counts
// as ONE seat here (its own gate does the per-user work on its side); hitting
// the engine's own port directly bypasses the gate (trusted LAN, same stance
// as the open proxy).

const http = require('http');
const crypto = require('crypto');

function normIp(ip) {
    return String(ip || '').replace(/^::ffff:/, '');
}

// The routes that GENERATE, and so consume a seat — every one LiteLLM serves
// (read from 1.90/1.97's routers, multi-user plan 0.2): OpenAI chat completions,
// completions and responses under any of its prefixes (none, /v1, /openai/v1,
// /engines/<m>, /openai/deployments/<m>), Anthropic's /v1/messages, and Google's
// :generateContent / :streamGenerateContent and interactions. Only 4 spellings
// were gated before; the others reached the engine with no seat at all.
// The other routes the gate forwards (ALLOWED below: the model list, the health
// probe) pass ungated — a full farm must still be discoverable and readable.
const GATED_RX = /(\/completions|\/responses(\/compact)?|\/v1\/messages|:(generateContent|streamGenerateContent)|\/interactions)$/;

function isGated(method, url) {
    if (method !== 'POST') return false;
    let pathOnly = String(url || '').split('?')[0];
    // LiteLLM's server (uvicorn) routes on the percent-DECODED path, so match that:
    // /v1/chat%2Fcompletions must not walk past the gate. Undecodable → gated.
    try { pathOnly = decodeURIComponent(pathOnly); } catch { return true; }
    return GATED_RX.test(pathOnly.replace(/\/+$/, ''));
}

// What the gate forwards at all: an ALLOWLIST (pre-release review 2026-10-07). LiteLLM serves far
// more than the farm uses: its admin API, a /health that runs a real completion on every model, and
// pass-through routes (/vllm/, /azure/, /anthropic/ …) that forward a path to the engine as given.
// With the external engine on `hosted_vllm/`, POST /vllm/../invocations reached vLLM's root API with
// no seat (httpx resolves a decoded '..'), and /azure/chat/completions%23/assistant reached its chat.
// So only these routes pass, matched on the decoded path like isGated:
//   • the generation routes, each seated by isGated, under LiteLLM's own prefixes: chat completions
//     (what every client and a coordinator's peer deployments send) and completions (none, /v1,
//     /engines/<m>, /openai/deployments/<m>), responses (none, /v1, /openai/v1; + /compact),
//     Anthropic's /v1/messages, Google's :generateContent / :streamGenerateContent and interactions;
//   • the catalogue: GET /v1/models and /models (Open WebUI, LOL Vibe, the coding agent, agent pages,
//     lol status and bench), /v1/models/<id> (an OpenAI SDK's models.retrieve), and
//     /model_group/info (LOL Vibe's vision check, app/caps.mjs);
//   • GET /health/liveliness (lol status; the farm's own probes talk to LiteLLM's loopback port).
// For a third-party tool on the LAN that is the OpenAI-compatible surface a chat needs. Embeddings,
// token counting, files, batches, audio and images are left out: LiteLLM serves no model for them and
// no client sends them here. Document search has its own plugin port and key, outside this gate and
// its seats (src/embed.js: the laptops send document text there to be turned into vectors, and the
// farm keeps nothing). A CORS preflight (OPTIONS) passes for these routes, for the browser pages
// that call the farm.
const ALLOWED = [
    /^POST (\/v1|\/engines\/.+|\/openai\/deployments\/.+)?\/(chat\/)?completions$/,
    /^POST (\/v1|\/openai\/v1)?\/responses(\/compact)?$/,
    /^POST \/v1\/messages$/,
    /^POST (\/v1beta)?\/models\/.+:(generateContent|streamGenerateContent)$/,
    /^POST (\/v1beta)?\/interactions$/,
    /^GET (\/v1)?\/models(\/[^/]+)?$/,
    /^GET \/model_group\/info$/,
    /^GET \/health\/liveliness$/,
];

// 0 = forward it; else the status the gate answers itself. A path that does not decode, or decodes to
// a '..' segment, a '?', a '#' or a NUL is a 400: no route needs one, and they re-aim a forwarded URL.
function refusal(method, url) {
    let p = String(url || '').split('?')[0];
    try { p = decodeURIComponent(p); } catch { return 400; }
    if (/[?#\0]|(^|\/)\.\.(\/|$)/.test(p)) return 400;
    p = p.replace(/\/+$/, '');
    const asks = method === 'OPTIONS' ? ['POST', 'GET'] : [method];
    return asks.some((m) => ALLOWED.some((rx) => rx.test(`${m} ${p}`))) ? 0 : 404;
}

// No engine fetches what a request names by an address (review 2026-12-21 M5, every engine: the owner, 2026-12-22).
// llama.cpp b13368 downloads a public web address a request gives as a picture (measured 2026-12-22, through this gate);
// vLLM refuses one by its flag (vllm.js NO_WEB_MEDIA) and Basalt by `--image-remote-only`; Ollama and LiteLLM itself
// were not checked one by one. So a generation's body is read here first, and a picture, a sound, a video or a file
// that is not inside the request (a data: URL) is refused before a seat or an engine sees it. Open WebUI, LOL Vibe and
// the Computer send theirs inline. The keys are the media parts of the APIs this gate forwards: OpenAI's chat
// (image_url, video_url, audio_url, file.file_id / file_url), its responses (input_image.image_url,
// input_file.file_url), Anthropic's ({ type: 'url', url } as a source) and Google's (fileData.fileUri, file_data.file_uri).
// A key's value may be the address itself or { url }; a file_id is an id, refused only when it is an address.
// And a picture's source that names a `path`, or an address under another `type`: Strata's server reads both, in every
// API, a file of this computer included (its serve/frontend.py `_image_source`, 2026-12-30).
// ponytail: a list of keys, not a schema per API; a new media part in one of them is a new key here.
const MEDIA_KEYS = new Set(['image_url', 'video_url', 'audio_url', 'file_url', 'file_uri', 'fileUri']);
const MAX_DEPTH = 100;
function remoteMedia(v, depth = 0) {
    if (v === null || typeof v !== 'object') return null;
    if (depth > MAX_DEPTH) return 'nesting';   // read nothing past it, so refuse it
    if (Array.isArray(v)) {
        for (const x of v) { const f = remoteMedia(x, depth + 1); if (f) return f; }
        return null;
    }
    for (const [k, x] of Object.entries(v)) {
        if (MEDIA_KEYS.has(k)) {
            const u = typeof x === 'string' ? x : (x && typeof x === 'object' && !Array.isArray(x) ? x.url : undefined);
            if (u !== undefined && u !== null && !(typeof u === 'string' && /^data:/i.test(u.trim()))) return k;
        }
        if (k === 'file_id' && typeof x === 'string' && /^[a-z][a-z0-9+.-]*:/i.test(x.trim())) return k;
        if (k === 'url' && v.type === 'url') return 'source';
        if (k === 'source' && v.type === 'image' && x && [x.url, x.path].some((u) => typeof u === 'string' && !/^data:/i.test(u.trim()))) return 'source';
        const f = remoteMedia(x, depth + 1);
        if (f) return f;
    }
    return null;
}
// A generation's body is read whole before it goes on (above): this much at most. A long chat with several phone
// photos inline is tens of MB; nothing a person sends comes near it.
const MAX_BODY = 128 * 1024 * 1024;
// And this much across every generation being read at once, the farm's own process holding them (before, LiteLLM's
// did): a new one past it is told to wait a few seconds (503), never read. ponytail: one ceiling for the whole gate,
// sized for a class (about 30 photo-heavy chats of ~20 MB is ~600 MB); a per-address share would be the next step.
const MAX_BUFFERED = 1024 * 1024 * 1024;
// And so one computer cannot fill that ceiling alone (review 2026-12-24 M4: eight connections declaring 128 MB each and
// sending nothing refused every other person's chat until Node's own requestTimeout, 300 s): what one address may have
// reserved at once, and how long a body may stop arriving before it is dropped and its reservation given back.
// ponytail: two numbers for the whole gate; a body that trickles one byte every few seconds still holds its share up to
// Node's requestTimeout, within this per-address cap.
const MAX_PER_ADDRESS = 2 * MAX_BODY;
const READ_IDLE_MS = 10_000;
// The answer for a body that cannot go on, or null: { status, code, message }.
function bodyRefusal(buf) {
    if (!buf.length) return null;   // nothing in it to fetch
    let j;
    try { j = JSON.parse(buf.toString('utf8')); } catch {
        // What this gate cannot read it cannot vouch for (a parser that reads more, Python's NaN, would reach the engine).
        return { status: 400, code: 'lol_bad_body', message: 'The request body is not JSON this farm can read.' };
    }
    const found = remoteMedia(j);
    if (found === 'nesting') return { status: 400, code: 'lol_bad_body', message: `The request body is nested over ${MAX_DEPTH} levels deep.` };
    return found ? { status: 400, code: 'lol_remote_media', message: 'This farm does not fetch pictures, sounds, videos or files from an address. Send the file itself inside the request (a data: URL), as LlmOnLan and Open WebUI do.' } : null;
}

// A model that does not think writes with calmer settings than one that does (RESULTS 2026-12-30: Qwen4 on Basalt,
// served at its checkpoint's temperature of 1.0 for both, had 11 to 16 French words in 1,000 refused by a spell checker,
// and 4 to 7 with these). LiteLLM's route cannot tell the two apart, so the gate adds them: only to a chat that asks for
// no thinking and names no sampling of its own, and only for a model it was measured on (`sampling`, by the name asked
// for: litellm.js noThinkSampling). They go in as text at the object's end: a body can be 128 MB of pictures, and is not written again.
const SAMPLING_KEYS = ['temperature', 'top_p', 'top_k', 'min_p', 'presence_penalty', 'frequency_penalty', 'repetition_penalty'];
function withSampling(url, buf, byName) {
    if (!byName || !/^\/(v1\/)?chat\/completions\/?(\?|$)/.test(String(url || '')) || !buf.includes('enable_thinking')) return buf;
    const j = JSON.parse(buf.toString('utf8'));   // bodyRefusal read it already
    const sampling = j && Object.hasOwn(byName, j.model) ? byName[j.model] : null;
    if (!sampling || !j.chat_template_kwargs || j.chat_template_kwargs.enable_thinking !== false || SAMPLING_KEYS.some((k) => j[k] != null)) return buf;
    const end = buf.lastIndexOf('}');
    return Buffer.concat([buf.subarray(0, end), Buffer.from(`,${JSON.stringify(sampling).slice(1)}`), buf.subarray(end + 1)]);
}

// A forced JSON form (`response_format`), said in words instead, for the one served name `name` whose engine holds the reply
// from its first token: Muse Glimmer 1.5 on Basalt before v0.11.0 then writes no thought, and answers at random in valid
// JSON (40 right of 72, no usable list of 6; in words 72 and 6, every reply strict JSON: RESULTS 2027-01-01). Here, so
// that every program is repaired at once: LOL Vibe's pages, exported apps, a coding tool, a client from before.
// ponytail: chat completions only; it leaves with the farm's Basalt pin (basalt.json `formsInWords`).
function formToWords(url, buf, name) {
    if (!name || !/^\/(v1\/)?chat\/completions\/?(\?|$)/.test(String(url || '')) || !buf.includes('response_format')) return buf;
    const j = JSON.parse(buf.toString('utf8'));   // bodyRefusal read it already
    const form = j && j.model === name && Array.isArray(j.messages) ? j.response_format : null;
    if (!form || (form.type !== 'json_schema' && form.type !== 'json_object')) return buf;
    const schema = form.json_schema ? form.json_schema.schema : form.schema;
    const words = ['Answer with JSON only: one JSON object. No prose, no explanation, no code fence.',
        ...(schema ? ['The answer must match this JSON Schema exactly:', JSON.stringify(schema), 'Every required field must be present. Do not add fields the schema does not list.'] : [])].join('\n');
    delete j.response_format;
    const first = j.messages[0];
    if (!first || (first.role !== 'system' && first.role !== 'developer')) j.messages.unshift({ role: 'system', content: words });
    else if (Array.isArray(first.content)) first.content.push({ type: 'text', text: words });
    else first.content = first.content ? `${first.content}\n\n${words}` : words;
    return Buffer.from(JSON.stringify(j));
}

// The farm password (proxy.masterKey), checked BEFORE a seat is claimed (multi-user
// plan 0.1). LiteLLM checks it too, but only after the gate had seated the caller,
// so a keyless POST held a seat for the whole idle window on a passworded farm.
// Read the way LiteLLM reads it for these routes: `Authorization: Bearer`, else
// Anthropic-style `x-api-key`. Both sides hashed first, so the compare is
// constant-time and says nothing about the length. No password → open farm.
function keyOk(req, password) {
    if (!password) return true;
    const m = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || '');
    const given = m ? m[1].trim() : String(req.headers['x-api-key'] || '');
    const h = (s) => crypto.createHash('sha256').update(String(s)).digest();
    return crypto.timingSafeEqual(h(given), h(password));
}

// capacity/idleReleaseSec are THUNKS: slots and the timeout are panel-tunable
// at runtime and the registry must always see the current value.
function createSeats({ capacity, idleReleaseSec, now = Date.now }) {
    const seats = new Map(); // ip → { since, lastActive, inFlight }
    const windowMs = () => Math.max(60, idleReleaseSec() || 900) * 1000;
    const prune = () => {
        const cutoff = now() - windowMs();
        // Never reap a seat mid-generation, however long it streams.
        for (const [ip, s] of seats) if (s.inFlight <= 0 && s.lastActive < cutoff) seats.delete(ip);
    };
    // Seconds until the soonest IDLE seat is reclaimed (if its holder stays quiet),
    // for an honest Retry-After. null when every seat is generating: those free only
    // a whole idle window after their stream ends, which nothing here can predict.
    const nextFreeSec = () => {
        let soonest = Infinity;
        for (const s of seats.values()) if (s.inFlight <= 0) soonest = Math.min(soonest, s.lastActive);
        return soonest === Infinity ? null : Math.max(1, Math.ceil((soonest + windowMs() - now()) / 1000));
    };
    return {
        admit(rawIp) {
            const ip = normIp(rawIp);
            prune();
            const cap = Math.max(1, capacity() || 1);
            let s = seats.get(ip);
            if (!s) {
                if (seats.size >= cap) return { ok: false, cap, used: seats.size, retrySec: nextFreeSec() };
                s = { since: now(), lastActive: now(), inFlight: 0 };
                seats.set(ip, s);
            }
            s.lastActive = now();
            s.inFlight += 1;
            return { ok: true, cap, used: seats.size };
        },
        release(rawIp) {
            const s = seats.get(normIp(rawIp));
            if (!s) return;
            s.inFlight = Math.max(0, s.inFlight - 1);
            s.lastActive = now();
        },
        view() {
            prune();
            const t = now();
            return [...seats.entries()].map(([ip, s]) => ({
                ip,
                inFlight: s.inFlight,
                idleSec: Math.round((t - s.lastActive) / 1000),
            }));
        },
    };
}

// What people met at the gate (multi-user plan 3.3), for the owner's open question
// (plan §13, decision 2: keep the 429, or queue?): how many generations were let in or
// turned away, how full the seats got and when, how long the first word took, and how
// many replies were stopped. COUNTS ONLY: the gate hands these hooks no address, id or
// content, so nothing here can say who did what (§13b, identity privacy). In memory,
// lost at restart: the farm stays stateless.
// First-byte times land in bins (upper edges in ms, plus one bin for anything longer),
// so a percentile reads "within X", capped by the slowest time actually seen.
const TTFB_EDGES_MS = [250, 500, 1000, 1500, 2000, 3000, 5000, 7500, 10000, 15000, 20000, 30000, 60000, 120000, 300000];
const COUNTS = ['admitted', 'refused', 'unauthorized', 'cancelled', 'cancelledBeforeFirstByte'];
const emptyCounts = () => ({
    admitted: 0, refused: 0, unauthorized: 0, cancelled: 0, cancelledBeforeFirstByte: 0,
    peakSeats: 0, peakAt: null, peakOf: null,
    ttfb: new Array(TTFB_EDGES_MS.length + 1).fill(0), ttfbMaxMs: 0,
});

function ttfbPercentile(c, p) {
    const n = c.ttfb.reduce((a, b) => a + b, 0);
    let seen = 0;
    for (let i = 0; n && i < c.ttfb.length; i++) {
        seen += c.ttfb[i];
        if (seen >= p * n - 1e-9) return Math.min(TTFB_EDGES_MS[i] ?? Infinity, c.ttfbMaxMs);
    }
    return null;
}

function createGateStats({ now = Date.now } = {}) {
    const startedAt = now();
    // ponytail: a ring of 60 one-minute buckets plus the since-start totals, the same few
    // hundred numbers whatever the traffic. A longer window = more buckets; exact
    // percentiles would need kept samples, which choosing queue-or-429 does not.
    const minutes = Array.from({ length: 60 }, () => ({ minute: -1, ...emptyCounts() }));
    const total = emptyCounts();
    const bump = (fn) => {
        const m = Math.floor(now() / 60000);
        const b = minutes[m % 60];
        if (b.minute !== m) Object.assign(b, emptyCounts(), { minute: m });
        fn(b); fn(total);
    };
    // Seats held, read at every generation request (the only moment the count grows).
    // >= keeps the LATEST time it was that full.
    const seated = (c, used, cap) => {
        if (used >= c.peakSeats) { c.peakSeats = used; c.peakAt = now(); c.peakOf = cap; }
    };
    const summary = (c) => {
        const timed = c.ttfb.reduce((a, b) => a + b, 0);
        return {
            ...Object.fromEntries(COUNTS.map((k) => [k, c[k]])),
            peakSeats: c.peakSeats, peakAt: c.peakAt, peakOf: c.peakOf,
            timed, ttfbP50Ms: ttfbPercentile(c, 0.5), ttfbP95Ms: ttfbPercentile(c, 0.95), ttfbMaxMs: timed ? c.ttfbMaxMs : null,
        };
    };
    return {
        minutes, total, // the whole state, readable so a test can prove it holds no address
        admitted(used, cap) { bump((c) => { c.admitted++; seated(c, used, cap); }); },
        refused(used, cap) { bump((c) => { c.refused++; seated(c, used, cap); }); },
        unauthorized() { bump((c) => { c.unauthorized++; }); },
        firstByte(ms) {
            const i = TTFB_EDGES_MS.findIndex((e) => ms <= e);
            bump((c) => { c.ttfb[i < 0 ? TTFB_EDGES_MS.length : i]++; c.ttfbMaxMs = Math.max(c.ttfbMaxMs, Math.round(ms)); });
        },
        cancelled(beforeFirstByte) { bump((c) => { c.cancelled++; if (beforeFirstByte) c.cancelledBeforeFirstByte++; }); },
        view() {
            const m = Math.floor(now() / 60000);
            const hour = emptyCounts();
            for (const b of minutes) {
                if (b.minute <= m - 60 || b.minute > m) continue;
                for (const k of COUNTS) hour[k] += b[k];
                b.ttfb.forEach((v, i) => { hour.ttfb[i] += v; });
                hour.ttfbMaxMs = Math.max(hour.ttfbMaxMs, b.ttfbMaxMs);
                if (b.peakAt != null && (b.peakSeats > hour.peakSeats || (b.peakSeats === hour.peakSeats && b.peakAt > hour.peakAt))) {
                    Object.assign(hour, { peakSeats: b.peakSeats, peakAt: b.peakAt, peakOf: b.peakOf });
                }
            }
            return { startedAt, lastHour: summary(hour), sinceStart: summary(total) };
        },
    };
}

// The gate's OWN answers (401, 429, 502) carry the CORS header LiteLLM's answers already
// carry, so a page on another origin (an agent page in the client's Preview) can read why
// it was refused, Retry-After included, instead of the browser's bare "Failed to fetch".
const OWN_HEADERS = {
    'content-type': 'application/json',
    'access-control-allow-origin': '*',
    'access-control-expose-headers': 'Retry-After',
};

// A program made with the AI SDK (Cline, in VS Code or on the command line) obeys a wait only under a minute, and asks
// four times: on a full farm it gave up after 15 seconds. It reads `retry-after-ms` before Retry-After, so it is told to
// come back within the minute; Retry-After stays the true wait. Measured (docs/plans/FULL_FARM_WAIT_PLAN.md): three minutes
// of tries, and a seat that frees after two is taken. Only to it, by the name it sends: OpenAI's own libraries read this
// header too, and a script made with them would sit two minutes before it says the farm is full.
const WAITS_UNDER_A_MINUTE = /\bai-sdk-openai-compatible\//;
const comeBack = (req, sec) => ({
    'retry-after': String(sec),
    ...(WAITS_UNDER_A_MINUTE.test(String(req.headers['user-agent'] || '')) ? { 'retry-after-ms': String(Math.min(sec, 59) * 1000) } : {}),
});

// The gate itself: a dependency-free streaming pass-through to LiteLLM on
// loopback. SSE streams ride the pipe untouched; a client that disconnects
// mid-stream destroys the upstream request so the engine slot frees too.
// `password` is a thunk like the others: the panel sets the farm password at runtime.
// `unavailable` (a thunk too) is { message, code, retryAfter } while the model cannot answer — the
// vLLM the farm runs is starting (lol_engine_starting) or stopped (lol_engine_stopped, since
// 2026-11-05; docs/archive/plans/VLLM_MANAGED_PLAN.md §3.10) — else null. A generation then gets
// a 503 with that sentence and code, after the password check and before a seat: nobody holds
// a seat for a model that is not there. The model list stays open.
// VIBE_REDESIGN_PLAN A2 (approved by the owner 2026-12-09): the model list says which model each id is. LiteLLM's
// /v1/models carries ids only ("assistant"); Open WebUI 0.13.3 shows a model's `name` when the list has one
// (routers/openai.py, `model.get('name', model_id)`), so its picker reads "Qwen3.6 35B-A3B · NVFP4" while the id that
// chats, the coding agent and pages send stays the alias. A later Open WebUI that ignores `name` shows the id again.
const CATALOGUE = /^\/(v1\/)?models\/?(\?.*)?$/;

/**
 * PURE: the list's JSON with a `name` added to each model whose id `names` knows, or null when nothing changes (not
 * JSON, no `data` list, no id known). A name the server already gave is kept.
 * @param {string} body @param {Record<string, string>|null} names @returns {string|null}
 */
function nameModels(body, names) {
    if (!names || typeof names !== 'object') return null;
    let j;
    try { j = JSON.parse(body); } catch { return null; }
    const list = j && Array.isArray(j.data) ? j.data : null;
    if (!list) return null;
    let changed = false;
    for (const m of list) {
        if (!m || typeof m !== 'object' || typeof m.id !== 'string' || m.name) continue;
        const n = Object.prototype.hasOwnProperty.call(names, m.id) ? names[m.id] : null;
        if (typeof n === 'string' && n && n !== m.id) { m.name = n; changed = true; }
    }
    return changed ? JSON.stringify(j) : null;
}

// OLLAMA_LOAD_SIGNALS_PLAN (2026-12-14): the speed of a reply on an engine with no /metrics (Ollama), measured at the
// gate. A tap BESIDE the pipe (the pipe is untouched) counts the stream's events that carry text and times them, first to
// last; the stream's own usage.completion_tokens, when it has one, counts instead. It keeps no text: per reply, one
// event's bytes at most while they pass, a count and two times, all dropped at its end; nothing is logged. Step 0 of the
// plan: through LiteLLM on Ollama 0.40.21, one text event is one token (0.969–0.995 of the reply's own usage). The speed
// is the median of the last three replies (the gate cannot see a model load, whose first reply runs fast), and a reply
// of fewer than METER_MIN_EVENTS gives none. Every handler swallows its own errors: a chat never depends on it.
// A tool call's arguments count as text too: on Ollama they arrive in ONE event when the call is written, so a reply
// timed on its text alone ended there while its usage counted the call (Qwen4, 2026-12-15: 1,776 tok/s for a 91 tok/s
// reply; the coding agent's replies are mostly tool calls).
const METER_MIN_EVENTS = 20;
const METER_MAX_EVENT = 64 * 1024;   // a longer event is not a stream this understands: that reply is not measured
const TEXT_EVENT = /"(?:content|reasoning_content|reasoning|arguments)":"(?!")/;
const USAGE_TOKENS = /"completion_tokens":\s*(\d+)/;

function createReplyMeter({ active = () => true, now = Date.now, keep = 3 } = {}) {
    const rates = [];
    let lastTs = null;
    const record = (tokens, ms, at) => {
        if (!(tokens >= METER_MIN_EVENTS) || !(ms > 0)) return;
        rates.push(Math.round(((tokens - 1) / (ms / 1000)) * 10) / 10);
        if (rates.length > keep) rates.shift();
        lastTs = at;
    };
    return {
        active: () => { try { return !!active(); } catch { return false; } },
        /** One reply's listeners, attached beside the gate's pipe. */
        reply() {
            let carry = '', events = 0, first = 0, last = 0, usage = null, off = false;
            return {
                data(chunk) {
                    if (off) return;
                    try {
                        carry += typeof chunk === 'string' ? chunk : chunk.toString('utf8');
                        let i;
                        while ((i = carry.indexOf('\n\n')) >= 0) {
                            const ev = carry.slice(0, i);
                            carry = carry.slice(i + 2);
                            if (TEXT_EVENT.test(ev)) { const t = now(); if (!first) first = t; last = t; events += 1; }
                            else { const m = USAGE_TOKENS.exec(ev); if (m) usage = Number(m[1]); }
                        }
                        if (carry.length > METER_MAX_EVENT) { off = true; carry = ''; }
                    } catch { off = true; carry = ''; }
                },
                end() {
                    try { if (!off) record(usage != null ? usage : events, last - first, now()); } catch { /* never the chat's problem */ }
                    carry = '';
                },
            };
        },
        /** tok/s: the median of the last replies measured, or null. */
        lastGenTokSec() {
            if (!rates.length) return null;
            const s = rates.slice().sort((a, b) => a - b);
            const h = s.length >> 1;
            return s.length % 2 ? s[h] : Math.round(((s[h - 1] + s[h]) / 2) * 10) / 10;
        },
        lastActiveTs: () => lastTs,
    };
}

function startSeatGate({ host, port, upstreamPort, seats, idleReleaseSec, password = () => null, unavailable = () => null, stats = createGateStats(), names = () => null, sampling = () => null, inWords = () => null, meter = null, maxBuffered = MAX_BUFFERED, maxPerAddress = MAX_PER_ADDRESS, readIdleMs = READ_IDLE_MS }) {
    let buffered = 0;   // bytes of generations being read now, across the gate
    const byAddress = new Map();   // the same, per caller's address
    const handle = (req, res) => {
        const t0 = Date.now();
        const ip = (req.socket && req.socket.remoteAddress) || '';
        // Before anything else: a route the farm does not serve never reaches LiteLLM, nor a seat.
        const refused = refusal(req.method || '', req.url);
        if (refused) {
            res.writeHead(refused, OWN_HEADERS);
            return res.end(JSON.stringify({
                error: refused === 400
                    ? { message: 'This request path is not valid here.', type: 'invalid_request_error', code: 'lol_bad_path' }
                    : { message: 'This farm does not serve that route. It answers the OpenAI-compatible chat API under /v1: /v1/chat/completions, /v1/models.', type: 'invalid_request_error', code: 'lol_not_found' },
            }));
        }
        const gated = isGated(req.method || '', req.url);
        // The farm's own answer to a wrong or missing password: for a generation, and for the model list too, which
        // LiteLLM answers with a bare 500 (none) or a 400 "No connected db." (a wrong one) that no client reads as a
        // password problem (2026-12-05). The liveness check and a browser's preflight (it never carries a key) stay open.
        const open = !gated && (req.method === 'OPTIONS' || /^\/health\/liveliness\/?(\?|$)/.test(String(req.url || '')));
        if (!open && !keyOk(req, password())) {
            if (gated) stats.unauthorized();   // what people met: a generation refused, not a polled model list
            res.writeHead(401, OWN_HEADERS);
            return res.end(JSON.stringify({
                error: {
                    message: 'Wrong or missing farm password. Send it as the API key (Authorization: Bearer <password>).',
                    type: 'invalid_request_error',
                    code: 'invalid_api_key',
                },
            }));
        }
        if (!gated) return forward(req, res, null, false, t0, ip);
        const down = unavailable();
        if (down) {
            res.writeHead(503, { ...OWN_HEADERS, ...comeBack(req, down.retryAfter || 60) });
            return res.end(JSON.stringify({ error: { message: down.message, type: 'api_error', code: down.code } }));
        }
        // The body, read whole before a seat (remoteMedia above). A coded body (gzip …) is not read: no client sends
        // one, and what is not read is not vouched for.
        const own = (status, code, message, extra, type = 'invalid_request_error') => { res.writeHead(status, { ...OWN_HEADERS, ...extra }); res.end(JSON.stringify({ error: { message, type, code } })); };
        req.on('error', () => { /* the caller left while sending: nothing was asked yet */ });
        if (!/^(identity)?$/i.test(String(req.headers['content-encoding'] || '').trim())) return own(415, 'lol_coded_body', 'Send the request body as plain JSON (no Content-Encoding).');
        const tooBig = () => own(413, 'lol_body_too_large', `The request is over ${MAX_BODY / 1048576} MB.`, { connection: 'close' });
        const busy = () => own(503, 'lol_busy_reading', 'The farm is reading other large requests right now: try again in a few seconds.', { connection: 'close', 'retry-after': '5' }, 'api_error');
        const busyHere = () => own(503, 'lol_busy_reading', 'This computer is already sending the farm other large requests: try again in a few seconds.', { connection: 'close', 'retry-after': '5' }, 'api_error');
        const addr = normIp(ip);
        const mine = () => byAddress.get(addr) || 0;
        const declared = Number(req.headers['content-length']);
        if (declared > MAX_BODY) { tooBig(); return res.once('finish', () => req.destroy()); }
        if (declared > 0 && buffered + declared > maxBuffered) { busy(); return res.once('finish', () => req.destroy()); }
        if (declared > 0 && mine() + declared > maxPerAddress) { busyHere(); return res.once('finish', () => req.destroy()); }
        // This request's bytes in the gate's count, given back once: when its body is sent on, or however it ends. A
        // declared length is counted whole from the start (two uploads that each say a lot cannot both be begun); a body
        // with none (chunked) is counted as it comes.
        let held = 0; let freed = false; let idle = null;
        const hold = (n) => { held += n; buffered += n; byAddress.set(addr, mine() + n); };
        hold(declared > 0 ? declared : 0);
        const free = () => {
            if (freed) return;
            freed = true; clearTimeout(idle);
            buffered -= held;
            const left = mine() - held;
            if (left > 0) byAddress.set(addr, left); else byAddress.delete(addr);
            held = 0;
        };
        res.once('close', free);
        const chunks = []; let size = 0; let over = false;
        // A body that stops arriving is dropped, its reservation given back (M4 above).
        const stalled = () => {
            if (over) return;
            over = true; chunks.length = 0; free();
            own(408, 'lol_body_stalled', `The request stopped arriving for ${Math.round(readIdleMs / 1000)} s: send it again.`, { connection: 'close' });
            res.once('finish', () => req.destroy());
        };
        const arm = () => { clearTimeout(idle); idle = setTimeout(stalled, readIdleMs); if (idle.unref) idle.unref(); };
        arm();
        req.on('data', (c) => {
            if (over) return;
            arm();
            size += c.length;
            if (size > MAX_BODY) { over = true; chunks.length = 0; free(); tooBig(); res.once('finish', () => req.destroy()); return; }
            if (!(declared > 0)) {
                if (buffered + c.length > maxBuffered) { over = true; chunks.length = 0; free(); busy(); res.once('finish', () => req.destroy()); return; }
                if (mine() + c.length > maxPerAddress) { over = true; chunks.length = 0; free(); busyHere(); res.once('finish', () => req.destroy()); return; }
                hold(c.length);
            }
            chunks.push(c);
        });
        req.on('end', () => {
            clearTimeout(idle);
            if (over) return;
            // No request ends the farm (H1 below): this runs after the server's own guard.
            try {
                const body = Buffer.concat(chunks); chunks.length = 0;
                const no = bodyRefusal(body);
                if (no) { free(); return own(no.status, no.code, no.message); }
                forward(req, res, withSampling(req.url, formToWords(req.url, body, inWords()), sampling()), true, t0, ip, free);
            } catch (e) {
                console.warn(`[gate] a request failed inside the farm: ${String((e && e.message) || e).slice(0, 200)}`);
                try { if (res.headersSent) res.destroy(); else own(500, 'lol_internal', 'The farm could not handle this request.', {}, 'api_error'); } catch { /* gone */ }
            }
        });
    };
    // Past the checks: a seat for a generation, then LiteLLM. `body` is the generation's body, read whole (null: piped).
    const forward = (req, res, body, gated, t0, ip, sent = () => {}) => {
        if (gated) {
            const a = seats.admit(ip);
            if (!a.ok) {
                stats.refused(a.used, a.cap);
                // Retry-After says when the soonest idle seat is reclaimed. With every seat
                // generating none can free sooner than a whole idle window after its reply
                // ends, so that window is the honest floor (createSeats clamps it the same way).
                // Nobody can hand a seat back; only the operator's shorter window frees one sooner.
                const idle = Math.max(60, idleReleaseSec() || 900);
                const mins = Math.round(idle / 60);
                const wait = a.retrySec == null ? idle : a.retrySec;
                const when = a.retrySec == null
                    ? `Every one is generating right now, and a seat frees about ${mins} min after its holder's last reply: try again later`
                    : `The next one frees in about ${wait < 90 ? `${wait} s` : `${Math.round(wait / 60)} min`} if its holder stays quiet: try again then`;
                res.writeHead(429, { ...OWN_HEADERS, ...comeBack(req, wait) });
                return res.end(JSON.stringify({
                    error: {
                        message: `All ${a.cap} seats on this server are in use. ${when}. Whoever runs the farm can free idle seats sooner.`,
                        type: 'rate_limit_error',
                        code: 'lol_seats_full',
                    },
                }));
            }
            stats.admitted(a.used, a.cap);
        }
        // One release per gated request, however the response ends ('close'
        // fires after both a clean finish and an abort).
        let released = false;
        const releaseOnce = () => { if (gated && !released) { released = true; seats.release(ip); } };
        let firstByte = false;
        let upFailed = false;
        // The model list, read whole to add the names: asked without compression (a few hundred bytes from LiteLLM on
        // this machine), so its text can be read.
        const naming = req.method === 'GET' && CATALOGUE.test(String(req.url || ''));
        const upHeaders = { ...req.headers, host: `127.0.0.1:${upstreamPort}` };
        if (naming) delete upHeaders['accept-encoding'];
        if (body) {   // read whole: sent at once, with its length
            delete upHeaders['transfer-encoding'];
            delete upHeaders.expect;
            upHeaders['content-length'] = String(body.length);
        }

        const up = http.request({
            host: '127.0.0.1',
            port: upstreamPort,
            method: req.method,
            path: req.url,
            headers: upHeaders,
            // Its own connection: Node's agent keeps an idle one 5 s and LiteLLM's uvicorn closes one after 5 s, so a
            // chat sent on a kept one could meet it closing and read as a farm that is down (2026-12-29, 1 of 32).
            agent: false,
        }, (ur) => {
            if (naming && ur.statusCode === 200 && !ur.headers['content-encoding']) {
                const chunks = [];
                ur.on('data', (c) => chunks.push(c));
                ur.on('error', () => res.destroy());
                ur.on('end', () => {
                    const raw = Buffer.concat(chunks);
                    let named = null;
                    try { named = nameModels(raw.toString('utf8'), names()); } catch { /* the list as it came */ }
                    const list = named == null ? raw : Buffer.from(named, 'utf8');
                    const h = { ...ur.headers, 'content-length': String(list.length) };
                    delete h['transfer-encoding'];
                    res.writeHead(200, h);
                    res.end(list);
                });
                return;
            }
            res.writeHead(ur.statusCode || 502, ur.headers);
            ur.pipe(res);
            // A stream's first byte is the person's wait for the first word, queueing and
            // prompt reading included. A non-streamed reply's first byte is the whole
            // answer (and an error is JSON), so only streams are timed.
            if (gated) {
                ur.once('data', () => {
                    firstByte = true;
                    if (/event-stream/i.test(ur.headers['content-type'] || '')) stats.firstByte(Date.now() - t0);
                });
                // A reply's speed on an engine with no /metrics (createReplyMeter): beside the pipe, never in it.
                if (meter && meter.active() && /event-stream/i.test(ur.headers['content-type'] || '')) {
                    const r = meter.reply();
                    ur.on('data', r.data);
                    ur.once('end', r.end);
                }
            }
        });
        up.on('error', () => {
            upFailed = true;
            releaseOnce();
            if (!res.headersSent) {
                res.writeHead(502, OWN_HEADERS);
                res.end(JSON.stringify({ error: { message: 'The model server is not answering (it may be restarting) — try again in a few seconds.', type: 'api_error', code: 'lol_upstream_down' } }));
            } else {
                res.destroy();
            }
        });
        req.on('error', () => { up.destroy(); });
        res.on('close', () => {
            releaseOnce();
            // Abandoned mid-stream → cancel upstream so llama-server/Ollama stop
            // generating for a reader who left. After a clean finish this is a no-op
            // guard (writableEnded), not a keep-alive socket kill.
            if (!res.writableEnded) {
                // The person left before the reply ended (Stop, a closed window), not a
                // model server that failed.
                if (gated && !upFailed) stats.cancelled(!firstByte);
                up.destroy();
            }
        });
        if (body) up.end(body, sent); else req.pipe(up);
    };
    // No request ends the farm (review 2026-12-21 H1: the panel's server fell to one ping). No request is known to make
    // this door throw; it is the one every chat comes through, so what throws here costs that caller a 500, never the
    // farm. What a response's own events throw later is outside this: each of them catches its own.
    const server = http.createServer((req, res) => {
        try { handle(req, res); } catch (e) {
            console.warn(`[gate] a request failed inside the farm: ${String((e && e.message) || e).slice(0, 200)}`);
            try {
                if (res.headersSent) res.destroy();
                else { res.writeHead(500, OWN_HEADERS); res.end(JSON.stringify({ error: { message: 'The farm could not handle this request.', type: 'api_error', code: 'lol_internal' } })); }
            } catch { /* the socket is gone */ }
        }
    });
    return new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => {
            server.removeListener('error', reject);
            resolve(server);
        });
    });
}

module.exports = { createSeats, createGateStats, createReplyMeter, startSeatGate, isGated, refusal, normIp, nameModels, remoteMedia, bodyRefusal, withSampling, formToWords, MAX_BODY, MAX_BUFFERED, MAX_PER_ADDRESS, READ_IDLE_MS };
