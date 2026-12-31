// Two commands asked in one step: one question at a time, or two at once? And a project on a link, a workdir, text that hides.
const { run, sleep } = require('./bench2.cjs'); const sh = (c) => ({ name: 'shell', args: { command: c, why: 'x' } });
(async () => { const r = await run({ name: 't8', tools: 'own', calls: [[sh('"one"; Start-Sleep 1'), sh('"two"')]], answer: async (q, n) => { await sleep(1500); return { ok: true }; } });
  console.log(r.ended, r.asked.map((a) => a.at + ' ' + a.command).join(' || '), r.results.map((x) => x.at + ' ' + x.text.replace(/\s+/g, ' ')).join(' || '));
  const q = await run({ name: 't8b', tools: 'own', calls: [sh('Set-Content a.txt x\nRemove-Item a.txt; Test-Path a.txt'), sh('"' + 'x'.repeat(40000) + '".Length'), sh('Set-ExecutionPolicy -Scope Process Bypass; Get-ExecutionPolicy')] }); for (const x of q.results) console.log(x.error, x.text.replace(/\s+/g, ' ').slice(0, 200)); })();
