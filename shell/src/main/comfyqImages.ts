// Open WebUI's own image making and editing, answered here with ComfyQ (OWUI_IMAGE_EDIT_PLAN, approved by the owner
// 2026-12-23 14:21; the ask, 13:18: "We want the image in the chat to be usable for edits").
//
//   - Open WebUI calls US: its public image env (configBridge.ts imagesEnv) points its "openai" image engine at this
//     listener, only while the active farm offers ComfyQ. With the chat's Image switch on, its own generate_image tool
//     posts here; a picture attached in the chat, or one made here, comes in the request itself (Open WebUI loads it), so
//     nothing is fetched back from Open WebUI.
//   - Read in 0.14.0's and 0.14.3's code (routers/images.py) and run against both (docs/spike/runs/owui_image_edit_spike.js):
//     POST {base}/images/edits, multipart (model, prompt, n, size, response_format, the pictures as `image` or `image[]`);
//     POST {base}/images/generations, JSON (model, prompt, n, size, response_format); the answer's data[].b64_json. A
//     failure answers {error: {message}}.
//   - One request is one ComfyQ job through the ACTIVE farm's relay, as LOL Vibe's Generate books one: the pictures up,
//     a booking under ComfyQ's one name for us (`LlmOnLan`, no priority), the job followed, its pictures handed back. The
//     model: the open one of the right kind ('image-edit', 't2i'), a free machine first, then the quickest.
//   - How long a job may take follows the Open WebUI installed (imagesWaitMs): 0.14.0 waits 300 s at most for the answer
//     (AIOHTTP_CLIENT_TIMEOUT), so there a job not done in 280 s is cancelled and said so; 0.14.3 sets no limit, so there
//     the answer follows ComfyQ's queue (the owner, 2026-12-23 15:20), up to 30 minutes. A job whose request Open WebUI
//     dropped is cancelled too. Only our own job is ever cancelled. ponytail: 30 minutes, a class of 30 edits on one
//     machine at about 70 s each; longer if a class needs it.
//     ponytail: `size` and `n` are left to the model's own settings; mapped to its width and height if people ask.

import { paramsFor, stateLine } from './comfyqTools';

export const IMAGES_PATH = '/images/v1';
export const EDIT_MODEL = 'comfyq-edit';
export const PICTURE_MODEL = 'comfyq-picture';
const WAIT_MS = 280_000;            // under 0.14.0's 300 s
const QUEUE_WAIT_MS = 30 * 60_000;  // 0.14.3 and later: no limit of their own
const POLL_MS = 2000;
// Failed answers about our job, in a row, for this long: it is given up AND cancelled (review 2026-12-24 M1). One failed
// answer is common (the farm asks the ComfyQ machine with a 4 s timeout; a Wi-Fi blip; a farm restart), and the farm
// lets one job wait or run per address: a job left behind uncancelled refused this computer's next for up to an hour.
export const FAIL_MS = 60_000;
// The farm's relay sends two pictures to ComfyQ at a time, farm-wide, and answers the others a 429 at once (selfServer.js):
// a class editing photos together met it as a refused edit (review 2026-12-24 L13). Tried again this many times, a second
// or two apart. ponytail: a fixed number of tries; the relay's own queue if a class needs more.
export const UPLOAD_TRIES = 12;
const MAX_PICTURES = 4;
const PICTURE_MAX = 30 * 1048576;   // the farm's relay takes 30 MB a picture
const KINDS = { edits: 'image-edit', generations: 't2i' } as const;
type Op = keyof typeof KINDS;
export type Answer = { status: number; json: object };

export interface ImagesDeps {
    /** The active farm's own server (its /lol/self address) and password, or null when there is none. */
    farm: () => { self: string; key: string | null } | null;
    fetch?: typeof fetch;
    sleep?: (ms: number) => Promise<void>;
    now?: () => number;
    random?: () => number;
    /** How long a job may wait and run before it is cancelled (imagesWaitMs of the Open WebUI installed). */
    waitMs?: () => number;
}

