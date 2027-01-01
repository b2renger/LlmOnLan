// A film's shot changed by hand in EffectCraft, or drawn over in AniCraft (LOL_MOTION_PLAN step 4).
//
//   shots/<id>/shot.mp4                      what the shot's maker drew (the film's page writes it for a shot made of code)
//   shots/<id>/effect.ecproj, effect.mp4     the work in EffectCraft, on shot.mp4, and what it gives
//   shots/<id>/drawing.anicraft, over.webp   the drawing in AniCraft, over pictures of the shot, and what it gives
//
// The person presses Save in the program, and that is all: this file sees that the work is newer than what it gives, and has the
// program's own command line draw it again. The same rule serves a shot its maker made again (shot.mp4 is then the newer one), so
// the work done by hand goes on the new shot, and a work saved while LlmOnLan was closed.
//
// A person's work is theirs: it is made once, then never written while the program we opened it in is open.
//
// A work names the files it is made of, and it is not always the person's: a film can come from somebody else, and the coding agent
// writes in its folder. So nothing is drawn by itself that would reach out of the film's folder (`reach`): never to another computer,
// and to another place of this one only what the person's own work, opened from here, named. Nothing is written through a link.
import { execFile, spawn, type ChildProcess } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { APPS, findApp, macNeeds } from './appsDoor';
import { removeTree } from './removeTree';

export type HandApp = 'effectcraft' | 'anicraft';
const WORK: Record<HandApp, { file: string; gives: string; on: string[] }> = {
    effectcraft: { file: 'effect.ecproj', gives: 'effect.mp4', on: ['shot.mp4'] },
    anicraft: { file: 'drawing.anicraft', gives: 'over.webp', on: [] },
};
const SHOT = /^[a-z0-9][a-z0-9-]{0,60}$/;
const GUIDE = 'The shot (a guide)'; const RATE = 12;      // the drawing's pictures a second; the film page gives its guide at the same rate (lol-film.mjs)
const MOST = 400 * 1048576;

export interface HandDeps {
    /** The folder of a project, or null. */
    folder: (projectId: string) => Promise<string | null>;
    emit: (m: { projectId: string; shotId: string; app: HandApp; state: 'drawing' | 'done' | 'failed' | 'closed'; code?: string; why?: string }) => void;
    /** The file of LlmOnLan's own data (never the project's) that remembers which files from elsewhere each work opened from here named. */
    memory: string;
    /** Runs an app's command line in a folder and gives what it printed. */
    run?: (cli: string, args: string[], cwd?: string) => Promise<string>;
    /** The command line of an app, or null when it is not here. */
    find?: (app: HandApp) => string | null;
    /** Opens the app's own window on a file. */
    show?: (cli: string, app: HandApp, file: string) => ChildProcess;
    /** The files made of a person's table (tables.ts): is there one in this folder of a film, and: this one is. */
    tables?: { seen: (projectId: string, under: string) => boolean; mark: (bytes: Buffer) => void };
    everyMs?: number;
    platform?: NodeJS.Platform;
}
export interface HandFilm { width: number; height: number; seconds: number }
type Answer = { ok: true } | { ok: false; code: string; message: string };
const no = (code: string, message: string): Answer => ({ ok: false, code, message });

