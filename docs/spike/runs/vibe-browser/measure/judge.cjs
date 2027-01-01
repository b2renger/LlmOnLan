// The judge's hands: every nameless copy of a request, tried by the same script (judges/<request>.cjs) in the trial's window. No model.
//   node judge.cjs <request> [copy]            one line an item in results/judged.jsonl, pictures in <TRIAL_WORK>/judged/<copy>
//   node judge.cjs say <copy> <item> <pass|fail|not tried> <evidence>      a verdict by hand, after a look or a second try; the last line counts
process.env.TRIAL_PROBE = '1';
const fs = require('fs'), path = require('path'), { serve, hands, WORK, sleep } = require('../lib.cjs');
const ROWS = process.env.TRIAL_ROWS || path.join(__dirname, 'results'), OUT = path.join(ROWS, 'judged.jsonl');
const put = (r) => { fs.appendFileSync(OUT, JSON.stringify(r) + '\n'); console.log(`  ${r.verdict === 'pass' ? 'pass' : r.verdict.toUpperCase()} ${r.item}: ${r.evidence}`); };
const files = (d) => fs.readdirSync(d, { recursive: true }).map((f) => String(f).replace(/\\/g, '/'));
// In the page: what is used and cannot be reached, lies under something, or makes the page wider than the window.
const REACH = `(() => { const d = document.documentElement, bad = [], short = (e) => (e.getAttribute('aria-label') || e.innerText || e.value || e.id || e.tagName).replace(/\\s+/g, ' ').trim().slice(0, 30);
  const W = d.clientWidth; if (screen.width < 600 && W > screen.width + 2) bad.push('no width said for a phone: it is laid out ' + W + ' wide and drawn small');
  if (Math.max(d.scrollWidth, document.body.scrollWidth) > W + 2 && getComputedStyle(d).overflowX !== 'hidden' && getComputedStyle(document.body).overflowX !== 'hidden') bad.push('wider than the window by ' + (Math.max(d.scrollWidth, document.body.scrollWidth) - W));
  const y0 = scrollY; for (const e of document.querySelectorAll('button,a[href],input,select,textarea,canvas,[role=button],[onclick]')) {
    if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || e.disabled || e.type === 'hidden') continue; e.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' }); const b = e.getBoundingClientRect(); if (!b.width || !b.height || b.width < 2) continue;
    const x = b.x + b.width / 2, y = b.y + b.height / 2, t = document.elementFromPoint(x, y);
    if (!t) bad.push(short(e) + ': outside the window at ' + Math.round(x) + ',' + Math.round(y)); else if (!(e.contains(t) || t.contains(e) && !/^(HTML|BODY)$/.test(t.tagName) && t.children.length < 3 || [...(e.labels || [])].some((l) => l.contains(t)))) bad.push(short(e) + ': under ' + t.tagName.toLowerCase() + '.' + String(t.className).slice(0, 20));
    if (b.top < -1 && b.height < innerHeight) bad.push(short(e) + ': cut at the top by ' + Math.round(-b.top)); if (b.left < -1 || b.right > W + 1 && !e.closest('[style*=overflow],.x')) { let s = e.parentElement, can = false; while (s) { if (/auto|scroll/.test(getComputedStyle(s).overflowX) && s.scrollWidth > s.clientWidth) can = true; s = s.parentElement; } if (!can) bad.push(short(e) + ': beyond the side'); } }
  scrollTo(0, y0); return [...new Set(bad)].slice(0, 12); })()`;
