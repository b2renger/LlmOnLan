// Open WebUI's ComfyQ tool, answered by ComfyQ's OWN MCP server (COMFYQ_HANDOVER_PLAN, the owner's yes of 2026-12-29;
// ComfyQ's contract: its docs/mcp.md). Open WebUI still talks to this computer's listener (mcp.ts, /comfyq, the same
// entry and tool id), and main hands each call straight to a ComfyQ machine of the network, not through the farm.
//
// Why a hand-over here and not that machine's address in Open WebUI's setting, as the plan first said:
//   - THE NAME. ComfyQ asks the model for "the person's name", shown on its queue and to the whole network. The owner's
//     answer is LlmOnLan for every booking: only something between the model and ComfyQ can hold to that (BOOKED_AS).
//   - THE PICTURE. Open WebUI draws a tool's picture only inside the collapsed call, while ComfyQ tells the model it
//     "shows in the chat": it is kept here and given as a line for the answer (the owner, 2026-12-23: "fix the picture now").
//   - Open WebUI reads its tool servers at start: another machine's address there would restart it (10-30 s).
//
// Which machine: the one that answered last while it answers, else the first of the farm's list that does. One is
// enough: it lists the others and passes a job on. What a machine says is another machine's words: data for the model.
import * as fs from 'fs';
import * as path from 'path';
import type { McpTool } from './mcp';
import { FILES_PREFIX, IMAGE_SWITCH, NOT_CONNECTED, PLUGIN_OFF, WITH_IMAGE, onItsPage, pageOf, signOf, type ComfyqDeps, type Out } from './comfyqTools';

export const BOOKED_AS = 'LlmOnLan';
const LOOK_MS = 2500;
const FRESH_MS = 60_000;     // a machine's words and tools are asked again after this
const NONE_MS = 30_000;      // and "none answers" is looked at again after this: a message asks three times, a machine that is off takes LOOK_MS each
const CALL_MS = 120_000;     // ComfyQ holds a call 55 s at most; its answer may carry 16 MB of picture
const ADDRESS = /^[\w.-]+:\d{1,5}$/;
/** For a program that has the file: here a model writes the arguments, and a model has no bytes to send. */
const HIDDEN = new Set(['comfyq_upload']);

export interface OwnDeps extends Pick<ComfyqDeps, 'farm' | 'resultsDir' | 'secret' | 'base' | 'fetch' | 'now'> {
    /** The machine that answered last ("10.10.17.47:3000"), kept across starts. */
    kept: () => string | null;
    keep: (address: string) => void;
}
export interface Face { tools: McpTool[]; instructions: string; call: (name: string, args: Record<string, unknown>) => Promise<Out> }

/** PURE: ComfyQ's instructions to the model, made true here: no name to ask, no file to send, the picture's line. */
export function wordsFor(own: string): string {
    return `${String(own || '').slice(0, 4000)
        .replace('ask the person for their name (it is shown on the queue) and for what the guide lists', 'ask the person for what the guide lists')
        .replace(/Files the person attaches[^.]*\.\s*/, '')} In LlmOnLan: never ask the person for a name, every job is booked as ${BOOKED_AS}. Book a job only when the person asks for one: it is a real job in a queue shared with everyone. "typical" is the time of one job, after those ahead of it. When a job is done, do what its "next" says. ${IMAGE_SWITCH}`;
}

