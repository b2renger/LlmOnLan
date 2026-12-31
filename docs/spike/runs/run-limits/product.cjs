// VIBE_RUN_PLAN step 2: the window the client ships (shell/build/main/runProgram.js and shell/assets/agent-run/node-like.js) on programs from a file.
//   replay: the agent's real programs (replay.mjs's cases.json) against what plain Node answered, as window.cjs did for the review's sketch
//   one:    a program given on the line, its answer printed
//   env -u ELECTRON_RUN_AS_NODE shell/node_modules/electron/dist/electron.exe docs/spike/runs/run-limits/product.cjs <a folder to work in> replay <cases.json> | one <argv...>
const { app, BrowserWindow, session, protocol } = require('electron'); const fs = require('fs'); const path = require('path');
const [work, what, ...more] = process.argv.slice(process.argv.findIndex((a) => /product\.cjs$/.test(a)) + 1);
const SHELL = path.join(__dirname, '..', '..', '..', '..', 'shell');
const { createProgramRunner, RUN_SCHEME } = require(path.join(SHELL, 'build', 'main', 'runProgram.js'));
fs.mkdirSync(work, { recursive: true }); app.setPath('userData', path.join(work, 'electron')); app.on('window-all-closed', () => {}); protocol.registerSchemesAsPrivileged([RUN_SCHEME]);
const runner = () => createProgramRunner({ electron: { app, BrowserWindow, session }, nodeLike: fs.readFileSync(path.join(SHELL, 'assets', 'agent-run', 'node-like.js'), 'utf8') });
const flat = (t) => t.replace(/\r/g, '').replace(/^\s+at .*$/gm, '').replace(/duration_ms[ :]*[\d.]+|\([\d.]+m?s\)/g, '').replace(/^\u2139.*$/gm, '').replace(/\s+/g, '');
/** Why a program failed: the tests that failed, else the error's own first line. */
const why = (r) => { const t = `${r.out}\n${r.err}`.replace(/\r/g, ''); const bad = [...new Set([...t.matchAll(/^\s*\u2716 (.+?)(?: \([\d.]+m?s\))?$/gm)].map((m) => m[1]).filter((n) => !/^failing tests/.test(n)))].sort(); const e = /(?:^|\s)((?:Assertion|Type|Reference|Range|Syntax)?Error(?: \[\w+\])?: [^\n]*(?:\n\n[^\n]+)?)/.exec(t)?.[1].replace(/ \[\w+\]/, '').replace(/\s+/g, ' ').replace(/^AssertionError: /, '') || t.trim().split('\n').slice(-3).join(' ').slice(-160); return { bad: bad.join(' ; '), e }; };
async function replay() {
  const cases = JSON.parse(fs.readFileSync(more[0], 'utf8')); const r = runner(); const rows = []; const times = [];
  for (const x of cases) {
    const at = x.cwd ? `${x.cwd.replace(/^\/|\/$/g, '')}/` : ''; const t0 = Date.now();
    const got = await r.run({ files: x.files, others: [], argv: x.argv, cwd: at });
    times.push(Date.now() - t0); rows.push({ x, r: got, exit: (x.plain.code === 0) === (got.code === 0), words: flat(x.plain.out) === flat(got.out) });
  }
  times.sort((a, b) => a - b);
  const failed = rows.filter((y) => y.x.plain.code !== 0).map((y) => ({ y, a: why(y.x.plain), b: why(y.r) })); const eq = (z) => z.a.bad === z.b.bad && (z.b.e.startsWith(z.a.e) || z.a.e.startsWith(z.b.e));
  console.log(`${rows.length} programs: same end ${rows.filter((y) => y.exit).length}, same words ${rows.filter((y) => y.words).length}; of the ${failed.length} that fail in Node, ${failed.filter(eq).length} fail here for the same reason; median ${times[times.length >> 1]} ms, longest ${times.at(-1)} ms, one at a time`);
  for (const z of failed.filter((q) => !eq(q))) console.log('REASON', z.y.x.id, JSON.stringify(z.y.x.argv).slice(0, 70), '\n   node  :', JSON.stringify(z.a).slice(0, 330), '\n   window:', JSON.stringify(z.b).slice(0, 330));
  for (const y of rows.filter((z) => !z.exit || !z.words)) console.log(y.exit ? 'WORDS' : 'END  ', y.x.id, JSON.stringify(y.x.argv).slice(0, 90), y.x.plain.code, y.r.ended, y.r.code, '\n   node  :', JSON.stringify((`${y.x.plain.out} // ${y.x.plain.err}`).slice(-300)), '\n   window:', JSON.stringify((`${y.r.out} // ${y.r.err}`).slice(-300)));
}
async function one() { const r = await runner().run({ files: {}, others: [], argv: more }); console.log(JSON.stringify(r, null, 1)); }
app.whenReady().then({ replay, one }[what]).then(() => app.exit(0), (e) => { console.error('FAILED', e); app.exit(1); });
