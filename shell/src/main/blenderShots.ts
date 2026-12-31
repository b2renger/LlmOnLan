// A film's shot drawn by Blender, without a window (LOL_MOTION_PLAN step 7). The agent writes shots/<id>/scene.py; what runs here is
// the TEXT the panel hands over, the one it checked (film-panel.mjs says who may run it), with our own two files beside it
// (assets/blender-shot): the words it is written with, and the check. Blender runs it with the person's own rights, so nothing here
// starts by itself, and nothing starts while Preferences ▸ Blender is off.
//
// Each shot is a folder of its own in the system's temporary place, thrown away when its film is in the project. shotJobs.ts follows it.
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
const LONG = 1280; const FPS = 25; const MOST_MS = 20 * 60_000;
/** PURE: the film's shape in Blender's pictures: 1280 on its long side, even numbers. */
export function sizeOf(film: { width: number; height: number }): { width: number; height: number } {
    const k = Math.min(1, LONG / Math.max(film.width, film.height)); const even = (n: number) => Math.max(2, Math.round(n * k / 2) * 2);
    return { width: even(film.width), height: even(film.height) };
}

export interface BlenderDeps { /** Preferences ▸ Blender. */ on: () => boolean; /** The program, or null. */ find: () => string | null; /** assets/blender-shot. */ kit: string; run?: Run; /** The tests: two threads of the processor, never the graphics card. */ cpu?: boolean; mostMs?: number }

export function blenderShots(deps: BlenderDeps): Maker & { state: () => { on: boolean; here: boolean }; end: () => void } {
    const runs = new Map<string, { dir: string; now: ShotLook; kill: () => void }>(); let n = 0;
    const gone = (dir: string) => { try { removeTree(dir); } catch { /* the system empties it */ } };
    const drop = (ref: string) => { const r = runs.get(ref); if (!r) return; runs.delete(ref); r.kill(); };
    const exe = () => { const at = deps.find(); return at && at.endsWith('.app') ? path.join(at, 'Contents', 'MacOS', 'Blender') : at; };
    return {
        state: () => ({ on: deps.on(), here: !!deps.find() }),
        async start(ask: ShotAsk) {
            const at = exe(); if (!deps.on()) throw new Refused('Blender is off in Preferences'); if (!at) throw new Refused('Blender 5 is not on this computer');
            const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-blender-')); const film = path.join(dir, 'out.mp4');
            try {
                for (const f of ['shot.py', 'lol3d.py']) fs.writeFileSync(path.join(dir, f), fs.readFileSync(path.join(deps.kit, f)));
                fs.writeFileSync(path.join(dir, 'scene.py'), ask.prompt);
                fs.writeFileSync(path.join(dir, 'job.json'), JSON.stringify({ ...sizeOf(ask.film), fps: FPS, seconds: ask.film.seconds, colours: ask.colours || {}, strict: !!ask.strict, ...(deps.cpu ? { cpu: true } : {}) }));
            } catch (e) { gone(dir); throw new Refused((e as Error).message); }
            const ref = `${process.pid}-${Date.now()}-${n += 1}`; const of = Math.max(2, Math.round(ask.film.seconds * FPS));
            let said: { error?: string; faults?: string[] } = {}; let last = ''; let late = false; let stop: NodeJS.Timeout | undefined;
            const p = (deps.run || inBlender)(at, ['-b', '--factory-startup', '--offline-mode', ...(deps.cpu ? ['-t', '2'] : []), '--python-exit-code', '3', '-P', path.join(dir, 'shot.py'), '--', dir], (l) => {
                const words = l.trim(); if (words) last = words;
                if (l.startsWith('SHOT ')) { try { said = { ...said, ...JSON.parse(l.slice(5)) }; } catch { /* a word of its own that begins so */ } return; }
                const f = /append frame (\d+)/i.exec(l); const r = runs.get(ref); if (f && r) r.now = { state: 'running', done: Number(f[1]), of };
            });
            runs.set(ref, { dir, now: { state: 'running', done: 0, of }, kill: () => { p.kill(); } });
            stop = setTimeout(() => { late = true; p.kill(); }, deps.mostMs || MOST_MS);
            void p.over.then((code) => {
                clearTimeout(stop); const r = runs.get(ref); if (!r) { gone(dir); return; }      // stopped
                r.kill = () => gone(dir); const list = (said.faults || []).map(String).slice(0, 12);
                if (code === 0 && fs.existsSync(film)) { r.now = { state: 'made', ...(list.length ? { why: list.join('\n') } : {}) }; return; }
                r.now = late ? { state: 'failed', code: 'E_LATE', why: last } : said.error ? { state: 'failed', code: 'E_PROGRAM', why: said.error.slice(0, 1200) } : code === 4 && list.length ? { state: 'failed', code: 'E_FAULTS', why: list.join('\n').slice(0, 2400) } : { state: 'failed', code: 'E_BLENDER', why: last.slice(0, 300) || `exit ${code}` };
            });
            return ref;
        },
        // After a restart there is no such run: it went with LlmOnLan, and is not started again.
        async look(ref) { const r = runs.get(ref); return r ? r.now : { state: 'failed', code: 'E_CLOSED', why: 'LlmOnLan was closed' }; },
        async take(ref) { const r = runs.get(ref); if (!r) throw new Refused('LlmOnLan was closed'); return { ext: 'mp4', bytes: fs.readFileSync(path.join(r.dir, 'out.mp4')) }; },
        async stop(ref) { drop(ref); },
        over: drop,
        /** Every run, now: LlmOnLan closes, or Preferences ▸ Blender goes off. */
        end() { for (const ref of [...runs.keys()]) drop(ref); },
    };
}
