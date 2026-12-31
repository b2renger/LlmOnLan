// Open WebUI's ComfyQ tool, answered by ComfyQ's OWN MCP server (COMFYQ_HANDOVER_PLAN, the owner's yes of 2026-12-29;
// ComfyQ's contract: its docs/mcp.md). Open WebUI still talks to this computer's listener (mcp.ts, /comfyq, the same
// entry and tool id), and main hands each call straight to a ComfyQ machine of the network, not through the farm.
//
// Why a hand-over here and not that machine's address in Open WebUI's setting, as the plan first said:
//   - THE NAME. ComfyQ asks the model for "the person's name", shown on its queue and to the whole network. The owner's
//     answer is LlmOnLan for every booking: only something between the model and ComfyQ can hold to that (BOOKED_AS).
//   - THE PICTURE. Open WebUI draws a tool's picture only inside the collapsed call, while ComfyQ tells the model it
//     "shows in the chat": it is kept here and given as a line for the answer (the owner, 2026-12-23: "fix the picture now").
//   - THE FILE (COMFYQ_FROM_CHAT_PLAN, the owner's yes of 2026-12-30). A model has no bytes to send: for a card that works from
//     a file, comfyq_give_file, a tool of ours beside ComfyQ's, asks the person for it in the system's file window, and it goes
//     from here to the card's own machine. Nothing goes without a pick, and never under the file's own name.
//   - Open WebUI reads its tool servers at start: another machine's address there would restart it (10-30 s).
//
// Which machine: the one that answered last while it answers, else the first of the farm's list that does. One is
// enough: it lists the others and passes a job on. What a machine says is another machine's words: data for the model.
import * as fs from 'fs';
import * as path from 'path';
import type { McpTool } from './mcp';
import type { AskFile } from './fileWindow';
import type { Box, Fitted } from './pictureFit';
import { FILES_PREFIX, IMAGE_SWITCH, NOT_CONNECTED, PLUGIN_OFF, WITH_IMAGE, mimeOf, pageOf, signOf, type ComfyqDeps, type Out } from './comfyqTools';

export const BOOKED_AS = 'LlmOnLan';
const LOOK_MS = 2500;
const FRESH_MS = 60_000;     // a machine's words and tools are asked again after this
const NONE_MS = 30_000;      // and "none answers" is looked at again after this: a message asks three times, a machine that is off takes LOOK_MS each
const CALL_MS = 120_000;     // ComfyQ holds a call 55 s at most; its answer may carry 16 MB of picture
const ADDRESS = /^[\w.-]+:\d{1,5}$/;
/** For a program that has the file: here a model writes the arguments, and a model has no bytes to send. GIVE stands in for it. */
const HIDDEN = new Set(['comfyq_upload']);
const GIVE = 'comfyq_give_file';
const FILE_MAX = 150 * 1024 * 1024;    // ComfyQ's own limit for an upload
const PICTURE_MAX = 30 * 1024 * 1024;  // and for a picture
/** What the file window proposes for a file ComfyQ's guide calls so (its local.js TYPE_WORDS, its uploads.js). */
const OPENS: [RegExp, string[]][] = [[/^picture/, ['png', 'jpg', 'jpeg', 'webp', 'bmp', 'gif']], [/^video/, ['mp4', 'mov', 'webm', 'mkv', 'avi']], [/^sound/, ['wav', 'mp3', 'flac', 'ogg', 'aac', 'm4a']], [/^3D model/, ['glb', 'gltf', 'obj', 'ply', 'fbx']]];
const opensFor = (type: unknown): string[] => (OPENS.find(([re]) => re.test(String(type))) || [null, []])[1] as string[];

