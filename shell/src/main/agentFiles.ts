// The tool `files` of the coding agent (AGENT_COMMANDS_PLAN step 1, approved by the owner 2026-12-31): list, make a folder,
// move or rename, copy, delete, in the project it works in. LOL Vibe's agent and LOL Motion's have it, with no question.
//
// The agent asks (studio.ts ▸ FILES_JS), and it is done here, in LlmOnLan's own process: neither dsh's sandbox nor the fence
// sees it, so the checks of this file are the only wall.
//   - Inside the project, by a way with no link on it. A folder that holds a link is not touched either.
//   - Never .git, project.json, nor a .blend: a film's copy of the person's scene, moved, would enter the history and a Push.
//   - In a film, nor its texts, its shots, or a picture or a sound that they name: *Redo this shot* puts the texts back as they
//     were, not the files. A program copied into a shot's folder would pass for one that our agent wrote.
//   - No name already taken is written over.
//   - Only what History holds is deleted: what .gitignore names, or projectGit.ts keeps on this computer (HERE_ONLY), could not
//     come back. Nor is that moved or copied: under another name it would enter History, then a Push (a key, a private folder),
//     and *Go back* would take it away.
//   - One thing comes from outside: `copy` takes the page that comes with a skill, "skill:webxr-quest/hands.html" (broughtBy, 2027-01-01).
//   - Each act is done in the project's line of versions (studio.ts ▸ recorded): the version made here before a delete is in that turn.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { straight } from './handWork';
import { AGENT, commitAll, leftOut, notInHistory } from './projectGit';
import { MAX_BYTES_PER_PROJECT, MAX_FILES_PER_PROJECT } from './projects';
import { BROUGHT, MAX_ABS_LEN, validateRel } from './projectsPath';
import { removeTree } from './removeTree';

export interface FilesOptions {
    /** A path as the project sees it (studio.ts relPath). */
    rel: (p: string) => string;
    /** Why nothing may change in this reply ('' when it may): a plan, or a history that could not be written. */
    not: string;
    /** The person's Stop. */
    stopped: () => boolean;
    /** The skills' folder (DATA_DIR/skills), for `copy`. */
    skills?: string;
}
type Said = { ok: boolean; text: string };
/** `rel` as it was asked, `real` with the names the disk has: GIT~1 is .git on Windows. */
interface Place { abs: string; rel: string; real: string }
interface Entry { rel: string; kind: 'file' | 'folder' | 'link'; size: number; at: number }
/** A sentence for the agent: it is the tool's error, and the step log shows it (one line). */
class No extends Error {}

/** The most lines of one list. */
const LINES = 200;
/** The most a folder may hold to be looked through. */
const MOST = 20000;
const WORDS = new Map([['list', 'list'], ['folder', 'make folder'], ['move', 'move'], ['copy', 'copy'], ['delete', 'delete']]);
const FILM = /^(film\.json|index\.html|look\.mjs|subject\.md|shots|refs\/(blender|annotations))(\/|$)/i;

const look = (p: string): fs.Stats | null => { try { return fs.lstatSync(p); } catch { return null; } };
const isFolder = (p: string): boolean => !!look(p)?.isDirectory();
const slashes = (p: string): string => p.split(path.sep).join('/');

/** PURE: how the step log names an act: "move", "a.jpg → photos/a.jpg". */
export function filesStep(a: any, rel: (p: string) => string): { name: string; target: string } {
    const one = (p: unknown): string => (typeof p === 'string' ? rel(p) : '');
    const name = WORDS.get(String(a?.action)) || 'files';
    return { name, target: [one(a?.path) || (name === 'list' ? 'the project' : ''), name === 'move' || name === 'copy' ? one(a?.to) : ''].filter(Boolean).join(' → ') };
}

/** Where a path of the agent's is. Throws when that is not in the project, or behind a link. */
function place(dir: string, asked: unknown, o: FilesOptions): Place {
    const given = String(asked ?? '').trim();
    const top = fs.realpathSync.native(dir);
    if (!given || (path.isAbsolute(given) && [dir, top].some((t) => path.relative(t, given) === ''))) return { abs: dir, rel: '', real: '' };
    const p = o.rel(given).replace(/\\/g, '/');
    const steps = p.split('/').filter((s) => s && s !== '.');
    if (p.startsWith('/') || /^[a-z]:/i.test(p) || steps.includes('..')) throw new No(`only files inside this project (${given} is outside).`);
    if (/[\p{Cc}:]/u.test(p)) throw new No(`${given} is not a name a file can have here.`);
    let abs = dir;
    for (const s of steps) {
        let next = path.join(abs, s);
        // An accent has two spellings: a name that comes from a Mac is not the one the model writes.
        if (!look(next) && isFolder(abs)) next = path.join(abs, fs.readdirSync(abs).find((n) => n.normalize('NFC') === s.normalize('NFC')) || s);
        abs = next;
    }
    if (abs !== dir && !straight(dir, abs)) throw new No(`${given} is a link to another place, or behind one: the person looks after it.`);
    const rest: string[] = [];
    let cur = abs;
    while (!look(cur) && cur !== dir) { rest.unshift(path.basename(cur)); cur = path.dirname(cur); }
    const real = slashes(path.relative(top, path.join(fs.realpathSync.native(cur), ...rest)));
    if (real.split('/').includes('..') || path.isAbsolute(real)) throw new No(`only files inside this project (${given} is outside).`);
    return { abs, rel: slashes(path.relative(dir, abs)), real };
}

