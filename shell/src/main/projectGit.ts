// A project's history for the IDE (docs/plans/IDE_PLAN.md; owner, 2026-09-28: isomorphic-git — most client PCs have no Git).
// One repository per project folder, a commit per agent reply that changed files and per person's Save, the log, a
// commit's changes, and "go back to here" as a NEW commit that makes the files what they were then — history is
// never rewritten, so every step stays recoverable. Only files under the project folder are ever written.
import * as fs from 'node:fs';
import * as path from 'node:path';
import git from 'isomorphic-git';
import http from 'isomorphic-git/http/node';
import { BROUGHT, RESERVED } from './projectsPath';

export const AGENT = { name: 'LOL Vibe agent', email: 'agent@llmonlan.local' };
export const PERSON = { name: 'You', email: 'you@llmonlan.local' };
/** A file larger than this, or with a NUL byte, is shown as "binary" rather than as text. */
export const TEXT_CAP = 200 * 1024;
export const OID_RE = /^[0-9a-f]{40}$/;

export interface Commit { oid: string; message: string; author: string; time: number }
export interface FileChange { path: string; before: string | null; after: string | null; binary: boolean }

const inside = (dir: string, rel: string) => {
    const abs = path.resolve(dir, rel);
    return abs.startsWith(path.resolve(dir) + path.sep) ? abs : null;
};

/** A link, or a Windows junction. What it leads to is not the project's: nothing is written or taken away through it (restore). */
const isLink = (abs: string): boolean => { try { return fs.lstatSync(abs).isSymbolicLink(); } catch { return false; } };
/** One that leads to a folder, or nowhere: it has nothing to read, so it is in no version. */
const emptyLink = (abs: string): boolean => { try { return isLink(abs) && !fs.statSync(abs, { throwIfNoEntry: false })?.isFile(); } catch { return true; } };

/** What git keeps of a name: of a link, where it leads. Its file's content was compared with that, and each reply made a version. */
const asKept = (abs: string): Buffer => (isLink(abs) ? Buffer.from(fs.readlinkSync(abs).replace(/\\/g, '/')) : fs.readFileSync(abs));

async function ensureRepo(dir: string): Promise<void> {
    if (!fs.existsSync(path.join(dir, '.git'))) await git.init({ fs, dir, defaultBranch: 'main' });
}

/** path → blob oid of the last commit's files (empty before the first commit), or of another one's. */
async function headOids(dir: string, ref = 'HEAD'): Promise<Map<string, string>> {
    const out = new Map<string, string>();
    try {
        await git.walk({
            fs, dir, trees: [git.TREE({ ref })],
            map: async (filepath, [entry]) => {
                if (filepath === '.' || !entry) return undefined;
                if ((await entry.type()) === 'blob') out.set(filepath, await entry.oid());
                return true;
            },
        });
    } catch { /* no commit yet */ }
    return out;
}

/** The lines of a .gitignore, each in both ways of writing an accent: a Mac often writes é as two signs in the name of a file, and a line that is typed has one.
 *  The lines and not the name: `*.csv` then `!élèves.csv` leaves that file in, in either way. */
const bothWays = (text: string): string => text.split('\n').flatMap((l) => [...new Set([l, l.normalize('NFC'), l.normalize('NFD')])]).join('\n');

/**
 * The files as they will stay: a save writes `name.<8 letters or digits>.tmp` and renames it (projects.ts atomicWrite), and
 * one seen in the listing is gone when it is read, which lost the whole commit. That exact shape and no other: a person's
 * `notes.tmp` or `notes.abcdef.tmp` is committed as any file. One of theirs that has that very shape is not, and
 * projects.ts takes it for its own already (it never lists it, and sweeps it away).
 */