/** PURE: ComfyQ's tools as the model sees them: no upload, and no name to fill where it asks for one. */
export function toolsFor(own: unknown): { tools: McpTool[]; named: Set<string> } {
    const named = new Set<string>();
    const tools = (Array.isArray(own) ? own : []).filter((t) => t && typeof t.name === 'string' && !HIDDEN.has(t.name)).slice(0, 32).map((t) => {
        const schema = t.inputSchema && typeof t.inputSchema === 'object' ? t.inputSchema : { type: 'object', properties: {} };
        const { name, ...properties } = schema.properties || {};
        if (name) named.add(t.name);
        // A reference only comfyq_upload gives, which the model does not have.
        if (properties.files && typeof properties.files.description === 'string') properties.files = { ...properties.files, description: properties.files.description.replace('"upload:…" from comfyq_upload, or ', '') };
        return { name: t.name, description: String(t.description || '').replace(', under the person\'s name,', ''),
            inputSchema: { ...schema, properties, ...(Array.isArray(schema.required) ? { required: schema.required.filter((k: unknown) => k !== 'name') } : {}) } };
    });
    return { tools, named };
}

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
        c.how = c.kind === EDIT ? WITH_IMAGE : at.get(c.machine) ? `not from this chat: on ComfyQ's own page, ${pageOf(at.get(c.machine))}` : 'not from this chat: on ComfyQ\'s own page';
    }
    if (any && typeof list.next === 'string') list.next = `${list.next} A card with "how" is not booked with comfyq_generate: say its "how" when you show it.`;
    return list;
}
const EDIT = 'picture edit';   // ComfyQ's word for its image-edit cards (its local.js KIND_WORDS)