/** PURE: how long a picture job may take, for the Open WebUI installed: 0.14.3 and later set no limit of their own, so the
 *  answer follows ComfyQ's queue; older ones (0.14.0: 300 s) get 280 s. An unknown version gets the shorter. */
export function imagesWaitMs(owuiVersion: string | null): number {
    const m = /^(\d+)\.(\d+)\.(\d+)/.exec(String(owuiVersion || ''));
    if (!m) return WAIT_MS;
    const [a, b, c] = m.slice(1).map(Number);
    return a > 0 || b > 14 || (b === 14 && c >= 3) ? QUEUE_WAIT_MS : WAIT_MS;
}

const cut = (s: unknown, n: number) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n)}…` : t; };
const fail = (status: number, message: string): Answer => ({ status, json: { error: { message, type: 'comfyq' } } });

/** PURE: the model a request goes to: an open model of this kind, a free machine first, then the quickest, then by name. */
export function pickModel(machines: unknown, kind: string): { machine: string; name: string; model: string; title: string } | null {
    const all: { machine: string; name: string; model: string; title: string; busy: boolean; seconds: number }[] = [];
    for (const m of Array.isArray(machines) ? machines : []) {
        if (!m || typeof m.key !== 'string') continue;
        for (const x of Array.isArray(m.models) ? m.models : []) {
            if (!x || x.kind !== kind || typeof x.id !== 'string') continue;
            all.push({ machine: m.key, name: String(m.name || m.key), model: x.id, title: String(x.title || x.id), busy: !!x.busy, seconds: Number.isFinite(x.seconds) ? x.seconds : Infinity });
        }
    }
    all.sort((a, b) => Number(a.busy) - Number(b.busy) || a.seconds - b.seconds || a.machine.localeCompare(b.machine) || a.model.localeCompare(b.model));
    return all.length ? { machine: all[0].machine, name: all[0].name, model: all[0].model, title: all[0].title } : null;
}

/** PURE: Open WebUI's request → {prompt, pictures} or an error. `form` is the edit's multipart, `body` the generation's JSON. */
export async function readRequest(op: Op, body: Buffer, contentType: string): Promise<{ prompt: string; pictures: { bytes: Buffer; mime: string }[]; error: string | null }> {
    const none = { prompt: '', pictures: [] as { bytes: Buffer; mime: string }[] };
    if (op === 'generations') {
        let j: any; try { j = JSON.parse(body.toString('utf8')); } catch { return { ...none, error: 'not JSON' }; }
        return { prompt: String((j && j.prompt) ?? '').trim(), pictures: [], error: null };
    }
    let fd: FormData;
    try { fd = await new Response(new Uint8Array(body), { headers: { 'content-type': contentType } }).formData(); } catch { return { ...none, error: 'not a multipart form' }; }
    const pictures: { bytes: Buffer; mime: string }[] = [];
    for (const v of [...fd.getAll('image'), ...fd.getAll('image[]')]) {
        if (typeof v === 'string') continue;
        const mime = String(v.type || '').split(';')[0].toLowerCase();
        if (!/^image\/(png|jpeg|webp)$/.test(mime)) return { ...none, error: `a picture of type ${cut(mime, 40) || 'unknown'}: ComfyQ takes PNG, JPEG or WebP` };
        const bytes = Buffer.from(await v.arrayBuffer());
        if (bytes.length > PICTURE_MAX) return { ...none, error: 'a picture of 30 MB at most' };
        pictures.push({ bytes, mime });
    }
    if (!pictures.length) return { ...none, error: 'no picture to change came with the request' };
    if (pictures.length > MAX_PICTURES) return { ...none, error: `${MAX_PICTURES} pictures at most` };
    return { prompt: String(fd.get('prompt') ?? '').trim(), pictures, error: null };
}

export function makeComfyqImages(deps: ImagesDeps) {
    const f = deps.fetch || fetch;
    const sleep = deps.sleep || ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    const now = deps.now || Date.now;
    const auth = (key: string | null): Record<string, string> => (key ? { authorization: `Bearer ${key}` } : {});
    async function call(url: string, key: string | null, init: { body?: object | Buffer; mime?: string } = {}): Promise<{ status: number; json: any; error?: string }> {
        try {
            const raw = Buffer.isBuffer(init.body);
            const r = await f(url, {
                method: init.body ? 'POST' : 'GET',
                headers: { ...auth(key), ...(init.body ? { 'content-type': raw ? String(init.mime) : 'application/json' } : {}) },
                body: init.body ? (raw ? new Uint8Array(init.body as Buffer) : JSON.stringify(init.body)) : undefined,
                signal: AbortSignal.timeout(120_000),
            });
            let j: any = null; try { j = await r.json(); } catch { /* not JSON */ }
            return { status: r.status, json: j };
        } catch (e) { return { status: 0, json: null, error: cut((e as Error)?.message || e, 160) }; }
    }
    const why = (r: { status: number; json: any; error?: string }) => cut((r.json && r.json.error) || r.error || `HTTP ${r.status}`, 200);
    const q = (o: Record<string, string>) => new URLSearchParams(o).toString();

    /** One request from Open WebUI → its answer. `gone()`: Open WebUI dropped the request (its job is then cancelled). */
    async function handle(op: Op, body: Buffer, contentType: string, gone: () => boolean = () => false): Promise<Answer> {
        // The wait is counted from the request's arrival, as Open WebUI counts it (0.14.0: 300 s in all): uploads tried
        // again (UPLOAD_TRIES) come out of the same budget (review 2026-12-24, the advisor).
        const started = now();
        const farm = deps.farm();
        if (!farm) return fail(503, 'No farm is connected, so ComfyQ cannot be reached.');
        const req = await readRequest(op, body, contentType);
        if (req.error) return fail(400, `Open WebUI's request could not be read: ${req.error}.`);
        if (!req.prompt) return fail(400, 'No prompt came with the request.');
        const l = await call(`${farm.self}/lol/comfyq`, null);
        if (l.status === 404) return fail(503, 'This farm\'s ComfyQ is off.');
        if (l.status !== 200 || !l.json || !Array.isArray(l.json.machines)) return fail(502, `The farm did not answer about ComfyQ (${why(l)}).`);
        const pick = pickModel(l.json.machines, KINDS[op]);
        if (!pick) return fail(503, `No ComfyQ machine on this network ${op === 'edits' ? 'edits pictures' : 'makes pictures from text'} right now.`);
        const g = await call(`${farm.self}/lol/comfyq/guide?${q({ machine: pick.machine, model: pick.model })}`, null);
        if (g.status !== 200 || !g.json || g.json.error) return fail(502, `ComfyQ's ${cut(pick.title, 80)} did not give its guide (${why(g)}).`);
        // What the model needs, checked BEFORE a picture leaves this computer (review 2026-12-24 M3): a picture sent for a
        // job then refused stayed on that machine for nothing. Placeholder names stand for the files ComfyQ will give.
        const dry = paramsFor({ ...g.json, machineKey: pick.machine }, req.prompt, null, () => 0, op === 'edits' ? req.pictures.map((_, i) => `picture-${i}`) : null);
        if (dry.error) return fail(400, `${cut(pick.title, 80)} on ${cut(pick.name, 60)}: ${dry.error}`);
        const files: string[] = [];
        for (const p of req.pictures) {
            let up = await call(`${farm.self}/lol/comfyq/upload?${q({ machine: pick.machine })}`, farm.key, { body: p.bytes, mime: p.mime });
            for (let k = 1; up.status === 429 && k < UPLOAD_TRIES && !gone(); k++) {
                await sleep(1000 + Math.floor((deps.random || Math.random)() * 1000));
                up = await call(`${farm.self}/lol/comfyq/upload?${q({ machine: pick.machine })}`, farm.key, { body: p.bytes, mime: p.mime });
            }
            if (up.status !== 200 || !up.json || !up.json.ok || typeof up.json.file !== 'string') return fail(502, `The picture did not reach ComfyQ (${why(up)}).`);
            files.push(up.json.file);
        }
        const { params, error } = paramsFor({ ...g.json, machineKey: pick.machine }, req.prompt, null, deps.random, op === 'edits' ? files : null);
        if (error) return fail(400, `${cut(pick.title, 80)} on ${cut(pick.name, 60)}: ${error}`);
        const b = await call(`${farm.self}/lol/comfyq/book`, farm.key, { body: { machine: pick.machine, model: pick.model, prompt: req.prompt.slice(0, 4000), params } });
        if (b.status !== 200 || !b.json || !b.json.ok || typeof b.json.job !== 'string') return fail(502, `ComfyQ did not take the job: ${why(b)}`);
        const job: string = b.json.job;
        console.log(`[images] ${op}: ComfyQ job ${job} on ${pick.name}, ${pick.model}${req.pictures.length ? `, ${req.pictures.length} picture(s)` : ''}`);   // never the prompt
        // Whether the cancel was taken, said as it is (review 2026-12-24, the advisor: after a farm restart the relay answers
        // "No such job of yours" and the job runs on; a slow machine times out): true only for the relay's {ok: true}.
        const cancel = async () => { const c = await call(`${farm.self}/lol/comfyq/cancel`, farm.key, { body: { machine: pick.machine, job } }); return c.status === 200 && !!(c.json && c.json.ok); };
        const outOf = (ok: boolean) => (ok ? 'so the job was taken out of ComfyQ\'s queue: try again in a few minutes.' : 'and the job could not be taken out of ComfyQ\'s queue: it may still run there; try again later.');
        let s: any = null; let failedSince: number | null = null;
        const waitMs = deps.waitMs ? deps.waitMs() : WAIT_MS;
        while (true) {
            if (gone()) { const ok = await cancel(); return fail(499, ok ? 'Open WebUI stopped waiting: the job was taken out of ComfyQ\'s queue.' : 'Open WebUI stopped waiting; the job could not be taken out of ComfyQ\'s queue: it may still run there.'); }
            const r = await call(`${farm.self}/lol/comfyq/job?${q({ machine: pick.machine, job })}`, farm.key);
            if (r.status === 200 && r.json && r.json.status) {
                failedSince = null; s = r.json;
                if (['completed', 'failed', 'cancelled', 'unknown'].includes(s.status)) break;
            } else {
                if (failedSince == null) failedSince = now();
                if (now() - failedSince >= FAIL_MS) {
                    const ok = await cancel();
                    return fail(502, `${stateLine({ error: why(r) }, now())} It did not answer for ${Math.round(FAIL_MS / 1000)} s, ${outOf(ok)}`);
                }
            }
            if (now() - started >= waitMs) {
                const ok = await cancel();
                return fail(504, `${stateLine(s, now())} ComfyQ did not finish within ${Math.floor(waitMs / 60000)} minutes, ${ok ? 'so the job was taken out of its queue: try again in a few minutes.' : 'and the job could not be taken out of its queue: it may still run there; try again later.'}`);
            }
            await sleep(POLL_MS);
        }
        if (!s || s.status !== 'completed') return fail(502, `${cut(pick.title, 80)} on ${cut(pick.name, 60)}: ${stateLine(s, now())}`);
        const data: { b64_json: string }[] = [];
        for (const o of (Array.isArray(s.outputs) ? s.outputs : []).filter((x: any) => x && x.kind === 'image').slice(0, MAX_PICTURES)) {
            try {
                const res = await f(`${farm.self}/lol/comfyq/output?${q({ machine: pick.machine, job, file: String(o.file) })}`, { headers: auth(farm.key), signal: AbortSignal.timeout(120_000) });
                if (res.status === 200) data.push({ b64_json: Buffer.from(await res.arrayBuffer()).toString('base64') });
            } catch { /* the next one */ }
        }
        if (!data.length) return fail(502, `${cut(pick.title, 80)} on ${cut(pick.name, 60)} finished without a picture that could be fetched.`);
        return { status: 200, json: { created: Math.floor(now() / 1000), data } };
    }

    /** GET {base}/models: the two names Open WebUI's env gives (it reads this only for a connection with none). */
    const models = (): Answer => ({ status: 200, json: { object: 'list', data: [{ id: EDIT_MODEL, object: 'model', owned_by: 'comfyq' }, { id: PICTURE_MODEL, object: 'model', owned_by: 'comfyq' }] } });

    return { handle, models };
}