const row = (app: HandApp) => APPS.find((a) => a.id === app)!;
/** The app's window, on this file. On a Mac the system opens it, by the app's name, and `-W` stays until the app is quit: without it we never know. */
function showApp(cli: string, app: HandApp, file: string): ChildProcess {
    const p = process.platform === 'darwin' ? spawn('open', ['-W', '-a', row(app).name, file], { stdio: 'ignore' })
        : spawn(cli.replace(/-cli(\.exe)?$/, '$1'), [file], { detached: true, stdio: 'ignore', cwd: path.dirname(file) });
    p.unref(); return p;
}
const runCli = (cli: string, args: string[], cwd = os.tmpdir()) => new Promise<string>((ok, bad) => {
    execFile(cli, args, { timeout: 15 * 60_000, windowsHide: true, maxBuffer: 64 * 1048576, cwd }, (e, out, err) => {
        if (!e) { ok(String(out)); return; }
        const said = String(err || e.message).split('\n').map((l) => l.trim()).filter((l) => l && !/^\d{4}-\d\d-\d\dT.* (WARN|INFO|DEBUG) /.test(l)).pop() || e.message;
        bad(new Error(said.slice(0, 300)));
    });
});
const when = (p: string) => { try { return fs.lstatSync(p).mtimeMs; } catch { return 0; } };
export const inside = (dir: string, p: string) => { const to = path.relative(dir, p); return !path.isAbsolute(to) && to.split(path.sep)[0] !== '..'; };
/** Whether the way from a folder to what is in it has no link (nor junction). The link is not followed to know: it may lead to another computer. */
export function straight(dir: string, p: string): boolean {
    let at = dir;
    for (const step of path.relative(dir, p).split(path.sep)) { at = path.join(at, step); try { if (fs.lstatSync(at).isSymbolicLink()) return false; } catch { return true; /* not there, nor what is under it */ } }
    return true;
}
/** Where a person's words stand in EffectCraft's file (0.27.0): never an address. */
const WORDS = new Set(['name', 'text', 'comment', 'url']);
/** The files that hold all they show. A 3D model, a colour configuration or another project names files in its turn. */
const WHOLE = /\.(?:mp4|m4v|mov|webm|mkv|avi|png|jpe?g|webp|gif|tiff?|bmp|tga|exr|hdr|dpx|wav|mp3|aiff?|m4a|aac|flac|ogg|opus|cube|look|3dl)$/i;
/** What a work names out of the film's folder: an address of the network, or files elsewhere on this computer. EffectCraft keeps an
 *  address under many keys (a footage, each picture of a sequence, a proxy, and any effect's own value: a colour table, a look), and
 *  guards the first three only, so every text that is not a person's words is taken for one. AniCraft's holds its pictures and sounds; it
 *  names one kind of file, a layer's film to trace over. On Windows, asking whether an address of the network exists is already signing in
 *  there: nothing is asked of the disk before the address is known to be in the film's folder. */
export function reach(app: HandApp, text: string, dir: string, film: string): { network: string; outside: string[] } {
    let work: unknown = null; try { work = JSON.parse(text); } catch (e) { if (app === 'effectcraft') throw e; /* AniCraft says it itself */ }
    const named = new Set<string>();
    const walk = (v: unknown, key: string, above: string): void => {
        if (typeof v === 'string') { if (v.trim() && v.length < 32768 && (app === 'effectcraft' || (key === 'path' && above === 'video'))) named.add(v.trim()); }
        else if (Array.isArray(v)) for (const x of v) walk(x, key, above);
        else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (app !== 'effectcraft' || !(k === 'ui' /* what its window shows of a value */ || (WORDS.has(k) && typeof x === 'string'))) walk(x, k, key);
    };
    walk(work, '', '');
    const films = [film]; try { films.push(fs.realpathSync.native(film)); } catch { /* it is the one we were given */ }
    const outside: string[] = [];
    for (const said of named) {
        const at = said.replace(/^(?:[\\/]{2}\?|[\\/]\?\?)[\\/](?=[a-z]:)/i, '');      // Windows' long form of an address on this computer
        const whole = path.resolve(dir, at); const own = path.isAbsolute(at) || !/^[\\/]/.test(at) ? films.find((f) => inside(f, whole)) : undefined;
        if (/^[a-z][a-z0-9+.-]+:[\\/]{2}/i.test(at) || (!own && /^(?:[\\/]{2}|[\\/]\?\?[\\/])/.test(at))) return { network: said, outside: [] };
        let ours = !!own && !/^file:/i.test(at) && straight(own, whole);
        if (ours) try { ours = !fs.statSync(whole).isFile() || WHOLE.test(whole); } catch { /* no such file: nothing to read */ }
        if (!ours) outside.push(said);
    }
    return { network: '', outside };
}
/** A film's history keeps what a person or the agent made, not what is drawn again from it. */
export function unkept(film: string, lines: string[]): void {
    const f = path.join(film, '.gitignore'); if (!straight(film, f)) return; let had = ''; try { had = fs.readFileSync(f, 'utf8'); } catch { /* none yet */ }
    const more = lines.filter((l) => !had.split(/\r?\n/).includes(l)); if (more.length) fs.writeFileSync(f, `${had}${had && !had.endsWith('\n') ? '\n' : ''}${more.join('\n')}\n`);
}
/** In its place at once: what plays the film never reads half a file. The program that shows it may hold it for a moment; it is not put there any more when `wanted` says so meanwhile. */
export async function put(from: string, to: string, wanted = () => true): Promise<void> {
    const near = `${to}.handwork.tmp`; fs.rmSync(near, { force: true }); fs.copyFileSync(from, near, fs.constants.COPYFILE_EXCL);
    for (let left = 20; ; left--) {
        if (!wanted()) { fs.rmSync(near, { force: true }); return; }
        try { fs.renameSync(near, to); return; } catch (e) { if (left <= 0) { fs.rmSync(near, { force: true }); throw e; } await new Promise((r) => setTimeout(r, 250)); }
    }
}
/** PURE: an EffectCraft project keeps the whole address of the shot. A film whose folder moved, or was copied, must show its own: the
 *  address becomes the file's name alone, which EffectCraft reads from the project's folder. The rest of the text is not touched. */
