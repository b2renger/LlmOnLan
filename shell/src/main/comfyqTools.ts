// ComfyQ in Open WebUI, by a tool call (COMFYQ_PLAN step 4; the owner, 2026-12-22: "I do not want to generate in lol
// vibe, but in OWUI with a tool call"). A second MCP server on the Computer's listener (mcp.ts, path /comfyq), its own
// entry in Open WebUI's public TOOL_SERVER_CONNECTIONS ("ComfyQ"): a person switches it on in a chat's tools, as any tool;
// nothing switches it on for them.
//
//   - Answered HERE, in main, through the ACTIVE farm's relay (farm/src/selfServer.js /lol/comfyq…, which keeps nothing):
//     the live list, one model's guide, generate (books under ComfyQ's one name for us, `LlmOnLan`, with no priority, and
//     says the place in the queue at once), result, cancel. The farm answers a job's state, cancel and results only to the
//     address that booked it: this process, on this computer.
//   - Open WebUI 0.14.0, read in its code: a tool call waits 300 s at most (AIOHTTP_CLIENT_TIMEOUT), so `get_result` waits
//     4 minutes and says to call it again; an MCP tool gets only the arguments the model writes, never the chat's
//     attached files, so a model that needs a picture is refused here and the person pointed to Open WebUI's own Image
//     switch, which sends the picture itself (comfyqImages.ts; fetching the file back from Open WebUI would be a new
//     call into it: owner, 2026-11-05); a tool's `image` and `audio` results become files of
//     the message, which Open WebUI keeps in its own data folder and shows. A video is not one of those: it is kept in
//     this computer's data folder and served from this listener under a signed link (loopback only).
//   - What a ComfyQ machine says is another machine's words (titles, guides): passed as data, cut; a link only https.

import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import type { McpTool } from './mcp';

export const COMFYQ_PATH = '/comfyq';
export const FILES_PREFIX = `${COMFYQ_PATH}/files/`;
type Content = { type: 'image' | 'audio'; data: string; mimeType: string };
export type Out = { text: string; isError?: boolean; content?: Content[] };
export interface ComfyqDeps {
    /** The active farm's own server (its /lol/self address) and password, or null when there is none. */
    farm: () => { self: string; key: string | null } | null;
    /** Where a video result is kept: a folder in the data folder. */
    resultsDir: () => string;
    /** Signs a kept file's link (the listener's per-install token). */
    secret: string;
    /** This listener's base address, for a video's link. */
    base: string;
    fetch?: typeof fetch;
    sleep?: (ms: number) => Promise<void>;
    now?: () => number;
    random?: () => number;
}

/** How long one get_result call waits: under Open WebUI's 300 s for a tool call. */
const WAIT_MS = 240_000;
const POLL_MS = 3000;
/** Failed answers about a job, in a row, for this long: then it is said lost, as in comfyqImages.ts (FAIL_MS there). */
const LOST_MS = 60_000;
const IMAGE_MAX = 20 * 1048576;
const MEDIA_MAX = 300 * 1048576;
const FILE_TYPES = new Set(['image', 'video', 'audio', 'mask', 'model3d']);
const KIND = { t2i: 'makes a picture', 'image-edit': 'edits a picture', i2i: 'improves a picture', i2v: 'makes a video', 'video-edit': 'edits a video', 'motion-graphics': 'makes motion graphics', preprocessor: 'video tools', audio: 'makes a sound', '3d': 'makes 3D', description: 'describes' } as Record<string, string>;

/** How a picture of the chat is changed, said to the model (OWUI_IMAGE_EDIT_PLAN). Open WebUI's Image switch shows itself to
 *  the model in one way: `generate_image` is among its tools (0.14.3 utils/tools.py), with nothing that says ComfyQ answers it
 *  (comfyqImages.ts). So the tool is named, and who makes the picture is said here: Open WebUI gives the model only the new
 *  picture's address, never a word of ours (its routers/images.py upload_image). "Only its answer tells": asked to look
 *  whether it has the tool, Qwen4 said no while it had it (4 chats in 20, 2026-12-30); a call to a tool that is not there gets
 *  'Error: Tool "generate_image" not found.' (utils/middleware.py execute_tool_call). */
