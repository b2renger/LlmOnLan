// "Export as an app…" of LOL Vibe (docs/plans/EXPORT_PROJECT_PLAN.md step 1): a folder that runs without LlmOnLan. Two calls
// of the Project panel (renderer/chat/ui/export-app.mjs): `plan` says what would go and what stays, and writes nothing;
// `write` asks the person for a folder in the system's own window and makes a new one in it.
//
// What goes is a LIST: index.html and what it leads to, file by file, plus the files of the project a person ticked. Never the
// folder: a forgotten file with a password stays home. The same rules are applied again at `write`, whatever the page sent.
// Around it: this app's own engine (renderer/chat, by following the imports from export/engine.mjs), assets/export-app/, and the
// licence of each library. The graphs come from the page, which has them (the Computer's store is its own).

import * as fs from 'fs';
import * as path from 'path';
import { TEXT_EXT, BROUGHT, RESERVED, resolveIn, projectDir, extOf } from './projectsPath';
import { ignored, ignoreAnswers } from './projectGit';
import { removeTree } from './removeTree';
import { SERVED, ensureVendor, p5Files, VENDOR_P5, VENDOR_SCULTA, VENDOR_THREE, type Bundle } from './studio';

export interface ExportDeps {
    projectsRoot: () => string;
    /** The app's own files (app.getAppPath()): renderer/ and assets/, perhaps inside an archive. */
    appPath: string;
    /** A project's name, or null. */
    name: (id: string) => Promise<string | null>;
    /** The system's folder window. null: closed. */
    pick: () => Promise<string | null>;
    /** Show the folder that was made. */
    reveal: (dir: string) => void;
}
type Err = { ok: false; code: string; message: string };
const err = (message: string, code = 'E_EXPORT'): Err => ({ ok: false, code, message });

/** A failure, in words. The disk's own sentence holds the path, which the page never learns. */
const DISK: Record<string, string> = { ENOSPC: 'there is no room left there.', EACCES: 'LlmOnLan may not write there.', EPERM: 'LlmOnLan may not write there.', EROFS: 'nothing can be written there.', ENOENT: 'a file or a folder is not there any more.', EBUSY: 'another program holds a file.' };
const inWords = (e: unknown): string => { const { code, message } = e as NodeJS.ErrnoException; return code ? DISK[code] || `the disk answered ${code}.` : message; };

export interface PagePlan {
    /** What the page leads to, from index.html; each goes. */ copy: { path: string; bytes: number }[];
    /** What it names, and why that stays here. */ refused: { path: string; why: 'refs' | 'ignored' }[];
    /** The other files of the project a page could use: a name made up by a program is not seen. Each stays, unless ticked. */ others: { path: string; bytes: number }[];
    /** Files of LlmOnLan it loads that do not go outside yet. */ ours: string[];
    /** Sites it names. */ sites: string[];
    /** Every short text between quotes: the page names its graphs in one of them. */ words: string[];
    /** It asks the Computer. */ asks: boolean;
}

/** A text a program could ask for: between quotes, in url(…), or a bare attribute. */
const NAMED = /"([^"\n\\]{1,300})"|'([^'\n\\]{1,300})'|`([^`\n\\]{1,300})`|url\(\s*([^"'()\s]{1,300})\s*\)|\b(?:src|href)=([^"'\s>]{1,300})/g;
const LICENCE = /(^|[.-])(licen[cs]e|copying|notice)([.-](txt|md|mit))?$/i;
/** Ours, and it goes: the page's door to its graphs (assets/export-app/page.mjs answers there). */
const DOOR = '/lol-computer.mjs';