export function relinked(text: string, dir: string): string {
    return text.replace(/("path"\s*:\s*)("(?:[^"\\]|\\.)*")/g, (all, key: string, value: string) => {
        let at = ''; try { at = JSON.parse(value) as string; } catch { return all; }
        const parts = at.split(/[\\/]/);
        return parts.length > 1 && parts[parts.length - 1] === 'shot.mp4' && parts[parts.length - 2] === path.basename(dir) && path.resolve(at) !== path.resolve(dir, 'shot.mp4') ? `${key}"shot.mp4"` : all;
    });
}
/** PURE: the steps that put the shot's pictures under the drawing, on a locked layer that no export shows. `old`: the guide there already.
 *  x and y are where the picture's top left corner goes: AniCraft places an imported picture by that corner, whatever its scale. */
export function guideSteps(files: string[], film: HandFilm, scale: number, old: { layer: number; bitmaps: number[] } | null): Array<{ cmd: string; params: Record<string, unknown> }> {
    const step = (cmd: string, params: Record<string, unknown>) => ({ cmd, params });
    return [
        ...(old ? [step('layer.select', { layer: old.layer }), step('layer.toggle_lock', { layer: old.layer, on: false }), ...(old.bitmaps.length ? [step('library.delete', { items: old.bitmaps.map((bitmap) => ({ bitmap })), confirm: true })] : [])] : [step('layer.rename', { name: GUIDE })]),
        step('timeline.insert_blank_keyframe', { frame: 0, count: files.length, advance: false }),
        ...files.flatMap((f, i) => [step('timeline.goto', { frame: i }), step('file.import', { path: f, layer: 'active' }), step('element.set_transform', { sx: scale, sy: scale, x: 0, y: 0 })]),
        step('layer.set_properties', { type: 'guide', locked: true }),
        ...(old ? [] : [step('layer.new', { name: 'My drawing' })]),
        step('timeline.goto', { frame: 0 }),
    ];
}