/** PURE: how a card is made from this chat when it needs a file of the person's, from its guide; null when it needs none. */
export function howFor(guide: any, address: unknown): string | null {
    const files = (Array.isArray(guide && guide.inputs) ? guide.inputs : []).filter((i: any) => i && i.file && i.required);
    if (!files.length) return null;
    return guide.kind === EDIT ? `Not with comfyq_generate. ${IMAGE_SWITCH}`
        : `${onItsPage(files.map((i: any) => `a ${String(i.type).split(' (')[0].slice(0, 40)}`).join(' and '), address, guide.title)} The exception is a result of an earlier ComfyQ job on the same machine: comfyq_generate with files {input key: "job:<job>#<n>"}.`;
}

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

    /** A done job's pictures kept in the data folder, and a line that shows each in the answer. The kept file's name and
     *  its link are ours; ComfyQ's own link stays for the rest (a video, a 3D file): open on the network, as its page's. */
    function keepPictures(items: any[], job: string): string[] {
        const day = new Date(now()).toISOString().slice(0, 10);
        const lines: string[] = [];
        for (const it of items.filter((x) => x && x.type === 'image' && typeof x.data === 'string').slice(0, 8)) {
            const ext = ({ 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' } as Record<string, string>)[it.mimeType] || 'png';
            const name = `${job.replace(/[^A-Za-z0-9]/g, '').slice(0, 12) || 'job'}-${lines.length + 1}.${ext}`;
            try {
                fs.mkdirSync(path.join(deps.resultsDir(), day), { recursive: true });
                fs.writeFileSync(path.join(deps.resultsDir(), day, name), Buffer.from(it.data, 'base64'));
            } catch { continue; }
            const rel = `${day}/${name}`;
            lines.push(`![${name}](${deps.base}${FILES_PREFIX}${rel}?sig=${signOf(deps.secret, rel)})`);
        }
        return lines;
    }

    /** The address of a card's machine ("<card>@<machine>"), or null: only its list says it. */
    async function addressOf(m: Found, card: unknown): Promise<string | null> {
        const id = String(card || '').split('@')[1];
        try {
            const r = await rpc(m.address, 'tools/call', { name: 'comfyq_list_cards', arguments: {} }, LOOK_MS * 2);
            const hit = JSON.parse(r.content[0].text).machines.find((x: any) => x && x.machine === id);
            return (hit && hit.address) || null;
        } catch { return null; }
    }
    /** howFor, its machine's address asked only when the words need it. */
    const howOf = async (m: Found, guide: any, card: unknown) => { const how = howFor(guide, null); return !how || guide.kind === EDIT ? how : howFor(guide, await addressOf(m, card)); };
    /** A refused booking of a card that needs a file: ComfyQ says to upload it, which nothing here can do. What can be done. */
    async function instead(m: Found, args: Record<string, unknown>): Promise<string | null> {
        if (/"job:/.test(JSON.stringify(args.files || {}))) return null;   // an earlier result: ComfyQ's own words are right
        try {
            const r = await rpc(m.address, 'tools/call', { name: 'comfyq_card_guide', arguments: { card: args.card } }, LOOK_MS * 2);
            return await howOf(m, JSON.parse(r.content[0].text), args.card);
        } catch { return null; }
    }

    async function call(m: Found, name: string, args: Record<string, unknown>): Promise<Out> {
        // The name is ours whatever the model wrote (the owner's answer: no person's name leaves for the queue).
        const sent = m.named.has(name) ? { ...args, name: BOOKED_AS } : args;
        let res: any;
        try { res = await rpc(m.address, 'tools/call', { name, arguments: sent }, CALL_MS); } catch (e) {
            found = null;   // the next call looks again
            const booking = name === 'comfyq_generate' ? ' The job may have been booked all the same: look at comfyq_list_cards before booking it again.' : '';
            return { text: `ComfyQ (${m.address}) did not answer: ${String((e as Error)?.message || e).slice(0, 200)}.${booking}`, isError: true };
        }
        const items: any[] = Array.isArray(res.content) ? res.content : [];
        let text = items.filter((x) => x && x.type === 'text').map((x) => String(x.text)).join('\n').replace('name (the person\'s), ', '');
        const media = items.filter((x) => x && (x.type === 'image' || x.type === 'audio') && typeof x.data === 'string');
        let state: any = null; try { state = JSON.parse(text); } catch { /* a sentence */ }
        if (name === 'comfyq_generate' && res.isError) return { text: await instead(m, args) || text, isError: true };
        if (name === 'comfyq_list_cards' && state) text = JSON.stringify(cardsFor(state), null, 1);
        if (name === 'comfyq_card_guide' && state) {
            const how = await howOf(m, state, args.card);
            // Its askFor says "a picture": the model asked for one, then could do nothing with it (2026-12-30).
            if (how) { const { askFor: _none, howToBook: _no, ...rest } = state; text = JSON.stringify({ howToMakeIt: how, ...rest }, null, 1); }
        }
        if (state && state.status === 'completed' && Array.isArray(state.results)) {
            const lines = keepPictures(media, String(state.job || ''));
            const rest = state.results.filter((r: any) => r && r.link && r.kind !== 'image');
            for (const r of state.results) if (r && typeof r === 'object') delete r.shown;
            state.next = ['Done.',
                lines.length ? `The person cannot see the picture yet: start your answer with ${lines.length > 1 ? 'these lines' : 'this line'}, as written: ${lines.join(' ')}` : '',
                rest.length ? 'Give the person the link of each other result (a video, a sound, a 3D file), as a Markdown link.' : '',
                '"reuse" feeds a result to another card on the same machine.'].filter(Boolean).join(' ');
            text = JSON.stringify(state, null, 1);
        }
        return { text, isError: !!res.isError, content: media };
    }

    /** What this listener answers with now: ComfyQ's tools through the machine found, or one tool that says why none. */
    async function open(): Promise<Face> {
        if (!found || now() - found.at > FRESH_MS) {
            const still = none && now() - none.at < NONE_MS ? none.why : null;
            if (!still) looking = looking || find().finally(() => { looking = null; });
            const r = still || await looking!;
            if (typeof r === 'string') {
                // Switched off is asked again at each message (one quick answer from the farm): it comes on between two of them
                // (the owner's "Retry now", 2026-12-30). A machine that does not answer is slow to ask: that is remembered.
                found = null; if (!still && r === NO_MACHINE) none = { at: now(), why: r };
                return { instructions: r, tools: [{ name: 'comfyq_list_cards', description: 'What ComfyQ\'s machines can make now.', inputSchema: { type: 'object', properties: {} } }], call: async () => ({ text: r, isError: true }) };
            }
            found = { at: now(), m: r };
        }
        const m = found.m;
        return { tools: m.tools, instructions: m.instructions, call: (name, args) => call(m, name, args) };
    }
    return { open };
}
