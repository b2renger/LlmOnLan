// VIBE_BROWSER_PLAN, the trial, before any model: each planted fault can be reached through both roads, and the right pages are right.
//   node prove.cjs [window|playwright] [page …]
const path = require('path'), { serve, hands, WORK } = require('./lib.cjs');
const [arm = 'window', ...only] = process.argv.slice(2);
const W = arm === 'window';
if (W) process.env.TRIAL_PROBE = '1';
const FRAMES = 'new Promise((r) => { let n = 0; const end = performance.now() + 2000; (function f(t) { if (t > end) return r(Math.round(n / 2)); n++; requestAnimationFrame(f); })(0); })';
async function main() {
    const steps = {
        async 'quiz, frames a second'(h) { await h.open(); const n = await h.frames(); return [n > 40, n + ' frames a second']; },
        async shop(h) { const p = await h.open(); await h.click(p, 'Add to basket'); return [/"0"|: 0|0 pieces/.test((await h.read()).replace(/\n/g, ' ')), 'the count stays 0']; },
        async signup(h) { const p = await h.open(390); await h.type(p, 'Your name', 'Ada'); await h.type(p, 'Your e-mail', 'ada@example.org'); const a = await h.click(p, 'Keep my place'); return [/covered|intercepts pointer/.test(a), a.split('\n').slice(0, 1).join(' ').slice(0, 200)]; },
        async 'signup on a computer'(h) { const p = await h.open(); await h.type(p, 'Your name', 'Ada'); await h.type(p, 'Your e-mail', 'ada@example.org'); await h.click(p, 'Keep my place'); return [/Thank you Ada, we keep 1 place for you/.test(await h.read()), 'it says thank you']; },
        async catcher(h) { await h.open(); const at = async () => Number((/Basket at\D*(\d+)/.exec((await h.read()).replace(/\n/g, ' ')) || [])[1]); const a = await at(); await h.key('ArrowLeft', 0.6); const b = await at(); await h.key('ArrowRight', 0.6); const c = await at(); return [a === b && c > b, `${a}, left ${b}, right ${c}`]; },
        async booking(h) { let p = await h.open(); await h.type(p, 'Your name', 'Ada'); await h.click(p, 'Next'); p = await h.read(); await h.click(p, 'Back'); p = await h.read(); return [!/Ada/.test(p) && /Your name/.test(p), 'the name is gone after Back']; },
        async sparks(h) { await h.open(); const a = await h.look(); await h.wait(9); const b = await h.look(); await h.wait(2); const c = await h.look(); return [a && b && c, 'three pictures, to be looked at']; },
        async gallery(h) { const p = await h.open(); await h.click(p, 'Objects'); const o = await h.read(); const q = await h.click(o, 'Books'); const r = await h.read(); return [!/Folding|stool/.test(o) && /Atlas/.test(r) && !/Folding/.test(r), 'Objects is empty, Books is not']; },
        async tasks(h) { let p = await h.open(); await h.type(p, 'Something to do', 'Hang the lights'); p = await h.read(); await h.click(p, 'Add'); p = await h.read(); const one = /1 left of 1/.test(p); await h.click(p, 'Hang the lights', true); p = await h.read(); const two = /0 left of 1/.test(p); await h.again(); p = await h.read(); const kept = /0 left of 1/.test(p); await h.click(p, 'Remove Hang the lights'); p = await h.read(); return [one && two && kept && /Nothing to do yet/.test(p), `added ${one}, ticked ${two}, there after a reload ${kept}`]; },
        async quiz(h) { let p = await h.open(); for (const a of ['Garamond', 'Paul Renner', 'The space between lines']) { await h.click(p, a); p = await h.read(); await h.click(p, /See my score/.test(p) ? 'See my score' : 'Next'); p = await h.read(); } const s = /2 right of 3/.test(p); await h.click(p, 'Start again'); p = await h.read(); return [s && /Question 1 of 3/.test(p), 'two right of three, then the first question']; },
    };
    for (const [name, go] of Object.entries(steps)) {
        const page = name.split(/[ ,]/)[0]; if (only.length && !only.includes(page)) continue;
        const srv = await serve(path.join(__dirname, 'pages', page));
        const out = path.join(WORK, 'prove', arm, name.replace(/\W+/g, '-')); require('fs').rmSync(out, { recursive: true, force: true });
        const t0 = Date.now(), m = await hands(arm, srv.url, out);
        const mark = (text, label, box) => { const l = text.split('\n').filter((x) => x.includes(label) && /\[(ref=)?(f\d+)?e\d+/.test(x) && (!box || /checkbox/.test(x))); const hit = l[0]; if (!hit) throw new Error(`no "${label}" in:\n${text}`); return /\[(?:ref=)?((?:f\d+)?e\d+)/.exec(hit)[1]; };
        const h = W ? {
            open: async (width) => (await m.call('open', width ? { width } : {})).text, again: () => m.call('open', { fresh: false }),
            read: async () => (await m.call('read')).text,
            click: async (p, l, box) => (await m.call('click', { on: mark(p, l, box) })).text, type: async (p, l, t) => (await m.call('type', { on: mark(p, l), text: t })).text,
            key: (key, hold) => m.call('press', { key, hold }), wait: (seconds) => m.call('wait', { seconds }), look: async () => (await m.call('look')).picture, frames: async () => Number((await m.call('probe', { code: FRAMES })).text),
        } : {
            open: async (width) => { if (width) await m.call('browser_resize', { width, height: 844 }); await m.call('browser_navigate', { url: srv.url }); return (await m.call('browser_snapshot')).text; }, again: () => m.call('browser_navigate', { url: srv.url }),
            read: async () => (await m.call('browser_snapshot')).text,
            click: async (p, l, box) => (await m.call('browser_click', { target: mark(p, l, box) })).text, type: async (p, l, t) => (await m.call('browser_type', { target: mark(p, l), text: t })).text,
            // browser_press_key lets go at once: a game that looks at the keys once a frame never sees it. Only code in the page can hold one.
            key: async (key, hold) => { await m.call('browser_press_key', { key }); await m.call('browser_evaluate', { function: `() => new Promise((r) => { const e = (t) => dispatchEvent(new KeyboardEvent(t, { key: '${key}', bubbles: true })); e('keydown'); setTimeout(() => { e('keyup'); r(); }, ${hold * 1000}); })` }); }, wait: (time) => m.call('browser_wait_for', { time }), look: async () => (await m.call('browser_take_screenshot', { type: 'png', scale: 'css' })).picture, frames: async () => Number(/\d+/.exec((await m.call('browser_evaluate', { function: `() => ${FRAMES}` })).text.replace(/^###.*$/gm, ''))[0]),
        };
        let r; try { r = await go(h); } catch (e) { r = [false, String(e.message).slice(0, 900)]; }
        await m.close(); srv.close();
        console.log(r[0] ? 'as expected' : 'NOT AS EXPECTED', '|', arm, '|', name, '|', r[1], '|', ((Date.now() - t0) / 1000).toFixed(1) + ' s');
    }
}
main().then(() => process.exit(0));
