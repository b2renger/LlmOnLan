// The tables that a person gives to a film of LOL Motion (MOTION_IDEAS_PLAN step 3; the owner's yes and the sentence in privacy.md: 2026-12-31).
//
//   <data folder>/lol-studio/tables/<film's id>/table-1.json     { name, columns: [{ name, kind, unit }], rows: [[…]] }
//
// Beside the projects and not in them: the coding agent's file tools and its search never leave its project (studio.ts ▸ FENCE_JS), and a film's
// folder is what its History, a Push and a copy take. The page reads and checks the table (renderer/chat/projects/tables.mjs); here only what is
// one is kept. The film's own small server gives it to the film's page (`page`, below; studio.ts ▸ fileServer).
//
// It goes with its film. LlmOnLan has no button that deletes a film: a person deletes, moves or renames its folder. So the films are looked at when
// LlmOnLan starts and each time they are listed (`sweep`): a renamed one keeps its tables, and those of a folder that is gone wait 30 days before they
// go, for lines that a person pasted may be nowhere else. A film that is only hidden (projects.ts ▸ forget) keeps its folder, and its tables.
// Nothing here says what is in a table: not in the log, nor in an answer. JSON.parse's own errors quote the text.
//
//   <data folder>/lol-studio/made-of-tables                      a line for each file that was made of a table: its size, and the digest of its bytes
//
// A ComfyQ card that was given a table makes a clip or a picture where its rows can be read. That file is in the film's folder, where anybody gives it
// another name, copies it, or writes the list again. So it is known by its bytes, from the moment it lands (`mark`; shotJobs.ts ▸ land), and what shows
// a film to the farm's model asks here (`made`, `seen`), and nowhere else. When this cannot be read, a picture and a clip count as made of a table.
import * as fs from 'fs';
import * as path from 'path';
import { createHash, randomBytes } from 'crypto';
import { projectDir, validateId } from './projectsPath';
import { removeTree } from './removeTree';
import { tableText } from './shotJobs';

export interface Column { name: string; kind: 'names' | 'date' | 'number' | 'share'; unit: string }
type Cell = string | number | null;
interface Table { name: string; columns: Column[]; rows: Cell[][] }
/** What the panel knows of a table: never a row. */
export interface TableHead { id: string; name: string; columns: Column[]; rows: number }
type Refusal = { ok: false; code: string };

const ID = /^table-[1-9]\d{0,2}$/; const KINDS = ['names', 'date', 'number', 'share'];
/** Those of the page (projects/tables.mjs ▸ MOST), with room. */ const MOST = { rows: 5000, columns: 40, tables: 20, bytes: 8e6 };

/** The table in what the page or the disk gives, and nothing else of it; null when it is none. */
export function sound(v: unknown): Table | null {
    const t = v as Table; const text = (x: unknown, most: number): x is string => typeof x === 'string' && x.length <= most;
    if (!t || typeof t !== 'object' || !text(t.name, 200) || !Array.isArray(t.columns) || !Array.isArray(t.rows) || !t.columns.length || t.columns.length > MOST.columns || t.rows.length > MOST.rows) return null;
    if (!t.columns.every((c) => c && text(c.name, 60) && c.name.trim() && !/[\p{Cc}]/u.test(c.name) && KINDS.includes(c.kind) && text(c.unit, 8)) || new Set(t.columns.map((c) => c.name)).size !== t.columns.length) return null;
    const cell = (x: unknown, i: number) => x === null || (['number', 'share'].includes(t.columns[i].kind) ? Number.isFinite(x) : typeof x === 'string');
    if (!t.rows.every((r) => Array.isArray(r) && r.length === t.columns.length && r.every(cell))) return null;
    return { name: t.name, columns: t.columns.map(({ name, kind, unit }) => ({ name, kind, unit })), rows: t.rows };
}

/** What shows something when no list can say what it is made of. */ const SHOWS = /\.(?:png|jpe?g|webp|gif|avif|bmp|mp4|m4v|mov|webm|mkv)$/i;
/** How long the tables of a film that is not found are kept. */ const WAIT_MS = 30 * 24 * 3600_000;

