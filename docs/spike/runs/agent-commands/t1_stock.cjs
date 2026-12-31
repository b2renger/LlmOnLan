const { run } = require('./bench.cjs');
(async () => {
  const cmd = (c, more = {}) => ({ name: 'pwsh', args: { command: c, description: 'bench', ...more } });
  const r = await run({ name: 't1', tools: 'stock', calls: [cmd('Get-ChildItem | Select-Object -ExpandProperty Name; $PSVersionTable.PSVersion.ToString()'), cmd('Set-Content -Path ..\\out.txt -Value x'), cmd('Set-Content -Path ..\\out.txt -Value x', { sandbox_permissions: 'danger-full-access', justification: 'bench' })], project: (d) => require('fs').writeFileSync(d + '/a.js', 'console.log(1)') });
  console.log('ended', r.ended, r.ms, 'offered', r.offered.join(' '));
  for (const x of r.results) console.log('---', x.error ? 'ERROR' : 'ok', x.at, x.text.slice(0, 700));
  console.log('server requests to the client:', r.events.filter((e) => e.REQUEST_FROM_SERVER).length);
  console.log([...new Set(r.events.map((e) => e.type || 'status:' + e.status))].join(', '));
  for (const e of r.events.filter((e) => /approval/.test(e.type || ''))) console.log(JSON.stringify(e));
  console.log('stderr', r.stderr.slice(-800));
  console.log('out.txt exists:', require('fs').existsSync(r.base + '/out.txt'));
})();