const settled = {
    ...fs, promises: {
        ...fs.promises, readdir: async (p: string) => (await fs.promises.readdir(p)).filter((n) => !/\.[a-z0-9]{8}\.tmp$/.test(n)),
        // A file of the project that another program holds: isomorphic-git's listing fell on it. Listed as if it were empty; commitAll reads it itself and says.
        readFile: async (p: string, o?: Parameters<typeof fs.promises.readFile>[1]) => {
            try { const body = await fs.promises.readFile(p, o); return typeof body === 'string' && /[\\/]\.gitignore$/.test(p) ? bothWays(body) : body; } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT' || /[\\/]\.git[\\/]/.test(p)) throw e; return Buffer.alloc(0); }
        },
    },
};

/** A film's copy of the person's own Blender file, and the list of what is in it (ownBlend.ts), stay on this computer: in no history, so in no Push, whatever
 *  .gitignore says (the agent may write that file, and an older one comes back). Going back leaves both as they are: a shot always finds the list of the copy it has. */
const HERE_ONLY = /^refs\/blender\/(?:[^/]+\.blend|scene-\d{1,3}\.md)$/i;
/** The lines that LlmOnLan itself writes in a film's .gitignore (handWork.ts ▸ unkept, film-panel.mjs ▸ the notes). */
const OUR_LINES = /^(?:shots\/[^/]+\/(?:shot\.mp4|effect\.mp4|over\.webp)|refs\/annotations\/|refs\/blender\/(?:\*\.blend|scene-\[0-9\]\*\.md))$/;

/** Throws while another program holds the .gitignore of this folder, or one between it and the file `rel`: it would count as "nothing is ignored", and the films would go in.
 *  `asked`: the folders read already, when there are many files. */
export function ignoreAnswers(dir: string, rel = '', asked = new Set<string>()): void {
    rel.split('/').forEach((_, i, a) => {
        const at = path.join(dir, ...a.slice(0, i)); if (asked.has(at)) return; asked.add(at);
        try { fs.readFileSync(path.join(at, '.gitignore')); } catch (e) { if (!['ENOENT', 'EISDIR'].includes(String((e as NodeJS.ErrnoException).code))) throw e; }
    });
}

/** Does .gitignore keep this file out? By the lines that `settled` gives, as the listing of commitAll. */
export const ignored = (dir: string, filepath: string): Promise<boolean> => git.isIgnored({ fs: settled, dir, filepath });

/** A merge that the person began with their own git: a version now would hold its conflict marks, and pass for its end. So none is made. */
export const merging = (dir: string): boolean => fs.existsSync(path.join(dir, '.git', 'MERGE_HEAD'));

/**
 * Stage everything (new, changed, deleted) and commit. Returns the new commit's oid, or null when nothing changed.
 * A change is decided by CONTENT (each file hashed as a git blob, compared with the last commit): the status
 * matrix trusts size + mtime, and an edit of the same size in the same second (a "1" → "2" right after a commit —
 * the agent does that) read as unchanged. The status matrix only lists the files (it honours .gitignore).
 * `ours`: a file that makes no version when it alone changed (LlmOnLan's own settings of the project).
 * `whole`: everything or an error, for what writes over the files next (Go back, Pull) or sends them (Push). Else a file that cannot be read (another
 * program holds it) waits for the next version, and the rest is recorded. A link to a folder is in no version, `whole` or not.
 */
