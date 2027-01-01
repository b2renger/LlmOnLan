// A film's shot made by somebody else than the agent, and that takes a while: a picture or a clip of ComfyQ (LOL_MOTION_PLAN step 6), or
// Blender's film of the agent's scene.py (step 7).
//
// A job is written down the moment it is started, in LlmOnLan's own data, and followed from there: the film may be closed, or LlmOnLan,
// and it lands all the same (but Blender's, which runs here and stops with LlmOnLan). What ComfyQ gives is a new file in the shot's folder,
// picture-1.png, clip-1.mp4 and so on: none takes another's place, and the person chooses. Blender's is shot.mp4, drawn again from
// scene.py, so the new one takes the place of the old. The list (film.json) is the panel's to write: a job is over when the panel says
// that it took the file. One job at a time for each maker on this computer: ComfyQ's machines are the whole school's, and Blender takes
// this one's graphics card. Nothing starts here without make(), and nothing is started again, not even when no answer came: it may be
// under way.
import * as fs from 'fs';
import * as path from 'path';
import { Refused } from './comfyqOwn';
import { put, straight, unkept } from './handWork';
import { blendOf } from './ownBlend';

export type What = 'picture' | 'clip' | 'film';
export interface ShotAsk { what: What; /** What it is told: a sentence, or Blender's program. */ prompt: string; film: { width: number; height: number; seconds: number }; /** The picture it starts from, whole address. */ from: string | null; /** Blender: the film's colours by their role, and whether what its check finds stops it. */ colours?: Record<string, string>; strict?: boolean; /** Blender: the film's copy of the person's own file that the shot starts from, whole address. */ theirs?: string; /** ComfyQ: a ready-made card, and what the person's form shows. */ card?: CardAsk }
/** A ready-made card of ComfyQ (MOTION_IDEAS_PLAN step 5) and all that it is told: main adds nothing to it. `files`: a picture by its input's key, whole address. `table`: its text, read at this moment and written nowhere here. */
export interface CardAsk { id: string; settings: Record<string, string | number | boolean>; files: Record<string, string>; table?: { key: string; text: string } }
/** The same as the page asks for it: a picture by its place in the film, a table by its id. */
export interface CardWish { id: string; settings: CardAsk['settings']; files: Record<string, string>; table?: { key: string; id: string } }
export interface ShotLook { /** `booking`: asked for, and its maker has not answered yet. */ state: 'booking' | 'waiting' | 'running' | 'made' | 'failed'; ahead?: number; start?: string; typical?: string; /** Pictures drawn, of how many. */ done?: number; of?: number; why?: string; code?: string }
export interface Maker {
    /** Starts it, and gives its name there. */ start: (ask: ShotAsk) => Promise<string>;
    look: (ref: string) => Promise<ShotLook>;
    take: (ref: string, what: What) => Promise<{ ext: string; bytes: Buffer }>;
    stop: (ref: string) => Promise<void>;
    /** Its file is in the film, or nobody waits for it any more. */ over?: (ref: string) => void;
}
interface Job { projectId: string; shotId: string; maker: string; what: What; ref: string; /** A person's table was given to it, or a picture made of one: said as it is booked, and what lands is marked (tables.ts ▸ mark). */ tabled?: boolean; /** Its file, once it is in the shot's folder. */ file?: string; /** Why there is none, or what its maker finds wrong in it. */ why?: string; code?: string }
export interface JobSaid extends ShotLook { projectId: string; shotId: string; maker: string; what: What; file?: string }
type Answer = { ok: true } | { ok: false; code: string; message: string };
const no = (code: string, message: string): Answer => ({ ok: false, code, message });

const SHOT = /^[a-z0-9][a-z0-9-]{0,60}$/;
const TAKE = /^(picture|clip)-(\d{1,3})\.(png|jpg|webp|mp4|webm)$/;
/** A file by its first bytes: what a machine says of it is another machine's word. */
const IS: Record<string, (b: Buffer) => boolean> = {
    png: (b) => b.readUInt32BE(0) === 0x89504e47, jpg: (b) => b.readUInt16BE(0) === 0xffd8, webp: (b) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP',
    mp4: (b) => b.toString('latin1', 4, 8) === 'ftyp', webm: (b) => b.readUInt32BE(0) === 0x1a45dfa3,
};
/** The pictures of a film that a card may be given: what ComfyQ made for a shot, and what the person put there. Not the ones they marked (nor by a short name of Windows, ANNOTA~1).
 *  The form offers by the same (film-cards.mjs ▸ PICTURE): a person's files have accents and brackets in their names. */
