// A film's shot drawn by Blender, without a window (LOL_MOTION_PLAN step 7). The agent writes shots/<id>/scene.py; what runs here is
// the TEXT the panel hands over, the one it checked (film-panel.mjs says who may run it), with our own two files beside it
// (assets/blender-shot): the words it is written with, and the check. Blender runs it with the person's own rights, so nothing here
// starts by itself, and nothing starts while Preferences ▸ Blender is off.
//
// Each shot is a folder of its own in the system's temporary place, thrown away when its film is in the project. shotJobs.ts follows it.
//
// A shot may start from the person's own Blender file: from the copy that the film keeps of it (ownBlend.ts; bring() makes it here, one run too).
// Its own programs never run: --disable-autoexec, and theirs.py takes them out each time the copy is opened.
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { spawn } from 'child_process';
import { Refused } from './comfyqOwn';
import { removeTree } from './removeTree';
import type { Maker, ShotAsk, ShotLook } from './shotJobs';

/** One run of Blender: its lines as they come, its end, and the way to stop it. */
export type Run = (exe: string, args: string[], line: (l: string) => void) => { over: Promise<number | null>; kill: () => void };
const inBlender: Run = (exe, args, line) => {
    const p = spawn(exe, args, { cwd: os.tmpdir(), windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    for (const s of [p.stdout, p.stderr]) { let part = ''; s.setEncoding('utf8'); s.on('data', (d: string) => { const all = (part + d).split(/\r?\n/); part = all.pop() || ''; all.forEach(line); }); }
    return { over: new Promise((ok) => { p.on('error', (e) => { line(String(e.message)); ok(null); }); p.on('close', (code) => ok(code)); }), kill: () => { p.kill('SIGKILL'); } };
};
const LONG = 1280; /** The film's own rate: at another, a steady turn goes by jerks. */ const FPS = 30; const MOST_MS = 20 * 60_000;
/** PURE: the film's shape in Blender's pictures: 1280 on its long side, even numbers. */
export function sizeOf(film: { width: number; height: number }): { width: number; height: number } {
    const k = Math.min(1, LONG / Math.max(film.width, film.height)); const even = (n: number) => Math.max(2, Math.round(n * k / 2) * 2);
    return { width: even(film.width), height: even(film.height) };
}

/** What bring.py says of a file: too heavy to copy without a yes, not opened, or brought, with what did not come and the list for the agent (ownBlend.ts ▸ sceneText). */
export interface Brought { heavy?: number; error?: string; missing?: string[]; programs?: string[]; drivers?: number; [list: string]: unknown }
const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; } };

export interface BlenderDeps { /** Preferences ▸ Blender. */ on: () => boolean; /** The program, or null. */ find: () => string | null; /** assets/blender-shot. */ kit: string; run?: Run; /** The tests: two threads of the processor, never the graphics card. */ cpu?: boolean; mostMs?: number }