export interface OwnDeps extends Pick<ComfyqDeps, 'farm' | 'resultsDir' | 'secret' | 'base' | 'fetch' | 'now'> {
    /** The machine that answered last ("10.10.17.47:3000"), kept across starts. */
    kept: () => string | null;
    keep: (address: string) => void;
    /** The system's file window (fileWindow.ts). */
    askFile: AskFile<Out>;
    /** A picture made to fit a card's box (pictureFit.ts); null when it cannot be read here. */
    fit: (bytes: Buffer, ext: string, box: Box) => Promise<Fitted | null>;
}
/** ComfyQ for a program of ours, not for a model (a film's shot, comfyqShots.ts): the same machine, the same name on every booking. Each throws what a person can read. */
export interface Direct {
    tool: (name: string, args: Record<string, unknown>) => Promise<any>;
    /** Where a card, or a job, is. */
    machineOf: (card: string) => Promise<{ address: string; name: string } | null>;
    /** A file for that machine → the reference a booking takes. */
    send: (address: string, bytes: Buffer, ext: string) => Promise<string>;
    /** A result, from the machine that made it only. */
    get: (link: string, address: string) => Promise<Buffer>;
    fit: OwnDeps['fit'];
}
export interface Face { tools: McpTool[]; instructions: string; call: (name: string, args: Record<string, unknown>, gone?: AbortSignal) => Promise<Out> }

/** PURE: ComfyQ's instructions to the model, made true here: no name to ask, no file to send, the picture's line. */
export function wordsFor(own: string): string {
    return `${String(own || '').slice(0, 4000)
        .replace('ask the person for their name (it is shown on the queue) and for what the guide lists', 'ask the person for what the guide lists')
        .replace(/Files the person attaches[^.]*\.\s*/, '')} In LlmOnLan: never ask the person for a name, every job is booked as ${BOOKED_AS}. Book a job only when the person asks for one: it is a real job in a queue shared with everyone. One request is one job: what you wrote for it, read it again before you book. "typical" is the time of one job, after those ahead of it. For a card that works from a file (3D from a picture, a video from a picture, a sound changed): ${GIVE} first, which asks the person for the file in a window of LlmOnLan. When a job is done, do what its "next" says. ${IMAGE_SWITCH}`;
}

/** PURE: ComfyQ's tools as the model sees them: no upload, and no name to fill where it asks for one. */
export function toolsFor(own: unknown): { tools: McpTool[]; named: Set<string> } {
    const named = new Set<string>();
    const tools = (Array.isArray(own) ? own : []).filter((t) => t && typeof t.name === 'string' && !HIDDEN.has(t.name)).slice(0, 32).map((t) => {
        const schema = t.inputSchema && typeof t.inputSchema === 'object' ? t.inputSchema : { type: 'object', properties: {} };
        const { name, ...properties } = schema.properties || {};
        if (name) named.add(t.name);
        // comfyq_upload's reference comes from our own tool here.
        if (properties.files && typeof properties.files.description === 'string') properties.files = { ...properties.files, description: properties.files.description.replace('from comfyq_upload', `from ${GIVE}`) };
        return { name: t.name, description: String(t.description || '').replace(', under the person\'s name,', ''),
            inputSchema: { ...schema, properties, ...(Array.isArray(schema.required) ? { required: schema.required.filter((k: unknown) => k !== 'name') } : {}) } };
    });
    if (tools.length) tools.push(GIVE_TOOL);
    return { tools, named };
}
const GIVE_TOOL: McpTool = { name: GIVE, description: 'For a card that works from a file of the person\'s (a picture, a video, a sound, a 3D model): opens a window of LlmOnLan where they pick it, sends it to that card\'s machine, and answers with the reference that comfyq_generate takes in "files". Call it at once when the card is chosen: never ask for an address, a path or an attachment, and a file attached to the chat cannot be reached any other way.',
    inputSchema: { type: 'object', properties: { card: { type: 'string', description: 'the card, as comfyq_list_cards gives it' }, input: { type: 'string', description: 'the input\'s key, as the card\'s guide gives it; not needed when the card takes one file' } }, required: ['card'] } };

/** PURE: ComfyQ's list, with how each card that needs a file is made from this chat: `how`, for the model to say as it
 *  shows the card. Its `give` is what the card needs, in order: "a picture (Source image), then a prompt" (its local.js
 *  needsInWords). A card without `how` is booked with comfyq_generate. */
export function cardsFor(list: any): any {
    const at = new Map<unknown, unknown>();
    // A machine's `address` is for programs; Qwen4 told a person to open it (a 404). They get the page's.
    for (const m of Array.isArray(list.machines) ? list.machines : []) if (m && m.address) { at.set(m.name, m.address); m.page = pageOf(m.address); delete m.address; }
    let any = false;
    for (const c of Array.isArray(list.cards) ? list.cards : []) {
        const files = String((c && c.give) || '').split(', then ').filter((x) => /^a (picture|video|sound|3D model)\b/.test(x));
        if (!files.length) continue;
        any = true;
        c.how = c.kind === EDIT && files.length === 1 ? WITH_IMAGE : `${GIVE} with this card${files.length > 1 ? ', once for each file' : ''} (the person picks the file in a window), then comfyq_generate`;
    }
    if (any && typeof list.next === 'string') list.next = `${list.next} A card with "how" is made as its "how" says.`;
    return list;
}
const EDIT = 'picture edit';   // ComfyQ's word for its image-edit cards (its local.js KIND_WORDS)