export async function commitAll(dir: string, message: string, author = PERSON, ours = '', whole = false): Promise<string | null> {
    await ensureRepo(dir);
    if (merging(dir)) {
        if (whole) throw new Error('a merge begun with git in this folder is not finished: finish it there first');
        return null;
    }
    ignoreAnswers(dir);
    const head = await headOids(dir);
    const add: string[] = [];
    const remove: string[] = [];
    const asked = new Set<string>();
    for (const [filepath, , work, stage] of await git.statusMatrix({ fs: settled, dir })) {
        if (HERE_ONLY.test(filepath)) continue;
        if (work !== 0) ignoreAnswers(dir, filepath, asked);
        // Not there any more; or ignored, and `restore` took it out of the index: it leaves the history, and stays on the disk.
        if (work === 0 || (stage === 0 && head.has(filepath) && await ignored(dir, filepath))) { if (head.has(filepath)) remove.push(filepath); continue; }
        if (emptyLink(path.join(dir, filepath))) continue;
        let object: Buffer;
        try { object = asKept(path.join(dir, filepath)); } catch (e) { if (whole) throw e; console.warn('[git] not in this version, it cannot be read:', (e as Error).message); continue; }
        const { oid } = await git.hashBlob({ object });
        if (head.get(filepath) !== oid) add.push(filepath);
    }
    if (![...add, ...remove].some((f) => f !== ours)) return null;
    // `force`: what is ignored is not in this list, and git.add reads .gitignore in one way of writing an accent.
    // Twenty at a time: git writes its whole list at each add. One by one, the 5,000 files of a build took 36 s, and the reply was not done before (7 s now).
    for (let i = 0; i < add.length; i += 20) await git.add({ fs, dir, filepath: add.slice(i, i + 20), force: true });
    for (const filepath of remove) await git.remove({ fs, dir, filepath });
    const msg = String(message || 'Save').replace(/\s+/g, ' ').trim().slice(0, 200) || 'Save';
    return git.commit({ fs, dir, message: msg, author: { ...author, timestamp: Math.floor(Date.now() / 1000) } });
}

/** BROUGHT in no version, else each one took minutes. Written in git's list for this computer (.git/info/exclude), not in the person's .gitignore. What a version holds already stays in it. */
export function keepOut(dir: string): void {
    const file = path.join(dir, '.git', 'info', 'exclude');
    let now = ''; try { now = fs.readFileSync(file, 'utf8'); } catch { /* none */ }
    const more = BROUGHT.map((n) => `${n}/`).filter((l) => !now.split(/\r?\n/).includes(l));
    if (!more.length) return;
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, `${now}${now && !now.endsWith('\n') ? '\n' : ''}${more.join('\n')}\n`);
}

/** Those of these files whose content the last version holds under no name: deleted, they would be lost (agentFiles.ts).
 *  A name of HERE_ONLY that an old version still has does not count: Go back leaves that file as it is. */
export async function notInHistory(dir: string, rels: string[]): Promise<string[]> {
    const kept = new Set([...(await headOids(dir))].filter(([rel]) => !HERE_ONLY.test(rel)).map(([, oid]) => oid));
    const lost: string[] = [];
    for (const rel of rels) if (!kept.has((await git.hashBlob({ object: fs.readFileSync(path.join(dir, rel)) })).oid)) lost.push(rel);
    return lost;
}

/** The first of these files that stays out of every version, by .gitignore or by HERE_ONLY, or '' (agentFiles.ts: it is neither moved nor copied). */
export async function leftOut(dir: string, rels: string[]): Promise<string> {
    for (const rel of ['', ...rels]) ignoreAnswers(dir, rel);
    const head = await headOids(dir);
    for (const rel of rels) if (HERE_ONLY.test(rel) || !head.has(rel) && await ignored(dir, rel)) return rel;
    return '';
}

/** The newest commits first ([] before the first one). */
export async function history(dir: string, depth = 100): Promise<Commit[]> {
    if (!fs.existsSync(path.join(dir, '.git'))) return [];
    let entries: Awaited<ReturnType<typeof git.log>> = [];
    try { entries = await git.log({ fs, dir, depth }); } catch { return []; }   // no commit yet
    return entries.map((e) => ({
        oid: e.oid, message: e.commit.message.trim(), author: e.commit.author.name, time: e.commit.author.timestamp * 1000,
    }));
}

function asText(bytes: Uint8Array | undefined | null): { text: string | null; binary: boolean } {
    if (!bytes) return { text: null, binary: false };
    const head = bytes.subarray(0, Math.min(bytes.length, 8000));
    if (bytes.length > TEXT_CAP || head.includes(0)) return { text: null, binary: true };
    return { text: Buffer.from(bytes).toString('utf8'), binary: false };
}

