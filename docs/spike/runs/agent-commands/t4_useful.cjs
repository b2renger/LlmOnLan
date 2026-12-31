// Is a command useful inside the sandbox? The same commands with this computer's PATH, and with the PATH of a computer where nothing was installed.
const { run, NODE } = require('./bench.cjs'); const fs = require('fs'), path = require('path');
const project = (d) => { const w = (f, t) => { fs.mkdirSync(path.dirname(d + '/' + f), { recursive: true }); fs.writeFileSync(d + '/' + f, t); };
  w('a.js', 'console.log("a runs")'); w('a.test.js', 'require("node:test")("adds",()=>{require("assert").equal(1+1,2)})');
  w('pipe.js', 'console.log(require("child_process").execSync("node a.js").toString())'); w('inherit.js', 'require("child_process").spawnSync(process.execPath,["a.js"],{stdio:"inherit"})');
  w('package.json', '{"name":"p","version":"1.0.0","scripts":{"hello":"node a.js","test":"node --test"}}'); w('dep/package.json', '{"name":"dep","version":"1.0.0"}'); w('t.py', 'print("python runs")');
  for (let i = 1; i < 4; i++) w(`img/IMG ${i}.txt`, 'x'); };
const C = [
  'node a.js', 'node --test', 'node --test --test-isolation=none', 'node pipe.js', 'node inherit.js', 'npm --version', 'npm run hello', 'npm.cmd run hello', 'npm.cmd install ./dep --offline',
  'git --version', 'git init -q; git add a.js; git -c user.name=b -c user.email=b@b commit -qm one; git log --oneline', 'git status --short',
  'python t.py', 'curl.exe --version | Select-Object -First 1', 'tar.exe -cf img.tar img; (Get-Item img.tar).Length -gt 0', 'Compress-Archive img img.zip; Test-Path img.zip',
  '$i=0; Get-ChildItem img | Sort-Object Name | ForEach-Object { $i++; Rename-Item $_.FullName ("photo-{0:d2}.txt" -f $i) }; (Get-ChildItem img).Name -join " "',
  '"é ✓ 日本"', 'node a.js && echo next', 'Get-ChildItem -Recurse -File | Select-Object Name,Length,LastWriteTime | Format-Table', 'ls -la', 'cat a.js; pwd; echo hi', 'grep runs a.js', 'mkdir -p x/y; Test-Path x/y', 'rm -rf x; Test-Path x', '(Get-Item img).Attributes; $HOME.Length -gt 0'];
(async () => { const R = {}; const sys = 'C:\\Windows\\System32;C:\\Windows;C:\\Windows\\System32\\Wbem;C:\\Windows\\System32\\WindowsPowerShell\\v1.0;C:\\Windows\\System32\\OpenSSH';
  const sets = { here: {}, bare: { path: sys, env: { PSExecutionPolicyPreference: 'Restricted' } }, 'bare+node': { path: path.dirname(NODE).replace(/\//g, '\\') + ';' + sys, env: { PSExecutionPolicyPreference: 'Restricted' } } };
  for (const [k, more] of Object.entries(sets)) { const r = await run({ name: 't4' + k.replace('+', ''), tools: 'own', project, maxMs: 200000, calls: C.map((c) => ({ name: 'shell', args: { command: c, why: 'x' } })), ...more }); R[k] = r.results.map((x) => x.text.replace(/\s+/g, ' ')); console.log(k, r.ended, R[k].length); }
  for (let i = 0; i < C.length; i++) { console.log('\n> ' + C[i]); for (const k in R) console.log(`  ${k.padEnd(9)} ${(R[k][i] || '(none)').slice(0, 230)}${(R[k][i] || '').length > 230 ? ' … ' + R[k][i].slice(-70) : ''}`); }
})();
