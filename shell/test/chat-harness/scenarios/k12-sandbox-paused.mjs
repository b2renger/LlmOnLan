// @ts-check
// Docs review 2026-09-27, CA-1: after three stalls inside a minute the sandbox PAUSES, and it used
// to say so nowhere — the pause notice had no listener on the Computer, and every box that asked
// for the sandbox afterwards read "The sandbox could not start", which was false (it started three
// times). Now the notice is a toast, a box that asks while paused says it is paused and names what
// brings it back, and Run all does bring it back. The real guest, a real infinite loop, no farm.

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];

async function open(/** @type {any} */ h) {
    await h.fresh();
    await h.view('computer');
    await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() ? true : null), { timeout: 20000 });
    await h.setFarm(null);
}

const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
/** Two sketches: one stops answering half a second in, the other goes on and says so. */
const LOOPS = 'let n = 0; function setup() { createCanvas(40, 40); } function draw() { if (++n > 30) while (true) {} }';
const BEHAVES = 'let n = 0; function setup() { createCanvas(40, 40); } function draw() { if (++n % 10 === 0) console.log(n); }';

/** A Code box and a Preview. `run` runs the Code box and gives what it holds after. */
async function boxes(/** @type {any} */ h) {
    const code = await h.computer.place('code', 80, 80);
    const pre = await h.computer.place('preview', 420, 80);
    const run = async (/** @type {string} */ source) => { await h.computer.set(code, { code: source }); await h.computer.runFrom(code); return boxNow(h, code); };
    return { code, pre, run };
}
const boxNow = async (/** @type {any} */ h, /** @type {string} */ id) => { const p = (await h.computer.doc()).parts.find((/** @type {any} */ x) => x.id === id); return { state: p.state, data: p.value ? p.value.data : null }; };

/** Press ▶ Live, and wait until the sketch runs. */
async function live(/** @type {any} */ h, /** @type {string} */ id) {
    const button = `#lolcomputer .graph-part[data-id="${id}"] .graph-preview-live`;
    await h.waitFor((s) => !!document.querySelector(`${s}:not([disabled])`), { timeout: 15000, args: [button] });
    await h.click(button);
    await h.waitFor(() => { const sb = window.LolComputer.app.host.session.sandboxNow(); const l = sb && sb.liveNow(); return l && l.state() === 'running' ? true : null; }, { timeout: 15000 });
}
/** The Preview as a person sees it once its sketch is over: its sentence, whether a sketch is still framed, its button. */
const liveBox = (/** @type {any} */ h, /** @type {string} */ id) => h.eval((pid) => {
    const box = /** @type {any} */ (document.querySelector(`#lolcomputer .graph-part[data-id="${pid}"]`));
    const e = box.querySelector('.graph-preview-error');
    return { said: e && !e.hidden ? e.textContent : '', frames: box.querySelectorAll('iframe').length, asks: box.querySelector('.graph-preview-live').textContent };
}, id);

/** Every toast that appears, kept: a toast lives 4.2 s, a stall takes about as long. */
const keepToasts = (/** @type {any} */ h) => h.eval(() => {
    const w = /** @type {any} */ (window);
    if (w.__k12mo) w.__k12mo.disconnect();
    w.__k12toasts = [];
    const seen = new WeakSet();
    w.__k12mo = new MutationObserver(() => {
        for (const el of Array.from(document.querySelectorAll('.chat-toast'))) {
            if (seen.has(el)) continue;
            seen.add(el);
            w.__k12toasts.push({ text: el.textContent, error: el.classList.contains('chat-toast-error') });
        }
    });
    w.__k12mo.observe(document.body, { childList: true, subtree: true });
    return true;
});

const sandbox = (/** @type {any} */ h) => h.eval(() => window.LolComputer.debug.computer.sandbox());

