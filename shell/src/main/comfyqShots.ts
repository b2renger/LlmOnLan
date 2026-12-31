// A film's shot made by ComfyQ (LOL_MOTION_PLAN step 6): a picture first, then a clip that starts on it. What a booking takes is read
// from ComfyQ's own list and guides (its docs/mcp.md): a card is chosen by its kind and by what it asks for, never by its name, which
// is that machine's business and changes. shotJobs.ts keeps and follows the job.
// Or a ready-made card that the person picked (MOTION_IDEAS_PLAN step 5): a title, a chart, a move in a picture. It is told what their form shows
// (projects/film-cards.mjs makes the form from the card's guide), and this file adds nothing to that.
import * as fs from 'fs';
import * as path from 'path';
import { Refused, boxOf, filesOf, type Direct } from './comfyqOwn';
import type { Maker, ShotAsk, ShotLook, What as Any } from './shotJobs';

/** What ComfyQ makes of a shot (shotJobs.ts asks it for nothing else). */ type What = Exclude<Any, 'film'>;

export interface Card { card: string; title: string; typical: string; queue: string; machine: string }
const secondsOf = (typical: unknown): number => { const m = /([\d.]+)\s*(s|min|h)/.exec(String(typical || '')); return m ? Number(m[1]) * ({ s: 1, min: 60, h: 3600 } as Record<string, number>)[m[2]] : 1e6; };
/** What each needs: a picture from words alone, a clip from one picture and words. A card that also wants a sound, a mask or two pictures is not one. */
const FITS: Record<What, (c: any) => boolean> = {
    picture: (c) => c.kind === 'picture from text' && /^a prompt\b(?!.*, then )/.test(String(c.give || '')),
    clip: (c) => c.kind === 'video' && /^a picture\b[^,]*(\([^)]*\))?, then a prompt\b(?!.*, then )/.test(String(c.give || '')),
};
/** PURE: the card that makes it: the free ones first, then the quickest. */
export function cardFor(list: any, what: What): Card | null {
    const all = (Array.isArray(list && list.cards) ? list.cards : []).filter((c: any) => c && c.card && FITS[what](c));
    const [c] = all.sort((a: any, b: any) => Number(b.queue === 'free') - Number(a.queue === 'free') || secondsOf(a.typical) - secondsOf(b.typical));
    const cut = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').slice(0, 80);
    return c ? { card: String(c.card), title: cut(c.title), typical: cut(c.typical), queue: cut(c.queue), machine: cut(c.machine) } : null;
}
/** PURE: the film's shape and the shot's length, in the settings the card has. The rest stays as ComfyQ has it, its seed too: a new one for each job. */
export function settingsFor(guide: any, film: { width: number; height: number; seconds: number }): Record<string, unknown> {
    const out: Record<string, unknown> = {}; const ratio = film.width / film.height;
    const inputs = (Array.isArray(guide && guide.inputs) ? guide.inputs : []).filter((i: any) => i && i.key && !i.file && !i.isThePrompt);
    const near = (want: number, i: any) => { const step = Number(i.step) || 1; return Math.min(Number(i.max) || Infinity, Math.max(Number(i.min) || 0, Math.round(want / step) * step)); };
    const shaped = (c: unknown) => { const m = /^(\d+):(\d+)\b/.exec(String(c)); return m ? Number(m[1]) / Number(m[2]) : 0; };
    const shape = inputs.find((i: any) => Array.isArray(i.choices) && i.choices.filter(shaped).length > 1);
    if (shape) out[shape.key] = shape.choices.filter(shaped).sort((a: unknown, b: unknown) => Math.abs(Math.log(shaped(a) / ratio)) - Math.abs(Math.log(shaped(b) / ratio)))[0];
    const number = (re: RegExp) => inputs.find((i: any) => i.type === 'number' && re.test(String(i.label || '')));
    const w = number(/^width\b/i); const h = number(/^height\b/i);
    if (w && h) { const wide = near(Math.sqrt((Number(w.default) * Number(h.default) || 1280 * 704) * ratio), w); out[w.key] = wide; out[h.key] = near(wide / ratio, h); }
    const long = number(/^(duration|length)\b/i); if (long) out[long.key] = near(Math.ceil(film.seconds), long);
    return out;
}
/** A card that makes a whole shot by itself. `card`: its id without its machine, for several may have it. `pictures`, `table`: what it works from. */
export interface Made extends Card { does: string; what: What; pictures: boolean; table: boolean }
/** What a card must be given, from `needs` when it says so, else from the words of `give` ("a picture (Your picture), then a prompt"). Null: something a film has not. */
function needsOf(c: any): { pictures: boolean; table: boolean } | null {
    if (Array.isArray(c.needs)) return c.needs.every((n: unknown) => n === 'picture' || n === 'table') ? { pictures: c.needs.includes('picture'), table: c.needs.includes('table') } : null;
    const give = String(c.give || ''); if (/(?:^|, then )a (?:video|sound|3D model|picture with a painted area)\b/.test(give)) return null;
    return { pictures: /(?:^|, then )a picture\b/.test(give), table: /(?:^|, then )text \([^)]*\btable\b/i.test(give) };
}
/** PURE: the ready-made cards served now, each once, on the machine that is free, else the quickest: those of the kind "motion graphics" that return a film or a picture, and work from words, pictures or a table. */
export function madeCards(list: any): (Made & { at: string })[] {
    const cut = (v: unknown, most = 80) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, most); const out = new Map<string, Made & { at: string }>();
    const all = (Array.isArray(list && list.cards) ? list.cards : []).filter((c: any) => c && c.card && /^motion[- ]graphics\b/i.test(String(c.kind || '')));
    for (const c of all.sort((a: any, b: any) => Number(b.queue === 'free') - Number(a.queue === 'free') || secondsOf(a.typical) - secondsOf(b.typical))) {
        const id = String(c.card).split('@')[0]; const needs = needsOf(c); const gives = String(c.returns || c.kind); const what: What | null = /\bvideo\b/i.test(gives) ? 'clip' : /\b(picture|image)\b/i.test(gives) ? 'picture' : null;
        if (needs && what && !out.has(id)) out.set(id, { card: id, at: String(c.card), title: cut(c.title), does: cut(c.does, 300), typical: cut(c.typical), queue: cut(c.queue), machine: cut(c.machine), what, ...needs });
    }
    return [...out.values()];
}
const KIND: Record<What, string> = { picture: 'image', clip: 'video' };
const OPENS: Record<What, RegExp> = { picture: /\.(png|jpe?g|webp)$/i, clip: /\.(mp4|webm)$/i };

