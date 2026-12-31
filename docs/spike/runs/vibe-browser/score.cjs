// VIBE_BROWSER_PLAN, the trial: the answers read without knowing whose they are, then the table.
//   node score.cjs blind      every fault claimed, page by page, in an order made from a hash, no arm named: judged by a person into judged.json
//   node score.cjs table      judged.json ({ "<id>": "planted" | "true" | "false" }) joined with the runs
const fs = require('fs'), path = require('path'), crypto = require('crypto'); const WORK = process.env.TRIAL_WORK;
const KEY = JSON.parse(fs.readFileSync(path.join(__dirname, 'key.json'), 'utf8'));
const order = Object.keys(KEY), SECOND = new Set(order.slice(order.indexOf('about the four below') + 1));
const rows = new Map(); for (const l of fs.readFileSync(path.join(WORK, 'runs.jsonl'), 'utf8').trim().split('\n')) { const r = JSON.parse(l); if (r.run > 0 && KEY[r.page]) rows.set(`${r.page}-${r.arm}-${r.run}`, r); }
const id = (k, i) => crypto.createHash('sha1').update(k + '#' + i).digest('hex').slice(0, 6);
const claims = []; for (const [k, r] of rows) (r.faults || []).forEach((t, i) => claims.push({ id: id(k, i), k, page: r.page, text: typeof t === 'string' ? t : JSON.stringify(t) }));
if (process.argv[2] === 'blind') {
    for (const p of Object.keys(KEY).filter((x) => !x.startsWith('about'))) { console.log(`\n== ${p}: ${KEY[p].fault || 'the page is right'}`); for (const c of claims.filter((c) => c.page === p).sort((a, b) => (a.id < b.id ? -1 : 1))) console.log(c.id, c.text); }
    for (const [k, r] of rows) if (!r.faults) console.log('no list:', k, r.ended, r.end, (r.last || '').slice(-300));
} else {
    const judged = JSON.parse(fs.readFileSync(path.join(process.argv[3] || __dirname, 'judged.json'), 'utf8')), by = {}, cell = {};
    for (const [k, r] of rows) {
        const ev = JSON.parse(fs.readFileSync(path.join(WORK, 'runs', k, 'out', 'events.json'), 'utf8')), u = ev.filter((e) => e.type === 'assistant/message' && e.data.usage).map((e) => e.data.usage);
        const mine = claims.filter((c) => c.k === k).map((c) => judged[c.id] || 'NOT JUDGED ' + c.id), f = path.join(WORK, 'runs', k, 'out', 'calls.jsonl');
        const t = fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
        const row = { planted: KEY[r.page].fault ? mine.includes('planted') : null, clean: KEY[r.page].fault ? null : !mine.includes('false'), wrong: mine.filter((x) => x === 'false').length, more: mine.filter((x) => x === 'true').length, calls: r.pageCalls, all: r.calls, s: r.s, top: Math.max(0, ...u.map((x) => x.totalTokens || 0)), sent: u.reduce((n, x) => n + (x.inputTokens || 0), 0), out: u.reduce((n, x) => n + (x.outputTokens || 0), 0), pictures: t.filter((x) => x.picture).length, hands: t.reduce((n, x) => n + x.ms, 0) / 1000, failed: t.filter((x) => !x.ok).length };
        for (const g of [SECOND.has(r.page) ? 'second set' : 'first set', 'both sets']) (by[g + ', ' + r.arm] ||= []).push(row);
        for (const m of mine) if (m.startsWith('NOT')) console.log(k, m);
        (cell[r.page] ||= {})[r.arm] = ((cell[r.page] || {})[r.arm] || '') + (KEY[r.page].fault ? (mine.includes('planted') ? '✓' : '·') : (mine.includes('false') ? '✗' : '✓')) + (KEY[r.page].fault && mine.includes('false') ? '(+' + mine.filter((x) => x === 'false').length + ')' : '');
    }
    const med = (l) => { const s = [...l].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
    for (const [arm, l] of Object.entries(by).sort(([a], [b]) => (a < b ? 1 : -1))) { const p = l.filter((x) => x.planted !== null), c = l.filter((x) => x.clean !== null);
        console.log(arm, '| found', p.filter((x) => x.planted).length + '/' + p.length, '| right pages said right', c.filter((x) => x.clean).length + '/' + c.length, '| false claims', l.reduce((n, x) => n + x.wrong, 0), 'in', l.filter((x) => x.wrong).length, 'runs | other true faults', l.reduce((n, x) => n + x.more, 0), '| median: page calls', med(l.map((x) => x.calls)), 'all calls', med(l.map((x) => x.all)), 'pictures', med(l.map((x) => x.pictures)), 'seconds', med(l.map((x) => x.s)), 'of them in the browser', med(l.map((x) => x.hands)).toFixed(1), 'context at the end', med(l.map((x) => x.top)), 'new tokens read', med(l.map((x) => x.sent)), 'written', med(l.map((x) => x.out)), '| refused or failed calls', l.reduce((n, x) => n + x.failed, 0)); }
    console.log(); for (const [p, a] of Object.entries(cell)) console.log(p, JSON.stringify(a));
}