/** Every file of `oid`'s tree: path → its bytes. `links` gets the names of its links: their bytes are where they lead. */
async function treeFiles(dir: string, oid: string, links?: Set<string>): Promise<Map<string, Uint8Array>> {
    const out = new Map<string, Uint8Array>();
    await git.walk({
        fs, dir, trees: [git.TREE({ ref: oid })],
        map: async (filepath, [entry]) => {
            if (filepath === '.' || !entry) return undefined;
            if ((await entry.type()) !== 'blob') return true;
            const bytes = await entry.content();
            if (bytes) out.set(filepath, bytes);
            if (links && (await entry.mode()) === 0o120000) links.add(filepath);
            return true;
        },
    });
    return out;
}

/** What one commit changed, file by file (texts for the diff view; binary files named only). */
export async function changes(dir: string, oid: string): Promise<FileChange[]> {
    const { commit } = await git.readCommit({ fs, dir, oid });
    const after = await treeFiles(dir, oid);
    const before = commit.parent[0] ? await treeFiles(dir, commit.parent[0]) : new Map<string, Uint8Array>();
    const out: FileChange[] = [];
    for (const p of [...new Set([...before.keys(), ...after.keys()])].sort()) {
        const a = before.get(p);
        const b = after.get(p);
        if (a && b && Buffer.from(a).equals(Buffer.from(b))) continue;
        const x = asText(a);
        const y = asText(b);
        out.push({ path: p, before: x.text, after: y.text, binary: x.binary || y.binary });
    }
    return out;
}

// ---- a remote: push and pull over HTTPS (GitHub, or a Gitea on the LAN) ----------------------------------------

/** The project's remote (`origin`), or null. */
export async function getRemote(dir: string): Promise<string | null> {
    if (!fs.existsSync(path.join(dir, '.git'))) return null;
    const url = await git.getConfig({ fs, dir, path: 'remote.origin.url' });
    return typeof url === 'string' && url ? url : null;
}

export async function setRemote(dir: string, url: string): Promise<void> {
    await ensureRepo(dir);
    await git.setConfig({ fs, dir, path: 'remote.origin.url', value: url });
    await git.setConfig({ fs, dir, path: 'remote.origin.fetch', value: '+refs/heads/*:refs/remotes/origin/*' });
}

/** GitHub (and Gitea) take a token as the password of any user name; a refusal is never retried. */
const auth = (token: string | null) => ({
    onAuth: () => (token ? { username: 'x-access-token', password: token } : { cancel: true }),
    onAuthFailure: () => ({ cancel: true }),
});

/** Send this project's history to its remote (branch `main`). What leaves is the committed files, nothing else. `record`: false when the caller has just made the version (studio.ts, in its line). */
export async function push(dir: string, token: string | null, record = true): Promise<void> {
    if (record) await commitAll(dir, 'You: before pushing', PERSON, '', true);
    const r = await git.push({ fs, http, dir, remote: 'origin', ref: 'main', ...auth(token) });
    if (!r.ok) throw new Error(r.error || 'the remote refused the push');
}