export const WITH_IMAGE = 'made by calling your own tool generate_image, which books it in ComfyQ';
export const IMAGE_SWITCH = 'To change a picture of this chat (one the person attached, or one made here), once they have said what to change, call your own tool generate_image: prompt is that change in words, image_urls the picture\'s url as <attached_files> gives it, or for one ComfyQ made here the whole link that shows it, http:// included. Call it without first looking whether you have it, and never say you lack it before you called it in this answer: only its answer tells. That is a ComfyQ job like the others, which LlmOnLan books on an open picture-editing card, and the new picture shows in the chat by itself: asked what made it, say ComfyQ, with the picture-editing card and the machine you see in the list (one of them if it shows several; no job number comes back). If it answers that the tool is not found, Image is off in this chat: ask the person, once, to switch on Image with the + button beside the message box and to write to you again (a picture already attached stays, it is not attached again); at their next message call it again, whatever was said before. generate_image gives a picture: never 3D, a video or a sound.';

export const INSTRUCTIONS = `ComfyQ makes pictures, videos and sounds on machines of this network, in one queue shared with everyone (a job from here has no priority). When the person asks to generate: call list_models and show them the models (title, what it makes, which machine, about how long). When they choose one, call model_guide and tell them in a few lines what it does, how to write its prompt (its guide) and what it needs. Write the prompt following that guide, then call generate and tell them its place in the queue. Then call get_result; call it again while the job waits or runs. For a picture or a video, put the line get_result gives in your answer, as it is: that line shows it to the person; a sound appears in the chat by itself. ${IMAGE_SWITCH} What is open now comes from list_models only: the LlmOnLan Computer\'s comfyq_models is ComfyQ\'s whole catalog, for prompts written by hand.`;

/** Why nothing can be made, with what to do next: said by both routes to ComfyQ and by the images listener. */
export const PLUGIN_OFF = 'This farm does not list ComfyQ\'s machines (its ComfyQ plugin is off), so nothing can be made with ComfyQ from here. Whoever runs the farm switches that plugin on in the farm\'s panel; then the person asks again.';
export const NOT_CONNECTED = 'No farm is connected, so ComfyQ cannot be reached: the person connects to a farm, then asks again.';

export const COMFYQ_TOOLS: McpTool[] = [
    { name: 'list_models', description: 'The ComfyQ models open for bookings on this network now: for each, its machine and model ids, its title, what it makes, how long it takes and whether its machine is busy.', inputSchema: { type: 'object', properties: {} } },
    { name: 'model_guide', description: 'One model\'s guide, before generating with it: what it does, how to write its prompt (ComfyQ\'s own guides), what it needs, and its settings with their defaults. machine and model come from list_models.', inputSchema: { type: 'object', properties: { machine: { type: 'string', description: 'The machine as list_models gives it: its key, e.g. "10.10.17.47:3000" (its name also works).' }, model: { type: 'string' } }, required: ['machine', 'model'] } },
    { name: 'generate', description: 'Book a real job on a ComfyQ machine with this prompt, when the person asks for it. settings is optional: {key: value} for the settings model_guide lists (a choice from its options, or a number); the others keep their defaults. Answers at once with the job id and its place in the queue; then call get_result.', inputSchema: { type: 'object', properties: { machine: { type: 'string', description: 'The machine as list_models gives it: its key, e.g. "10.10.17.47:3000" (its name also works).' }, model: { type: 'string' }, prompt: { type: 'string' }, settings: { type: 'object' } }, required: ['machine', 'model', 'prompt'] } },
    { name: 'get_result', description: 'Wait for a job booked with generate (up to 4 minutes a call) and give its result: a picture or a video comes as a line to put in your answer, as it is (a picture is also shown to you); a sound appears in the chat. If the job still waits or runs, says so: call it again.', inputSchema: { type: 'object', properties: { machine: { type: 'string', description: 'The machine as list_models gives it: its key, e.g. "10.10.17.47:3000" (its name also works).' }, job: { type: 'string' } }, required: ['machine', 'job'] } },
    { name: 'cancel_job', description: 'Take a job booked with generate out of the queue, or stop it, when the person asks.', inputSchema: { type: 'object', properties: { machine: { type: 'string', description: 'The machine as list_models gives it: its key, e.g. "10.10.17.47:3000" (its name also works).' }, job: { type: 'string' } }, required: ['machine', 'job'] } },
];
const NAMES = new Set(COMFYQ_TOOLS.map((t) => t.name));