/** PURE: how a card is made from this chat when it needs a file of the person's, from its guide; null when it needs none. */
export function howFor(guide: any): string | null {
    const files = filesOf(guide).filter((i) => i.required);
    if (!files.length) return null;
    if (guide.kind === EDIT && files.length === 1) return `Not with comfyq_generate. ${IMAGE_SWITCH}`;
    return `First ${files.map((i) => `${GIVE} {card, input: "${i.key}"} for ${aOf(i)} (${i.label})`).join(', then ')}: the person picks it in a window. Then comfyq_generate, with each reference it gave in files {input key: reference}. A result of an earlier ComfyQ job on the same machine needs no window: files {input key: "job:<job>#<n>"}.`;
}
export interface FileInput { key: string; label: string; type: string; required?: boolean; fitInside?: string }
export const filesOf = (guide: any): FileInput[] => (Array.isArray(guide && guide.inputs) ? guide.inputs : []).filter((i: any) => i && i.file && i.key).map((i: any) => ({ ...i, key: String(i.key), label: String(i.label || i.key).slice(0, 80), type: String(i.type || 'file') }));
const aOf = (i: FileInput): string => `a ${i.type.split(' (')[0].slice(0, 60)}`;
/** "1920×1080 (either way round)" → its two sides. */
export const boxOf = (i: FileInput): Box => { const m = /(\d+)\D+(\d+)/.exec(String(i.fitInside || '')) || ['', '1920', '1080']; return { long: Math.max(+m[1], +m[2]), short: Math.min(+m[1], +m[2]) }; };

/** PURE: a result's own name, where one job made several ("…~2-drums_00001_.flac", ComfyQ since 2026-12-30): "2-drums". */
export const partOf = (file: unknown): string => (/~([\w.-]{1,40}?)_\d+_?\.\w+$/.exec(String(file || '')) || ['', ''])[1];

/** ComfyQ said no: nothing was booked, or taken. `code`: for a program of ours that says it in its own words. */
export class Refused extends Error { constructor(message: string, readonly code = 'E_REFUSED') { super(message); } }