/** What works out a chart: the film's own lol-chart.mjs, so that what goes on the network is what is drawn here. */
export interface Charts { chartOf: (chart: unknown, table: Table, o: { lang: string; seconds: number }) => unknown; sent: (d: unknown) => unknown }
export interface TablesDeps { dataDir: () => string; projectsRoot: () => string; charts: () => Charts }
export function createTables(deps: TablesDeps) {
    const base = () => path.join(deps.dataDir(), 'lol-studio', 'tables');
    /** The folder of a film's tables, or '' when there is no such film. */
    const folder = (projectId: unknown) => { const v = validateId(projectId); return v.ok && fs.existsSync(projectDir(deps.projectsRoot(), v.id)) ? path.join(base(), v.id) : ''; };
    const names = (dir: string) => { try { return fs.readdirSync(dir); } catch { return []; } };
    const ids = (dir: string) => names(dir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter((f) => ID.test(f)).sort((a, b) => Number(a.slice(6)) - Number(b.slice(6)));
    const read = (dir: string, id: string): Table | null => { try { return sound(JSON.parse(fs.readFileSync(path.join(dir, `${id}.json`), 'utf8'))); } catch { return null; } };
    /** When a film was made, by its own project.json: that stays the same when its folder gets another name. 0 when it does not say. */
    const born = (film: string) => { try { return Number(JSON.parse(fs.readFileSync(path.join(deps.projectsRoot(), film, 'project.json'), 'utf8')).createdAt) || 0; } catch { return 0; } };
    /** A number kept beside the tables: `film`, when their film was made, and `gone`, when it was first not found. */
    const kept = (dir: string, what: 'film' | 'gone') => { try { return Number(fs.readFileSync(path.join(dir, what), 'utf8')) || 0; } catch { return 0; } };
    /** The lines of the film's list, as it is on the disk now. */
    const lines = (projectId: string): Record<string, any>[] => { try { const j = JSON.parse(fs.readFileSync(path.join(projectDir(deps.projectsRoot(), projectId), 'film.json'), 'utf8')); return (Array.isArray(j.shots) ? j.shots : []).filter((s: unknown) => s && typeof s === 'object'); } catch { return []; } };
    const charts = (projectId: string): { table?: unknown; names?: unknown; values?: unknown }[] => lines(projectId).map((s) => s.chart).filter((c) => c && typeof c === 'object');

    const marksFile = () => path.join(deps.dataDir(), 'lol-studio', 'made-of-tables');
    /** The digests, by the size of their files; null when they cannot be had. */
    const marks = (): Map<number, Set<string>> | null => {
        let text = ''; try { text = fs.readFileSync(marksFile(), 'utf8'); } catch (e) { return (e as NodeJS.ErrnoException).code === 'ENOENT' ? new Map() : null; }
        const all = new Map<number, Set<string>>(); for (const line of text.split('\n').filter(Boolean)) { const m = /^(\d+) ([0-9a-f]{64})$/.exec(line); if (!m) return null; const n = Number(m[1]); all.set(n, (all.get(n) || new Set()).add(m[2])); }
        return all;
    };
    const isFilm = (projectId: string) => fs.existsSync(path.join(projectDir(deps.projectsRoot(), projectId), 'film.json'));
    const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');
    /** The digest of a file read once, until it changes. */ const known = new Map<string, { as: string; sum: string }>();
    const isMade = (file: string, all: Map<number, Set<string>> | null): boolean => {
        if (!all) return SHOWS.test(file); if (!all.size) return false;
        try {
            const st = fs.statSync(file); const sums = all.get(st.size); if (!sums || !st.isFile()) return false; const as = `${st.size} ${st.mtimeMs} ${st.ctimeMs}`; let k = known.get(file);
            if (!k || k.as !== as) { k = { as, sum: digest(fs.readFileSync(file)) }; known.set(file, k); } return sums.has(k.sum);
        } catch (e) { return (e as NodeJS.ErrnoException).code !== 'ENOENT' && SHOWS.test(file); }
    };
    /** The clip of a line whose card is given a table: a film that came from another computer has no digest here, and its list still says it. */
    const told = (projectId: string) => lines(projectId).filter((s) => s.maker === 'comfyq' && s.comfyq && s.comfyq.table && s.file).map((s) => path.join('shots', String(s.id), String(s.file)));
    /** The files of a project, its history and its copies of a library left out. A folder that cannot be read is thrown. */
    const filesOf = (dir: string, under = ''): string[] => fs.readdirSync(path.join(dir, under), { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? (/^(?:\.git|node_modules|vendor)$/.test(d.name) ? [] : filesOf(dir, path.join(under, d.name))) : d.isFile() ? [path.join(under, d.name)] : []));
    /** Is there one in this project, or in this folder of it? When that cannot be known, yes. */
    const seen = (projectId: unknown, under = ''): boolean => {
        const v = validateId(projectId); if (!v.ok) return true; const dir = projectDir(deps.projectsRoot(), v.id); if (!fs.existsSync(dir)) return false; const all = marks(); const said = told(v.id); if (all && !all.size && !said.length) return false;
        try { return said.some((f) => f.startsWith(under) && fs.existsSync(path.join(dir, f))) || filesOf(dir, under).some((f) => isMade(path.join(dir, f), all)); } catch (e) { return (e as NodeJS.ErrnoException).code !== 'ENOENT'; }
    };
    return {
        /** This file is made of a table: known by its bytes from now on, on this computer. Thrown when it cannot be written down: the file must then not land. */
        mark(bytes: Buffer): void {
            const all = marks(); if (!all) throw new Error('E_MARKS'); const sum = digest(bytes); if (all.get(bytes.length)?.has(sum)) return; const f = marksFile(); fs.mkdirSync(path.dirname(f), { recursive: true });
            const near = `${f}.tmp`; fs.writeFileSync(near, [...all].flatMap(([n, l]) => [...l].map((x) => `${n} ${x}\n`)).join('') + `${bytes.length} ${sum}\n`); fs.renameSync(near, f);
        },
        /** Was this file of a project made of a table? Its place in the project, or its whole address. */
        made(projectId: string, file: string): boolean { const v = validateId(projectId); if (!v.ok) return true; const dir = projectDir(deps.projectsRoot(), v.id); const at = path.resolve(dir, file); return isMade(at, marks()) || told(projectId).some((f) => f.toLowerCase() === path.relative(dir, at).toLowerCase()); },
        seen,
        /** Is this project a film to which a person gave a table, or where something was made of one? */
        within(projectId: string): boolean { const dir = folder(projectId); return !!dir && isFilm(projectId) && (ids(dir).length > 0 || seen(projectId)); },
        film: isFilm,
        of(projectId: unknown): TableHead[] { const dir = folder(projectId); return dir ? ids(dir).flatMap((id) => { const t = read(dir, id); return t ? [{ id, name: t.name, columns: t.columns, rows: t.rows.length }] : []; }) : []; },
        /** After the person's yes only. Whole or not at all, and never over another one. */
        add(projectId: unknown, id: unknown, table: unknown): { ok: true } | Refusal {
            const dir = folder(projectId); const t = sound(table); if (!dir || typeof id !== 'string' || !ID.test(id) || !t) return { ok: false, code: 'E_ARGS' };
            const text = JSON.stringify(t); if (Buffer.byteLength(text) > MOST.bytes) return { ok: false, code: 'E_HEAVY' }; const have = ids(dir); if (have.includes(id)) return { ok: false, code: 'E_THERE' }; if (have.length >= MOST.tables) return { ok: false, code: 'E_MANY' };
            const at = path.join(dir, `${id}.json`); const near = `${at}.${randomBytes(4).toString('hex')}.tmp`;
            try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, 'film'), String(born(projectId as string))); fs.writeFileSync(near, text); fs.renameSync(near, at); return { ok: true }; } catch (e) { return { ok: false, code: String((e as NodeJS.ErrnoException).code || 'E_IO') }; } finally { fs.rmSync(near, { force: true }); }
        },
        /** The whole table, for a ComfyQ card and nobody else: main asks for it at the moment the person presses Book (shotJobs.ts ▸ given), and the page has no call for it. */
        async text(projectId: string, id: string): Promise<string | null> { const dir = folder(projectId); const t = dir && ID.test(id) ? read(dir, id) : null; return t && tableText(t); },
        remove(projectId: unknown, id: unknown): { ok: true } | Refusal {
            const dir = folder(projectId); if (!dir || typeof id !== 'string' || !ID.test(id)) return { ok: false, code: 'E_ARGS' };
            try { fs.rmSync(path.join(dir, `${id}.json`), { force: true }); return { ok: true }; } catch (e) { return { ok: false, code: String((e as NodeJS.ErrnoException).code || 'E_IO') }; }
        },
        /** The tables whose film is not found under its name. The film is there under another name: they follow it. It is not: they wait 30 days from the first time, and are then deleted.
         *  Nothing at all when the films cannot be listed, their folder missing included. */
        sweep(now = Date.now()): void {
            let films: string[]; try { films = fs.readdirSync(deps.projectsRoot()); } catch { return; }
            const have = names(base());
            for (const id of have) try {
                const dir = path.join(base(), id); const gone = path.join(dir, 'gone'); if (films.includes(id)) { fs.rmSync(gone, { force: true }); continue; }
                const made = kept(dir, 'film'); const same = made ? films.filter((f) => !have.includes(f) && born(f) === made) : [];
                if (same.length === 1) { fs.rmSync(gone, { force: true }); fs.renameSync(dir, path.join(base(), same[0])); continue; }
                const since = kept(dir, 'gone'); if (!since) fs.writeFileSync(gone, String(now)); else if (now - since > WAIT_MS) removeTree(dir);
            } catch (e) { console.warn('[tables] the tables of a film that is not found are still held:', (e as NodeJS.ErrnoException).code || 'E_IO'); }
        },
        /** What the film's page gets, or null: a table that is not here. The cells of a column that no chart of the film names are left out here already (empty, the columns keep their
         *  places): a program that the agent wrote runs in that page too, and what it would draw is looked at by the farm's model.
         *  On the network, what the chart of that shot draws (`at`: its place in the list) and nothing else, and nothing when that shot has no chart of this table. */
        page(projectId: string, id: string, lan: boolean, at = -1, lang = ''): string | null {
            const dir = folder(projectId); const t = dir && ID.test(id) ? read(dir, id) : null; if (!t) return null;
            if (lan) { const s = lines(projectId)[at]; if (!s || !s.chart || s.chart.table !== id) return null; try { const c = deps.charts(); const drawn = c.sent(c.chartOf(s.chart, t, { lang, seconds: 0 })); return drawn ? JSON.stringify({ id, drawn }) : null; } catch { return null; } }
            const asked = new Set(charts(projectId).filter((c) => c.table === id).flatMap((c) => [c.names, c.values])); const shown = t.columns.map((c, i) => (asked.has(c.name) ? i : -1)).filter((i) => i >= 0);
            return JSON.stringify({ id, ...t, rows: t.rows.map((r) => r.map((x, i) => (shown.includes(i) ? x : null))) });
        },
    };
}
export type Tables = ReturnType<typeof createTables>;

/** The page's calls. The rows go in, and never out. */
export function installTables(tables: Tables, handle: (channel: string, fn: (...args: unknown[]) => unknown) => void): void {
    handle('lol:tables:of', (p) => tables.of(p)); handle('lol:tables:add', (p, id, table) => tables.add(p, id, table)); handle('lol:tables:remove', (p, id) => tables.remove(p, id)); handle('lol:tables:seen', (p) => tables.seen(p));
}