export function createHandWork(deps: HandDeps) {
    const find = deps.find || ((app: HandApp) => findApp(row(app)));
    const show = deps.show || showApp; const run = deps.run || runCli; const mac = (deps.platform || process.platform) === 'darwin';
    /** The works open in a window we opened; on a Mac, until the program itself is quit. */ const open = new Map<string, ChildProcess>();
    /** What a work and its shot were when it was last drawn, or made by us, or failed: nothing to do until they change. */ const seen = new Map<string, string>();
    /** The same, at the look before: a program that is still writing changes between two looks. */ const last = new Map<string, string>();
    /** The works the person has in hand: opened from here, and not closed that we know. */ const theirs = new Set<string>();
    /** Those we do not draw by ourselves: said again each time their film comes on screen. */ const waiting = new Set<string>();
    let watched = ''; let busy = false;

    const filmOf = (dir: string) => path.join(dir, '..', '..');
    const LINK = no('E_LINK', 'a link to another place');
    /** The folder of a shot, in the film's own: what is written there goes nowhere else. */
    const place = async (projectId: string, shotId: string): Promise<string | Answer> => {
        const dir = SHOT.test(shotId) ? await deps.folder(projectId) : null; if (!dir) return no('E_ARGS', 'no such shot');
        const at = path.join(dir, 'shots', shotId); return straight(dir, at) ? at : LINK;
    };
    /** The shot as a film, and what EffectCraft makes of it, show the table that a file of its folder was made of: they are marked too (tables.ts). */
    const tabled = (projectId: string, dir: string, bytes: () => Buffer) => { if (deps.tables && deps.tables.seen(projectId, path.join('shots', path.basename(dir)))) deps.tables.mark(bytes()); };
    const known = (): Record<string, string[]> => { try { return JSON.parse(fs.readFileSync(deps.memory, 'utf8')) as Record<string, string[]>; } catch { return {}; } };
    /** The work is the person's as it is now: what it names elsewhere on this computer may be read. */
    function trust(app: HandApp, file: string): void {
        try {
            const { outside } = reach(app, fs.readFileSync(file, 'utf8'), path.dirname(file), filmOf(path.dirname(file))); const all = known();
            if (JSON.stringify(all[file] || []) === JSON.stringify(outside)) return;
            const next = Object.fromEntries(Object.entries({ ...all, [file]: outside }).filter(([f, l]) => l.length && fs.existsSync(f)));
            fs.mkdirSync(path.dirname(deps.memory), { recursive: true }); fs.writeFileSync(`${deps.memory}.tmp`, JSON.stringify(next)); fs.renameSync(`${deps.memory}.tmp`, deps.memory);
        } catch { /* it asks to be opened again */ }
    }
    /** Why a work is not drawn by itself, or nothing. */
    function held(app: HandApp, file: string): { code: string; why: string } | null {
        const { network, outside } = reach(app, fs.readFileSync(file, 'utf8'), path.dirname(file), filmOf(path.dirname(file))); if (network) { waiting.add(file); return { code: 'E_NETWORK', why: network }; }
        if (theirs.has(file)) { trust(app, file); return null; }
        const mine = known()[file] || []; const other = outside.find((f) => !mine.includes(f)); if (!other) return null;
        waiting.add(file); return { code: 'E_OUTSIDE', why: other };
    }
    const stamp = (dir: string, app: HandApp) => [WORK[app].file, ...WORK[app].on].map((f) => when(path.join(dir, f))).join(' ');
    const inTemp = async <T>(fn: (tmp: string) => Promise<T>): Promise<T> => { const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-hand-')); try { return await fn(tmp); } finally { try { removeTree(tmp); } catch { /* the system empties it */ } } };
    function relink(dir: string): void {
        const f = path.join(dir, WORK.effectcraft.file); const text = fs.readFileSync(f, 'utf8'); const next = relinked(text, dir);
        if (next !== text) { fs.rmSync(`${f}.handwork.tmp`, { force: true }); fs.writeFileSync(`${f}.handwork.tmp`, next, { flag: 'wx' }); fs.renameSync(`${f}.handwork.tmp`, f); }
    }
    /** The drawing's file with the shot of today under it, and the person's layers as they are. */
    async function guide(cli: string, dir: string, film: HandFilm, pictures: Uint8Array[]): Promise<void> {
        await inTemp(async (tmp) => {
            const file = path.join(dir, WORK.anicraft.file); const from = path.join(tmp, 'from.anicraft'); const to = path.join(tmp, 'to.anicraft');
            const files = pictures.map((p, i) => { const f = path.join(tmp, `shot-${String(i + 1).padStart(4, '0')}.png`); fs.writeFileSync(f, p); return f.replace(/\\/g, '/'); });
            let old: { layer: number; bitmaps: number[] } | null = null;
            if (fs.existsSync(file)) {
                fs.copyFileSync(file, from);
                const info = JSON.parse(await run(cli, ['info', from])) as { layers: Array<{ id: number; name: string }> }; const layer = info.layers.find((l) => l.name === GUIDE);
                if (!layer) return;      // the person took the guide off
                const items = JSON.parse(await run(cli, ['exec', from, 'library.items', '{}'])) as { items: Array<{ bitmap?: number; name: string }> };
                old = { layer: layer.id, bitmaps: items.items.filter((i) => i.bitmap !== undefined && /^shot-\d{4}\.png/.test(i.name)).map((i) => i.bitmap!) };
            } else await run(cli, ['new', '--out', from, '--width', String(film.width), '--height', String(film.height), '--fps', String(RATE)]);
            const wide = pictures.length ? new DataView(pictures[0].buffer, pictures[0].byteOffset).getUint32(16) : film.width;      // a PNG says its width there
            const script = path.join(tmp, 'steps.json'); fs.writeFileSync(script, JSON.stringify(guideSteps(files, film, film.width / wide, old)));
            await run(cli, ['run', from, script, '--save', to]); await put(to, file);
        });
    }

    async function drawAgain(projectId: string, dir: string, app: HandApp): Promise<void> {
        const shotId = path.basename(dir); const w = WORK[app]; const file = path.join(dir, w.file); const mark = stamp(dir, app); const at = Math.max(...mark.split(' ').map(Number));
        seen.set(file, mark);
        const cli = find(app); if (!cli) return;
        deps.emit({ projectId, shotId, app, state: 'drawing' });
        try {
            if (app === 'effectcraft' && !open.has(file)) relink(dir);
            const no_ = held(app, file); if (no_) { deps.emit({ projectId, shotId, app, state: 'failed', ...no_ }); return; }
            await inTemp(async (tmp) => {
                const out = path.join(tmp, w.gives);
                if (app === 'effectcraft') {
                    // The composition made with the project is its first one: a person may add others to it.
                    const items = (JSON.parse(fs.readFileSync(file, 'utf8')) as { items: Record<string, { id: number; kind: { type: string } }> }).items;
                    const comp = Object.values(items).filter((i) => i.kind.type === 'Comp').map((i) => i.id).sort((a, b) => a - b)[0];
                    if (comp === undefined) throw new Error('no composition in effect.ecproj');
                    await run(cli, ['render', '--project', file, '--comp', String(comp), '--out', out, '--format', 'h264', '--audio', 'off'], dir);
                } else await run(cli, ['webp', '--out', out, file], dir);
                if (app === 'effectcraft') tabled(projectId, dir, () => fs.readFileSync(out)); await put(out, path.join(dir, w.gives)); fs.utimesSync(path.join(dir, w.gives), at / 1000, at / 1000);
            });
            seen.set(file, stamp(dir, app)); unkept(filmOf(dir), [`shots/*/${WORK.effectcraft.gives}`, `shots/*/${WORK.anicraft.gives}`]);
            deps.emit({ projectId, shotId, app, state: 'done' });
        } catch (e) { deps.emit({ projectId, shotId, app, state: 'failed', why: String((e as Error).message || e) }); }
    }
    /** The works of the film on screen that are newer than what they give. */
    async function look(): Promise<void> {
        if (busy || !watched) return;
        busy = true;
        try {
            const projectId = watched; const dir = await deps.folder(projectId); if (!dir) return;
            const shots = path.join(dir, 'shots');
            for (const id of straight(dir, shots) && fs.existsSync(shots) ? fs.readdirSync(shots).filter((n) => SHOT.test(n)) : []) for (const app of Object.keys(WORK) as HandApp[]) {
                const at = path.join(shots, id); const file = path.join(at, WORK[app].file);
                if (!straight(dir, file)) { if (!seen.has(file)) { seen.set(file, ''); waiting.add(file); deps.emit({ projectId, shotId: id, app, state: 'failed', code: 'E_LINK' }); } if (!straight(dir, at)) break; continue; }
                if (!when(file)) continue;
                const mark = stamp(at, app); const newest = Math.max(...mark.split(' ').map(Number));
                if (seen.get(file) === mark || when(path.join(at, WORK[app].gives)) + 2 >= newest) continue;
                if (last.get(file) !== mark) { last.set(file, mark); continue; }
                await drawAgain(projectId, at, app); if (watched !== projectId) return;
            }
        } catch { /* a folder that moves: the next look sees it */ } finally { busy = false; }
    }
    const timer = setInterval(() => { void look(); }, deps.everyMs || 1000); timer.unref?.();

    return {
        /** The two programs: here or not, and what a Mac still needs. */
        apps: () => (Object.keys(WORK) as HandApp[]).map((id) => ({ id, name: row(id).name, here: !!find(id), page: row(id).page || '', needs: find(id) ? '' : macNeeds(row(id)) })),
        /** The film on screen: its works are drawn again when they change. */
        watch: (projectId: string) => { if (projectId && projectId !== watched) { for (const f of waiting) seen.delete(f); waiting.clear(); } watched = projectId; void look(); },
        /** A shot made of code, drawn as a film by its page. */
        async base(projectId: string, shotId: string, film: Uint8Array): Promise<Answer> {
            const dir = await place(projectId, shotId); if (typeof dir !== 'string') return dir;
            if (film.length < 100 || film.length > MOST || Buffer.from(film.subarray(4, 8)).toString('latin1') !== 'ftyp') return no('E_ARGS', 'not an .mp4');
            try { fs.mkdirSync(dir, { recursive: true }); await inTemp(async (tmp) => { const f = path.join(tmp, 'shot.mp4'); fs.writeFileSync(f, film); tabled(projectId, dir, () => Buffer.from(film)); await put(f, path.join(dir, 'shot.mp4')); }); unkept(filmOf(dir), [`shots/${shotId}/shot.mp4`]); return { ok: true }; } catch (e) { return no('E_IO', (e as Error).message); }
        },
        /** The shot in the program's window: its work as it was left, or a new one. */
        async open(projectId: string, shotId: string, app: HandApp, film: HandFilm, pictures: Uint8Array[] = []): Promise<Answer> {
            const dir = await place(projectId, shotId); if (typeof dir !== 'string') return dir; if (!WORK[app]) return no('E_ARGS', 'no such app');
            const cli = find(app); if (!cli) return no('E_APP', `${row(app).name} is not on this computer`);
            const file = path.join(dir, WORK[app].file); const again = open.has(file); if (again && !mac) return no('E_OPEN', `it is open in ${row(app).name}`);
            if (!straight(dir, file)) return LINK;
            try {
                if (fs.existsSync(file)) { const { network } = reach(app, fs.readFileSync(file, 'utf8'), dir, filmOf(dir)); if (network) return no('E_NETWORK', network); }
                fs.mkdirSync(dir, { recursive: true });
                if (again) { /* a Mac's program runs on without its window: it is asked for the file again, and nothing is written under it */ }
                else if (app === 'anicraft') await guide(cli, dir, film, pictures);
                else if (fs.existsSync(file)) relink(dir);
                else {
                    const shot = path.join(dir, 'shot.mp4'); if (!fs.existsSync(shot)) return no('E_MISSING', 'the shot has no film yet');
                    await inTemp(async (tmp) => {
                        const made = path.join(tmp, WORK[app].file); const { width, height, seconds } = film;
                        await run(cli, ['run', 'file.import', JSON.stringify({ paths: [shot] }), 'comp.new', JSON.stringify({ name: 'Shot', width, height, frameRate: 30, duration: seconds }), 'layer.addItem', JSON.stringify({ item: 1 }), '--empty', '--save-as', made]);
                        await put(made, file);
                    });
                }
                if (waiting.delete(file)) seen.delete(file); else if (!again) seen.set(file, stamp(dir, app));      // as we leave it, there is nothing in it to draw
                const p = show(cli, app, file);
                if (!again) { open.set(file, p); p.once('exit', () => { trust(app, file); theirs.delete(file); open.delete(file); deps.emit({ projectId, shotId, app, state: 'closed' }); void look(); }); }
                const failed = await new Promise<Error | null>((done) => { p.once('error', done); p.once('spawn', () => done(null)); });
                if (failed) { if (!again) open.delete(file); return no('E_APP', failed.message); }
                theirs.add(file); trust(app, file);
                return { ok: true };
            } catch (e) { return no('E_IO', String((e as Error).message || e)); }
        },
        stop: () => { clearInterval(timer); watched = ''; },
        look,
    };
}
export type HandWork = ReturnType<typeof createHandWork>;

/** The page's calls, each argument checked here: nothing of what a page sends is taken as it comes. */
export function installHandWork(hand: HandWork, handle: (channel: string, fn: (...args: unknown[]) => unknown) => void): void {
    const str = (v: unknown): v is string => typeof v === 'string' && v.length < 300;
    const bytes = (v: unknown) => (v instanceof ArrayBuffer ? new Uint8Array(v) : ArrayBuffer.isView(v) ? new Uint8Array(v.buffer, v.byteOffset, v.byteLength) : null);
    const size = (v: unknown, most: number) => (typeof v === 'number' && v > 0 && v <= most ? v : 0);
    const bad = no('E_ARGS', 'bad arguments');
    handle('lol:hand:apps', () => hand.apps());
    handle('lol:hand:watch', (id) => { hand.watch(str(id) ? id : ''); return true; });
    handle('lol:hand:base', (id, shot, film) => { const b = bytes(film); return str(id) && str(shot) && b ? hand.base(id, shot, b) : bad; });
    handle('lol:hand:open', (id, shot, app, film, pictures) => {
        const f = (film && typeof film === 'object' ? film : {}) as Record<string, unknown>; const of = { width: size(f.width, 8192), height: size(f.height, 8192), seconds: size(f.seconds, 600) };
        const list = (Array.isArray(pictures) ? pictures.slice(0, 720) : []).map(bytes).filter((b): b is Uint8Array => !!b && b.length > 24 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47);
        return str(id) && str(shot) && (app === 'effectcraft' || app === 'anicraft') && of.width && of.height && of.seconds ? hand.open(id, shot, app, of, list) : bad;
    });
}
