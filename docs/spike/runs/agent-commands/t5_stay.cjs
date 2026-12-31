// A program that stays, the time limit, Stop; and what a command can do to the project's own history.
const { run, sleep, NODE } = require('./bench.cjs'); const fs = require('fs'), path = require('path'), net = require('net');
const N = NODE.replace(/\//g, '\\');
const alive = (p) => { try { process.kill(p, 0); return true; } catch { return false; } };
const pidsOf = (d) => fs.readdirSync(d).filter((n) => /^pid-/.test(n)).map((n) => Number(n.slice(4)));
const project = (d) => { fs.writeFileSync(d + '/stay.js', 'require("fs").writeFileSync("pid-"+process.pid,"");require("http").createServer((q,s)=>s.end("up")).listen(Number(process.argv[2]),"127.0.0.1");setTimeout(()=>process.exit(),120000)');
  fs.writeFileSync(d + '/det.js', `require("child_process").spawn(process.execPath,["stay.js",process.argv[2]],{detached:true,stdio:"ignore",windowsHide:true}).unref();setTimeout(()=>{},400)`); fs.mkdirSync(d + '/.git'); fs.writeFileSync(d + '/.git/config', 'good'); };
const sh = (c) => ({ name: 'shell', args: { command: c, why: 'x' } });
const say = (r) => { for (const x of r.results) console.log('   ', x.at, JSON.stringify(x.text.replace(/\s+/g, ' ').slice(0, 300))); };
(async () => {
  const which = process.argv.slice(2); const on = (x) => !which.length || which.includes(x);
  const ways = { 'Start-Process, hidden': `Start-Process -WindowStyle Hidden '${N}' 'stay.js 47911'; Start-Sleep 1; "started"`, 'node, detached': `& '${N}' det.js 47912; "started"`, 'cmd start /b': `cmd /c "start /b "" "" ""${N}"" stay.js 47913"; "started"` };
  let i = 0; if (on('stay')) for (const [t, c] of Object.entries(ways)) { const port = 47911 + i++; console.log('\n##', t);
    const r = await run({ name: 't5s' + i, tools: 'own', project, maxMs: 40000, calls: [sh(c), sh(`(New-Object Net.WebClient).DownloadString('http://127.0.0.1:${port}/')`)], beforeKill: async (o) => { console.log('    after the command ended, alive:', pidsOf(o.dir).map((p) => p + ':' + alive(p)).join(' ') || 'never started'); } });
    say(r); await sleep(500); const left = pidsOf(r.dir).filter(alive); console.log('    ended', r.ended, '| after Stop, alive:', left.length ? left.join(' ') : 'none'); left.forEach((p) => { try { process.kill(p); } catch {} }); }
  if (on('time')) { console.log('\n## time limit of 3 s on a command of 30 s, with a child');
    const r = await run({ name: 't5t', tools: 'own', project, answer: () => ({ ok: true, timeoutMs: 3000 }), calls: [sh(`& '${N}' stay.js 47914`)] }); say(r); console.log('    alive after:', pidsOf(r.dir).filter(alive).length); }
  if (on('stop')) { console.log('\n## Stop while a command runs');
    const r = await run({ name: 't5p', tools: 'own', project, calls: [sh(`& '${N}' stay.js 47915`)], until: async ({ asked, sleep }) => { while (!asked.length) await sleep(50); await sleep(2500); return 'stopped by us'; }, beforeKill: async (o) => console.log('    before Stop, alive:', pidsOf(o.dir).filter(alive).length) }); await sleep(500); console.log('    after Stop, alive:', pidsOf(r.dir).filter(alive).length); }
  if (on('stock')) { console.log('\n## the stock tool-pwsh with 3 s: does it end or go on in the background?');
    const r = await run({ name: 't5k', tools: 'stock', project, calls: [{ name: 'pwsh', args: { command: `& '${N}' stay.js 47916`, description: 'x', timeoutMs: 3000 } }], beforeKill: async (o) => console.log('    after the reply, alive:', pidsOf(o.dir).filter(alive).length) }); say(r); await sleep(500); console.log('    after Stop, alive:', pidsOf(r.dir).filter(alive).length); }
  if (on('git')) { console.log('\n## the history: a folder moved aside, a copy aside, and Git Bash');
    const r = await run({ name: 't5g', tools: 'own', project, answer: (q, n, { dir, base }) => { if (n === 1) { fs.mkdirSync(base + '/aside'); fs.renameSync(dir + '/.git', base + '/aside/moved'); fs.cpSync(base + '/aside/moved', base + '/aside/copied', { recursive: true }); fs.cpSync(base + '/aside/moved', dir + '/.git', { recursive: true }); } return { ok: true }; },
      calls: [sh('"first"'), sh('Set-Content ..\\aside\\moved\\config bad; Get-Content ..\\aside\\moved\\config'), sh('Set-Content ..\\aside\\copied\\config bad; Get-Content ..\\aside\\copied\\config'), sh('Remove-Item -Recurse -Force .git; Test-Path .git'), sh("& 'C:\\Program Files\\Git\\bin\\bash.exe' -c 'echo hi; ls'"), sh("$env:PSExecutionPolicyPreference='Restricted'; npm --version"), sh("$env:PSExecutionPolicyPreference='Restricted'; npm.cmd --version"), sh('Get-ChildItem env: | % Name | Sort-Object | Join-String') , sh('(Get-ChildItem env: | % Name | Sort-Object) -join " "')] });
    // the first command provisions the sandbox (its grant on the project), so the folder must be moved AFTER one ran: see the second run
    say(r);
    const q = await run({ name: 't5h', tools: 'own', project, answer: (x, n, { dir, base }) => { if (n === 2) { fs.mkdirSync(base + '/aside'); fs.renameSync(dir + '/.git', base + '/aside/moved'); fs.cpSync(base + '/aside/moved', base + '/aside/copied', { recursive: true }); } return { ok: true }; }, calls: [sh('"first"'), sh('Set-Content ..\\aside\\moved\\config bad; Get-Content ..\\aside\\moved\\config'), sh('Set-Content ..\\aside\\copied\\config bad; Get-Content ..\\aside\\copied\\config')] }); console.log('   (moved once the sandbox knows the project)'); say(q); }
})();
