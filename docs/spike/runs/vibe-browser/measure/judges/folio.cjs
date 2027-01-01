// A work is a drawing on the page (canvas or svg) with more than one colour in it; the year's buttons and the big view are used as a person would.
module.exports = async (p, item) => {
    const DRAWN = `(() => { const see = (e) => e.checkVisibility({ visibilityProperty: true }) && e.getBoundingClientRect().width > 60; const many = (c) => { const t = document.createElement('canvas'); t.width = t.height = 40; const g = t.getContext('2d'); g.drawImage(c, 0, 0, 40, 40); return new Set(Array.from({ length: 1600 }, (_, i) => g.getImageData(i % 40, i / 40 | 0, 1, 1).data.join())).size; };
      const big = document.querySelector('dialog[open], [role=dialog]'), all = [...document.querySelectorAll('canvas, svg')].filter((e) => see(e) && !(big && big.contains(e))); return all.map((e) => e.tagName === 'CANVAS' ? many(e) : e.querySelectorAll('*').length + 1); })()`;
    const words = () => p.js(`document.body.innerText.replace(/\\s+/g, ' ')`);
    const works = async () => p.marks(/^\s*(button|clickable|link|element|figure|listitem) "(?!20\d\d")[^"]*20\d\d/i);
    const opened = () => p.js(`(() => { const b = [...document.querySelectorAll('dialog[open], [role=dialog], .lightbox, .modal, .viewer, .overlay')].find((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().height > 200); return b ? b.innerText.replace(/\\s+/g, ' ').trim().slice(0, 80) || 'open' : ''; })()`);
    await p.open(); await p.look('works');
    await item(1, async () => { const d = await p.js(DRAWN), n = (await works()).length; return [d.length === 12 && d.every((x) => x > 1), `${d.length} drawings, colours or shapes in each: ${d.join(' ')}; ${n} works to press`]; });
    await item(2, async () => {
        const years = p.text.split('\n').filter((l) => /^\s*(button|tab|radio|clickable) "20\d\d"/.test(l)).map((l) => /"(20\d\d)"/.exec(l)[1]), out = []; let ok = years.length > 1, sum = 0;
        for (const y of years) { await p.click(new RegExp(`(button|tab|radio|clickable) "${y}"`)); await p.sleep(400); await p.read(); const on = p.text.split('\n').filter((l) => /^\s*(button|clickable|link|element|figure|listitem) "(?!20\d\d")[^"]*20\d\d/i.test(l)).join(' ').match(/20\d\d/g) || [], n = (await p.js(DRAWN)).length; sum += n; if (!n || on.some((v) => v !== y)) ok = false; out.push(`${y}: ${n}`); }
        await p.click(/(button|tab|radio|clickable) "(all|tous|toutes|every).*"/i); await p.sleep(400); const back = (await p.js(DRAWN)).length; return [ok && back === 12 && sum === 12, `${out.join(', ')}; all again: ${back}`];
    });
    await item(3, async () => {
        await p.open(); const m = await works(), name = p.text.split('\n').find((l) => l.includes(`[${m[1]}]`)); await p.click(m[1]); await p.sleep(500); const a = await opened(); await p.look('big'); const seen = [a];
        for (let i = 0; i < 12; i++) { await p.press('ArrowRight'); seen.push(await opened()); } await p.press('ArrowLeft'); const before = await opened();
        const b = (await p.marks(/(button|clickable) "(next|→|›|>|❯|▶|suiv).*"/i))[0]; let byHand = 'no button'; if (b) { const x = await opened(); await p.click(b); byHand = (await opened()) !== x; }
        return [!!a && new Set(seen).size >= 12 && before !== seen[12] && byHand !== false, `opened from ${String(name).trim().slice(0, 40)}: "${a.slice(0, 40)}"; twelve times right: ${new Set(seen).size} works, then left "${before.slice(0, 30)}"; the button on the page goes on: ${byHand}`];
    });
    await item(4, async () => { const a = await opened(); await p.press('Escape'); await p.sleep(400); const b = await opened(); return [!!a && !b, `open: "${a.slice(0, 30)}", after Escape: "${b.slice(0, 30)}"`]; });
    await item(5, async () => {
        await p.open({ width: 390 }); const link = /^\s*link "(?!.*@)/; const before = (await p.marks(link)).length; await p.click(/(button|clickable) ".*(menu|☰|navigation).*"/i); await p.sleep(500); const m = await p.marks(link), y0 = await p.js('scrollY'); await p.look('menu');
        if (!m.length) return [false, `${before} links before, none after the menu's button`]; await p.click(m[m.length - 1]); await p.sleep(900); const after = (await p.marks(link)).length, y = await p.js('scrollY');
        return [before === 0 && m.length > 0 && after === 0 && y !== y0, `links seen: ${before}, then ${m.length} with the menu open, ${after} after one is pressed; the page went from ${y0} to ${y}`];
    });
};