const cut = (s: unknown, n: number) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n)}…` : t; };
const https = (u: unknown) => (typeof u === 'string' && /^https:\/\/[^\s()<>]+$/.test(u) ? u : null);

/** PURE: an input ComfyQ fills from its default (a choice or a number: shape, size, duration, steps, seed): a setting,
 * sent with its default as ComfyQ's own batch planner does, a seed drawn afresh as there (its isSeedParam). The same
 * rule as LOL Vibe's (renderer/chat/app/comfyq.mjs isSetting); ponytail: two short copies, one per process. */
export const isSetting = (i: any) => !!i && i.default != null && !FILE_TYPES.has(i.type) && i.type !== 'text' && i.type !== 'textarea';
const isSeed = (i: any) => i.type === 'number' && /(^|_)seed(_\d+)*$/i.test(String(i.key || ''));

/** PURE: a machine's page for people, from its address in either form ("10.10.17.47:3000", "http://10.10.17.47:3000").
 *  Not that port: there ComfyQ's server answers programs, and a browser gets "Cannot GET /" (the refusal below sent people
 *  to it until 2026-12-30). ponytail: 5173 is written in ComfyQ's own code (its status says uiPort); the farm passing it on, if
 *  a machine ever has another. */
export const pageOf = (address: unknown): string => { const host = String(address || '').replace(/^https?:\/\//, '').replace(/[:/].*$/, ''); return host ? `http://${host}:5173` : 'the page of its machine'; };

/** What to do with a model that needs a file this tool cannot send: its own page, whatever is switched on in the chat. */
export const onItsPage = (what: string, address: unknown, title: unknown): string => `It needs ${what}, which cannot be given to it from this chat, whatever is switched on. The person makes it on ComfyQ's own page: they open ${pageOf(address)} in a browser, pick "${cut(title, 120)}" and give ${what} there.`;

/** PURE: what a booking sends for a guide, a prompt and the model's settings → {params, error}. `pictures`: the file names
 *  ComfyQ gave the pictures uploaded for this job, in Open WebUI's order (the images endpoint, comfyqImages.ts); null from
 *  the tool, which cannot receive one. They fill the model's picture inputs, the required ones first (LOL Vibe's
 *  planFor order, renderer/chat/app/comfyq.mjs). */