/** What a booking says: the card, the sentence, its settings, and the picture it starts from, sent to the machine that has the card. */
async function prepared(d: Direct, ask: ShotAsk): Promise<Record<string, unknown>> {
    const c = cardFor(await d.tool('comfyq_list_cards', {}), ask.what as What);
    if (!c) throw new Refused(`no ComfyQ machine makes ${ask.what === 'clip' ? 'a clip from a picture' : 'a picture'} now`);
    const guide = await d.tool('comfyq_card_guide', { card: c.card }); const files: Record<string, string> = {};
    if (ask.from) {
        const [input] = filesOf(guide).filter((i) => i.type.startsWith('picture')); const m = await d.machineOf(c.card); if (!input || !m) throw new Refused('that card takes no picture now');
        const fitted = await d.fit(fs.readFileSync(ask.from), path.extname(ask.from).slice(1).toLowerCase(), boxOf(input)); if (!fitted) throw new Refused('that picture cannot be read on this computer');
        files[input.key] = await d.send(m.address, fitted.bytes, fitted.ext);
    }
    return { card: c.card, prompt: ask.prompt, settings: settingsFor(guide, ask.film), ...(ask.from ? { files } : {}), wait_seconds: 0 };
}

/** The card, where it is served now, and its guide. */
async function cardNow(d: Direct, id: string): Promise<{ made: Made & { at: string }; guide: any }> {
    const made = madeCards(await d.tool('comfyq_list_cards', {})).find((c) => c.card === id); if (!made) throw new Refused('no ComfyQ machine has this card open now', 'E_NOCARD');
    return { made, guide: await d.tool('comfyq_card_guide', { card: made.at }) };
}
/** What the booking of a ready-made card says: what the form shows, its words as the prompt when the card has one, and its pictures, sent to its machine. A field the card has not any more is named, and nothing is sent. */
async function preparedCard(d: Direct, ask: ShotAsk): Promise<Record<string, unknown>> {
    const c = ask.card!; const { made, guide } = await cardNow(d, c.id); if (made.what !== ask.what) throw new Refused('this card does not make that any more', 'E_NOCARD');
    const inputs: any[] = (Array.isArray(guide.inputs) ? guide.inputs : []).filter((i: any) => i && i.key); const pictures = filesOf(guide).filter((i) => i.type === 'picture'); const prompt = inputs.find((i) => i.isThePrompt);
    const lost = [...Object.keys(c.settings), ...(c.table ? [c.table.key] : [])].filter((k) => !inputs.some((i) => i.key === k && !i.file)).concat(Object.keys(c.files).filter((k) => !pictures.some((i) => i.key === k)));
    if (lost.length) throw new Refused(lost.join(', '), 'E_LOST');
    if (c.table && prompt && prompt.key === c.table.key) throw new Refused('this card would show the start of the table on its queue', 'E_SHOWN');
    const files: Record<string, string> = {}; const m = Object.keys(c.files).length ? await d.machineOf(made.at) : null;
    for (const [key, from] of Object.entries(c.files)) {
        if (!m) throw new Refused('the machine of that card does not answer');
        const fitted = await d.fit(fs.readFileSync(from), path.extname(from).slice(1).toLowerCase(), boxOf(pictures.find((i) => i.key === key)!)); if (!fitted) throw new Refused('that picture cannot be read on this computer');
        files[key] = await d.send(m.address, fitted.bytes, fitted.ext);
    }
    const settings: Record<string, unknown> = { ...c.settings, ...(c.table ? { [c.table.key]: c.table.text } : {}) }; const words = prompt ? String(settings[prompt.key] ?? '').trim() : ''; if (prompt) delete settings[prompt.key];
    return { card: made.at, ...(words ? { prompt: words } : {}), settings, ...(m ? { files } : {}), wait_seconds: 0 };
}