export const OURS = /^(?:shots\/[a-z0-9][a-z0-9-]{0,60}|refs(?!\/annotations\/)(?:\/[^\\/:*?"<>|~\0-\x1f.][^\\/:*?"<>|~\0-\x1f]{0,100}(?<![. ]))*)\/[^\\/:*?"<>|~\0-\x1f.][^\\/:*?"<>|~\0-\x1f]{0,100}\.(png|jpe?g|webp)$/i;
/** What a card is told, at most: its settings; the characters of a text; those of a table. */
export const MOST_CARD = { settings: 40, text: 4000, table: 50_000, files: 8 };
const LOST = 8;      // looks in a row without a good answer before the person is told

export interface ShotDeps {
    folder: (projectId: string) => Promise<string | null>;
    emit: (m: JobSaid) => void;
    /** The file of LlmOnLan's own data that holds the jobs under way. */
    memory: string;
    makers: Record<string, Maker>;
    /** The tables a person gave a film (tables.ts): their names, and the text of one, first line the names of its columns. */ tables?: { of: (projectId: string) => Promise<{ id: string; name: string }[]>; text: (projectId: string, id: string) => Promise<string | null>; /** Is this file of a film made of a table, and: this one is. */ made: (projectId: string, file: string) => boolean; mark: (bytes: Buffer) => void };
    everyMs?: number;
}

