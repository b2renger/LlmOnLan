'use strict';
// "Show me" in the real client (COMPUTER_USE_PLAN §1): the button of every step that can be reached from anywhere is pressed, in the Docs tab then in the
// Docs' own window (the steps on a screen of their own: run.cjs --rings), and the ring must be around the thing the step names, with nothing over it. Run by run.cjs --show <folder for the pictures>. → the number of faults.
const fs = require('fs'); const path = require('path');

module.exports = async ({ w, page, view, inMain, sleep, out, missing }) => {
    fs.mkdirSync(out, { recursive: true });
    const load = (n) => import('file://' + path.join(__dirname, '..', '..', 'renderer', 'docs', n).replace(/\\/g, '/'));
    const { RINGS } = await load('show.mjs'); const { TUTORIALS } = await load('docs.mjs'); let bad = 0;
    /** In the page: the ring, the thing it should be around, and whether a person could press that. */
    const look = (sel) => {
        const box = (r) => [r.left, r.top, r.right, r.bottom].map(Math.round); const ring = document.querySelector('.docs-ring'); const card = document.querySelector('.docs-card'); if (!ring || ring.hidden) return null;
        const el = [...document.querySelectorAll(sel)].find((e) => e.checkVisibility() && e.getBoundingClientRect().width > 4); if (!el) return { no: 'the thing is not there' };
        const [a, b, c, d] = box(ring.getBoundingClientRect()); const [x, y, X, Y] = box(el.getBoundingClientRect()); const top = document.elementFromPoint((a + c) / 2, (b + d) / 2); const k = card && !card.hidden ? box(card.getBoundingClientRect()) : null;
        return { n: ring.textContent, in: a <= x + 1 && b <= Math.max(y, 0) + 1 && c >= Math.min(X, innerWidth) - 1, near: Math.abs(a - x) < 9 && Math.abs(b - y) < 9 && Math.abs(c - X) < 9, under: !!top && (el.contains(top) || top.contains(el)), on: top ? `${top.tagName}.${top.className}` : '', card: k ? card.textContent : '', over: !!k && Math.max(0, Math.min(k[2], c) - Math.max(k[0], a)) * Math.max(0, Math.min(k[3], d) - Math.max(k[1], b)) > (c - a) * (d - b) * 0.05, at: [a, b, c - a, d - b] };
    };
    const shot = async (name) => fs.writeFileSync(path.join(out, `${name}.png`), Buffer.from((await w.cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    const gone = () => w.until(() => !document.querySelector('.docs-show') && 1, 3000);
    const side = () => inMain(() => { const all = process.mainModule.require('electron').BrowserWindow.getAllWindows(); const of = (re) => all.find((x) => re.test(x.webContents.getURL())).getBounds(); return of(/docs\/window\.html/).x - of(/renderer\/index\.html/).x; });
    const sides = [];
    const run = async (docs, from) => {
        const all = Object.entries(RINGS); const own = all.findIndex(([at]) => at === 'connect.2'); if (own < 20) throw new Error('the table has another order');
        for (const [at, ring] of all.slice(0, own)) {
            const [id, n] = at.split('.'); const t = TUTORIALS.find((x) => x.id === id); const sel = Array.isArray(ring) ? ring[0] : ring;
            try {
                await w.ev(() => { if (!document.querySelector('#prefs-backdrop').classList.contains('hidden')) document.querySelector('#prefs-close').click(); });
                if (from === 'tab') { await view('docs'); await docs.click('.docs-line', t.title); } else { await docs.ev(() => document.querySelector('.docs-home').click()); await docs.click('.docs-link', t.title).catch(() => docs.ev((i) => { localStorage.setItem('lol:docs', i); location.reload(); }, id)); await sleep(500); }
                if (!sel && from === 'window') { const none = await docs.ev((i) => !document.querySelector(`.docs-steps > li:nth-child(${i}) .docs-show-me`), n); if (!none) bad += 1; console.log(`${from} ${at.padEnd(16)} ${none ? 'yes  no button: the picture is in this window' : 'NO: a button for nothing'}`); continue; }
                await docs.click(`.docs-steps > li:nth-child(${n}) .docs-show-me`);
                if (!sel) {      // in Open WebUI: its tab and the tutorial's picture
                    await w.until(() => { const i = document.querySelector('.docs-card img'); return i && i.naturalWidth > 100 && 1; }, 5000); const ok = await w.ev(() => document.body.dataset.view === 'owui' && document.querySelector('.docs-ring').hidden); await shot(`${from}-${at}`);
                    if (!ok) bad += 1; console.log(`${from} ${at.padEnd(16)} ${ok ? 'yes  its picture' : 'NO: not LOL Chat with a picture'}`); await w.key('Escape', 'Escape', 27); await gone(); continue;
                }
                const r = await w.until(look, 9000, sel); await sleep(250); const s = await w.ev(look, sel); await shot(`${from}-${at}`);
                const sentence = (Array.isArray(t.steps[n - 1]) ? t.steps[n - 1][0] : t.steps[n - 1]).replace(/\*\*|__|`/g, '');
                const no = [!s && 'the ring went away', s && s.no, s && s.n !== n && `the number ${s.n}`, s && !s.in && 'not around it', s && !s.near && 'larger than it', s && !s.under && `under ${s.on}`, s && s.over && 'its card is over it', from === 'tab' && s && !s.card.includes(sentence) && 'no sentence', from === 'window' && s && s.card && 'a card'].filter(Boolean);
                if (from === 'window') {
                    sides.push(await side());
                    const over = await inMain((rect) => { const { BrowserWindow } = process.mainModule.require('electron'); const all = BrowserWindow.getAllWindows(); const d = all.find((x) => /docs\/window\.html/.test(x.webContents.getURL())).getBounds(); const m = all.find((x) => /renderer\/index\.html/.test(x.webContents.getURL())).getContentBounds(); const [x, y] = [m.x + rect[0], m.y + rect[1]]; return x < d.x + d.width && x + rect[2] > d.x && y < d.y + d.height && y + rect[3] > d.y ? JSON.stringify([d, m, rect]) : ''; }, r.at);
                    if (over) no.push(`the Docs are over it ${over}`);
                }
                if (no.length) bad += 1; console.log(`${from} ${at.padEnd(16)} ${no.length ? `NO: ${no.join(', ')}` : 'yes'}  ${JSON.stringify(s && s.at)}`);
                await w.key('Escape', 'Escape', 27); await gone();
            } catch (e) { bad += 1; console.log(`${from} ${at.padEnd(16)} NO: ${String(e.message).slice(0, 300)}`); await shot(`${from}-${at}-NO`); await w.ev(() => document.querySelector('.docs-card-x')?.click()); }
        }
    };
    const is = (what, ok, more = '') => { if (!ok) bad += 1; console.log(`${ok ? 'yes' : 'NO'}  ${what} ${ok ? '' : more}`); };
    // "System prompt" is above a chat: one is written first, as a person would have some.
    await view('chat'); await w.click('#chat-input'); await w.type('Bonjour'); await w.key('Enter', 'Enter', 13); await w.until(() => document.querySelector('.chat-header-system') && 1, 15000);
    await run(w, 'tab');

    // A press on the real button takes the ring away and does what the button does; the card stays, and Next goes on from there.
    await view('docs'); await w.click('.docs-line', 'Your work, the updates, the look'); await w.click('.docs-steps > li:nth-child(1) .docs-show-me'); await w.until(look, 5000, '#settings-btn');
    await w.click('#settings-btn'); await sleep(300); is('a press on the button: Preferences open, no ring, the card stays', await w.ev(() => !document.querySelector('#prefs-backdrop').classList.contains('hidden') && document.querySelector('.docs-ring').hidden && !document.querySelector('.docs-card').hidden));
    await w.click('.docs-card .docs-btn', 'Next'); const two = await w.until(look, 5000, '#change-folder'); is('Next: step 2 on its page of Preferences', two.n === '2' && two.in && two.under, JSON.stringify(two)); await shot('next');
    await w.click('.docs-card .docs-btn', 'Back to the tutorial'); await sleep(400); is('Back to the tutorial: the Docs, nothing over them', await w.ev(() => document.body.dataset.view === 'docs' && document.querySelector('#prefs-backdrop').classList.contains('hidden') && !document.querySelector('.docs-show') && /look/.test(document.querySelector('.docs-page h1').textContent)));
    // A question: the farm's model finds the tutorial and its step, which is opened and marked; or says that none answers. Typing alone sends nothing.
    const asked = async (docs, from) => {
        const put = async (q) => { await docs.ev(() => { const i = document.querySelector('.docs-search'); i.value = ''; i.focus(); }); await docs.type(q); const still = await docs.ev(() => document.querySelector('.docs-said').textContent === ''); const t0 = Date.now(); await docs.click('.docs-ask'); await docs.until(() => { const a = document.querySelector('.docs-said').textContent; return a && !/looks for/.test(a) && 1; }, 90000); return { still, ms: Date.now() - t0, ...await docs.ev(() => ({ said: document.querySelector('.docs-said').textContent, title: document.querySelector('.docs-page h1') ? document.querySelector('.docs-page h1').textContent : '', step: document.querySelector('.docs-steps > li[aria-current]') ? document.querySelector('.docs-steps > li[aria-current]').textContent : '' })) }; };
        const a = await put('Comment je fais un objet pour l’imprimante 3D ?'); is(`${from}: a question opens its tutorial, the step marked (${a.ms} ms)`, a.still && a.title.includes(TUTORIALS.find((t) => t.id === 'solid').title) && !!a.step && /can be wrong/.test(a.said), JSON.stringify(a)); await sleep(400);
        // The step that was found is in sight, and its tutorial's line in the list: the picture, loaded late, had pushed the step away.
        const sees = await docs.ev(() => { const inside = (e, box) => { const r = e.getBoundingClientRect(), b = box.getBoundingClientRect(); return r.top >= b.top - 1 && r.bottom <= b.bottom + 1; }; const li = document.querySelector('.docs-steps > li[aria-current]'), line = document.querySelector('.docs-list [aria-current]'), list = document.querySelector('.docs-list'); return { step: !!li && inside(li, document.querySelector('.docs-page')), line: !line || !list.clientHeight || inside(line, list) }; });
        is(`${from}: the step found is in sight, and its tutorial in the list`, sees.step && sees.line, JSON.stringify(sees));
        if (from === 'tab') { await shot('asked'); const b = await put('Quelle est la capitale du Pérou ?'); is(`${from}: a question no tutorial answers`, /^No tutorial answers/.test(b.said), JSON.stringify(b)); }
    };
    await view('docs'); await asked(w, 'tab');
    // A step of Open WebUI: its tab, and the tutorial's picture; no ring.
    await w.click('.docs-line', 'Use the creative apps').catch(() => 0); await w.ev(async () => { const { showMe } = await import(new URL('./docs/show.mjs', location.href).href); showMe('image.1', { from: 'tab', show: (v) => document.querySelector(`#view-${v}`).click(), prefs: () => {}, ring: () => {} }); });
    await sleep(700); is('a step of LOL Chat: its tab, the picture, no ring', await w.ev(() => document.body.dataset.view === 'owui' && document.querySelector('.docs-ring').hidden && document.querySelector('.docs-card img').naturalWidth > 100)); await shot('chat'); await w.key('Escape', 'Escape', 27); await gone();
    // What is missing: LOL Computer with no graph open would have no "Add a box"; here the thing is taken away.
    await view('computer'); await w.ev(() => { const s = document.createElement('style'); s.id = 'no-add'; s.textContent = '.graph-add { display: none !important }'; document.head.append(s); });
    await view('docs'); await w.click('.docs-line', 'Process a whole list').catch(() => 0); await w.ev(async () => { const { showMe } = await import(new URL('./docs/show.mjs', location.href).href); showMe('list.1', { from: 'tab', show: (v) => document.querySelector(`#view-${v}`).click(), prefs: () => {}, ring: () => {} }); });
    await w.until(() => { const m = document.querySelector('.docs-card-first'); return m && m.checkVisibility() && /Press New first/.test(m.textContent) && document.querySelector('.docs-ring').hidden; }, 8000); await shot('missing'); await w.ev(() => document.querySelector('#no-add').remove());
    await w.until(look, 3000, '.graph-add'); is('the thing is missing: the card says what to do first, and the ring comes once it is there', await w.ev(() => !document.querySelector('.docs-card-first').checkVisibility())); await w.key('Escape', 'Escape', 27); await gone();

    // The steps on a screen of their own, with nothing open: each has its ring, or says within 4 seconds what to do first. (About 10 minutes: only with --missing.)
    if (missing) {
        const said = new Map(); const table = Object.entries(RINGS);
        for (const [at] of table.slice(table.findIndex(([x]) => x === 'connect.2'))) {
            await w.ev(async (x) => { const { showMe } = await import(new URL('./docs/show.mjs', location.href).href); document.querySelector('#prefs-close').click(); showMe(x, { from: 'tab', show: (v) => document.querySelector(`#view-${v}`).click(), prefs: () => {}, ring: () => {} }); }, at);
            const r = await w.until(() => { const ring = document.querySelector('.docs-ring'); const first = document.querySelector('.docs-card-first'); return ring && !ring.hidden ? 'a ring' : first && first.checkVisibility() ? first.textContent : null; }, 9000).catch(() => '');
            if (!r) bad += 1; console.log(`${r ? 'yes' : 'NO '} nothing open, ${at.padEnd(16)} ${r || 'neither a ring nor a word'}`); said.set(r, (said.get(r) || 0) + 1); await w.key('Escape', 'Escape', 27); await gone();
        }
        console.log(JSON.stringify([...said].sort((a, b) => b[1] - a[1])));
    }
    await view('docs'); await w.click('.docs-bar .docs-btn', 'Open in a window'); const d = await page(/docs[\\/]window\.html/); await d.until(() => document.querySelector('.docs-page h1') && 1, 15000);
    await w.click('#theme-toggle'); await sleep(300);
    await asked(d, 'window');
    const before = await side(); await run(d, 'window'); is('the Docs window went from over the gear to the other side, and came back for what is at the left', before > 300 && Math.min(...sides) < 300 && sides.at(-1) > 300, `${before}, then ${[...new Set(sides)]}`);
    return bad;
};