export function makeComfyqOwn(deps: OwnDeps) {
    const f = deps.fetch || fetch;
    const now = deps.now || Date.now;

    async function rpc(address: string, method: string, params: object, ms: number): Promise<any> {
        const r = await f(`http://${address}/mcp`, {
            method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(ms),
        });
        const j: any = await r.json().catch(() => null);
        if (j && j.result) return j.result;
        throw new Error(String((j && j.error && j.error.message) || `HTTP ${r.status}`).slice(0, 300));
    }

    /** A machine's words and tools, or null when it does not answer as ComfyQ (off, locked, an older one). */
    async function look(address: string): Promise<{ address: string; instructions: string; tools: McpTool[]; named: Set<string> } | null> {
        try {
            const hello = await rpc(address, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: BOOKED_AS, version: '1' } }, LOOK_MS);
            if (!hello.serverInfo || hello.serverInfo.name !== 'comfyq') return null;
            const own = await rpc(address, 'tools/list', {}, LOOK_MS);
            const t = toolsFor(own.tools);
            return t.tools.length ? { address, instructions: wordsFor(hello.instructions), ...t } : null;
        } catch { return null; }
    }

    /** The farm's open machines; `off` when its operator has ComfyQ switched off, or no farm is there to say. */
    async function listed(): Promise<{ off: string | null; machines: string[] }> {
        const farm = deps.farm();
        if (!farm) return { off: NOT_CONNECTED, machines: [] };
        try {
            const r = await f(`${farm.self}/lol/comfyq`, { signal: AbortSignal.timeout(LOOK_MS * 2) });
            if (r.status === 404) return { off: PLUGIN_OFF, machines: [] };
            const j: any = await r.json();
            return { off: null, machines: (Array.isArray(j && j.machines) ? j.machines : []).map((m: any) => String((m && m.key) || '')).filter((k: string) => ADDRESS.test(k)).slice(0, 16) };
        } catch { return { off: null, machines: [] }; }
    }

    const NO_MACHINE = 'No ComfyQ machine answers on this network now. Tell the person; they can try again later.';
    type Found = NonNullable<Awaited<ReturnType<typeof look>>>;
    let found: { at: number; m: Found } | null = null;
    let none: { at: number; why: string } | null = null;
    let looking: Promise<Found | string> | null = null;
    async function find(): Promise<Found | string> {
        const { off, machines } = await listed();
        if (off) return off;
        const last = deps.kept();
        // The last one first, unless the farm lists others and not it any more (a list still empty: the farm has just started).
        const again = last && ADDRESS.test(last) && (machines.includes(last) || !machines.length);
        const m = (again ? await look(last) : null)
            || (await Promise.all(machines.filter((a) => a !== last).map(look))).find(Boolean) || null;
        if (!m) return NO_MACHINE;
        if (m.address !== last) deps.keep(m.address);
        return m;
    }

    /** A result kept in the data folder, and its link on this computer: the kept file's name and its link are ours. */
    function kept(name: string, bytes: Buffer): string | null {
        const day = new Date(now()).toISOString().slice(0, 10); const rel = `${day}/${name}`;
        try {
            fs.mkdirSync(path.join(deps.resultsDir(), day), { recursive: true });
            fs.writeFileSync(path.join(deps.resultsDir(), day, name), bytes);
        } catch { return null; }
        return `${deps.base}${FILES_PREFIX}${rel}?sig=${signOf(deps.secret, rel)}`;
    }
    const named = (job: string, n: number | string, ext: string) => `${job.replace(/[^A-Za-z0-9]/g, '').slice(0, 12) || 'job'}-${n}.${ext}`;
    /** A done job's pictures, with a line that shows each in the answer. */
    function keepPictures(items: any[], job: string): string[] {
        const lines: string[] = [];
        for (const it of items.filter((x) => x && x.type === 'image' && typeof x.data === 'string').slice(0, 8)) {
            const name = named(job, lines.length + 1, ({ 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' } as Record<string, string>)[it.mimeType] || 'png');
            const link = kept(name, Buffer.from(it.data, 'base64'));
            if (link) lines.push(`![${name}](${link})`);
        }
        return lines;
    }
    /** Its sounds and videos, with the line Open WebUI plays each from (its page draws <audio> and <video> written on lines of
     *  their own). Fetched from the machine that made them; one that cannot be keeps ComfyQ's own link. */
    async function keepMedia(m: Found, state: any): Promise<{ lines: string[]; done: Set<unknown> }> {
        const lines: string[] = []; const done = new Set<unknown>();
        const media = state.results.filter((r: any) => r && r.link && (r.kind === 'audio' || r.kind === 'video')).slice(0, 8);
        const from = media.length ? ((await machineOf(m, state.job)) || m).address : '';
        for (const r of media) {
            const ext = (/\.([a-z0-9]{2,4})$/i.exec(String(r.file || '')) || ['', ''])[1].toLowerCase();
            if (!mimeOf(`x.${ext}`).startsWith(`${r.kind}/`)) continue;
            try {
                if (new URL(r.link).host !== from) continue;     // only the machine that made it
                const res = await f(r.link, { signal: AbortSignal.timeout(CALL_MS) });
                if (!res.ok || Number(res.headers.get('content-length')) > FILE_MAX) { void res.body?.cancel(); continue; }
                const part = partOf(r.file);
                const link = kept(named(String(state.job || ''), part || `${r.kind}${r.n || lines.length + 1}`, ext), Buffer.from(await res.arrayBuffer()));
                if (link) { lines.push(`${part ? `${part}\n\n` : ''}<${r.kind}>\n${link}\n</${r.kind}>`); done.add(r); }
            } catch { /* its link stays */ }
        }
        return { lines, done };
    }

    /** A card's machine, or a job's ("<card>@<machine>"), or null: only its list says where it is. */
    async function machineOf(m: Found, card: unknown): Promise<{ address: string; name: string } | null> {
        const id = String(card || '').split('@')[1];
        try {
            const r = await rpc(m.address, 'tools/call', { name: 'comfyq_list_cards', arguments: {} }, LOOK_MS * 2);
            const hit = JSON.parse(r.content[0].text).machines.find((x: any) => x && x.machine === id);
            const address = String((hit && hit.address) || '').replace(/^https?:\/\//, '');
            return ADDRESS.test(address) ? { address, name: String(hit.name || address).slice(0, 60) } : null;
        } catch { return null; }
    }
    const guideOf = async (m: Found, card: unknown): Promise<any> => {
        const r = await rpc(m.address, 'tools/call', { name: 'comfyq_card_guide', arguments: { card: String(card || '') } }, LOOK_MS * 2);
        const words = String((r.content && r.content[0] && r.content[0].text) || '');
        if (r.isError) throw new Error(words || 'no such card');
        return JSON.parse(words);
    };
    /** A refused booking of a card that needs a file: ComfyQ says to upload it. What does it from here. */
    async function instead(m: Found, args: Record<string, unknown>, said: string): Promise<string | null> {
        // A result made on one machine does not feed a card of another: ComfyQ knows no such job there.
        if (/no job \S+ on this machine/i.test(said)) return `That result is on another ComfyQ machine than this card: it is given as a file. Tell the person to save it from your earlier answer (or from its link), then call ${GIVE} with this card, and they pick it in the window.`;
        if (/"(job|upload):/.test(JSON.stringify(args.files || {}))) return null;   // a real reference was given: ComfyQ's own words are right
        try { return howFor(await guideOf(m, args.card)); } catch { return null; }
    }

    async function upload(address: string, bytes: Buffer, ext: string): Promise<string> {
        const form = new FormData(); form.append('file', new Blob([new Uint8Array(bytes)]), `llmonlan.${ext}`);     // never the file's own name
        const r = await f(`http://${address}/upload`, { method: 'POST', body: form, signal: AbortSignal.timeout(CALL_MS) });
        const j: any = await r.json().catch(() => null);
        if (!r.ok || !/^[\w.-]{1,200}$/.test(String((j && j.filename) || ''))) throw new Refused(String((j && j.error) || `HTTP ${r.status}`).slice(0, 300));
        return `upload:${j.filename}`;
    }

    // --- the person's file, for a card -------------------------------------------------------------------------------------
    async function giveFile(m: Found, chat: string, args: Record<string, unknown>, gone?: AbortSignal): Promise<Out> {
        const no = (text: string): Out => ({ text, isError: true });
        let guide: any; try { guide = await guideOf(m, args.card); } catch (e) { return no(String((e as Error)?.message || e).slice(0, 400)); }
        const files = filesOf(guide); const must = files.filter((i) => i.required);
        if (!files.length) return no('This card works from no file: book it with comfyq_generate.');
        const want = String(args.input || '').trim().toLowerCase();
        const input = files.find((i) => i.key.toLowerCase() === want || i.label.toLowerCase() === want) || (files.length === 1 ? files[0] : !want && must.length === 1 ? must[0] : null);
        if (!input) return no(`Which file? This card's inputs: ${files.map((i) => `"${i.key}" (${i.label}, ${aOf(i)}${i.required ? '' : ', optional'})`).join('; ')}.`);
        const at = await machineOf(m, args.card);
        if (!at) return no('The machine that has this card does not say where a file is sent. The person tries again in a minute.');
        const opens = opensFor(input.type);
        const send = async (picked: string[]): Promise<Out> => {
            if (!picked.length) return { text: 'The person closed the window without picking a file: nothing was sent. Say so, and that you can open it again; do not open it unless they ask. A file attached to the chat does not reach ComfyQ: never offer that.' };
            let ext = path.extname(picked[0]).slice(1).toLowerCase(); let bytes: Buffer; let shape = '';
            if (opens.length && !opens.includes(ext)) return no(`The person picked a ".${ext.slice(0, 8)}" file; this needs ${aOf(input)} (${opens.join(', ')}). Nothing was sent.`);
            try { if (fs.statSync(picked[0]).size > FILE_MAX) return no('That file is over 150 MB, more than ComfyQ takes. Nothing was sent.'); bytes = fs.readFileSync(picked[0]); } catch (e) { return no(`That file could not be read (${(e as NodeJS.ErrnoException).code || 'error'}).`); }
            if (input.type.startsWith('picture')) {
                const fitted = await deps.fit(bytes, ext, boxOf(input));
                if (!fitted) return no('That picture could not be read on this computer. The person saves it as PNG or JPEG and picks it again. Nothing was sent.');
                ({ bytes, ext } = fitted); const [w, h] = fitted.size;
                shape = ` The picture is ${w}×${h} pixels, ${w === h ? 'square' : w > h ? 'wider than tall' : 'taller than wide'}: where the card has a width and a height, keep that shape without asking.`;   // Qwen4 asked the person (2026-12-30)
                if (bytes.length > PICTURE_MAX) return no('That picture is over 30 MB, more than ComfyQ takes. The person saves it as JPEG and picks it again. Nothing was sent.');
            }
            try {
                const file = await upload(at.address, bytes, ext);
                const left = must.filter((i) => i !== input).map((i) => i.key);
                return { text: JSON.stringify({ file, next: `The person's file is on ${at.name}.${shape} Book with comfyq_generate, files {"${input.key}": "${file}"}.${left.length ? ` This card also needs: ${left.join(', ')}, unless given already.` : ''} With every file given, write the prompt yourself from what they asked and keep the look of their file, then book: ask only for words that nobody but them knows (the lyrics of their song).` }, null, 1) };
            } catch (e) { if (e instanceof Refused) return no(`ComfyQ (${at.name}) did not take the file: ${e.message}`); return no(`The file did not reach ComfyQ (${at.name}): ${String((e as Error)?.message || e).slice(0, 200)}.`); }
        };
        const out = await deps.askFile(`comfyq ${chat} ${args.card} ${input.key}`, { title: `ComfyQ, "${String(guide.title || '').slice(0, 60)}": pick ${aOf(input)} (${input.label}). It goes to ${at.name}.`, opens }, send, gone);
        if (out === 'elsewhere') return no('The file window is already open for something else: the person answers that one first.');
        return out === 'open' ? { text: `Nothing has come from the file window yet. Tell the person it waits for them, and to write to you once they have picked; then call ${GIVE} again with the same card and input.` } : out;
    }

    async function call(m: Found, chat: string, name: string, args: Record<string, unknown>, gone?: AbortSignal): Promise<Out> {
        if (name === GIVE) return giveFile(m, chat, args, gone);
        // The name is ours whatever the model wrote (the owner's answer: no person's name leaves for the queue).
        const sent = m.named.has(name) ? { ...args, name: BOOKED_AS } : args;
        let res: any;
        try { res = await rpc(m.address, 'tools/call', { name, arguments: sent }, CALL_MS); } catch (e) {
            found = null;   // the next call looks again
            const booking = name === 'comfyq_generate' ? ' The job may have been booked all the same: look at comfyq_list_cards before booking it again.' : '';
            return { text: `ComfyQ (${m.address}) did not answer: ${String((e as Error)?.message || e).slice(0, 200)}.${booking}`, isError: true };
        }
        const items: any[] = Array.isArray(res.content) ? res.content : [];
        let text = items.filter((x) => x && x.type === 'text').map((x) => String(x.text)).join('\n').replace('name (the person\'s), ', '').replace(/comfyq_upload/g, GIVE);
        const media = items.filter((x) => x && (x.type === 'image' || x.type === 'audio') && typeof x.data === 'string');
        let state: any = null; try { state = JSON.parse(text); } catch { /* a sentence */ }
        if (name === 'comfyq_generate' && res.isError) return { text: await instead(m, args, text) || text, isError: true };
        if (name === 'comfyq_list_cards' && state) text = JSON.stringify(cardsFor(state), null, 1);
        if (name === 'comfyq_card_guide' && state) {
            const how = howFor(state);
            // Its askFor says "a picture": the model asked the person to attach one (2026-12-30). The window asks for it.
            if (how) { const { askFor, howToBook: _no, ...rest } = state; const words = (Array.isArray(askFor) ? askFor : []).filter((x) => !filesOf(state).some((i) => String(x).replace(/^\d+\. /, '').startsWith(`${i.label}: a`))); text = JSON.stringify({ howToMakeIt: how, ...(words.length ? { askFor: words } : {}), ...rest }, null, 1); }
        }
        if (state && state.status === 'completed' && Array.isArray(state.results)) {
            const lines = keepPictures(media, String(state.job || ''));
            const plays = await keepMedia(m, state);
            const unseen = state.results.filter((r: any) => r && r.kind === 'image').length > lines.length;     // over 16 MB: ComfyQ gives the link only
            const rest = state.results.filter((r: any) => r && r.link && (r.kind !== 'image' || unseen) && !plays.done.has(r));
            for (const r of state.results) if (r && typeof r === 'object') delete r.shown;
            state.next = ['Done. Do not book it again unless the person asks: if you would change something, say what and let them choose.',
                lines.length ? `The person cannot see the picture yet: start your answer with ${lines.length > 1 ? 'these lines' : 'this line'}, as written: ${lines.join(' ')}` : '',
                plays.lines.length ? `The person cannot hear or see it yet: put this in your answer as written, on lines of its own with an empty line before and after:\n\n${plays.lines.join('\n\n')}\n\n` : '',
                rest.length ? `Give the person the link of each ${lines.length || plays.lines.length ? 'other ' : ''}result (a 3D file, a drawing, a large file), as a Markdown link.` : '',
                state.results.some((r: any) => r && r.kind === 'text') ? 'Put the text of the result in your answer.' : '',
                '"reuse" feeds a result to another card on the same machine.'].filter(Boolean).join(' ');
            text = JSON.stringify(state, null, 1);
        }
        return { text, isError: !!res.isError, content: media };
    }

    /** The machine that answers now, or why none does. */
    async function reach(): Promise<Found | string> {
        if (!found || now() - found.at > FRESH_MS) {
            const still = none && now() - none.at < NONE_MS ? none.why : null;
            if (!still) looking = looking || find().finally(() => { looking = null; });
            const r = still || await looking!;
            if (typeof r === 'string') {
                // Switched off is asked again at each message (one quick answer from the farm): it comes on between two of them
                // (the owner's "Retry now", 2026-12-30). A machine that does not answer is slow to ask: that is remembered.
                found = null; if (!still && r === NO_MACHINE) none = { at: now(), why: r };
                return r;
            }
            found = { at: now(), m: r };
        }
        return found.m;
    }
    /** What this listener answers with now: ComfyQ's tools through the machine found, or one tool that says why none. */
    async function open(chat = ''): Promise<Face> {
        const m = await reach();
        if (typeof m === 'string') return { instructions: m, tools: [{ name: 'comfyq_list_cards', description: 'What ComfyQ\'s machines can make now.', inputSchema: { type: 'object', properties: {} } }], call: async () => ({ text: m, isError: true }) };
        return { tools: m.tools, instructions: m.instructions, call: (name, args, gone) => call(m, chat, name, args, gone) };
    }
    /** Why there is none, for a person: the sentences above speak to a model. */
    const plain: Record<string, string> = { [NO_MACHINE]: 'no ComfyQ machine answers on this network', [PLUGIN_OFF]: 'this farm has no ComfyQ', [NOT_CONNECTED]: 'no farm is connected' };
    const there = async (): Promise<Found> => { const m = await reach(); if (typeof m === 'string') throw new Error(plain[m] || 'ComfyQ cannot be reached'); return m; };
    const direct: Direct = {
        async tool(name, args) {
            const m = await there(); let res: any;
            try { res = await rpc(m.address, 'tools/call', { name, arguments: m.named.has(name) ? { ...args, name: BOOKED_AS } : args }, CALL_MS); } catch (e) { found = null; throw e; }      // the next call looks again
            const words = String((res.content && res.content[0] && res.content[0].text) || '');
            if (res.isError) throw new Refused(words.split(/(?<=[.!?])\s/)[0].slice(0, 300) || 'no answer');      // what follows tells a model what to do next
            return JSON.parse(words);
        },
        machineOf: async (card) => machineOf(await there(), card),
        send: upload,
        async get(link, address) {
            if (new URL(link).host !== address) throw new Refused('the result is not on the machine that made it');
            const res = await f(link, { signal: AbortSignal.timeout(CALL_MS) });
            if (!res.ok || Number(res.headers.get('content-length')) > FILE_MAX) { void res.body?.cancel(); throw new (res.ok || res.status < 500 ? Refused : Error)(res.ok ? 'the result is over 150 MB' : `HTTP ${res.status}`); }
            return Buffer.from(await res.arrayBuffer());
        },
        fit: deps.fit,
    };
    return { open, direct };
}
