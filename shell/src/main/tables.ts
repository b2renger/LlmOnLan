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
import * as fs from 'fs';
import * as path from 'path';
import { randomBytes } from 'crypto';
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

/** How long the tables of a film that is not found are kept. */ const WAIT_MS = 30 * 24 * 3600_000;

export interface TablesDeps { dataDir: () => string; projectsRoot: () => string }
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
    /** Each chart of the film, by its list as it is on the disk now. */
    const charts = (projectId: string): { table?: unknown; names?: unknown; values?: unknown }[] => {
        try { const j = JSON.parse(fs.readFileSync(path.join(projectDir(deps.projectsRoot(), projectId), 'film.json'), 'utf8')); return (Array.isArray(j.shots) ? j.shots : []).map((s: { chart?: unknown } | null) => s && s.chart).filter((c: unknown) => c && typeof c === 'object'); } catch { return []; }
    };
    return {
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
         *  places): a program that the agent wrote runs in that page too, and what it would draw is looked at by the farm's model. On the network, only the columns that the charts
         *  name, without the file's name, and nothing when no chart uses the table. */
        page(projectId: string, id: string, lan: boolean): string | null {
            const dir = folder(projectId); const t = dir && ID.test(id) ? read(dir, id) : null; if (!t) return null;
            const asked = new Set(charts(projectId).filter((c) => c.table === id).flatMap((c) => [c.names, c.values])); const shown = t.columns.map((c, i) => (asked.has(c.name) ? i : -1)).filter((i) => i >= 0);
            if (!lan) return JSON.stringify({ id, ...t, rows: t.rows.map((r) => r.map((x, i) => (shown.includes(i) ? x : null))) });
            return shown.length ? JSON.stringify({ id, name: '', columns: shown.map((i) => t.columns[i]), rows: t.rows.map((r) => shown.map((i) => r[i])) }) : null;
        },
    };
}
export type Tables = ReturnType<typeof createTables>;

/** The page's calls. The rows go in, and never out. */
export function installTables(tables: Tables, handle: (channel: string, fn: (...args: unknown[]) => unknown) => void): void {
    handle('lol:tables:of', (p) => tables.of(p)); handle('lol:tables:add', (p, id, table) => tables.add(p, id, table)); handle('lol:tables:remove', (p, id) => tables.remove(p, id));
}