export function blenderShots(deps: BlenderDeps): Maker & { state: () => { on: boolean; here: boolean }; end: () => void; bring: (file: string, most: number) => { over: Promise<{ said: Brought; copy: string; done: () => void }>; stop: () => void } } {
    const runs = new Map<string, { dir: string; now: ShotLook; kill: () => void }>(); let n = 0; let bringing: (() => void) | null = null;
    const gone = (dir: string) => { try { removeTree(dir); } catch { /* the system empties it */ } };
    const drop = (ref: string) => { const r = runs.get(ref); if (!r) return; runs.delete(ref); r.kill(); };
    // What a quit in the middle of a drawing left there: the folders of a LlmOnLan that runs no more.
    try { for (const d of fs.readdirSync(os.tmpdir())) { const m = /^lol-blender-(\d+)-/.exec(d); if (m && !alive(Number(m[1]))) gone(path.join(os.tmpdir(), d)); } } catch { /* the system empties it */ }
    /** A folder of its own, with our files and what they are told. */
    const fresh = (files: string[], more: Record<string, string>, job: unknown) => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), `lol-blender-${process.pid}-`));
        try { for (const f of files) fs.writeFileSync(path.join(dir, f), fs.readFileSync(path.join(deps.kit, f))); for (const [f, text] of Object.entries({ ...more, 'job.json': JSON.stringify(job) })) fs.writeFileSync(path.join(dir, f), text); return dir; } catch (e) { gone(dir); throw new Refused((e as Error).message); }
    };
    const go = (at: string, dir: string, script: string, line: (l: string) => void) => (deps.run || inBlender)(at, ['-b', '--factory-startup', '--disable-autoexec', '--offline-mode', ...(deps.cpu ? ['-t', '2'] : []), '--python-exit-code', '3', '-P', path.join(dir, script), '--', dir], line);
    const told = (l: string): Record<string, unknown> => { try { return JSON.parse(l.slice(5)) as Record<string, unknown>; } catch { return {}; /* a word of its own that begins so */ } };
    const ready = () => { const at = exe(); if (!deps.on()) throw new Refused('Blender is off in Preferences'); if (!at) throw new Refused('Blender 5 is not on this computer'); if (bringing) throw new Refused('Blender is reading a file'); return at; };
    const exe = () => { const at = deps.find(); return at && at.endsWith('.app') ? path.join(at, 'Contents', 'MacOS', 'Blender') : at; };
    return {
        state: () => ({ on: deps.on(), here: !!deps.find() }),
        async start(ask: ShotAsk) {
            const at = ready(); const own = ask.theirs || null;
            const dir = fresh(['shot.py', 'lol3d.py', ...(own ? ['theirs.py'] : [])], { 'scene.py': ask.prompt }, { ...sizeOf(ask.film), fps: FPS, seconds: ask.film.seconds, colours: ask.colours || {}, strict: !!ask.strict, ...(own ? { theirs: own } : {}), ...(deps.cpu ? { cpu: true } : {}) });
            const film = path.join(dir, 'out.mp4');
            const ref = `${process.pid}-${Date.now()}-${n += 1}`; let of = Math.max(2, Math.round(ask.film.seconds * FPS));
            let said: { error?: string; closed?: string; faults?: string[]; frames?: number } = {}; let last = ''; let late = false; let stop: NodeJS.Timeout | undefined;
            const p = go(at, dir, 'shot.py', (l) => {
                const words = l.trim(); if (words) last = words;
                if (l.startsWith('SHOT ')) { said = { ...said, ...told(l) }; of = Number(said.frames) || of; return; }      // a person's file that moves keeps its own rate
                const f = /append frame (\d+)/i.exec(l); const r = runs.get(ref); if (f && r) r.now = { state: 'running', done: Number(f[1]), of };
            });
            runs.set(ref, { dir, now: { state: 'running', done: 0, of }, kill: () => { p.kill(); } });
            stop = setTimeout(() => { late = true; p.kill(); }, deps.mostMs || MOST_MS);
            void p.over.then((code) => {
                clearTimeout(stop); const r = runs.get(ref); if (!r) { gone(dir); return; }      // stopped
                r.kill = () => gone(dir); const list = (said.faults || []).map(String).slice(0, 12);
                if (code === 0 && fs.existsSync(film)) { r.now = { state: 'made', ...(list.length ? { why: list.join('\n') } : {}) }; return; }
                r.now = late ? { state: 'failed', code: 'E_LATE', why: last } : said.closed ? { state: 'failed', code: 'E_THEIRS', why: said.closed.slice(0, 300) } : said.error ? { state: 'failed', code: 'E_PROGRAM', why: said.error.slice(0, 1200) } : code === 4 && list.length ? { state: 'failed', code: 'E_FAULTS', why: list.join('\n').slice(0, 2400) } : { state: 'failed', code: 'E_BLENDER', why: last.slice(0, 300) || `exit ${code}` };
            });
            return ref;
        },
        // After a restart there is no such run: it went with LlmOnLan, and is not started again.
        async look(ref) { const r = runs.get(ref); return r ? r.now : { state: 'failed', code: 'E_CLOSED', why: 'LlmOnLan was closed' }; },
        async take(ref) { const r = runs.get(ref); if (!r) throw new Refused('LlmOnLan was closed'); return { ext: 'mp4', bytes: fs.readFileSync(path.join(r.dir, 'out.mp4')) }; },
        async stop(ref) { drop(ref); },
        over: drop,
        /** The film's own copy of a person's file, in a folder to throw away once it is in the film (`done`). One run at a time, drawings too: both fill the memory. `most`: over this weight, in bytes, it only says so (0: whatever it weighs). */
        bring(file, most) {
            const at = ready(); if (runs.size) throw new Refused('Blender draws a shot');
            const dir = fresh(['bring.py', 'lol3d.py', 'theirs.py'], {}, { theirs: file, most }); let said: Brought = {}; let last = ''; let stopped = false; let late = false;
            const p = go(at, dir, 'bring.py', (l) => { const words = l.trim(); if (words) last = words; if (l.startsWith('SHOT ')) said = told(l); });
            const stop = () => { stopped = true; p.kill(); }; bringing = stop; const timer = setTimeout(() => { late = true; p.kill(); }, deps.mostMs || MOST_MS);
            return { stop, over: p.over.then((code) => {
                clearTimeout(timer); bringing = null; const copy = path.join(dir, 'out.blend'); const whole = code === 0 && fs.existsSync(copy); if (!whole) gone(dir);
                if (stopped) said = { stopped: true }; else if (!whole && !said.heavy && !said.error) said = { error: late ? 'it took more than 20 minutes' : last.slice(0, 300) || `exit ${code}` };
                return { said, copy: whole && !stopped ? copy : '', done: () => gone(dir) };
            }) };
        },
        /** Every run, now: LlmOnLan closes, or Preferences ▸ Blender goes off. */
        end() { bringing?.(); for (const ref of [...runs.keys()]) drop(ref); },
    };
}
