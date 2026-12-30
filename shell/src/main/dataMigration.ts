// Data-folder change (M4). The user can move OWUI's DATA_DIR to a folder of their
// choice. We make it as safe as possible: the sidecar is stopped first (releases
// the SQLite/Chroma locks), then we COPY src→dest and only remove src once the
// copy succeeded — so a failure leaves the original intact (reversible).
//
// `exclude` names top-level entries of src that are left where they are, copied and
// removed by someone else: the client's own session folder (`lol-client`, see
// clientData.ts) is held open by Chromium while the app runs, so index.ts moves it
// at the next launch instead.

import * as fs from 'fs';
import * as path from 'path';
import { asOnDisk, removeTree } from './removeTree';

export interface MoveResult { ok: boolean; error?: string }
export interface MoveOptions { exclude?: string[] }

// Is `child` the same as or inside `parent`? (Refuse to move a folder into itself.)
function isInside(parent: string, child: string): boolean {
    const rel = path.relative(parent, child);
    return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

// The files an OS drops into any folder a person opened (Finder's, Explorer's): not data. Without this a
// fresh folder that macOS or Windows had shown once read as "not empty" and refused a move.
const OS_FILES = new Set(['.DS_Store', '.localized', 'desktop.ini', 'Thumbs.db']);
export function dirHasData(dir: string): boolean {
    try { return fs.existsSync(dir) && fs.readdirSync(dir).some((n) => !OS_FILES.has(n)); } catch { return false; }
}

// The top-level entries of src that take part in the move.
function movedEntries(src: string, exclude: string[]): string[] {
    const skip = new Set(exclude);
    try { return fs.readdirSync(src).filter((n) => !skip.has(n)); } catch { return []; }
}

// A copy into a folder that holds anything would merge into it and write over its own files (its
// webui.db: that folder's chats; its uploads and vectors, maybe of another search model). Refused:
// index.ts asks for this before it stops Open WebUI, and the renderer offers no move there.
export const NOT_EMPTY = 'That folder is not empty: moving your data there would write over what it holds. Pick an empty folder, or use this one as it is.';

// Copy all of src into dest (recursive). Node's fs.cpSync handles cross-volume.
export function copyDataDir(src: string, dest: string, opts: MoveOptions = {}): MoveResult {
    const exclude = opts.exclude || [];
    try {
        if (!fs.existsSync(src) || movedEntries(src, exclude).length === 0) {
            // Nothing to copy — just ensure dest exists.
            fs.mkdirSync(dest, { recursive: true });
            return { ok: true };
        }
        if (isInside(src, dest)) return { ok: false, error: 'The new folder is inside the current data folder.' };
        if (isInside(dest, src)) return { ok: false, error: 'The current data folder is inside the new folder.' };
        if (dirHasData(dest)) return { ok: false, error: NOT_EMPTY };
        fs.mkdirSync(dest, { recursive: true });
        const from = fs.realpathSync(src);
        const skipped = new Set(exclude.map((n) => path.resolve(from, n)));
        // A link is carried over as a link, by us: cpSync asks Windows for a right most people do not have (the whole move
        // was then refused), and one that points inside the data folder would go on pointing at the old place.
        const carry = (p: string, to: string): boolean => {
            if (path.resolve(p) === from || !fs.lstatSync(p).isSymbolicLink()) return true;
            const end = path.resolve(path.dirname(p), fs.readlinkSync(p));
            let folder = true; try { folder = fs.statSync(p).isDirectory(); } catch { /* it points at nothing: kept so */ }
            const top = [from, path.resolve(src)].find((t) => isInside(t, end));   // written through either name of a data folder that is reached by a link (a Mac's /var)
            fs.symlinkSync(top ? path.join(dest, path.relative(top, end)) : end, to, folder ? 'junction' : 'file');
            return false;
        };
        asOnDisk(() => fs.cpSync(from, dest, {
            recursive: true, errorOnExist: false, force: true,
            filter: (p, to) => !skipped.has(path.resolve(p)) && carry(p, to),
        }));
        return { ok: true };
    } catch (e) {
        return { ok: false, error: (e as Error).message };
    }
}

// Move = copy then remove the source (only after a clean copy). With `exclude`, the
// excluded entries stay in src, and so does src itself.
export function moveDataDir(src: string, dest: string, opts: MoveOptions = {}): MoveResult {
    const exclude = opts.exclude || [];
    const copied = copyDataDir(src, dest, opts);
    if (!copied.ok) return copied;
    try {
        if (fs.existsSync(src) && path.resolve(src) !== path.resolve(dest)) {
            if (!exclude.length) removeTree(src);
            else for (const n of movedEntries(src, exclude)) removeTree(path.join(src, n));
        }
        return { ok: true };
    } catch (e) {
        // Copy succeeded but cleanup failed — data is safe at dest; report softly.
        return { ok: true, error: `Copied, but could not remove the old folder: ${(e as Error).message}` };
    }
}