export function createShotJobs(deps: ShotDeps) {
    let jobs: Job[] = []; try { const j = JSON.parse(fs.readFileSync(deps.memory, 'utf8')) as unknown; if (Array.isArray(j)) jobs = j.filter((x) => x && deps.makers[x.maker] && SHOT.test(x.shotId) && x.ref); } catch { /* none */ }
    const said = new Map<Job, ShotLook>(); const silent = new Map<Job, number>(); /** By maker, the job that is being asked for: no name yet, and a Stop may come before it. */ const starting = new Map<string, { projectId: string; shotId: string; what: What; off: boolean }>(); const looking = new Set<Job>();
    /** For a restart only. A file that is held for an instant (an antivirus) is not a job that failed: it is written again at the next tick. */ let kept = true;
    const keep = () => { try { fs.mkdirSync(path.dirname(deps.memory), { recursive: true }); fs.writeFileSync(`${deps.memory}.tmp`, JSON.stringify(jobs)); fs.renameSync(`${deps.memory}.tmp`, deps.memory); kept = true; } catch { kept = false; } };
    const drop = (job: Job) => { jobs = jobs.filter((j) => j !== job); said.delete(job); silent.delete(job); keep(); deps.makers[job.maker].over?.(job.ref); };
    const view = (j: Job): JobSaid => ({ projectId: j.projectId, shotId: j.shotId, maker: j.maker, what: j.what, ...(j.file ? { state: 'made' as const, file: j.file, ...(j.why ? { why: j.why } : {}) } : j.why ? { state: 'failed' as const, why: j.why, ...(j.code ? { code: j.code } : {}) } : said.get(j) || { state: 'waiting' as const }) });
    const tell = (j: Job, l: ShotLook) => { const was = JSON.stringify(view(j)); said.set(j, l); if (JSON.stringify(view(j)) !== was) deps.emit(view(j)); };
    const place = async (projectId: string, shotId: string): Promise<string | Answer> => {
        const dir = SHOT.test(shotId) ? await deps.folder(projectId) : null; if (!dir) return no('E_ARGS', 'no such shot');
        const at = path.join(dir, 'shots', shotId); return straight(dir, at) ? at : no('E_LINK', 'the folder of this shot is a link to another place');
    };
    const live = () => jobs.filter((j) => !j.file && !j.why);
    /** Kept until the person has seen it: the film may not be on the screen. */
    const fail = (job: Job, why: string, code?: string) => { job.why = why || '?'; if (code) job.code = code; keep(); deps.emit(view(job)); deps.makers[job.maker].over?.(job.ref); };

    /** What a card is given, read now: its pictures, held to the film's own, and its table. */
    async function given(projectId: string, dir: string, w: CardWish): Promise<CardAsk | Answer> {
        const film = path.dirname(path.dirname(dir)); const files: Record<string, string> = {};
        for (const [key, rel] of Object.entries(w.files)) {
            const at = path.join(film, rel); const ext = path.extname(rel).slice(1).toLowerCase().replace('jpeg', 'jpg');
            if (!OURS.test(rel) || !straight(film, at) || !fs.existsSync(at)) return no('E_NOPICTURE', rel);
            const bytes = fs.readFileSync(at); if (bytes.length < 24 || !IS[ext](bytes)) return no('E_NOPICTURE', rel);
            files[key] = at;
        }
        if (!w.table) return { id: w.id, settings: w.settings, files };
        const text = deps.tables ? await deps.tables.text(projectId, w.table.id) : null; if (!text || !text.trim()) return no('E_NOTABLE', w.table.id);
        return text.length > MOST_CARD.table ? no('E_LONGTABLE', String(text.length)) : { id: w.id, settings: w.settings, files, table: { key: w.table.key, text } };
    }

    async function land(job: Job, why?: string): Promise<void> {
        const dir = await place(job.projectId, job.shotId); if (typeof dir !== 'string') { drop(job); return; }      // the film is gone
        const { ext, bytes } = await deps.makers[job.maker].take(job.ref, job.what);
        if (!jobs.includes(job)) return;                                                                            // stopped meanwhile
        if (!IS[ext] || bytes.length < 24 || !IS[ext](bytes)) { fail(job, 'what came is not a picture or a film'); return; }
        if (job.tabled) deps.tables!.mark(bytes);      // before it is there; when it cannot be, nothing lands and it is tried again
        fs.mkdirSync(dir, { recursive: true });
        const n = 1 + Math.max(0, ...fs.readdirSync(dir).map((f) => { const m = TAKE.exec(f); return m && m[1] === job.what ? Number(m[2]) : 0; }));
        const file = job.what === 'film' ? 'shot.mp4' : `${job.what}-${n}.${ext}`; const near = `${deps.memory}.${job.maker}`; fs.writeFileSync(near, bytes);
        try { await put(near, path.join(dir, file), () => jobs.includes(job)); } finally { fs.rmSync(near, { force: true }); }
        if (!jobs.includes(job)) return;                                                                            // stopped while a program held the file
        if (job.what === 'film') unkept(path.dirname(path.dirname(dir)), [`shots/${job.shotId}/shot.mp4`]);      // the history keeps scene.py
        job.file = file; if (why) job.why = why; keep(); deps.emit(view(job)); deps.makers[job.maker].over?.(job.ref);
    }
    async function look(): Promise<void> {
        // Side by side: a ComfyQ that does not answer must not hold Blender's back.
        await Promise.all(live().filter((job) => !looking.has(job)).map(async (job) => {
            looking.add(job);
            try {
                const l = await deps.makers[job.maker].look(job.ref); if (!jobs.includes(job)) return;
                if (l.state === 'made') await land(job, l.why);
                else if (l.state === 'failed') fail(job, l.why || '', l.code); else tell(job, l);
                silent.delete(job);
            } catch (e) {
                if (!jobs.includes(job)) return;
                const n = (silent.get(job) || 0) + 1; silent.set(job, n); if (n < LOST) return;
                if (e instanceof Refused) fail(job, e.message);      // it answers, and has no such job any more
                else if (n === LOST) tell(job, { state: 'waiting', why: String((e as Error).message || e).slice(0, 200) });
            } finally { looking.delete(job); }
        }));
    }
    /** Out of the queue, or stopped, at the person's word. It is not waited for any more, whatever its maker answers: a machine that is off must not hold the next one back. */
    async function stop(projectId: string, shotId: string): Promise<Answer> {
        const soon = [...starting.values()].find((x) => !x.off && x.projectId === projectId && x.shotId === shotId); if (soon) { soon.off = true; return { ok: true }; }
        const job = live().find((j) => j.projectId === projectId && j.shotId === shotId); if (!job) return { ok: true };
        drop(job);
        try { await deps.makers[job.maker].stop(job.ref); return { ok: true }; } catch (e) { return no('E_LEFT', String((e as Error).message || e).slice(0, 300)); }
    }
    const timer = setInterval(() => { if (!kept) keep(); if (live().length) void look(); }, deps.everyMs || 4000); timer.unref?.();

    return {
        tables: async (projectId: string) => (deps.tables ? deps.tables.of(projectId) : []),
        /** The jobs of a film: under way, made and not in its list yet, or failed and not seen. */
        of: (projectId: string): JobSaid[] => [...jobs.filter((j) => j.projectId === projectId).map(view), ...[...starting].filter(([, x]) => x.projectId === projectId && !x.off).map(([maker, x]) => ({ projectId, shotId: x.shotId, maker, what: x.what, state: 'booking' as const }))],
        async make(projectId: string, shotId: string, maker: string, ask: Omit<ShotAsk, 'from' | 'card'> & { from?: string; card?: CardWish }): Promise<Answer> {
            const dir = await place(projectId, shotId); if (typeof dir !== 'string') return dir;
            const m = Object.prototype.hasOwnProperty.call(deps.makers, maker) ? deps.makers[maker] : null; if (!m) return no('E_ARGS', 'no such maker');
            if ((ask.what === 'film') !== (maker === 'blender')) return no('E_ARGS', 'this maker makes no such thing');
            if (ask.card && (maker !== 'comfyq' || ask.from)) return no('E_ARGS', 'only ComfyQ has cards');
            const card = ask.card ? await given(projectId, dir, ask.card) : undefined; if (card && 'ok' in card) return card;
            if (starting.has(maker) || live().some((j) => j.maker === maker)) return no('E_BUSY', 'one at a time');
            const from = ask.from ? path.join(dir, ask.from) : null;
            if (ask.what === 'clip' && !card ? !from || !TAKE.test(ask.from!) || !ask.from!.startsWith('picture-') || !straight(dir, from) || !fs.existsSync(from) : !!from) return no('E_ARGS', 'a clip starts from a picture of the shot');
            const tabled = !!deps.tables && (!!(card && card.table) || [...Object.values(card ? card.files : {}), ...(from ? [from] : [])].some((f) => deps.tables!.made(projectId, f)));
            const theirs = ask.theirs ? blendOf(path.dirname(path.dirname(dir)), ask.theirs) : ''; if (ask.theirs && (maker !== 'blender' || !theirs)) return no('E_NOCOPY', 'the film has no copy of this Blender file');
            // One job for a shot: what another maker still does for it, or is asked for, is stopped as a person would.
            const was = live().find((j) => j.projectId === projectId && j.shotId === shotId); void stop(projectId, shotId).then((r) => { if (was && !r.ok) deps.emit({ ...view(was), state: 'failed', code: r.code, why: r.message }); });
            const me = { projectId, shotId, what: ask.what, off: false }; starting.set(maker, me);
            /** Told to the film too: it may have been closed and opened again since the press. */ const not = (code: string, message: string) => { deps.emit({ projectId, shotId, maker, what: ask.what, state: 'failed', code, why: message }); return no(code, message); };
            try {
                const ref = await m.start({ ...ask, from, card, ...(ask.theirs ? { theirs } : {}) });
                if (me.off) { m.over?.(ref); return await m.stop(ref).then(() => no('E_STOPPED', 'stopped'), (e) => not('E_LEFT', String((e as Error).message || e).slice(0, 300))); }
                const job: Job = { projectId, shotId, maker, what: ask.what, ref, ...(tabled ? { tabled } : {}) };
                jobs = [...jobs.filter((j) => j.projectId !== projectId || j.shotId !== shotId), job]; keep(); deps.emit(view(job)); void look(); return { ok: true };
            } catch (e) {
                if (me.off && e instanceof Refused) return no('E_STOPPED', 'stopped');      // nothing was booked. No answer at all is still said: it may be under way
                return not(e instanceof Refused ? e.code : 'E_SILENT', String((e as Error).message || e).slice(0, 300));
            } finally { starting.delete(maker); }
        },
        stop,
        /** The film's list has the file, or the person has read why there is none: the job is over. */
        took(projectId: string, shotId: string): void { const job = jobs.find((j) => j.projectId === projectId && j.shotId === shotId && (j.file || j.why)); if (job) drop(job); },
        look,
        end: () => clearInterval(timer),
    };
}
export type ShotJobs = ReturnType<typeof createShotJobs>;