export function paramsFor(g: any, prompt: string, settings: unknown, random: () => number = Math.random, pictures: string[] | null = null): { params: Record<string, unknown>; error: string | null } {
    const inputs: any[] = Array.isArray(g && g.inputs) ? g.inputs : [];
    const need = inputs.filter((i) => i && i.required && !isSetting(i) && i.type !== 'text' && i.type !== 'textarea' && !(pictures && i.type === 'image'));
    if (need.length) {
        const what = [...new Set(need.map((i) => (i.type === 'image' ? 'a picture' : i.type === 'mask' ? 'a mask' : i.type === 'model3d' ? 'a 3D file' : i.type === 'select' ? 'a choice' : i.type === 'number' ? 'a number' : `a ${i.type}`)))].join(', ');
        // Open WebUI's Image switch books an EDITING model only (comfyqImages.ts KINDS): a picture for 3D or a video has no
        // way there (the owner, 2026-12-30: eight messages, sent to the switch for 3D).
        if (g.kind === 'image-edit' && need.every((i) => i.type === 'image')) return { params: {}, error: `Not booked with this tool. ${IMAGE_SWITCH}` };
        return { params: {}, error: onItsPage(what, g.machineKey, g.title || g.model) };
    }
    const imgs = inputs.filter((i) => i && i.type === 'image');
    const ordered = [...imgs.filter((i) => i.required), ...imgs.filter((i) => !i.required)];
    if (pictures) {
        const req = imgs.filter((i) => i.required).length;
        if (pictures.length < req) return { params: {}, error: `This model needs ${req} picture(s); ${pictures.length} came.` };
        if (pictures.length && !imgs.length) return { params: {}, error: 'This model takes no picture.' };
    }
    const texts = inputs.filter((i) => i && (i.type === 'textarea' || i.type === 'text'));
    const p = texts.find((i) => i.required) || texts.find((i) => i.type === 'textarea') || null;
    const text = String(prompt ?? '').trim();
    if (p && p.required && !text) return { params: {}, error: 'This model needs a prompt.' };
    const params: Record<string, unknown> = {};
    for (const i of inputs.filter((x) => x && x.required && isSetting(x))) params[i.key] = isSeed(i) ? Math.floor(random() * 4294967295) : i.default;
    if (settings != null && (typeof settings !== 'object' || Array.isArray(settings))) return { params: {}, error: 'settings is an object: {key: value}.' };
    for (const [k, v] of Object.entries((settings as Record<string, unknown>) || {})) {
        const i = inputs.find((x) => x && x.key === k && isSetting(x));
        if (!i) return { params: {}, error: `No setting "${cut(k, 80)}" on this model: model_guide lists them (${inputs.filter(isSetting).map((x) => x.key).join(', ') || 'none'}).` };
        if (i.type === 'select' && Array.isArray(i.options) && !i.options.includes(v)) return { params: {}, error: `"${cut(i.label || k, 80)}" is one of: ${i.options.map((o: unknown) => JSON.stringify(o)).join(', ')}.` };
        if (i.type === 'number' && !(typeof v === 'number' && Number.isFinite(v))) return { params: {}, error: `"${cut(i.label || k, 80)}" is a number.` };
        params[k] = v;
    }
    if (p) params[p.key] = text.slice(0, 4000);
    if (pictures) ordered.slice(0, pictures.length).forEach((i, k) => { params[i.key] = pictures[k]; });
    return { params, error: null };
}

