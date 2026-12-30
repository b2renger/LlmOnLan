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
            // Every toast that appears, kept: a toast lives 4.2 s, a stall takes about as long.
            await h.eval(() => {
                const w = /** @type {any} */ (window);
                w.__k12toasts = [];
                const seen = new WeakSet();
                const mo = new MutationObserver(() => {
                    for (const el of Array.from(document.querySelectorAll('.chat-toast'))) {
                        if (seen.has(el)) continue;
                        seen.add(el);
                        w.__k12toasts.push({ text: el.textContent, error: el.classList.contains('chat-toast-error') });
                    }
                });
                mo.observe(document.body, { childList: true, subtree: true });
                w.__k12mo = mo;
                return true;
            });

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
            const code = await h.computer.place('code', 80, 80);
            const run = async (/** @type {string} */ source) => {
                await h.computer.set(code, { code: source });
                await h.computer.runFrom(code);
                return (await h.computer.doc()).parts.find((/** @type {any} */ x) => x.id === code).state;
            };
            const pre = await h.computer.place('preview', 420, 80);
            const live = `#lolcomputer .graph-part[data-id="${pre}"] .graph-preview-live`;
            await h.computer.set(pre, { mode: 'p5', source: 'let n = 0; function setup() { createCanvas(40, 40); } function draw() { if (++n > 30) while (true) {} }' });
            for (let i = 1; i <= 3; i++) {
                h.eq(await run(`return ${i};`), 'done', `the closed page of the boxes is up (${i})`);
                await h.waitFor((s) => !!document.querySelector(`${s}:not([disabled])`), { timeout: 15000, args: [live] });
                await h.click(live);
                await h.waitFor(() => (window.LolComputer.app.host.session.sandboxNow().liveNow() ? true : null), { timeout: 10000 });
                await h.waitFor(() => (window.LolComputer.app.host.session.sandboxNow().liveNow() ? null : true), { timeout: 15000 });
                await new Promise((r) => setTimeout(r, 2500));         // the other page's own watchdog has had its time
                h.eq(await run(`return ${i} * 10;`), 'done', `and a box still runs after the loop (${i})`);
                h.eq((await sandbox(h)).blocked, false, 'the loop was the sketch\'s, so it does not pause the boxes\' own page');
            }
        },
    },
];
