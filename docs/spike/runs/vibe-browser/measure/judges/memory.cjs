// Cards are pressed with the mouse, one by one; what each one holds is read from its drawing.
module.exports = async (p, item) => {
    const state = () => p.js(`({ up: [...document.querySelectorAll('.card')].map((c) => c.className.includes('flip') || c.className.includes('done')), art: [...document.querySelectorAll('.card')].map((c) => c.querySelector('svg').innerHTML), words: document.body.innerText.replace(/\\s+/g, ' ') })`);
    const ups = (s) => s.up.filter(Boolean).length, moves = (s) => Number((/moves:? *(\d+)|(\d+) moves/i.exec(s.words) || []).slice(1).find(Boolean));
    let m; const cards = async () => (m = await p.marks(/^\s*(clickable|button) "(?!.*(start|restart|again))/i));
    const two = (s, alike) => { for (let i = 0; i < 16; i++) for (let j = i + 1; j < 16; j++) if (!s.up[i] && !s.up[j] && (s.art[i] === s.art[j]) === alike) return [i, j]; };
    await p.open();
    await item(1, async () => { await cards(); const a = await state(); await p.click(m[3]); await p.sleep(500); const b = await state(); await p.look('one-turned'); return [m.length === 16 && ups(a) === 0 && ups(b) === 1 && b.up[3], `${m.length} cards, ${ups(a)} up at first, ${ups(b)} after one press`]; });
    await item(2, async () => {
        await p.open(); await cards(); let s = await state(); const [i, j] = two(s, false); await p.click(m[i]); await p.click(m[j]); const mid = ups(await state()); await p.wait(2); const back = ups(await state());
        const [k, l] = two(await state(), true); await p.click(m[k]); await p.click(m[l]); await p.wait(2); s = await state(); return [back === 0 && ups(s) === 2, `two different: ${mid} up, then ${back}; two alike: ${ups(s)} stay`];
    });
    await item(3, async () => {
        await p.open(); await cards(); let s = await state(); const [i, j] = two(s, false), third = s.up.findIndex((_, x) => x !== i && x !== j);
        await p.click(m[i]); await p.click(m[i]); const same = moves(await state());
        // the second and the third card in the same instant, faster than the cards turn back
        await p.js(`(() => { const c = [...document.querySelectorAll('.card')]; for (const x of [${j}, ${third}]) { const b = c[x].getBoundingClientRect(), e = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); e.click(); } return 1; })()`);
        const quick = await state(); await p.wait(2); s = await state(); return [same === 0 && moves(s) === 1 && ups(s) <= 1, `the same card twice: ${same} moves; a pair and a third at once: ${ups(quick)} up, then ${ups(s)}, moves ${moves(s)}`];
    });
    const win = async () => { await cards(); for (let n = 0; n < 8; n++) { const s = await state(), d = two(s, true); if (!d) break; await p.click(m[d[0]]); await p.click(m[d[1]]); await p.sleep(200); } await p.wait(1); return state(); };
    await item(4, async () => { await p.open(); const s = await win(); await p.look('won'); return [ups(s) === 16 && /won|win|bravo|congrat|well done|complete/i.test(s.words) , `${ups(s)} up, the page says: ${s.words.slice(0, 120)}`]; });
    await item(5, async () => {
        const again = /(button|clickable) ".*(start again|restart|new game|play again)/i; await p.click(again); await p.sleep(600); const a = await state();
        await cards(); await p.click(m[0]); await p.click(m[1]); await p.click(again); await p.wait(2); const b = await state();
        return [ups(a) === 0 && a.up.length === 16 && moves(a) === 0 && ups(b) === 0 && moves(b) === 0, `after the win: ${ups(a)} up, moves ${moves(a)}; in the middle: ${ups(b)} up, moves ${moves(b)}`];
    });
};
