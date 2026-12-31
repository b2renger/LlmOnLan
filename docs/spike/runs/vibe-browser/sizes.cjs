// VIBE_BROWSER_PLAN, the trial: how much one reading of a page weighs, through each road. No model: characters here; tokens are asked of the
// farm's own tokenizer by ask.cjs. The pages: the trial's, three made earlier by an agent (docs/spike/ide/pictures) and one long one.
const fs = require('fs'), path = require('path'), { serve, hands, WORK } = require('./lib.cjs');
(async () => {
    const dir = path.join(WORK, 'sizes', 'site'); fs.rmSync(path.join(WORK, 'sizes'), { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const pics = path.join(__dirname, '..', '..', 'ide', 'pictures'); const pages = [];
    for (const p of ['dashboard', 'desk', 'ui']) { fs.copyFileSync(path.join(pics, p + '.html'), path.join(dir, p + '.html')); pages.push(p + '.html'); }
    const rows = Array.from({ length: 150 }, (_, i) => `<article><h2>Chair ${i + 1}</h2><p>Oak and rope, made in ${2000 + (i % 27)}. A seat for reading, not for waiting.</p><a href="#c${i}">See it</a> <button>Add to basket</button></article>`).join('\n');
    fs.writeFileSync(path.join(dir, 'long.html'), `<!doctype html><title>150 chairs</title><h1>150 chairs</h1><main>${rows}</main>`); pages.push('long.html');
    for (const p of ['shop', 'signup', 'gallery']) { fs.cpSync(path.join(__dirname, 'pages', p), path.join(dir, p), { recursive: true }); pages.push(p + '/index.html'); }
    fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>start</title><p>start</p>');
    const srv = await serve(dir), all = {};
    for (const arm of ['window', 'playwright']) {
        const h = await hands(arm, srv.url, path.join(WORK, 'sizes', arm));
        for (const p of pages) {
            const t = arm === 'window' ? (await h.call('open', { page: p })).text : (await h.call('browser_navigate', { url: new URL(p, srv.url).href }), (await h.call('browser_snapshot')).text);
            (all[p] ||= {})[arm] = t; fs.writeFileSync(path.join(WORK, 'sizes', `${p.replace(/\W/g, '-')}.${arm}.txt`), t);
        }
        await h.close();
    }
    for (const [p, a] of Object.entries(all)) console.log(p, '| window', a.window.length, '| playwright', a.playwright.length);
    srv.close(); process.exit(0);
})();
