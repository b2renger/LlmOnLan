// A film's shots drawn from the person's own Blender file (MOTION_APPS_PLAN step 3, way A; the owner's yes: 2026-12-31), or from a 3D model of theirs (.glb, .gltf,
// .obj: MOTION_IDEAS_PLAN step 2, the same day), which Blender reads into the same copy: from there on it is a Blender file like another.
//
//   refs/blender/scene-1.blend   the film's own copy of it, whole: what it links to and its pictures are inside. Made once, when the person picks the file
//   refs/blender/scene-1.md      the list the coding agent reads: the names of its things, their sizes, its cameras, what moves
//
// The person picks the file in the system's window; its address is known here only, never to the page nor to the agent, and only while the copy is made:
// what is kept is a mark of it, that knows the same file again and cannot be read back. Blender reads it once where it
// is (blenderShots.ts ▸ bring, assets/blender-shot/bring.py) and it is never written. Two shots from the same file share the copy; the same file
// picked again takes the copy's place. The copy and its list never leave this computer: they are out of the film's history (projectGit.ts, so out of a Push), the
// agent's tools are refused it (studio.ts ▸ FENCE_JS), and refs/ is not in what a share on the network shows.
import * as fs from 'fs';
import * as path from 'path';
import { createHash, randomBytes } from 'crypto';
import type { Brought } from './blenderShots';
import { straight, unkept } from './handWork';
import { Refused } from './comfyqOwn';

const DIR = ['refs', 'blender']; const OWN = /^refs\/blender\/(scene-\d{1,3})\.md$/;
/** Over this, with the pictures it uses, the person is asked before the film gets a copy. */
export const HEAVY = 500e6;
/** What the person may pick: the system's window shows these (index.ts). */
export const KINDS = ['blend', 'glb', 'gltf', 'obj'];

/** The copy that a list belongs to, whole address, or '' when the film has none (it came from another computer, or somebody took it out). */
export function blendOf(film: string, list: string): string {
    const m = OWN.exec(list); const at = m ? path.join(film, ...DIR, `${m[1]}.blend`) : ''; return at && straight(film, at) && fs.existsSync(at) ? at : '';
}