/** What the page leads to. Reads the project, writes nothing but the libraries its Preview would have copied there. */
export async function pagePlan(root: string, id: string, bundles: { three?: string; sculta?: string; p5?: Bundle } = {}): Promise<PagePlan> {
    const dir = projectDir(root, id);
    const copy = new Map<string, number>(); const refused = new Map<string, 'refs' | 'ignored'>();
    const ours = new Set<string>(); const sites = new Set<string>(); const words = new Set<string>();
    let asks = false; let map: [string, string][] = [];
    /** A file of the project by its address, as the Preview would serve it; '' when there is none. */
    const fileAt = (rel: string): string => {
        ensureVendor(dir, rel, VENDOR_THREE, bundles.three); ensureVendor(dir, rel, VENDOR_SCULTA, bundles.sculta); ensureVendor(dir, rel, VENDOR_P5, bundles.p5);
        return own(root, id, rel);
    };
    const add = async (rel: string): Promise<void> => {
        if (copy.has(rel) || refused.has(rel) || !SERVED.includes(extOf(rel))) return;   // three.js alone holds 3,000 words that are no file's: 6 s on the disk
        const abs = fileAt(rel); if (!abs) return;
        const why = await staysHere(dir, abs); if (why) { refused.set(rel, why); return; }
        copy.set(rel, fs.statSync(abs).size);
        if (!TEXT_EXT.includes(extOf(rel))) return;
        const text = fs.readFileSync(abs, 'utf8');
        const html = /\.html?$/i.test(rel); const brought = rel.startsWith('vendor/');
        if (html) for (const m of text.matchAll(/<script[^>]*type\s*=\s*["']?importmap["']?[^>]*>([\s\S]*?)<\/script>/gi)) { try { map = [...map, ...Object.entries((JSON.parse(m[1]).imports || {}) as Record<string, string>)]; } catch { /* not a map */ } }
        for (const m of text.matchAll(NAMED)) {
            const said = (m[1] || m[2] || m[3] || m[4] || m[5] || '').trim(); if (!said) continue;
            if (!brought && said.length <= 120) words.add(said);
            const site = /^(?:https?:)?\/\/([\w.-]+\.[a-z]{2,})(?=[:/]|$)/i.exec(said); if (site) { if (!brought && !/(^|\.)w3\.org$/i.test(site[1])) sites.add(site[1].toLowerCase()); continue; }
            if (said === DOOR) { asks = true; continue; }
            if (/^\/lol-[\w.-]+/.test(said)) { ours.add(said.replace(/[?#].*$/, '')); continue; }
            const hit = map.find(([k]) => said === k || (k.endsWith('/') && said.startsWith(k)));
            const name = hit ? hit[1] + said.slice(hit[0].length) : said;
            // From the file's own folder (an import, a style), and from the page's (fetch, an <img> a program makes).
            for (const base of new Set([path.posix.dirname(rel), '.'])) await add(relOf(base, name));
        }
    };
    await add('index.html');
    // The licence that lies beside a library goes with it.
    for (const at of new Set([...copy.keys()].map((r) => path.posix.dirname(r)))) {
        for (const n of fs.readdirSync(path.join(dir, at))) {
            const rel = path.posix.join(at, n); if (!LICENCE.test(n) || copy.has(rel)) continue;
            const abs = own(root, id, rel, true); if (abs && !await staysHere(dir, abs)) copy.set(rel, fs.statSync(abs).size);
        }
    }
    const others: PagePlan['others'] = [];
    const said = new Set([...copy.keys(), ...refused.keys()].map((rel) => own(root, id, rel)));   // by its place: the page may say Photo.PNG where the disk has photo.png
    for (const rel of walk(dir, 4)) {
        if (LICENCE.test(path.posix.basename(rel)) || /^(vendor|refs)\//.test(rel)) continue;
        const abs = own(root, id, rel); if (!abs || said.has(abs) || await staysHere(dir, abs)) continue;
        others.push({ path: rel, bytes: fs.statSync(abs).size });
    }
    return { copy: [...copy].map(([p, bytes]) => ({ path: p, bytes })), refused: [...refused].map(([p, why]) => ({ path: p, why })), others, ours: [...ours].sort(), sites: [...sites].sort(), words: [...words], asks };
}

/** '../a/b.js?v=2' said in 'x/y.js' → 'a/b.js'; '' when it leaves the page or is no address. */
function relOf(base: string, said: string): string {
    let s = said.replace(/[?#].*$/, ''); try { s = decodeURIComponent(s); } catch { return ''; }
    if (!s || /[<>{}|\\:*]/.test(s)) return '';
    if (s.endsWith('/')) s += 'index.html';
    const rel = s.startsWith('/') ? path.posix.normalize(s).slice(1) : path.posix.normalize(path.posix.join(base, s));
    return rel === '.' || rel.startsWith('..') ? '' : rel;
}

/** A file's name from the project's folder, as the disk has it. `abs`: a real path. Each rule reads THIS name: Windows gives the same
 *  file for other capitals, and a link for another name. */
const onDisk = (dir: string, abs: string): string => path.relative(fs.realpathSync.native(dir), abs).split(path.sep).join('/');

/** The real place of a file of the project, or '' : a file the Preview may serve, in the project as written and as the disk has
 *  it (a link of a pulled repository could lead to any file of this account), and none of LlmOnLan's own (.git, .gitignore,
 *  project.json). `licence`: one without an extension we know. */
function own(root: string, id: string, rel: string, licence = false): string {
    const r = resolveIn(root, id, licence ? `${rel}.txt` : rel, { exts: SERVED }); if (!r.ok) return '';
    const fold = (p: string) => (process.platform === 'win32' ? p.toLowerCase() : p);
    try {
        const dir = projectDir(root, id); const real = fs.realpathSync.native(path.join(dir, ...rel.split('/')));
        return fold(real).startsWith(fold(fs.realpathSync.native(dir)) + path.sep) && !/(^|\/)\.|^project\.json$/i.test(onDisk(dir, real)) && fs.statSync(real).isFile() ? real : '';
    } catch { return ''; }
}

/** Why a file that is there never leaves: what a person gave the agent, and what .gitignore keeps out. Throws while one of the .gitignore above it cannot be read. */
async function staysHere(dir: string, abs: string): Promise<'refs' | 'ignored' | ''> {
    const rel = onDisk(dir, abs);
    if (/^refs\//i.test(rel)) return 'refs';   // as on the LAN share
    rel.split('/').forEach((_, i, a) => ignoreAnswers(path.join(dir, ...a.slice(0, i))));
    return await ignored(dir, rel) ? 'ignored' : '';
}

function walk(dir: string, deep: number, pre = ''): string[] {
    if (!deep) return [];
    const out: string[] = [];
    for (const e of fs.readdirSync(path.join(dir, pre), { withFileTypes: true })) {
        if (e.name.startsWith('.') || BROUGHT.includes(e.name)) continue;
        if (e.isDirectory()) out.push(...walk(dir, deep - 1, `${pre}${e.name}/`)); else if (e.isFile()) out.push(pre + e.name);
    }
    return out;
}

/** The engine: every module export/engine.mjs leads to, and what the closed page of a Code box needs by itself. From renderer/chat. */
export function engineFiles(chat: string): string[] {
    const seen = new Set(['export/engine.mjs']);
    for (const rel of seen) {
        for (const m of fs.readFileSync(path.join(chat, rel), 'utf8').matchAll(/^\s*(?:import|export)\s[^'"=();]*?\bfrom\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]|\bimport\(\s*['"](\.[^'"]+)['"]\s*\)/gm)) {
            seen.add(path.posix.normalize(path.posix.join(path.posix.dirname(rel), m[1] || m[2] || m[3])));
        }
    }
    return [...seen, 'sandbox/runner.html', 'css/sandbox.css', ...fs.readdirSync(path.join(chat, 'sandbox', 'lib')).map((n) => `sandbox/lib/${n}`)].sort();
}

export interface ExportAsk {
    /** The list the person saw, with what they ticked. */ files?: unknown;
    /** What the Computer gives for each graph (graph/outside.mjs ▸ leaving). */ graphs?: unknown;
    address?: unknown; model?: unknown;
}

/** What the folder will hold, by place: a text, or a file to copy. */
type Files = Map<string, Buffer | string | { from: string }>;

const slug = (s: string): string => s.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'my-app';

/** The libraries a page may have asked for, as this app holds them. */
const bundlesOf = (appPath: string) => ({ three: path.join(appPath, 'assets', 'three-r187'), sculta: path.join(appPath, 'assets', 'sculta-0.6.0'), p5: p5Files(path.join(appPath, 'renderer', 'chat')) });

/** Everything in the folder, by its place in it. Pure reading: nothing is written. */
export async function appFiles(deps: Pick<ExportDeps, 'projectsRoot' | 'appPath'>, id: string, name: string, o: ExportAsk): Promise<Files> {
    const root = deps.projectsRoot(); const assets = path.join(deps.appPath, 'assets'); const chat = path.join(deps.appPath, 'renderer', 'chat');
    const read = (...p: string[]) => fs.readFileSync(path.join(...p));
    const plan = await pagePlan(root, id, bundlesOf(deps.appPath));
    if (!plan.copy.length) throw new Error('This project has no index.html: ask the agent for a page first.');
    const shown = new Set(Array.isArray(o.files) ? o.files.map(String) : []);
    const may = new Set([...plan.copy, ...plan.others].map((f) => f.path));
    if (plan.copy.some((f) => !shown.has(f.path)) || [...shown].some((f) => !may.has(f))) throw new Error('The project changed since this list was made. Open the export again.');
    const graphs = Array.isArray(o.graphs) ? o.graphs as { doc?: { parts?: { type?: string }[] } }[] : [];
    const address = URL.canParse(String(o.address)) ? new URL(String(o.address)) : null; if (!address || address.protocol !== 'http:' || address.username) throw new Error('The address of the AI must begin with http://');
    const model = String(o.model || '').trim(); if (!model || model.length > 200) throw new Error('Write the name of the model.');
    if (/[:-]cloud$/i.test(model)) throw new Error('That is a model of Ollama\'s cloud, on the internet: choose one that runs on a computer of yours.');

    const out: Files = new Map();
    for (const rel of shown) out.set(`page/${rel}`, { from: path.join(projectDir(root, id), rel) });
    const licences: [string, string][] = [['LlmOnLan.txt', path.join(assets, 'export-app', 'LICENSE')]];
    if (graphs.length) {
        out.set('graphs/graphs.json', JSON.stringify(graphs, null, 1));
        for (const rel of engineFiles(chat)) out.set(`engine/chat/${rel}`, read(chat, ...rel.split('/')));
        out.set('engine/agent-page/lol-computer.mjs', read(assets, 'agent-page', 'lol-computer.mjs'));
        out.set('engine/page.mjs', read(assets, 'export-app', 'page.mjs'));
        for (const n of fs.readdirSync(path.join(chat, 'sandbox', 'lib')).filter((x) => x.endsWith('.LICENSE.txt'))) licences.push([n.replace('.LICENSE', ''), path.join(chat, 'sandbox', 'lib', n)]);
    }
    const uses = (vendor: string) => plan.copy.some((f) => f.path.startsWith(`${vendor}/`));
    if (uses(VENDOR_THREE)) licences.push(['three-r187.txt', path.join(assets, 'three-r187', 'LICENSE')]);
    if (uses(VENDOR_SCULTA)) licences.push(['sculta.txt', path.join(assets, 'sculta-0.6.0', 'LICENSE')]);
    if (uses(VENDOR_P5)) licences.push(['p5.txt', p5Files(chat).LICENSE]);
    for (const [n, from] of licences) out.set(`LICENSES/${n}`, read(from));

    // A port of its own, the same each time: the browser keeps what the page stored, and its yes to the camera.
    let port = 0; for (const c of id) port = (port * 31 + c.charCodeAt(0)) % 700; port += 8200;
    const ollama = /^(127\.0\.0\.1|localhost)$/.test(address.hostname);
    const fill = (text: string) => text.replace(/\r\n/g, '\n').replace(/\{(\w+)\}/g, (m, k) => ({ name, model, address: address.href.replace(/\/+$/, ''), port: String(port), ai: ollama ? 'ollama' : 'farm' } as Record<string, string>)[k] ?? m)
        .replace(/<!-- (ollama|farm|graphs|plain) -->\n([\s\S]*?)<!-- \/\1 -->\n/g, (_m, when, body) => (graphs.length ? when === 'graphs' || when === (ollama ? 'ollama' : 'farm') : when === 'plain') ? body : '');
    const ours = (n: string) => read(assets, 'export-app', n).toString('utf8').replace(/\r\n/g, '\n');
    out.set('README.md', fill(ours('README.md')));
    out.set('settings.json', `${JSON.stringify({ name, address: address.href.replace(/\/+$/, ''), model, key: '', port, network: false }, null, 2)}\n`);
    out.set('server.mjs', ours('server.mjs'));
    out.set('start.cmd', ours('start.cmd').replace(/\n/g, '\r\n'));   // cmd.exe reads a label wrong in a file of Unix lines
    out.set('start.command', ours('start.command'));
    return out;
}

/** A new folder in `into`, never one that is there. Returns its path. A project named Con or Aux gets another name: Node makes that folder, and the Explorer does not open it. */
export function writeApp(into: string, name: string, files: Files): string {
    let dir = ''; const base = RESERVED.has(slug(name)) ? `${slug(name)}-app` : slug(name);
    for (let n = 1; !dir; n += 1) { const at = path.join(into, n === 1 ? base : `${base}-${n}`); try { fs.mkdirSync(at); dir = at; } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EEXIST' || n > 500) throw e; } }
    try {
        for (const [rel, body] of files) {
            const at = path.join(dir, rel); fs.mkdirSync(path.dirname(at), { recursive: true });
            if (typeof body === 'string' || Buffer.isBuffer(body)) fs.writeFileSync(at, body); else fs.copyFileSync(body.from, at);
        }
    } catch (e) { removeTree(dir); throw e; }   // half an app would look like one
    try { fs.chmodSync(path.join(dir, 'start.command'), 0o755); } catch { /* a double-click on a Mac needs it; a disk that keeps no such bit: README.md says the way out */ }
    return dir;
}

export function createExport(deps: ExportDeps) {
    return {
        async plan(id: string): Promise<({ ok: true; name: string } & PagePlan) | Err> {
            const name = await deps.name(id); if (!name) return err('That project is not on this computer.');
            if (fs.existsSync(path.join(projectDir(deps.projectsRoot(), id), 'film.json'))) return err('This is a film: save it as a video in LOL Motion.');
            try {
                const plan = await pagePlan(deps.projectsRoot(), id, bundlesOf(deps.appPath));
                return plan.copy.length ? { ok: true, name, ...plan } : err('This project has no index.html: ask the agent for a page first.');
            } catch (e) { return err(`The project could not be read: ${inWords(e)}`); }
        },
        /** The page learns the name of the folder that was made, never its path. */
        async write(id: string, o: ExportAsk): Promise<{ ok: true; folder: string; files: number } | Err> {
            const name = await deps.name(id); if (!name) return err('That project is not on this computer.');
            try {
                await appFiles(deps, id, name, o);   // what it refuses, it refuses before the window opens
                const into = await deps.pick(); if (!into) return err('Nothing was written.', 'E_CANCEL');
                const top = fs.realpathSync.native(deps.projectsRoot()); const at = fs.realpathSync.native(into);
                if (`${at}${path.sep}`.toLowerCase().startsWith(`${top}${path.sep}`.toLowerCase())) return err('Choose a folder outside your LOL Vibe projects.');
                const files = await appFiles(deps, id, name, o);   // that window can stay open for long: a folder of the project may be a link by now
                const dir = writeApp(into, name, files);
                deps.reveal(dir);
                return { ok: true, folder: path.basename(dir), files: files.size };
            } catch (e) { return err(`The app could not be written: ${inWords(e)}`); }
        },
    };
}

/** The two doors, for src/main/index.ts and the harness alike. */
export function installExport(deps: ExportDeps, handle: (channel: string, fn: (...args: unknown[]) => unknown) => void): void {
    const api = createExport(deps); const bad = err('bad arguments', 'E_ARGS');
    handle('lol:studio:export-plan', (id) => (typeof id === 'string' ? api.plan(id) : bad));
    handle('lol:studio:export', (id, o) => (typeof id === 'string' && o && typeof o === 'object' ? api.write(id, o as ExportAsk) : bad));
}
