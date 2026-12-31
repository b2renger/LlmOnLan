// gpu.ps1 for as long as a run lasts: `touched()` says whether an app was seen on a graphics card (it is stopped then), `end()` gives what was seen.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
export async function watchCard(out) {
    const log = path.join(out, 'card.log'); const stop = path.join(out, 'card.stop'); fs.rmSync(stop, { force: true }); fs.rmSync(log, { force: true });
    const p = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(import.meta.dirname, 'gpu.ps1'), '-Root', String(process.pid), '-Log', log, '-Stop', stop], { stdio: 'ignore', windowsHide: true }); const gone = new Promise((r) => p.on('close', r));
    const read = () => { try { return fs.readFileSync(log, 'utf8').replace(/^\uFEFF/, ''); } catch { return ''; } };
    for (let i = 0; !/PROBE .*pid/.test(read()); i++) { if (i > 60 || p.exitCode !== null) { p.kill(); throw new Error(`the look at the card does not see any program on it: no proof, no run. ${read()}`); } await new Promise((r) => setTimeout(r, 500)); }
    return { touched: () => p.exitCode !== null || /STOPPED/.test(read()), end: async () => { fs.writeFileSync(stop, ''); await gone; return read(); } };
}