interface Part { id: string; name: string; size: number[]; moves?: number[] }
interface Thing extends Part { parts?: Part[]; more?: number }
/** A name of theirs in one line of the list, whatever is in it. */
const plain = (v: unknown) => String(v ?? '').replace(/[\p{C}`"\s]+/gu, ' ').trim().slice(0, 60);
/** PURE: the list for the coding agent, and how the scene is used: it is all that the agent knows of the file. */
export function sceneText(b: Brought): string {
    const list = <T>(v: unknown) => (Array.isArray(v) ? v as T[] : []); const num = (n: unknown) => String(Number(n) || 0);
    const one = (t: Part) => `\`${plain(t.id)}\` "${plain(t.name)}", ${list<number>(t.size).map(num).join(' x ')}${t.moves ? `, moves by itself from ${num(t.moves[0])} to ${num(t.moves[1])} s` : ''}`;
    const things = list<Thing>(b.things).flatMap((t) => [`- ${one(t)}${list<Part>(t.parts).length ? '. Its parts:' : ''}`, ...list<Part>(t.parts).map((p) => `  - ${one(p)}`), ...(t.more ? [`  - and ${num(t.more)} smaller parts`] : [])]);
    const cams = list<{ id: string; name: string; on?: boolean; moves?: boolean }>(b.cameras); const groups = list<{ id: string; name: string; n: number }>(b.groups); const lamps = Number(b.lamps) || 0; const lit = lamps > 0 || !!b.sky;
    const model = plain(list<Thing>(b.things).find((t) => Number(t.size?.[2]) > 0)?.id) || 'name';      // not a floor, which has no height
    const all = b.model ? 'theirs()' : `theirs('${model}')`;
    return `# The person's own ${b.model ? '3D model' : 'Blender scene'}

A shot whose line in film.json says \`"maker": "blender", "blender": {"from": "<this file>"}\` starts from it. LlmOnLan opens it before it runs
shots/<id>/scene.py: **all that is listed here is already there**, with its colours${lit ? ' and its light' : ''}. Never make these things again.

The words of the motion-3d skill (its part on Blender) work on them, and there are four more:

- \`theirs('${model}')\`: a thing, a part, a group or a lamp of the list, to give to camera, move, turn, size, hide. \`theirs()\`: all of them together.
- \`foot(thing)\`: where it stands, (x, y, z). Move it from there: \`x, y, z = foot(it); move(it, [(0, (x, y, z)), (2, (x + 1, y, z))])\`.
- \`hide(thing)\`: out of the picture, for a wall that stands before the camera or a thing that is not wanted.
- \`through('camera name')\`: the shot is seen by a camera of the file, in place of \`camera\`.

**One of these things, or all of them, shown for itself while it turns: \`turntable(${all})\` is the whole program.** It hides what it is not given, and brings a
studio in the film's colours: a clean ground, a soft light, a still camera that holds the thing whole, one full turn that joins its beginning. No \`ground\`, no \`light\`,
no \`camera\` beside it; 6 to 10 seconds are right. When the thing is said to lie on its side: \`turntable(${all}, up='-Y')\`, up is the side that is its top.

A camera that turns around the model where it stands: \`camera([theirs('${model}')], 'three-quarter', orbit=120)\`.
No \`ground\`: the file has its own floor, or none. ${lit ? 'No `light` either, unless the person asks for another one: `light(\'night\')` puts out the lamps of the file.' : '**The file has no lamp: write `light(\'studio\')`.**'}
You see names and sizes only. The .blend beside this list cannot be read: do not guess what a thing looks like, and say so when no name tells which one the person means.

## Its things (width x, depth y, height z, in the file's own units)

${things.join('\n') || '- nothing that is drawn'}${b.more ? `\n- and ${num(b.more)} smaller things` : ''}
${groups.length ? `\n## Its groups\n\n${groups.map((g) => `- \`${plain(g.id)}\` "${plain(g.name)}", ${num(g.n)} things`).join('\n')}\n` : ''}${cams.length ? `\n## Its cameras\n\n${cams.map((c) => `- \`${plain(c.id)}\` "${plain(c.name)}"${c.on ? ', the one in use' : ''}${c.moves ? ', it moves' : ''}`).join('\n')}\n` : ''}
## Its light

${lamps} lamp${lamps === 1 ? '' : 's'}${b.sky ? ', and a sky' : ''}
`;
}

export interface OwnScene { /** The list, in the film's folder: what a shot's line names. */ from: string; /** The file's own name, as the person knows it. */ name: string; /** Files it uses that did not come. */ missing: string[]; /** Its own programs, which do not run. */ programs: string[]; drivers: number }
type Kept = Record<string, Record<string, { mark: string } & Omit<OwnScene, 'from'>>>;
type Refusal = { ok: false; code: string; message: string; name?: string };
type Picked = ({ ok: true; again: boolean } & OwnScene) | Refusal;

export interface OwnDeps {
    folder: (projectId: string) => Promise<string | null>;
    /** The system's file window: a file, or null. */ pick: () => Promise<string | null>;
    bring: (file: string, most: number) => { over: Promise<{ said: Brought; copy: string; done: () => void }>; stop: () => void };
    /** The file of LlmOnLan's own data that knows by a mark which file each copy came from, and what the person was told of it. */ memory: string;
    heavy?: number;
}
export function createOwnBlend(deps: OwnDeps) {
    const no = (code: string, message = '', name?: string): Refusal => ({ ok: false, code, message, ...(name ? { name } : {}) }); const markOf = (file: string) => createHash('sha256').update(process.platform === 'win32' ? file.toLowerCase() : file).digest('hex');
    const known = (): Kept => { try { const t = fs.readFileSync(deps.memory, 'utf8'); return t.includes('"file":"') ? {} /* one of our trials: it held the addresses */ : JSON.parse(t) as Kept; } catch { return {}; } };
    const keep = (k: Kept) => { fs.mkdirSync(path.dirname(deps.memory), { recursive: true }); fs.writeFileSync(`${deps.memory}.tmp`, JSON.stringify(k)); fs.renameSync(`${deps.memory}.tmp`, deps.memory); };
    /** The one pick under way, and the heavy files that wait for a yes, by film. */ let now: { projectId: string; off: boolean; stop: () => void } | null = null; const heavy = new Map<string, string>();
    const here = (film: string) => { const at = path.join(film, ...DIR); try { return straight(film, at) ? fs.readdirSync(at) : []; } catch { return []; } };
    /** Whole or not at all, and without holding the window still: it may weigh gigabytes. */
    const land = async (from: string, to: string, off: () => boolean): Promise<boolean> => {
        const near = `${to}.${randomBytes(4).toString('hex')}.tmp`;      // a name that the project never lists, keeps in its history or counts (projects.ts)
        try {
            await fs.promises.copyFile(from, near); if (off()) return false;
            for (let left = 20; ; left--) try { fs.renameSync(near, to); return true; } catch (e) { if (left <= 0) throw e; await new Promise((r) => setTimeout(r, 250)); }      // a scanner looks at it for a moment
        } finally { fs.rmSync(near, { force: true }); }
    };
    return {
        /** The copies a film has. */
        async of(projectId: string): Promise<OwnScene[]> {
            const film = await deps.folder(projectId); if (!film) return []; const files = here(film); const mine = known()[projectId] || {};
            if (now?.projectId !== projectId) for (const f of files) if (/\.[0-9a-f]{8}\.tmp$/.test(f)) fs.rmSync(path.join(film, ...DIR, f), { force: true });      // a copy that a quit cut short
            return files.map((f) => /^(scene-\d{1,3})\.blend$/.exec(f)?.[1]).filter((s): s is string => !!s).map((s) => { const k = mine[s]; return { from: `refs/blender/${s}.md`, name: k?.name || `${s}.blend`, missing: k?.missing || [], programs: k?.programs || [], drivers: k?.drivers || 0 }; });
        },
        /** A file of the person's, picked now; `yes`: the heavy one they were just asked about. */
        async pick(projectId: string, yes: boolean): Promise<Picked> {
            if (now) return no('E_BUSY'); const me: { projectId: string; off: boolean; stop: () => void } = now = { projectId, off: false, stop: () => { /* nothing runs yet */ } }; let done = () => { /* nothing to throw away yet */ };
            /** What went wrong, without where their file is: the page is told its name only. */ let bare = (m: unknown) => String(m).slice(0, 300);
            try {
                const film = await deps.folder(projectId); if (!film) return no('E_ARGS', 'no such film');
                const had = heavy.get(projectId); heavy.delete(projectId); const file = yes ? had : await deps.pick(); if (!file) return no('E_CANCEL'); if (me.off) return no('E_STOPPED');
                const name = path.basename(file); const where = file.slice(0, -name.length); bare = (m) => [where, where.replace(/\\/g, '/'), where.replace(/\\/g, '\\\\')].reduce((t, w) => t.split(w).join(''), String(m)).slice(0, 300);
                if (!KINDS.includes(path.extname(name).slice(1).toLowerCase()) || !fs.statSync(file).isFile()) return no('E_KIND', name);
                const run = deps.bring(file, yes ? 0 : deps.heavy || HEAVY); me.stop = run.stop; const { said, copy, done: away } = await run.over; done = away;
                if (me.off || said.stopped) return no('E_STOPPED');
                if (said.heavy) { heavy.set(projectId, file); return no('E_HEAVY', String(said.heavy), name); }
                if (!copy) return no('E_BLENDER', bare(said.error || '?'), name);
                const dir = path.join(film, ...DIR); if (!straight(film, dir)) return no('E_LINK');
                const all = known(); const mine = all[projectId] || {}; const files = here(film); const mark = markOf(file); const old = Object.keys(mine).find((s) => mine[s].mark === mark && files.includes(`${s}.blend`));
                // A number that no shot names either: in a film from another computer the shots name lists that stayed there, and would have been drawn from this file.
                let named = ''; try { named = fs.readFileSync(path.join(film, 'film.json'), 'utf8'); } catch { /* no list of shots yet */ }
                let n = 1; while (files.some((f) => f.startsWith(`scene-${n}.`)) || named.includes(`scene-${n}.md`)) n += 1; const s = old || `scene-${n}`;
                unkept(film, ['refs/blender/*.blend', 'refs/blender/scene-[0-9]*.md']); fs.mkdirSync(dir, { recursive: true });      // out of the history before it is there
                if (!await land(copy, path.join(dir, `${s}.blend`), () => me.off)) return no('E_STOPPED');
                fs.writeFileSync(path.join(dir, `${s}.md`), sceneText(said));
                const text = (v: unknown) => (Array.isArray(v) ? v.map(plain).filter(Boolean).slice(0, 40) : []); const it = { name, missing: text(said.missing), programs: text(said.programs), drivers: Number(said.drivers) || 0 };
                keep({ ...all, [projectId]: { ...mine, [s]: { mark, ...it } } });
                return { ok: true, again: !!old, from: `refs/blender/${s}.md`, ...it };
            } catch (e) { return no(e instanceof Refused ? 'E_REFUSED' : 'E_IO', bare((e as Error).message || e)); } finally { done(); now = null; }
        },
        /** Nothing of it stays. The system's window cannot be closed from here: a file picked there after this is not read. */
        stop(projectId: string): void { heavy.delete(projectId); if (now?.projectId === projectId) { now.off = true; now.stop(); } },
    };
}
export type OwnBlend = ReturnType<typeof createOwnBlend>;

/** The page's calls: a film by its id, nothing else. */
export function installOwnBlend(own: OwnBlend, handle: (channel: string, fn: (...args: unknown[]) => unknown) => void): void {
    const id = (v: unknown): v is string => typeof v === 'string' && !!v && v.length < 300;
    handle('lol:shots:scenes', (p) => (id(p) ? own.of(p) : []));
    handle('lol:shots:scene', (p, yes) => (id(p) ? own.pick(p, yes === true) : { ok: false, code: 'E_ARGS', message: 'bad arguments' }));
    handle('lol:shots:sceneStop', (p) => { if (id(p)) own.stop(p); return true; });
}
