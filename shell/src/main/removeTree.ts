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
// A folder is first taken off as if it were empty, and gone into only when the system says that it is not. For there is a link that Node takes for a plain
// folder: a junction made behind the wall of the agent's commands (agentCommand.ts), which Windows writes in a form of its own. rmdir takes such a link off
// and leaves what it leads to; going in emptied the project it led to, its history with it (2026-12-31). One that leads nowhere looks like nothing at all.
function remove(p: string): void {
    let folder = true;
    try { folder = fs.lstatSync(p).isDirectory(); } catch { /* nothing, or a link that leads nowhere: rmdir knows */ }
    for (let left = 3, been = false; ;) {
        try { if (folder) fs.rmdirSync(p); else fs.unlinkSync(p); return; } catch (e) {
            const why = (e as NodeJS.ErrnoException).code;
            if (why === 'ENOENT') return;
            if (folder && !been && (why === 'ENOTEMPTY' || why === 'EEXIST')) { been = true; for (const n of fs.readdirSync(p)) remove(path.join(p, n)); continue; }
            if (--left <= 0) throw e;
            if (!folder) try { fs.chmodSync(p, 0o666); } catch { /* said by the next try */ }
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);   // a scanner or a program just closed lets go
        }
    }
}