async function page(copy, url, speed = 1) {
    const out = path.join(WORK, 'judged', copy, speed > 1 ? 'fast' : 'real'), w = await hands('window', url, out, { TRIAL_SPEED: String(speed) }); let looks = 0;
    const p = {
        errors: [], said: [], text: '', url, sleep,
        async act(name, args) { const a = await w.call(name, args); for (const l of a.text.split('\n')) { if (l.startsWith('Errors of the page: ')) p.errors.push(l.slice(20)); if (/^(The page |Not loaded|Pressed there)/.test(l)) p.said.push(l); } return a; },
        async open(o = {}) { p.text = (await p.act('open', o)).text; return p.text; },
        /** What is on the page now, as the window reads it. */
        async read() { p.text = (await p.act('read')).text; return p.text; },
        /** The marks of the lines that match, in order. */
        async marks(re) { await p.read(); return p.text.split('\n').filter((l) => re.test(l) && /\[e\d+\]/.test(l)).map((l) => /\[(e\d+)\]/.exec(l)[1]); },
        async mark(re) { const m = (await p.marks(re))[0]; if (!m) throw new Error('not on the page: ' + re); return m; },
        async click(re) { return (await p.act('click', { on: re instanceof RegExp ? await p.mark(re) : re })).text; },
        async type(re, text) { const a = await p.act('type', { on: re instanceof RegExp ? await p.mark(re) : re, text: String(text) }); if (!a.ok) throw new Error(a.text); return a.text; },
        async press(key, hold) { return (await p.act('press', { key, hold })).text; },
        async drag(o) { const a = await p.act('drag', o.on instanceof RegExp ? { ...o, on: await p.mark(o.on) } : o); if (!a.ok) throw new Error(a.text); return a.text; },
        async wait(s) { return (await p.act('wait', { seconds: s })).text; },
        async js(code) { const a = await w.call('probe', { code: `(async () => { const __v = await (${code}); return __v === undefined ? null : __v; })()` }); if (!a.ok) throw new Error('the probe failed: ' + a.text); return JSON.parse(a.text); },
        async look(name) { const a = await w.call('look'); const f = fs.readdirSync(out).filter((x) => /^look-\d+\.png$/.test(x)).map((x) => path.join(out, x)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]; if (f) fs.renameSync(f, path.join(out, `${String(++looks).padStart(2, '0')}-${name}.png`)); return a.ok; },
        /** The window changes its size under the page, without a new visit. */
        size: (width) => p.act('size', { width }),
        /** A press that gives a file: what is in it, as a picture read back ({ name, w, h, at(x, y) }), or null. The page's own save is caught, no file is written. */
        async saved(re) {
            await p.js(`(() => { window.__file = null; const real = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.hasAttribute('download') || /^(data|blob):/.test(this.href)) window.__file = { name: this.download, href: this.href }; else real.call(this); }; URL.revokeObjectURL = () => {}; document.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('a[download]'); if (a) { window.__file = { name: a.download, href: a.href }; e.preventDefault(); } }); return 1; })()`);
            await p.click(re); await sleep(800);
            return p.js(`(async () => { const f = window.__file; if (!f) return null; const i = new Image(); i.src = f.href; try { await i.decode(); } catch { return { name: f.name, w: 0, h: 0 }; } const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); window.__saved = c; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, n = new Map(); for (let k = 0; k < d.length; k += 4) { const s = d[k] + ',' + d[k + 1] + ',' + d[k + 2] + ',' + d[k + 3]; n.set(s, (n.get(s) || 0) + 1); } return { name: f.name, w: i.width, h: i.height, colours: [...n].sort((a, b) => b[1] - a[1]).slice(0, 6) }; })()`);
        },
        reach: () => p.js(REACH), close: () => w.close(),
    };
    return p;
}
(async () => {
    const [what, only, ...rest] = process.argv.slice(2);
    if (what === 'say') { put({ copy: only, item: rest[0], verdict: rest[1], evidence: rest.slice(2).join(' '), by: 'hand' }); return; }
    const J = require(path.join(__dirname, 'judges', what + '.cjs')), B = path.join(ROWS, 'blind');
    for (const copy of fs.readdirSync(B).filter((d) => d.replace(/-[0-9a-f]{4}$/, '') === what && (!only || d === only))) {
        const dir = path.join(B, copy), html = files(dir).filter((f) => /\.html?$/i.test(f)), main = html.includes('index.html') ? 'index.html' : html[0];
        console.log(copy, main); const srv = await serve(dir), url = new URL(main.split('/').map(encodeURIComponent).join('/'), srv.url).href, p = await page(copy, url), fast = [];
        const item = async (name, f) => { let v; try { v = await f(); } catch (e) { v = ['not tried', 'the script stopped: ' + e.message.slice(0, 200)]; } const [ok, evidence] = Array.isArray(v) ? v : [v, '']; put({ copy, item: String(name), verdict: ok === true ? 'pass' : ok === false ? 'fail' : String(ok), evidence: String(evidence).replace(/\s+/g, ' ').slice(0, 500) }); };
        try {
            await J(p, item, { copy, dir, faster: async (k) => { const q = await page(copy, url, k); fast.push(q); return q; } });
            await item('size', async () => { const bad = []; for (const width of [1280, 390]) { await p.open({ width }); await sleep(600); await p.look('size-' + width); bad.push(...(await p.reach()).map((b) => `${width}: ${b}`)); } return [bad.length === 0, bad.join('; ') || 'nothing cut, covered or beyond the side at 1280 and at 390 (buttons, fields, drawings)']; });
            await item('errors', async () => { const e = [...p.errors, ...fast.flatMap((q) => q.errors)]; return [e.length === 0, e.join(' | ') || 'none']; });
        } catch (e) { console.log('STOPPED', e.stack); }
        if (p.said.length) console.log('  said:', [...new Set(p.said)].slice(0, 8).join(' | '));
        for (const q of [p, ...fast]) await q.close(); srv.close();
    }
    process.exit(0);
})();
