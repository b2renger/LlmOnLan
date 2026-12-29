// Step 0, first half: four Craft jobs, direct tools (a) and the stand-in door (b), the two sides of a pair at the same time.
// jobs.json holds the four requests; photo and design work on boat.png, any landscape photo of about 1250 x 830, put in <out folder>.
//   node jobs.mjs <out folder> [reps=3] [pairs at once=2] [gate]
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const [out, reps = '3', par = '2', gate = 'http://127.0.0.1:4780/v1'] = process.argv.slice(2);
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1'));
const TASKS = JSON.parse(fs.readFileSync(path.join(here, 'jobs.json'), 'utf8'));
const check = path.join(here, '..', 'mcp_stdio_check.mjs');
const JOBS = { photo: ['photocraft', ['boat.png']], vector: ['vectorcraft', []], design: ['designcraft', ['boat.png']], effect: ['effectcraft', []] };
const apps = JSON.parse(fs.readFileSync(path.join(here, 'apps-suggest.json'), 'utf8'));
async function side(job, rep, s) {
  const [id, files] = JOBS[job]; const dir = path.join(out, `${job}-${rep}-${s}`).replace(/\\/g, '/'); fs.mkdirSync(dir, { recursive: true });
  for (const f of files) fs.copyFileSync(path.join(out, f), path.join(dir, f));
  const old = { ...TASKS[job], steps: 120 };   // rounds 1 and 2 stopped at 40, which left nine jobs of 48 unfinished
  const server = old.server.map((x) => (x === '<folder>' ? dir : x));
  let task = { ...old, server };
  if (s === 'b') {
    fs.writeFileSync(path.join(dir, 'apps.json'), JSON.stringify(apps.map((a) => (a.id === id ? { ...a, on: true, server } : a))));
    task = { ...old, server: [process.execPath, path.join(here, 'door.mjs').replace(/\\/g, '/'), `${dir}/apps.json`] };
  }
  fs.writeFileSync(path.join(dir, 'task.json'), JSON.stringify(task));
  await new Promise((res) => { const p = spawn(process.execPath, [check, `${dir}/task.json`, `${dir}/run`, gate], { stdio: ['ignore', fs.openSync(path.join(dir, 'log.txt'), 'w'), 'ignore'], windowsHide: true }); p.on('close', res); });
  const r = JSON.parse(fs.readFileSync(path.join(dir, 'run', 'run.json'), 'utf8'));
  const row = { job, rep, side: s, seconds: r.seconds, steps: r.waits.length, calls: r.calls.length, refused: r.calls.filter((c) => c.bad).length, out: r.tokens.out, largest: r.tokens.largest, done: r.answer != null, error: r.error || '', files: fs.readdirSync(dir).filter((f) => /\.(png|psd|svg|pdf|mp4)$/.test(f) && !files.includes(f)) };
  console.log(JSON.stringify(row)); return row;
}
const pairs = []; for (let r = 1; r <= Number(reps); r++) for (const j of Object.keys(JOBS)) pairs.push([j, r]);
const rows = []; let next = 0;
await Promise.all(Array.from({ length: Number(par) }, async () => { while (next < pairs.length) { const [j, r] = pairs[next++]; rows.push(...await Promise.all([side(j, r, 'a'), side(j, r, 'b')])); } }));
fs.writeFileSync(path.join(out, 'rows.json'), JSON.stringify(rows, null, 1));
const med = (l) => [...l].sort((x, y) => x - y)[Math.floor(l.length / 2)];
for (const j of [...Object.keys(JOBS), 'all']) { const of = (s, k) => rows.filter((r) => r.side === s && (j === 'all' || r.job === j)).map((r) => r[k]); console.log(j, 'a/b seconds', med(of('a', 'seconds')), med(of('b', 'seconds')), 'steps', med(of('a', 'steps')), med(of('b', 'steps')), 'largest', med(of('a', 'largest')), med(of('b', 'largest')), 'sum s', of('a', 'seconds').reduce((x, y) => x + y, 0), of('b', 'seconds').reduce((x, y) => x + y, 0)); }