/** What is under a folder, each folder followed by what it holds. A link is named and never followed, .git never entered.
 *  `forList`: as the person's own list of files, without .git and project.json. */
function under(dir: string, rel: string, forList = false): Entry[] {
    const out: Entry[] = [];
    const walk = (at: string): void => {
        let names: string[] = [];
        try { names = fs.readdirSync(path.join(dir, at)).sort(); } catch { return; }
        for (const n of names) {
            if (out.length > MOST) return;
            const rel = at ? `${at}/${n}` : n;
            const s = look(path.join(dir, rel));
            const history = n.toLowerCase() === '.git';
            if (!s || (forList && (history || rel === 'project.json'))) continue;
            out.push({ rel, kind: s.isSymbolicLink() ? 'link' : s.isDirectory() ? 'folder' : 'file', size: s.size, at: s.mtimeMs });
            if (s.isDirectory() && !history && !(forList && BROUGHT.includes(n))) walk(rel);
        }
    };
    walk(rel);
    return out;
}

/** Why the agent leaves this place alone, or ''. */
function ours(real: string, film: boolean): string {
    if (/(^|\/)\.git(\/|$)/i.test(real) || /^project\.json$/i.test(real)) return 'the project\'s history (.git) and its settings (project.json) are kept by LlmOnLan.';
    if (/\.blend(\.[0-9a-f]{8}\.tmp)?$/i.test(real)) return 'a Blender file stays where it is: the person looks after it.';
    if (film && FILM.test(real)) return 'the film keeps its texts, its shots and its marks where they are; write and edit change its texts.';
    return '';
}

/** The text of the film that names this file, or a file of this folder, or ''.
 *  ponytail: it reads words. A name that a shot builds from parts (`refs/${n}.jpg`) is not seen. */
function namedBy(dir: string, p: Place): string {
    const at = (isFolder(p.abs) ? `${p.real}/` : p.real).normalize('NFC');
    const texts = ['film.json', 'look.mjs', ...under(dir, 'shots').filter((e) => e.kind === 'file' && /\.(mjs|py)$/i.test(e.rel)).map((e) => e.rel)];
    return texts.find((f) => {
        let text = '';
        try { text = fs.readFileSync(path.join(dir, f), 'utf8').normalize('NFC'); } catch { return false; }
        return text.includes(at) || text.includes(encodeURI(at));
    }) || '';
}

/** The file or the folder an act takes, and all it holds. Throws when one of them is not the agent's to take. */
function taken(dir: string, asked: unknown, film: boolean, o: FilesOptions): Place & { files: Entry[] } {
    const p = place(dir, asked, o);
    if (!p.real) throw new No('give the path of a file or a folder of this project.');
    const s = look(p.abs);
    if (!s) throw new No(`there is no ${p.rel} here: list gives the names.`);
    const all: Entry[] = [{ rel: p.real, kind: s.isDirectory() ? 'folder' : 'file', size: s.size, at: s.mtimeMs }, ...(s.isDirectory() ? under(dir, p.real) : [])];
    if (/(^|\/)\.gitignore$/i.test(p.real)) throw new No('.gitignore stays where it is: it keeps files out of History. write and edit change it.');
    if (all.length > MOST) throw new No(`${p.rel} holds too many files: the person looks after it.`);
    for (const e of all) {
        const why = e.kind === 'link' ? 'a link to another place: the person looks after it.' : ours(e.rel, film);
        if (why) throw new No(e.rel === p.real ? why : `it holds ${e.rel}: ${why}`);
    }
    return { ...p, files: all.filter((e) => e.kind === 'file') };
}