/** A name that Windows refuses, or keeps wrongly: `scene 1: intro.md` becomes a hidden part of a file `scene 1`, and the next version says it was deleted. Git refuses these on Windows too. */
const notHere = (rel: string): boolean => process.platform === 'win32' && rel.split('/').some((s) => /[<>:"|?*\\\u0000-\u001f]|[. ]$/.test(s) || RESERVED.has(s.split('.')[0].toLowerCase()));

/** Throws when a file that is to change cannot: the others came, that one did not, and the next version recorded this half as the person's own work (2027-01-01).
 *  Asked as the checkout will ask: Windows may let a file be written that it does not let go. What is not seen here (a disk that is full) is undone in `come`. */
function allFree(dir: string, now: Map<string, string>, next: Map<string, string>): void {
    for (const [rel, oid] of next) if (now.get(rel) !== oid && notHere(rel)) throw new Error(`${rel}: Windows cannot keep a file of that name. Nothing was brought here. Rename it where it was made (without < > : " | ? *), push it, then pull again.`);
    for (const [rel, oid] of now) {
        const abs = path.join(dir, rel);
        if (next.get(rel) === oid || isLink(abs) || !fs.existsSync(abs)) continue;
        try { if (next.has(rel)) fs.closeSync(fs.openSync(abs, 'r+')); else fs.renameSync(abs, abs); } catch { throw new Error(`${rel} cannot be changed: another program holds it, or it may only be read. Nothing was brought here. Close that program, then pull again.`); }
    }
}

/** The branch `main` has moved, from `ours` (null: a project without a version): its files come in the place of those, all of them, or none, and the branch goes back. They come one by one, and what had come when one could not (a disk that is full)
 *  would be this person's own change in the next version, the missing ones deleted by them, on the server too at the next Push. A refusal by the checkout itself comes before its first file. */
async function come(dir: string, ours: string | null, force: boolean): Promise<void> {
    const now = ours ? await headOids(dir, ours) : new Map<string, string>(); const next = await headOids(dir, 'main');
    const ref = 'refs/heads/main'; const back = () => (ours ? git.writeRef({ fs, dir, ref, value: ours, force: true }) : git.deleteRef({ fs, dir, ref }));
    try { allFree(dir, now, next); } catch (e) { await back(); throw e; }
    const changed = [...new Set([...now.keys(), ...next.keys()])].filter((rel) => now.get(rel) !== next.get(rel));
    const had = new Set(changed.filter((rel) => fs.existsSync(path.join(dir, rel))));
    try { await git.checkout({ fs, dir, ref: 'main', force }); } catch (e) {
        await back();
        const x = e as { code?: string; errors?: Error[] };
        if (x.code === 'CheckoutConflictError') throw e;
        const left: string[] = [];
        // What goes goes first: it makes room for what comes back.
        for (const rel of changed) if (!now.has(rel) && !had.has(rel)) try { fs.rmSync(path.join(dir, rel), { force: true }); } catch { left.push(rel); }
        for (const rel of changed) {
            const abs = path.join(dir, rel); if (!now.has(rel) || !had.has(rel) || isLink(abs)) continue;
            try { const { blob } = await git.readBlob({ fs, dir, oid: now.get(rel)! }); if (!fs.existsSync(abs) || !fs.readFileSync(abs).equals(blob)) { fs.mkdirSync(path.dirname(abs), { recursive: true }); fs.writeFileSync(abs, blob); } } catch { left.push(rel); }
        }
        // Git's own list too: a file it no longer knew would stay behind at the next Pull, as one of this person's.
        for (const filepath of changed) await git.resetIndex({ fs, dir, filepath }).catch(() => {});
        const first = ((x.errors && x.errors[0]) || e) as { code?: string; message?: string };
        throw new Error(`${first.code === 'ENOSPC' ? 'this disk is full' : first.message || first}. ${left.length ? `Not put back as before: ${left.join(', ')}.` : 'Nothing was brought here.'}`);
    }
}

/** Bring the remote's newer commits here — fast-forward only; local changes are committed first, so none is lost. `inLine`: what runs once the network has answered, in the caller's line of versions (studio.ts). */
export async function pull(dir: string, token: string | null, record = true, inLine: (land: () => Promise<void>) => Promise<void> = (land) => land()): Promise<void> {
    if (record) await commitAll(dir, 'You: before pulling', PERSON, '', true);
    if (!(await history(dir, 1)).length) {
        // An empty project taking a remote's work: fetch, point main at it, check it out.
        const f = await git.fetch({ fs, http, dir, remote: 'origin', ref: 'main', singleBranch: true, ...auth(token) });
        if (!f.fetchHead) throw new Error('the remote has no main branch yet');
        await git.writeRef({ fs, dir, ref: 'refs/heads/main', value: f.fetchHead, force: true });
        return come(dir, null, true);
    }
    const { fetchHead } = await git.fetch({ fs, http, dir, remote: 'origin', ref: 'main', singleBranch: true, ...auth(token) });
    if (!fetchHead) throw new Error('the remote has no main branch yet');
    // What git.pull does next, but the branch goes back when the files do not follow. One changed while the network worked stopped them, and the next
    // version, on the branch moved, put every old file over what had just come: undone here, and on the server at the next Push (2027-01-01).
    await inLine(async () => {
        const ours = await git.resolveRef({ fs, dir, ref: 'refs/heads/main' });
        await git.merge({ fs, dir, ours: 'main', theirs: fetchHead, fastForwardOnly: true });
        await come(dir, ours, false);
    });
}

/**
 * Make the project's files what they were at `oid` — tracked files only, so a file never committed is left alone —
 * and record that as a new commit. Returns the new oid, or null when the files already match. What changed since the
 * last commit (a work saved in a program beside LlmOnLan) is recorded first: it was overwritten, and in no version (2026-12-31).
 * What goes goes before what comes back: A.JPG renamed a.jpg is one file on Windows and on a Mac, written then taken away.
 * What is ignored is neither taken in nor taken off the disk: a version from before LlmOnLan wrote a line in .gitignore gets that line, else the
 * films and the pictures of the notes went in the history there, and off the disk at the next Go back (2026-12-31).
 * A link, and what is behind one, is not the project's: neither written, nor taken away, nor made again. `left` gets those that are not as they were at `oid`.
 */
export async function restore(dir: string, oid: string, left: Set<string> = new Set()): Promise<string | null> {
    const { commit } = await git.readCommit({ fs, dir, oid });
    const label = commit.message.split('\n')[0].trim();
    const links = new Set<string>();
    const target = await treeFiles(dir, oid, links);
    const tracked = await headOids(dir);
    await commitAll(dir, 'You: before going back', PERSON, '', true);
    let now = ''; try { now = fs.readFileSync(path.join(dir, '.gitignore'), 'utf8'); } catch { /* none */ }
    const then = Buffer.from(target.get('.gitignore') || []).toString('utf8');
    const lost = now.split(/\r?\n/).filter((l) => OUR_LINES.test(l) && !then.split(/\r?\n/).includes(l));
    if (lost.length) target.set('.gitignore', Buffer.from(`${then}${then && !then.endsWith('\n') ? '\n' : ''}${lost.join('\n')}\n`));
    for (const rel of new Set([...target.keys(), ...tracked.keys()])) {
        if (HERE_ONLY.test(rel)) continue;
        const link = rel.split('/').map((_, i, a) => a.slice(0, i + 1).join('/')).find((p) => isLink(path.join(dir, p)));
        if (!link && !links.has(rel)) continue;
        if (link !== rel || !links.has(rel) || !asKept(path.join(dir, rel)).equals(target.get(rel) || Buffer.alloc(0))) left.add(link || rel);
        target.delete(rel); tracked.delete(rel);
    }
    const write = (rel: string, bytes: Uint8Array): void => {
        const abs = inside(dir, rel);
        if (!abs || HERE_ONLY.test(rel)) return;
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        fs.writeFileSync(abs, bytes);
    };
    // The lists of what is ignored first: they say what stays on the disk.
    for (const [rel, bytes] of target) if (/(^|\/)\.gitignore$/.test(rel)) write(rel, bytes);
    for (const rel of tracked.keys()) {
        if (target.has(rel) || HERE_ONLY.test(rel)) continue;
        if (await ignored(dir, rel)) { await git.remove({ fs, dir, filepath: rel }); continue; }
        const abs = inside(dir, rel);
        if (abs) fs.rmSync(abs, { force: true });
    }
    for (const [rel, bytes] of target) write(rel, bytes);
    return commitAll(dir, `Back to: ${label}`, PERSON);
}
