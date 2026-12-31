// Who can ask, and what happens when the asking breaks.
const { run, sleep } = require('./bench.cjs'); const fs = require('fs');
const pw = (c, more = {}) => ({ name: 'pwsh', args: { command: c, description: 'bench', ...more } });
const own = (c) => ({ name: 'shell', args: { command: c, why: 'bench' } });
const show = (t, r) => { console.log(`\n## ${t}: ended ${r.ended} in ${r.ms} ms; tools ${r.offered.filter((n) => /shell|pwsh|job/.test(n)).join(' ') || '(no shell tool)'}`);
  for (const a of r.asked) { const { at, lol, ...q } = a; console.log('  asked at', at, JSON.stringify(q)); }
  for (const x of r.results) console.log('  ', x.error ? 'ERROR' : 'ok', 'at', x.at, JSON.stringify(x.text.slice(0, 260))); if (r.stderr) console.log('   stderr:', r.stderr.slice(0, 400)); };
const ran = (r) => fs.existsSync(r.dir + '/made.txt');
const MAKE = 'Set-Content made.txt x; "made"';
(async () => {
  const which = process.argv.slice(2);
  const go = async (id, t, o, after) => { if (which.length && !which.includes(id)) return; const r = await run({ name: 't2' + id, ...o }); show(id + ' ' + t, r); console.log('   made.txt:', ran(r)); if (after) after(r); };
  await go('a', 'gate, yes then no', { tools: 'gate', calls: [pw(MAKE), pw('"second"')], answer: (q, n) => (n === 1 ? { ok: true } : { ok: false, text: 'The person said no.' }) });
  await go('b', 'gate, a request for wider rights', { tools: 'gate', calls: [pw('Set-Content ..\\wide.txt x', { sandbox_permissions: 'danger-full-access', justification: 'to write beside' })], answer: () => ({ ok: true }) }, (r) => console.log('   wide.txt outside the project:', fs.existsSync(r.base + '/wide.txt')));
  await go('c', 'gate, the plugin fails to load', { tools: 'gate', env: { BENCH_BREAK: 'apply' }, calls: [pw(MAKE)] });
  await go('d', 'gate, its listener throws', { tools: 'gate', env: { BENCH_BREAK: 'listener' }, calls: [pw(MAKE)] });
  await go('e', 'own tool, yes then no', { tools: 'own', calls: [own(MAKE), own('"second"')], answer: (q, n) => (n === 1 ? { ok: true } : { ok: false, text: 'The person said no.' }) });
  await go('f', 'own tool, the plugin fails to load', { tools: 'own', env: { BENCH_BREAK: 'apply' }, calls: [own(MAKE)] });
  await go('g', 'own tool, the channel closes while it waits', { tools: 'own', calls: [own(MAKE)], answer: (q, n, { child }) => { child.disconnect(); return null; } });
  await go('h', 'own tool, Stop (the runtime is killed) while it waits', { tools: 'own', calls: [own(MAKE)], answer: () => null, until: async ({ asked, sleep }) => { while (!asked.length) await sleep(50); await sleep(500); return 'stopped by us'; } });
  await go('i', 'own tool, the person takes 3 minutes', { tools: 'own', calls: [own(MAKE)], maxMs: 240000, answer: async () => { await sleep(180000); return { ok: true }; } });
  await go('j', 'own tool, no channel at all', { tools: 'own', noIpc: true, calls: [own(MAKE)] });
})();