/** Where it goes: a name that is free, and that Windows and a Mac both take. Its folder is made. */
function free(dir: string, asked: unknown, film: boolean, o: FilesOptions, from?: Place): Place {
    let p = place(dir, asked, o);
    const same = (): boolean => { const a = from && look(from.abs); const b = look(p.abs); return !!a && !!b && a.ino === b.ino && a.dev === b.dev && from!.rel.toLowerCase() === p.rel.toLowerCase(); };
    // Into a folder that is there, or that the "/" at the end announces; not A.JPG → a.jpg, one file on Windows and on a Mac.
    if (from && (/[\\/]$/.test(String(asked).trim()) || (isFolder(p.abs) && !same()))) p = place(dir, [p.rel, path.basename(from.abs)].filter(Boolean).join('/'), o);
    if (!p.real) throw new No('give a path inside the project.');
    const why = ours(p.real, film);
    if (why) throw new No(why);
    if (from && `${p.real}/`.startsWith(`${from.real}/`) && p.real !== from.real) throw new No(`${p.rel} is inside ${from.rel} itself.`);
    // A name that does not change is not judged: only where it goes.
    const steps = p.rel.split('/');
    const v = validateRel(from && steps[steps.length - 1] === path.basename(from.abs) ? [...steps.slice(0, -1), 'x'].join('/') : p.rel, { maxDepth: 12 });
    if (!v.ok && v.code !== 'E_EXT') throw new No(`${p.rel} cannot be a name here: ${v.message}.`);
    if (p.abs.length > MAX_ABS_LEN) throw new No(`${p.rel} is too long a name for this computer.`);
    if (look(p.abs) && !same()) throw new No(`the name ${p.rel} is taken, and nothing is written over: choose another one, or move that one first.`);
    fs.mkdirSync(path.dirname(p.abs), { recursive: true });
    return p;
}

/** "skill:<its name>/<a page>": the finished page that comes with a skill, longer than its SKILL.md may be. Null: `asked` names no skill. One plain
 *  file beside the SKILL.md, by a way with no link. The agent reads nothing in the skills' folder (the fence): it reads the copy, in its project. */
function broughtBy(asked: unknown, o: FilesOptions): Buffer | null {
    const given = String(asked ?? '').trim();
    if (!/^skill:/i.test(given)) return null;
    const [, skill, page] = /^skill:([\w-]+)\/([\w-]+\.html)$/i.exec(given) || [];
    const abs = o.skills && page ? path.join(o.skills, skill, page) : '';
    if (!abs || !straight(o.skills!, abs) || !look(abs)?.isFile()) throw new No(`no skill brings ${given}: take the name that the skill gives.`);
    return fs.readFileSync(abs);
}

/** A program that shows a file holds it for a moment. On Windows a rename writes over what is there, so the name is looked at each time. */
async function rename(from: string, to: string, stopped: () => boolean): Promise<void> {
    const was = look(to);
    for (let left = 5; ; left--) {
        if (!was && look(to)) throw new No('the name has just been taken.');
        try { fs.renameSync(from, to); return; } catch (e) {
            if (!left || !/^(EBUSY|EPERM|EACCES)$/.test(String((e as NodeJS.ErrnoException).code))) throw e;
            await new Promise((r) => setTimeout(r, 200));
            if (stopped()) throw new No('stopped by the person.');
        }
    }
}

async function copyTo(from: string, to: string, stopped: () => boolean): Promise<void> {
    if (stopped()) throw new No('stopped by the person, copied in part.');
    if (!isFolder(from)) { await fs.promises.copyFile(from, to, fs.constants.COPYFILE_EXCL); return; }
    fs.mkdirSync(to);
    for (const n of fs.readdirSync(from)) await copyTo(path.join(from, n), path.join(to, n), stopped);
}

const two = (n: number): string => String(n).padStart(2, '0');
const day = (ms: number): string => { const d = new Date(ms); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`; };
const size = (n: number): string => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`);
const sum = (files: Entry[]): string => (files.length ? `${files.length} file${files.length === 1 ? '' : 's'}, ${size(files.reduce((n, e) => n + e.size, 0))}` : 'no file');

/** A folder whole when that is short; else its own folders and files, each folder with what it holds. */
function list(dir: string, p: Place): string {
    const s = look(p.abs);
    if (!s) throw new No(`there is no ${p.rel} here.`);
    if (!s.isDirectory()) return `${p.real}  ${size(s.size)}  ${day(s.mtimeMs)}`;
    const all = under(dir, p.real, true);
    const own = all.filter((e) => !e.rel.slice(p.real ? p.real.length + 1 : 0).includes('/'));
    const shown = all.length <= LINES ? all : own.slice(0, LINES);
    const lines = shown.map((e) => (e.kind === 'link' ? `${e.rel}  (a link, not followed)`
        : e.kind === 'file' ? `${e.rel}  ${size(e.size)}  ${day(e.at)}`
            : `${e.rel}/  (${BROUGHT.includes(path.posix.basename(e.rel)) ? 'not listed: a command brings it back' : sum(all.filter((x) => x.kind === 'file' && x.rel.startsWith(`${e.rel}/`)))})`));
    const more = [all.length > shown.length ? 'Only what is directly here is shown: list one of its folders to see inside.' : '',
        own.length > shown.length ? `And ${own.length - shown.length} more here: glob finds files by name.` : '',
        all.length > MOST ? 'There are too many files to count them all.' : ''].filter(Boolean);
    return [`${p.real ? `${p.real}/` : 'The project'}: ${sum(all.filter((e) => e.kind === 'file'))}.`, ...lines, ...more].join('\n');
}