const KEY = /^(?!__proto__$)[\w.-]{1,80}$/; const CARD = /^[\w.-]{1,160}$/;
/** PURE: what the page asks of a card, or null: nothing is cut to fit, a form that is too long is refused whole. */
export function cardWish(v: unknown): CardWish | null {
    const plain = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
    if (!plain(v) || typeof v.id !== 'string' || !CARD.test(v.id) || !plain(v.settings) || !plain(v.files)) return null;
    const settings = Object.entries(v.settings); const files = Object.entries(v.files); const table = v.table === undefined ? undefined : v.table;
    if (settings.length > MOST_CARD.settings || files.length > MOST_CARD.files || [...settings, ...files].some(([k]) => !KEY.test(k))) return null;
    if (settings.some(([, x]) => !(typeof x === 'string' ? x.length <= MOST_CARD.text : typeof x === 'number' ? Number.isFinite(x) : typeof x === 'boolean')) || files.some(([, x]) => typeof x !== 'string' || x.length > 260)) return null;
    if (table !== undefined && !(plain(table) && typeof table.key === 'string' && KEY.test(table.key) && typeof table.id === 'string' && /^[\w-]{1,60}$/.test(table.id))) return null;
    return { id: v.id, settings: v.settings as CardWish['settings'], files: v.files as Record<string, string>, ...(table ? { table: { key: String((table as any).key), id: String((table as any).id) } } : {}) };
}