export function comfyqShots(direct: () => Direct | null): Maker & { cards: () => Promise<{ picture: Card | null; clip: Card | null; made: Made[] }>; guide: (id: string) => Promise<unknown> } {
    const at = (): Direct => { const d = direct(); if (!d) throw new Error('ComfyQ cannot be reached from this computer now'); return d; };
    const done = async (ref: string, what: What) => { const s = await at().tool('comfyq_job', { job: ref }); return (Array.isArray(s.results) ? s.results : []).find((r: any) => r && r.link && r.kind === KIND[what] && OPENS[what].test(String(r.file))); };
    return {
        async cards() { const list = await at().tool('comfyq_list_cards', {}); return { picture: cardFor(list, 'picture'), clip: cardFor(list, 'clip'), made: madeCards(list).map(({ at: _at, ...c }) => c) }; },
        /** A card's guide, for the form: what it is, and its inputs. */
        async guide(id) { const { made: { at: _at, ...made }, guide } = await cardNow(at(), id); return { ...made, about: String(guide.about || guide.summary || '').slice(0, 3000), inputs: (Array.isArray(guide.inputs) ? guide.inputs : []).slice(0, 60) }; },
        async start(ask: ShotAsk) {
            let d: Direct; let given: Record<string, unknown>;
            try { d = at(); given = await (ask.card ? preparedCard : prepared)(d, ask); } catch (e) { throw e instanceof Refused ? e : new Refused(String((e as Error).message || e)); }      // nothing is booked yet: it can be asked again
            const job = await d.tool('comfyq_generate', given);
            if (!job.job) throw new Error('ComfyQ gave no job'); return String(job.job);
        },
        async look(ref): Promise<ShotLook> {
            const s = await at().tool('comfyq_job', { job: ref });
            if (s.status === 'completed') return { state: 'made' };
            if (s.status === 'failed' || s.status === 'cancelled') return { state: 'failed', why: String(s.reason || s.status).slice(0, 300) };
            if (s.status === 'scheduled') return { state: 'waiting', ahead: Number(s.ahead) || 0, start: String(s.estimatedStart || '') };
            return { state: 'running', typical: String(s.typical || '') };      // sent, being made, being collected: ComfyQ has several words for it
        },
        async take(ref, asked) {
            const what = asked as What;
            const d = at(); const [r, m] = await Promise.all([done(ref, what), d.machineOf(ref)]);
            if (!r) throw new Refused(`ComfyQ gave no ${what} for this job`); if (!m) throw new Error('the machine that made it does not answer');
            return { ext: path.extname(String(r.file)).slice(1).toLowerCase().replace('jpeg', 'jpg'), bytes: await d.get(String(r.link), m.address) };
        },
        async stop(ref) { await at().tool('comfyq_cancel', { job: ref }); },
    };
}