export default [
    {
        name: 'k12-sandbox-paused-after-three-stalls-says-so-and-run-all-brings-it-back',
        needsMock: true,
        allowConsoleErrors: FARM_ERRORS,
        timeoutMs: 120000,
        async run(/** @type {any} */ h) {
            await open(h);
            const words = await h.eval(() => ({
                disabled: window.LolComputer.app.t('sandbox.disabled'),
                stalled: window.LolComputer.app.t('sandbox.stalled'),
                paused: window.LolComputer.app.t('sandbox.errPaused'),
                couldNot: window.LolComputer.app.t('sandbox.errDisabled'),
            }));
            await keepToasts(h);
            const code = await h.computer.place('code', 80, 80);
            await h.computer.set(code, { code: 'while (true) {}' });

            // Press ▶ until the watchdog has torn the looping guest down three times: three presses, since main ends the
            // stuck guest's process (2026-12-30). Before, Chromium could put the rebuilt frame into the process that was
            // still spinning, and that frame's boot timed out (a boot timeout is not a stall).
            // `runFrom` is the door ▶ presses (host.start), and it resolves when the run is over.
            let presses = 0;
            for (; presses < 10; presses++) {
                if ((await sandbox(h)).blocked) break;
                await h.computer.runFrom(code);
                // ...and the guest is not half way through its rebuild.
                await h.waitFor(() => {
                    const sb = window.LolComputer.debug.computer.sandbox();
                    return sb.state !== 'booting' && sb.state !== 'stalled' ? true : null;
                }, { timeout: 30000 });
            }
            h.eq(presses, 3, 'each press of ▶ found a sandbox that starts, so three presses are three stalls');
            const after = await sandbox(h);
            h.eq(after.blocked, true, 'the third stall inside a minute pauses the sandbox');
            h.eq(after.state, 'disabled', 'and its state says so');

            const toasts = await h.waitFor((want) => {
                const all = /** @type {any} */ (window).__k12toasts || [];
                return all.some((x) => x.text === want) ? all : null;
            }, { args: [words.disabled], timeout: 8000 });
            h.assert(toasts.some((x) => x.text === words.disabled && x.error), 'the pause is an error toast on screen');
            h.assert(toasts.some((x) => x.text === words.stalled), 'each earlier stall said the preview was restarted');
            h.assert(/Run all/.test(words.disabled) && !/Run again/.test(words.disabled), `the pause names Run all: ${words.disabled}`);

            // A box that asks for the sandbox without re-arming it (a Preview's Run code) is told it
            // is PAUSED and how to bring it back — never "could not start".
            const pre = await h.computer.place('preview', 420, 80);
            await h.computer.set(pre, { mode: 'p5', source: 'function setup() { createCanvas(40, 40); background(200); }' });
            await h.waitFor((id) => (document.querySelector('#lolcomputer .graph-preview-run[data-part="' + id + '"]') ? true : null), { args: [pre], timeout: 10000 });
            await h.eval((id) => { /** @type {any} */ (document.querySelector('#lolcomputer .graph-preview-run[data-part="' + id + '"]')).click(); return true; }, pre);
            const said = await h.waitFor((id) => {
                const el = document.querySelector('#lolcomputer .graph-part[data-id="' + id + '"] .graph-preview-error');
                const text = el && !el.hidden ? el.textContent : '';
                return text ? text : null;
            }, { args: [pre], timeout: 15000 });
            h.eq(said, words.paused, 'Run code while paused says the sandbox is paused');
            h.assert(said !== words.couldNot, 'not "could not start"');
            h.eq((await sandbox(h)).blocked, true, 'Run code does not re-arm it');

            // Run all brings it back: fix the loop, press the run bar's Run all.
            await h.computer.set(code, { code: 'return 7;' });
            await h.input.click('#lolcomputer .comp-run-all');
            const done = await h.waitFor((id) => {
                const d = window.LolComputer.debug.computer;
                const p = d.doc().parts.find((/** @type {any} */ x) => x.id === id);
                return p && !d.running() && (p.state === 'done' || p.state === 'error') ? { state: p.state, error: p.error || null } : null;
            }, { args: [code], timeout: 30000 });
            h.eq(done.state, 'done', `Run all ran the Code box again: ${JSON.stringify(done)}`);
            const back = await sandbox(h);
            h.eq(back.blocked, false, 'Run all re-armed the sandbox');
            await h.eval(() => { const w = /** @type {any} */ (window); if (w.__k12mo) w.__k12mo.disconnect(); return true; });
        },
    },
    {
        // Found 2026-12-30: a sketch that tries to leave for a website (refused) and later one that loops, and no box could
        // draw again, not even once the page was loaded again: the stuck process never ended and took every new guest in.
        name: 'k12-sandbox-a-loop-after-a-refused-navigation-and-the-next-box-still-runs',
        needsMock: true,
        allowConsoleErrors: [...FARM_ERRORS, /Content Security Policy/i, /Refused to/i],
        timeoutMs: 90000,
        async run(/** @type {any} */ h) {
            await open(h);
            let code = await h.computer.place('code', 80, 80);
            const state = () => h.eval((id) => window.LolComputer.debug.computer.doc().parts.find((/** @type {any} */ x) => x.id === id).state, code);
            const run = async (/** @type {string} */ source) => {
                await h.computer.set(code, { code: source });
                await h.computer.runFrom(code);
                await h.waitFor(() => (/** @type {any} */ (window).LolComputer.debug.computer.sandbox().state !== 'booting' ? true : null), { timeout: 30000 });
                return state();
            };
            await run(`location.href = 'https://example.com/';
const a = document.createElement('iframe'); a.src = 'https://example.com/'; document.body.appendChild(a);
const f = document.createElement('form'); f.action = 'https://example.com/'; f.method = 'POST'; document.body.appendChild(f); f.submit();
return 1;`);
            await open(h);
            code = await h.computer.place('code', 80, 80);
            h.eq(await run('while (true) {}'), 'error', 'the loop is stopped');
            for (const n of [7, 8, 9]) h.eq(await run(`return ${n};`), 'done', `the box after it runs (${n})`);
        },
    },
    {
        // Found 2026-12-31: every closed page of the app runs in one process. A ▶ Live sketch that looped had it ended, and
        // when the other page's own watchdog then asked for the same, main failed on the page that was gone and never
        // answered: the whole window stood still, under an error dialog.
        name: 'k12-sandbox-a-loop-in-live-leaves-the-other-closed-page-in-order',
        needsMock: true,
        allowConsoleErrors: FARM_ERRORS,
        timeoutMs: 100000,
        async run(/** @type {any} */ h) {
            await open(h);
            await keepToasts(h);
            const { run, code, pre } = await boxes(h);
            await h.computer.set(pre, { mode: 'p5', source: LOOPS });
            for (let i = 1; i <= 4; i++) {
                h.eq(await run(`return ${i};`), { state: 'done', data: i }, `the boxes' closed page is up (${i})`);
                await live(h, pre);
                await h.waitFor(() => (window.LolComputer.app.host.session.sandboxNow().liveNow() ? null : true), { timeout: 15000 });
                // The sketch says it was stopped, and is not left on its last picture.
                h.eq(await liveBox(h, pre), { said: await h.eval(() => window.LolComputer.app.t('parts.previewLiveStalled')), frames: 0, asks: '▶ Live' }, `the sketch (${i})`);
                // The box that had finished keeps its result, and the sketch's loop is no stall of the boxes' page.
                h.eq(await boxNow(h, code), { state: 'done', data: i }, `the finished box is as it was (${i})`);
                h.eq((await sandbox(h)).blocked, false, `the boxes are not paused (${i})`);
                // At once, and once the other page's own watchdog has had its time.
                if (i % 2 === 0) await sleep(2500);
                const t0 = Date.now();
                h.eq(await run(`return ${i} * 10;`), { state: 'done', data: i * 10 }, `the next run (${i})`);
                h.assert(Date.now() - t0 < 3000, `it did not wait on the page that was gone: ${Date.now() - t0} ms`);
            }
            const words = await h.eval(() => [window.LolComputer.app.t('sandbox.stalled'), window.LolComputer.app.t('sandbox.disabled')]);
            const said = await h.eval(() => /** @type {any} */ (window).__k12toasts.map((/** @type {any} */ x) => x.text));
            h.eq(said.filter((/** @type {string} */ x) => words.includes(x)), [], 'and no notice about the boxes\' page');
        },
    },
    {
        name: 'k12-sandbox-a-loop-in-a-box-stops-the-live-sketch-which-says-so-and-starts-again',
        needsMock: true,
        allowConsoleErrors: FARM_ERRORS,
        timeoutMs: 100000,
        async run(/** @type {any} */ h) {
            await open(h);
            const { run, pre } = await boxes(h);
            await h.computer.set(pre, { mode: 'p5', source: BEHAVES });
            for (let i = 1; i <= 2; i++) {
                await live(h, pre);
                await h.waitFor(() => window.LolComputer.app.host.session.sandboxNow().liveNow().logs().length > 3 || null, { timeout: 15000 });
                h.eq((await run('while (true) {}')).state, 'error', `the loop is stopped (${i})`);
                await h.waitFor(() => (window.LolComputer.app.host.session.sandboxNow().liveNow() ? null : true), { timeout: 5000 });
                h.eq(await liveBox(h, pre), { said: await h.eval(() => window.LolComputer.app.t('parts.previewLiveStalled')), frames: 0, asks: '▶ Live' }, `the sketch beside it says it was stopped (${i})`);
            }
            await live(h, pre);
            await h.waitFor(() => window.LolComputer.app.host.session.sandboxNow().liveNow().logs().length > 3 || null, { timeout: 15000 });
            h.eq((await liveBox(h, pre)).said, '', 'and it starts again');
            h.eq(await run('return 5;'), { state: 'done', data: 5 }, 'beside a box that runs');
        },
    },
    {
        // Found 2026-12-31: a Code box that waits for something that never comes is not a loop, and ending its process took
        // the sketches beside it too.
        name: 'k12-sandbox-a-box-that-never-answers-leaves-the-live-sketch-running',
        needsMock: true,
        allowConsoleErrors: FARM_ERRORS,
        timeoutMs: 60000,
        async run(/** @type {any} */ h) {
            await open(h);
            const { run, code, pre } = await boxes(h);
            await h.computer.set(pre, { mode: 'p5', source: BEHAVES });
            await live(h, pre);
            await h.eval(() => { /** @type {any} */ (window).__k12live = window.LolComputer.app.host.session.sandboxNow().liveNow(); return true; });
            const sketch = () => h.eval(() => { const l = /** @type {any} */ (window).__k12live; const all = l.logs(); return { state: l.state(), same: window.LolComputer.app.host.session.sandboxNow().liveNow() === l, last: Number((all[all.length - 1] || {}).text || 0) }; });
            h.eq((await run('return new Promise(() => {});')).state, 'error', 'the box is stopped');
            const why = (await h.computer.doc()).parts.find((/** @type {any} */ x) => x.id === code).error;
            h.assert(JSON.stringify(why).includes(await h.eval(() => window.LolComputer.app.t('sandbox.errTimeout'))), `for its time: ${JSON.stringify(why)}`);
            const a = await sketch();
            await sleep(1500);
            const b = await sketch();
            h.eq({ state: b.state, same: b.same }, { state: 'running', same: true }, 'the sketch is the same one, running');
            h.assert(a.last > 0 && b.last > a.last, `and it goes on drawing: picture ${a.last}, then ${b.last}`);
            h.eq((await liveBox(h, pre)).said, '', 'with nothing said about it');
            h.eq(await run('return 2;'), { state: 'done', data: 2 }, 'and the box runs again');
        },
    },
    {
        // Two windows of the app, one process for the closed pages of both (measured 2026-12-31).
        name: 'k12-sandbox-a-loop-and-the-page-in-its-own-window',
        needsMock: true,
        allowConsoleErrors: FARM_ERRORS,
        timeoutMs: 100000,
        async run(/** @type {any} */ h) {
            await open(h);
            await keepToasts(h);
            const { run, code, pre } = await boxes(h);
            const inPage = (/** @type {string} */ js) => h.eval((/** @type {string} */ x) => /** @type {any} */ (window).lolHarness.pageWindow('eval', x), js);
            const page = async () => ({ ...(await inPage('__lolPage.debug()')), said: await inPage("[...document.querySelectorAll('#lolchat *')].filter((e) => !e.children.length).map((e) => e.textContent).join('\\n')"), frames: await inPage("document.querySelectorAll('iframe').length") });
            const until = async (/** @type {(p: any) => boolean} */ ok, /** @type {string} */ what) => {
                const end = Date.now() + 15000;
                for (;;) { const p = await page(); if (ok(p)) return p; if (Date.now() > end) throw new Error(`${what}: ${JSON.stringify(p).slice(0, 600)}`); await sleep(100); }
            };
            const closed = await h.eval(() => window.LolComputer.app.t('render.pageStalled'));
            await h.eval((/** @type {any} */ x) => /** @type {any} */ (window).lolHarness.pageWindow('open', x), {
                threadId: 't1', msgId: 'm1', pageIndex: 0,
                fences: [{ lang: 'html', code: '<!DOCTYPE html>\n<html><body><h1>Hello</h1><script>let n = 0; setInterval(() => console.log(\'tick \' + ++n), 200);</script></body></html>' }],
            });
            await until((p) => p.state === 'running' && p.lines > 2, 'the page runs in its window');

            // A sketch of the main window loops: the page in the other window says it was closed, and runs again.
            await h.computer.set(pre, { mode: 'p5', source: LOOPS });
            h.eq(await run('return 1;'), { state: 'done', data: 1 });
            await live(h, pre);
            await h.waitFor(() => (window.LolComputer.app.host.session.sandboxNow().liveNow() ? null : true), { timeout: 15000 });
            const was = await until((p) => p.state !== 'running', 'the page hears it');
            h.eq({ state: was.state, frames: was.frames, said: was.said.includes(closed) }, { state: 'stalled', frames: 0, said: true }, 'the page is not left on its last picture');
            h.eq(await run('return 2;'), { state: 'done', data: 2 }, 'the boxes run');
            await inPage("[...document.querySelectorAll('button')].find((b) => /Run/.test(b.textContent)).click()");
            await until((p) => p.state === 'running' && p.lines > 2, 'the page runs again');

            // The page loops: the main window's sketch says it was stopped, its finished box keeps its result, and all run again.
            await h.computer.set(pre, { mode: 'p5', source: BEHAVES });
            await live(h, pre);
            await h.waitFor(() => window.LolComputer.app.host.session.sandboxNow().liveNow().logs().length > 3 || null, { timeout: 15000 });
            await inPage(`(() => { const ed = document.querySelector('#lolchat textarea'); ed.value = '<!DOCTYPE html>\\n<html><body><script>setTimeout(() => { while (true) {} }, 300);<' + '/script></body></html>'; ed.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
            await h.waitFor(() => (window.LolComputer.app.host.session.sandboxNow().liveNow() ? null : true), { timeout: 20000 });
            h.eq(await liveBox(h, pre), { said: await h.eval(() => window.LolComputer.app.t('parts.previewLiveStalled')), frames: 0, asks: '▶ Live' }, 'the sketch of the main window says it was stopped');
            await until((p) => p.state === 'stalled' && p.said.includes(closed), 'and so does the page that looped');
            h.eq(await boxNow(h, code), { state: 'done', data: 2 }, 'the finished box is as it was');
            await sleep(2500);
            h.eq(await run('return 3;'), { state: 'done', data: 3 }, 'and the next run is right');
            await live(h, pre);
            await h.waitFor(() => window.LolComputer.app.host.session.sandboxNow().liveNow().logs().length > 3 || null, { timeout: 15000 });
        },
    },
];