/** PURE: a job's state (the farm's /lol/comfyq/job answer) as a sentence. */
export function stateLine(s: any, now: number): string {
    if (!s || (s.error && !s.status)) return `The farm lost track of the job (${cut(s && s.error, 160) || 'no answer'}).`;
    if (s.status === 'scheduled') {
        const at = Number.isFinite(s.startsAt) && s.startsAt > now ? new Date(s.startsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;
        return s.ahead > 0 ? `Waiting in ComfyQ's queue: ${s.ahead} job(s) ahead${at ? `, starts about ${at}` : ''}.` : 'Waiting in ComfyQ\'s queue: next in line.';
    }
    if (s.status === 'processing') return `Running${s.progress && s.progress.total ? ` (${Math.round((100 * s.progress.done) / s.progress.total)} %)` : ''}.`;
    if (s.status === 'failed') return `It failed: ${cut(s.error, 200) || 'no reason given'}.`;
    if (s.status === 'cancelled') return 'It was cancelled.';
    if (s.status === 'completed') return 'Done.';
    return `Unknown state (${cut(s.status, 40)}).`;
}

/** PURE: a kept file's signature, and whether a link's path is one this listener serves. */
export const signOf = (secret: string, rel: string) => crypto.createHmac('sha256', secret).update(`comfyq-file\n${rel}`).digest('hex').slice(0, 32);
export const relOk = (rel: string) => /^\d{4}-\d{2}-\d{2}\/[A-Za-z0-9][A-Za-z0-9._-]{0,119}$/.test(rel) && !rel.includes('..');
const MIME: Record<string, string> = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mkv: 'video/x-matroska', gif: 'image/gif', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', wav: 'audio/wav', mp3: 'audio/mpeg', flac: 'audio/flac', ogg: 'audio/ogg', glb: 'model/gltf-binary' };
export const mimeOf = (name: string) => MIME[(name.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';

/** The listener's side of a video link: the kept file for a signed path, or null. */
export function fileFor(deps: Pick<ComfyqDeps, 'resultsDir' | 'secret'>, rel: string, sig: string): { file: string; mime: string } | null {
    if (!relOk(rel) || typeof sig !== 'string' || sig.length !== 32) return null;
    const want = Buffer.from(signOf(deps.secret, rel)); const got = Buffer.from(sig);
    if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
    const file = path.join(deps.resultsDir(), ...rel.split('/'));
    try { if (!fs.statSync(file).isFile()) return null; } catch { return null; }
    return { file, mime: mimeOf(rel) };
}

/** PURE: the machine key the farm's relay takes ("10.10.17.47:3000") for what a model wrote as `machine`: the key
 *  itself, or an open machine's name, case and spaces ignored, when only one machine has it; null when none does.
 *  Qwen4 wrote the name list_models shows beside the key (night n° 44: every model_guide and generate refused, and it told
 *  the person the machine had gone offline). */
export function machineKey(machines: unknown, given: string): string | null {
    const list: any[] = Array.isArray(machines) ? machines : [];
    const g = String(given ?? '').trim();
    if (list.some((m) => m && m.key === g)) return g;
    const norm = (v: unknown) => String(v ?? '').trim().toLowerCase();
    const named = list.filter((m) => m && typeof m.key === 'string' && norm(m.name) && norm(m.name) === norm(g));
    return named.length === 1 ? named[0].key : null;
}

/** PURE: the model id for what a model wrote as `model`, among one machine's open models: the id itself, or the only id
 *  holding the written letters in order (4 at least; case and signs ignored); null otherwise. Qwen4 wrote
 *  `video_fast` and `video_fasth3_i2v` for `video_fastvideo_fasth3_i2v` (night n° 44), then told the person the machine
 *  refused jobs. ComfyQ's ids are not ours to change; a letter the id lacks matches nothing. */
export function modelId(models: unknown, given: string): string | null {
    const list: any[] = (Array.isArray(models) ? models : []).filter((m) => m && typeof m.id === 'string');
    const g = String(given ?? '').trim();
    if (list.some((m) => m.id === g)) return g;
    const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
    const n = norm(g);
    if (n.length < 4) return null;
    const inOrder = (id: string) => { let i = 0; for (const ch of id) if (ch === n[i]) i++; return i === n.length; };
    const hits = list.filter((m) => inOrder(norm(m.id)));
    return hits.length === 1 ? hits[0].id : null;
}

export function makeComfyq(deps: ComfyqDeps) {
    const f = deps.fetch || fetch;
    const sleep = deps.sleep || ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
    const now = deps.now || Date.now;
    const auth = (key: string | null): Record<string, string> => (key ? { authorization: `Bearer ${key}` } : {});
    async function json(url: string, key: string | null, body?: object): Promise<{ status: number; json: any; error?: string }> {
        try {
            const r = await f(url, { method: body ? 'POST' : 'GET', headers: { ...auth(key), ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(60_000) });
            let j: any = null; try { j = await r.json(); } catch { /* not JSON */ }
            return { status: r.status, json: j };
        } catch (e) { return { status: 0, json: null, error: cut((e as Error)?.message || e, 160) }; }
    }
    const farmOr = () => deps.farm();
    const NO_FARM: Out = { text: NOT_CONNECTED, isError: true };
    const why = (r: { status: number; json: any; error?: string }) => cut((r.json && r.json.error) || r.error || `HTTP ${r.status}`, 200);
    const q = (o: Record<string, string>) => new URLSearchParams(o).toString();
    // A machine and a model as the model wrote them (Qwen4 writes a machine's name, and shortens an id): a key with no
    // model passes as it is (the relay checks it); otherwise both are looked up in the open list.
    async function resolve(farm: { self: string; key: string | null }, a: Record<string, unknown>): Promise<{ machine?: string; model?: string; err: string | null }> {
        const given = String(a.machine ?? '').trim();
        const wantModel = 'model' in a;
        const keyShaped = /^[^\s:]+:\d{1,5}$/.test(given);
        if (keyShaped && !wantModel) return { machine: given, err: null };
        const r = await json(`${farm.self}/lol/comfyq`, null);
        const machines: any[] | null = r.status === 200 && r.json && Array.isArray(r.json.machines) ? r.json.machines : null;
        if (!machines) return keyShaped ? { machine: given, model: String(a.model ?? ''), err: null } : { err: `The farm did not answer about ComfyQ (${why(r)}).` };
        const key = machineKey(machines, given);
        if (!key) return { err: `No ComfyQ machine "${cut(given, 60)}" is open for bookings now: give machine as list_models writes it${machines[0] && typeof machines[0].key === 'string' ? `, e.g. "${cut(machines[0].key, 60)}"` : ''} (list_models gives what is open now).` };
        if (!wantModel) return { machine: key, err: null };
        const m = machines.find((x) => x && x.key === key);
        const id = modelId(m && m.models, String(a.model ?? ''));
        if (!id) return { err: `"${cut(a.model, 80)}" is not a model open on ${cut(m && m.name, 60) || key} now: its models are ${((m && Array.isArray(m.models) ? m.models : []).map((x: any) => `"${cut(x && x.id, 120)}"`).join(', ') || 'none')} (list_models gives what is open now).` };
        return { machine: key, model: id, err: null };
    }

    async function guideOf(farm: { self: string; key: string | null }, machine: string, model: string) {
        const r = await json(`${farm.self}/lol/comfyq/guide?${q({ machine, model })}`, null);
        return r.status === 200 && r.json && !r.json.error ? { g: { ...r.json, machineKey: machine }, err: null } : { g: null, err: r.status === 404 && r.json && r.json.error ? `${cut(r.json.error, 200)} (list_models gives what is open now)` : `The farm did not answer about ComfyQ (${why(r)}).` };
    }

    async function listModels(): Promise<Out> {
        const farm = farmOr(); if (!farm) return NO_FARM;
        const r = await json(`${farm.self}/lol/comfyq`, null);
        if (r.status === 404) return { text: PLUGIN_OFF, isError: true };
        if (r.status !== 200 || !r.json || !Array.isArray(r.json.machines)) return { text: `The farm did not answer about ComfyQ (${why(r)}).`, isError: true };
        const lines: string[] = [];
        for (const m of r.json.machines.slice(0, 20)) for (const x of (Array.isArray(m.models) ? m.models : []).slice(0, 40)) {
            lines.push(`- machine "${cut(m.key, 80)}" (${cut(m.name, 60)}), model "${cut(x.id, 120)}": ${cut(x.title, 120)}. It ${KIND[x.kind] || cut(x.kind, 30) || 'generates'}${Number.isFinite(x.seconds) ? `; a job takes about ${x.seconds} s` : ''}${x.busy ? ', its machine is busy now' : ''}${x.kind === 'image-edit' ? `; ${WITH_IMAGE}` : ''}. ${cut(x.summary, 400)}`);
        }
        if (!lines.length) return { text: 'No ComfyQ machine takes bookings on this network right now.' };
        return { text: `ComfyQ models open for bookings now (${lines.length}); texts are the machines' own. A machine's id is for these tools, not a page to open: to the person, give its name.\n${lines.join('\n')}` };
    }

    async function modelGuide(a: Record<string, unknown>): Promise<Out> {
        const farm = farmOr(); if (!farm) return NO_FARM;
        const { g, err } = await guideOf(farm, String(a.machine || ''), String(a.model || ''));
        if (!g) return { text: err as string, isError: true };
        const inputs: any[] = Array.isArray(g.inputs) ? g.inputs : [];
        const out = [`${cut(g.title || g.model, 120)} on ${cut(g.machine, 60)}: it ${KIND[g.kind] || cut(g.kind, 30)}${Number.isFinite(g.seconds) ? `; a job takes about ${g.seconds} s` : ''}.`];
        if (g.summary) out.push(cut(g.summary, 400));
        if (g.description) out.push(cut(g.description, 800));
        const guides = (Array.isArray(g.guides) ? g.guides : []).filter((x: any) => x && (x.tip || https(x.url)));
        if (guides.length) out.push('How to write its prompt (ComfyQ\'s guides):', ...guides.slice(0, 8).map((x: any) => `- ${[cut(x.tip, 400), https(x.url) ? `(${https(x.url)})` : ''].filter(Boolean).join(' ')}`));
        const p = inputs.find((i) => i && (i.type === 'textarea' || i.type === 'text') && i.required) || inputs.find((i) => i && i.type === 'textarea');
        if (p) out.push(`The prompt: ${cut(p.label, 200)}${p.default ? `. ComfyQ's example: "${cut(p.default, 600)}"` : ''}`);
        const files = inputs.filter((i) => i && FILE_TYPES.has(i.type));
        if (files.length) out.push('Files it takes (this tool cannot send them):', ...files.map((i) => `- ${cut(i.label, 160)}: ${i.type}, ${i.required ? 'required: see the end' : 'optional: it works without'}`));
        const sets = inputs.filter(isSetting);
        if (sets.length) out.push('Settings (generate\'s settings, by key; the others keep these defaults):', ...sets.map((i) => `- ${cut(i.key, 80)}: ${cut(i.label, 160)}; default ${JSON.stringify(i.default)}${Array.isArray(i.options) ? `; one of ${i.options.slice(0, 20).map((o: unknown) => JSON.stringify(o)).join(', ')}` : ''}${isSeed(i) ? ' (drawn afresh for each job unless set)' : ''}`));
        const { error } = paramsFor(g, 'x', null, () => 0);
        out.push(error ? error : `generate books a real job on ${cut(g.machine, 60)}, with machine "${cut(g.machineKey, 80)}" and model "${cut(g.model, 120)}": ComfyQ keeps the prompt with the result and shows its start to this network while it runs.`);
        return { text: out.join('\n') };
    }

    async function generate(a: Record<string, unknown>): Promise<Out> {
        const farm = farmOr(); if (!farm) return NO_FARM;
        const machine = String(a.machine || ''); const model = String(a.model || '');
        const { g, err } = await guideOf(farm, machine, model);
        if (!g) return { text: err as string, isError: true };
        const { params, error } = paramsFor(g, String(a.prompt ?? ''), a.settings, deps.random);
        if (error) return { text: error, isError: true };
        const b = await json(`${farm.self}/lol/comfyq/book`, farm.key, { machine, model, prompt: String(a.prompt ?? '').trim().slice(0, 4000), params });
        if (b.status !== 200 || !b.json || !b.json.ok || typeof b.json.job !== 'string') return { text: `ComfyQ did not take the job: ${why(b)}`, isError: true };
        const s = await json(`${farm.self}/lol/comfyq/job?${q({ machine, job: b.json.job })}`, farm.key);
        return { text: `Booked: ${cut(g.title || model, 120)} on ${cut(g.machine, 60)}, job "${b.json.job}". ${stateLine(s.status === 200 ? s.json : { status: 'scheduled', ahead: 0 }, now())} Call get_result with machine "${machine}" and job "${b.json.job}" to wait for it.` };
    }

    async function getResult(a: Record<string, unknown>): Promise<Out> {
        const farm = farmOr(); if (!farm) return NO_FARM;
        const machine = String(a.machine || ''); const job = String(a.job || '');
        const started = now(); let s: any = null; let lost: number | null = null;
        while (true) {
            const r = await json(`${farm.self}/lol/comfyq/job?${q({ machine, job })}`, farm.key);
            s = r.status === 200 ? r.json : { error: why(r) };
            if (s && s.status) lost = null; else if (lost == null) lost = now();
            // "No such job" is an answer; a machine or a farm that missed one is asked again (both come as a 404).
            if ((lost != null && (/^(No such job|ComfyQ does not know this job)/.test(String(s && s.error)) || now() - lost >= LOST_MS)) || ['completed', 'failed', 'cancelled', 'unknown'].includes(s && s.status) || now() - started >= WAIT_MS) break;
            await sleep(POLL_MS);
        }
        if (!s || s.status !== 'completed') {
            const line = stateLine(s, now());
            return { text: s && ['scheduled', 'processing'].includes(s.status) ? `${line} Call get_result again with the same machine and job.` : line, isError: !s || !s.status || s.status === 'failed' || s.status === 'unknown' };
        }
        const content: Content[] = []; const notes: string[] = [];
        for (const o of (Array.isArray(s.outputs) ? s.outputs : []).slice(0, 4)) {
            const kind = String(o && o.kind || '');
            if (Number.isFinite(o.bytes) && o.bytes > (kind === 'image' ? IMAGE_MAX : MEDIA_MAX)) { notes.push(`A ${kind} of ${Math.round(o.bytes / 1048576)} MB stays on ComfyQ: open it from its own page.`); continue; }
            let res: Response;
            try { res = await f(`${farm.self}/lol/comfyq/output?${q({ machine, job, file: String(o.file) })}`, { headers: auth(farm.key), signal: AbortSignal.timeout(300_000) }); } catch (e) { notes.push(`A ${kind} could not be fetched (${cut((e as Error)?.message || e, 120)}).`); continue; }
            if (res.status !== 200) { notes.push(`A ${kind} could not be fetched (HTTP ${res.status}).`); continue; }
            const bytes = Buffer.from(await res.arrayBuffer());
            const mime = String(res.headers.get('content-type') || o.mime || mimeOf(String(o.file))).split(';')[0];
            if (kind === 'audio') { content.push({ type: 'audio', data: bytes.toString('base64'), mimeType: mime }); continue; }
            const picture = kind === 'image' && bytes.length <= IMAGE_MAX;
            // The model sees a picture as an image item; but Open WebUI files that item under the tool's collapsed call,
            // drawn only when opened (2026-12-23, Flux on AN-RTX4090), so the person sees it through the answer: kept too.
            if (picture) content.push({ type: 'image', data: bytes.toString('base64'), mimeType: mime });
            // Kept in this computer's data folder, linked from this listener (its link signed: it needs no bearer).
            const day = new Date(now()).toISOString().slice(0, 10);
            const name = `${job.replace(/[^A-Za-z0-9]/g, '').slice(0, 12) || 'job'}-${(String(o.file).split('/').pop() || 'result').replace(/[^A-Za-z0-9._-]/g, '_').replace(/^[^A-Za-z0-9]+/, '').slice(0, 100) || 'result'}`;
            const rel = `${day}/${name}`;
            try { fs.mkdirSync(path.join(deps.resultsDir(), day), { recursive: true }); fs.writeFileSync(path.join(deps.resultsDir(), day, name), bytes); } catch (e) { notes.push(`A ${kind} could not be kept (${cut((e as Error)?.message || e, 120)}).`); continue; }
            const link = `${deps.base}${FILES_PREFIX}${rel}?sig=${signOf(deps.secret, rel)}`;
            notes.push(picture
                ? `The person cannot see the picture yet: start your answer with this line, as it is: ![${name}](${link})`
                : `The ${kind === 'video' ? 'video' : kind}: [${name}](${link}) (kept on this computer; it opens in the browser). Put this link in your answer as it is.`);
        }
        const shown = content.length ? `${content.length} result(s) attached for you to see (the person does not see them). ` : '';
        return { text: `Done. ${shown}${notes.join(' ')}`.trim(), content };
    }

    async function cancelJob(a: Record<string, unknown>): Promise<Out> {
        const farm = farmOr(); if (!farm) return NO_FARM;
        const r = await json(`${farm.self}/lol/comfyq/cancel`, farm.key, { machine: String(a.machine || ''), job: String(a.job || '') });
        return r.status === 200 && r.json && r.json.ok ? { text: 'Asked ComfyQ to cancel it.' } : { text: `ComfyQ did not cancel it: ${why(r)}`, isError: true };
    }

    return {
        tools: () => COMFYQ_TOOLS,
        instructions: INSTRUCTIONS,
        call: async (name: string, args: Record<string, unknown>): Promise<Out> => {
            if (!NAMES.has(name)) return { text: `no tool named ${name}`, isError: true };
            const a = args && typeof args === 'object' ? args : {};
            if (name === 'list_models') return listModels();
            const farm = farmOr(); if (!farm) return NO_FARM;
            const k = await resolve(farm, a);
            if (k.err) return { text: k.err, isError: true };
            const b = { ...a, machine: k.machine, ...('model' in a ? { model: k.model } : {}) };
            if (name === 'model_guide') return modelGuide(b);
            if (name === 'generate') {
                // A model id matched loosely is said first (review 2026-12-24 L5: an id quoted from the Computer tool's
                // catalog, closed now, booked the open model holding its letters).
                const out = await generate(b);
                const wrote = String(a.model ?? '').trim();
                return !out.isError && k.model && wrote !== k.model
                    ? { ...out, text: `You wrote model "${cut(wrote, 80)}"; the open model it matches is "${cut(k.model, 120)}", and that is what was booked. ${out.text}` }
                    : out;
            }
            if (name === 'get_result') return getResult(b);
            return cancelJob(b);
        },
        fileFor: (rel: string, sig: string) => fileFor(deps, rel, sig),
    };
}