/** One act of the agent, in the project's folder → what it is told. */
export async function agentFiles(dir: string, asked: unknown, o: FilesOptions): Promise<Said> {
    const a = (asked && typeof asked === 'object' ? asked : {}) as { action?: unknown; path?: unknown; to?: unknown };
    const film = !!look(path.join(dir, 'film.json'));
    try {
        if (a.action === 'list') {
            const p = place(dir, a.path, o);
            const why = /(^|\/)\.git(\/|$)/i.test(p.real) ? ours(p.real, film) : '';
            if (why) throw new No(why);
            return { ok: true, text: list(dir, p) };
        }
        if (!WORDS.has(String(a.action))) throw new No('give an action: list, folder, move, copy or delete.');
        if (o.not) throw new No(o.not);
        if (o.stopped()) throw new No('stopped by the person.');
        if (a.action === 'folder') {
            const at = place(dir, a.path, o);
            if (at.real && isFolder(at.abs) && !ours(at.real, film)) return { ok: true, text: `The folder ${at.rel} is already there.` };
            const p = free(dir, a.path, film, o);
            fs.mkdirSync(p.abs);
            return { ok: true, text: `Made the folder ${p.rel}.` };
        }
        const page = a.action === 'copy' ? broughtBy(a.path, o) : null;
        if (page) {
            const to = free(dir, /[\\/]$/.test(String(a.to ?? '').trim()) ? String(a.to).trim() + path.posix.basename(String(a.path).trim()) : a.to, film, o);
            fs.writeFileSync(to.abs, page, { flag: 'wx' });
            return { ok: true, text: `Copied ${String(a.path).trim()} to ${to.rel} (${size(page.length)}).` };
        }
        // A copy takes nothing away: in a film, a picture of a shot may be copied out of it.
        const from = taken(dir, a.path, film && a.action !== 'copy', o);
        const uses = film && a.action !== 'copy' ? namedBy(dir, from) : '';
        if (uses) throw new No(`the film uses it (${uses} names it): it stays where it is.`);
        if (a.action === 'delete') {
            const rels = from.files.map((e) => e.rel);
            // Made or changed since the last version (by the agent in this reply, by the person meanwhile): a version first.
            let lost = await notInHistory(dir, rels);
            if (lost.length) { await commitAll(dir, `Agent: before deleting ${from.rel}`, AGENT); lost = await notInHistory(dir, rels); }
            if (lost.length) throw new No(`${lost[0]} is not kept in History, so it could not come back: the person deletes it.`);
            if (o.stopped()) throw new No('stopped by the person.');
            removeTree(from.abs);
            return { ok: true, text: rels.length ? `Deleted ${from.rel}${rels[0] === from.real ? '' : ` (${sum(from.files)})`}. The person finds it again in History.` : `Deleted ${from.rel}, an empty folder.` };
        }
        if (typeof a.to !== 'string' || !a.to.trim()) throw new No('say where: the new path, in `to`.');
        const out = await leftOut(dir, from.files.map((e) => e.rel));
        if (out) throw new No(`${out} is kept out of History, and under another name it would enter it: the person looks after it.`);
        if (a.action === 'copy' && (from.files.length > MAX_FILES_PER_PROJECT || from.files.reduce((n, e) => n + e.size, 0) > MAX_BYTES_PER_PROJECT)) throw new No(`${from.rel} is more than a project may hold (${sum(from.files)}).`);
        const to = free(dir, a.to, film, o, from);
        if (a.action === 'copy') await copyTo(from.abs, to.abs, o.stopped); else await rename(from.abs, to.abs, o.stopped);
        return { ok: true, text: `${a.action === 'copy' ? 'Copied' : 'Moved'} ${from.rel} to ${to.rel}.` };
    } catch (e) {
        if (e instanceof No) return { ok: false, text: e.message };
        const code = String((e as NodeJS.ErrnoException).code || '');
        if (/^(EBUSY|EPERM|EACCES)$/.test(code)) return { ok: false, text: 'a program holds this file, or it may not be changed: the person closes the program, then asks again.' };
        if (/^(ENOTDIR|EEXIST)$/.test(code)) return { ok: false, text: 'a file stands where a folder is needed, or the name has just been taken.' };
        return { ok: false, text: `it could not be done: ${String((e as Error).message).split(dir).join('.')}` };
    }
}
