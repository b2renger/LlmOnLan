// gpu.ps1 for as long as a run lasts. No start under 12 GB of free memory, nor when the look at the card sees nobody on it. `touched()`
// says why to stop, or '': an app seen on a graphics card (it was ended), memory short, the look itself gone. `end()` gives what was seen.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
export async function watchCard(out, more = []) {
    const log = path.join(out, 'card.log'); const stop = path.join(out, 'card.stop'); fs.rmSync(stop, { force: true }); fs.rmSync(log, { force: true });
    const p = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(import.meta.dirname, 'gpu.ps1'), '-Root', String(process.pid), '-Log', log, '-Stop', stop, ...more], { stdio: 'ignore', windowsHide: true }); const gone = new Promise((r) => p.on('close', r));
    const read = () => { try { return fs.readFileSync(log, 'utf8').replace(/^\uFEFF/, ''); } catch { return ''; } };
    const end = async () => { fs.writeFileSync(stop, ''); await gone; return read(); }; const touched = () => (read().match(/ (STOPPED|LOW) .*/) || [p.exitCode !== null ? 'the look at the card ended' : ''])[0].trim();
    for (let i = 0; !/ READY/.test(read()) && i < 60 && p.exitCode === null; i++) await new Promise((r) => setTimeout(r, 500));
    const why = !/PROBE .* pid \d/.test(read()) ? 'the look at the card sees no program on it: no proof' : touched(); if (why) throw new Error(`not started: ${why}\n${await end()}`);
    return { touched, end };
}
