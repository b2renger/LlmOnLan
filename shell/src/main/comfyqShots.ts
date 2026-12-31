// A film's shot made by ComfyQ (LOL_MOTION_PLAN step 6): a picture first, then a clip that starts on it. What a booking takes is read
// from ComfyQ's own list and guides (its docs/mcp.md): a card is chosen by its kind and by what it asks for, never by its name, which
// is that machine's business and changes. shotJobs.ts keeps and follows the job.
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

export function comfyqShots(direct: () => Direct | null): Maker & { cards: () => Promise<{ picture: Card | null; clip: Card | null }> } {
    const at = (): Direct => { const d = direct(); if (!d) throw new Error('ComfyQ cannot be reached from this computer now'); return d; };
    const done = async (ref: string, what: What) => { const s = await at().tool('comfyq_job', { job: ref }); return (Array.isArray(s.results) ? s.results : []).find((r: any) => r && r.link && r.kind === KIND[what] && OPENS[what].test(String(r.file))); };
    return {
        async cards() { const list = await at().tool('comfyq_list_cards', {}); return { picture: cardFor(list, 'picture'), clip: cardFor(list, 'clip') }; },
        async start(ask: ShotAsk) {
            let d: Direct; let given: Record<string, unknown>;
            try { d = at(); given = await prepared(d, ask); } catch (e) { throw e instanceof Refused ? e : new Refused(String((e as Error).message || e)); }      // nothing is booked yet: it can be asked again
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
