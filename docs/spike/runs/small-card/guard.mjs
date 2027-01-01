// node guard.mjs wait            : ends when the seat of AN-VR-05's farm is free (nobody has asked it anything for its 15 minutes).
// node guard.mjs run <cmd> <...> : runs one command of ours, and stops it (its own process only) as soon as an LlmOnLan client opens on that farm: exit 9.
import { spawn, execFileSync } from 'node:child_process';
process.on('uncaughtException', (e) => { console.log('STOPPED', e && e.stack || e); process.exit(1); });
const SELF = process.env.GUARD_SELF || 'http://farm.local:41997/lol/self'; const clock = () => new Date().toLocaleTimeString('fr');
const cap = async () => { try { const j = await (await fetch(SELF, { signal: AbortSignal.timeout(6000) })).json(); return j.healthy ? j.capacity : null; } catch { return null; } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const [, , what, ...cmd] = process.argv;
if (what === 'wait') { const end = Date.now() + 5 * 3600e3; for (;;) { const c = await cap(); if (c && c.seatsUsed === 0 && !c.busy) { console.log(clock(), 'the seat is free; clients open:', c.clients); process.exit(0); } if (Date.now() > end) process.exit(4); await sleep(15000); } }
if ((await cap())?.clients) { console.log(clock(), 'a client is open: not started'); process.exit(9); }
const child = spawn(cmd[0], cmd.slice(1), { stdio: 'inherit', windowsHide: true }); let back = false;
child.on('exit', (code) => process.exit(back ? 9 : code ?? 1));
for (;;) { await sleep(10000); const c = await cap(); if (c && c.clients > 0 && !back) { back = true; console.log(clock(), 'a client opened: stopping'); try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* gone */ } } }
