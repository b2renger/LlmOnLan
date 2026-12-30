// Remove a folder and what it holds. A link inside is taken off, never followed.
//
// Not fs.rmSync(…, { recursive: true }) for a folder that can hold a person's files: since Node 23 that is native code, and
// Electron's build of it does not know a Windows folder link (a junction: mklink /J, npm link, workspaces, pnpm) for a
// link. It went in and deleted what the link points to, outside the folder, and answered as if all was well (found
// 2026-12-30 on Electron 45.7.0, Node 24.23.0; the same call on this machine's own Node 26 keeps the files, so only a test
// on Electron's Node sees it). It also stops at a read-only file, as every object of a git history is.
import * as fs from 'fs';
import * as path from 'path';

/** Run `fn` with files as they are on the disk: Electron's fs shows one named *.asar (a packaged app in somebody's project)
 *  as a folder, and a copy of it was a folder, which no longer starts. */
export function asOnDisk<T>(fn: () => T): T {
    const el = process as { noAsar?: boolean }; const was = el.noAsar;
    el.noAsar = true;
    try { return fn(); } finally { el.noAsar = was; }
}
export function removeTree(p: string): void { asOnDisk(() => remove(p)); }
function remove(p: string): void {
    let folder: boolean;
    try { folder = fs.lstatSync(p).isDirectory(); } catch (e) { if ((e as NodeJS.ErrnoException).code === 'ENOENT') return; throw e; }
    if (folder) for (const n of fs.readdirSync(p)) remove(path.join(p, n));
    for (let left = 3; ; left--) {
        try { if (folder) fs.rmdirSync(p); else fs.unlinkSync(p); return; } catch (e) {
            if ((e as NodeJS.ErrnoException).code === 'ENOENT') return;
            if (left <= 1) throw e;
            if (!folder) try { fs.chmodSync(p, 0o666); } catch { /* said by the next try */ }
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);   // a scanner or a program just closed lets go
        }
    }
}