/** PURE: a film's table as a card reads it: a first line with the names of its columns, then its rows, a tab between two cells. */
export function tableText(table: { columns: { name: string }[]; rows: unknown[][] }): string {
    const cell = (v: unknown) => String(v ?? '').replace(/\s+/g, ' ').trim(); return [table.columns.map((c) => c.name), ...table.rows].map((r) => r.map(cell).join('\t')).join('\n');
}
/** The page's calls, each argument checked here. */
export function installShotJobs(jobs: ShotJobs, cards: () => Promise<unknown>, guide: (id: string) => Promise<unknown>, blender: () => unknown, handle: (channel: string, fn: (...args: unknown[]) => unknown) => void): void {
    const str = (v: unknown, most = 300): v is string => typeof v === 'string' && !!v.trim() && v.length <= most;
    const size = (v: unknown, most: number) => (typeof v === 'number' && v > 0 && v <= most ? v : 0); const bad = no('E_ARGS', 'bad arguments');
    handle('lol:shots:cards', () => cards().then((c) => ({ ok: true, cards: c }), (e) => no('E_SILENT', String((e as Error).message || e).slice(0, 300))));
    handle('lol:shots:guide', (id) => (str(id, 160) && CARD.test(id) ? guide(id).then((g) => ({ ok: true, guide: g }), (e) => no(e instanceof Refused ? e.code : 'E_SILENT', String((e as Error).message || e).slice(0, 300))) : bad));
    handle('lol:shots:tables', (id) => (str(id) ? jobs.tables(id) : []));
    handle('lol:shots:blender', () => blender());
    handle('lol:shots:of', (id) => (str(id) ? jobs.of(id) : []));
    handle('lol:shots:make', (id, shot, maker, a) => {
        const ask = (a && typeof a === 'object' ? a : {}) as Record<string, unknown>; const f = (ask.film && typeof ask.film === 'object' ? ask.film : {}) as Record<string, unknown>;
        const film = { width: size(f.width, 8192), height: size(f.height, 8192), seconds: size(f.seconds, 600) };
        const card = ask.card === undefined ? undefined : cardWish(ask.card);
        const film3d = ask.what === 'film'; const tones = Object.entries(ask.colours && typeof ask.colours === 'object' ? ask.colours : {}); const colours = Object.fromEntries(tones.slice(0, 12).filter(([k, v]) => /^[a-z]{1,8}$/.test(k) && /^#[0-9a-f]{6}$/i.test(String(v)))) as Record<string, string>;
        return str(id) && str(shot) && str(maker) && (ask.what === 'picture' || ask.what === 'clip' || film3d) && (card ? ask.prompt === undefined : card === undefined && str(ask.prompt, film3d ? 200_000 : 4000)) && film.width && film.height && film.seconds && (ask.from === undefined || str(ask.from, 40)) && (ask.theirs === undefined || str(ask.theirs, 60))
            ? jobs.make(id, shot, maker, { what: ask.what as What, prompt: String(ask.prompt || ''), film, ...(card ? { card } : {}), ...(ask.from ? { from: ask.from as string } : {}), ...(film3d ? { colours, strict: ask.strict === true, ...(ask.theirs ? { theirs: ask.theirs as string } : {}) } : {}) }) : bad;
    });
    handle('lol:shots:stop', (id, shot) => (str(id) && str(shot) ? jobs.stop(id, shot) : bad));
    handle('lol:shots:took', (id, shot) => { if (str(id) && str(shot)) jobs.took(id, shot); return true; });
}
