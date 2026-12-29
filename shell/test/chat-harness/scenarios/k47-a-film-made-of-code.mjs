// @ts-check
// A film made of code in LOL Vibe (LOL_MOTION_PLAN step 1), whole: the page's library (assets/agent-page/lol-motion.mjs, with
// Mediabunny beside it) served by the project's own Preview server, in the real Preview frame, checked by the real page check.
//   1. A film with a shot that never moves and a text cut by the edge: the reply says so, in the film's words, with "Try to
//      fix the errors". Neither the agent nor the person has to see it.
//   2. The film put right: nothing to report, the strip of its pictures, then the .mp4 from the page's button, read back: its
//      length, its number of pictures, and each picture the one draw(t) makes.

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/, /^Shot “/];

const send = (/** @type {any} */ h, /** @type {string} */ text) => h.eval((v) => {
    const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input'));
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
    if (setter && setter.set) setter.set.call(input, v); else input.value = v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    /** @type {HTMLFormElement} */ (document.getElementById('chat-form')).requestSubmit();
    return true;
}, text);

/** One line: the mock agent writes what follows "write index.html: ". */
const page = (/** @type {string} */ shots) => `<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body><script type="module">
import { film, prog, mix, write } from '/lol-motion.mjs';
const f = await film({ title: 'Test film', width: 320, height: 180, fps: 10, background: '#102040', shots: [${shots}] });
await f.checked;
const root = document.body.lastElementChild.shadowRoot;
const small = (c) => { const k = document.createElement('canvas'); k.width = 80; k.height = 45; const g = k.getContext('2d'); g.drawImage(c, 0, 0, 80, 45); return g.getImageData(0, 0, 80, 45).data; };
const made = async () => {
  root.querySelector('.make').click();
  let a; for (let i = 0; i < 400 && !(a = root.querySelector('a.save')); i += 1) await new Promise((k) => setTimeout(k, 50));
  const M = await import('/lol-mediabunny.mjs');
  const i = new M.Input({ source: new M.BlobSource(await (await fetch(a.href)).blob()), formats: M.ALL_FORMATS });
  const v = await i.getPrimaryVideoTrack(); const sink = new M.CanvasSink(v); const off = [];
  for (const t of [0.05, 0.75, 1.15, 1.95]) { const x = small((await sink.getCanvas(t)).canvas); const y = small(await f.at(Math.floor(t * 10 + 1e-6) / 10)); let n = 0; for (let q = 0; q < x.length; q += 1) n += Math.abs(x[q] - y[q]); off.push(n / x.length); }
  return { name: a.download, words: a.textContent, seconds: await v.computeDuration(), pictures: (await v.computePacketStats()).packetCount, size: [v.displayWidth, v.displayHeight], off };
};
const sheet = () => { root.querySelector('.see').click(); const all = [...root.querySelectorAll('.strip button')].map((b) => b.getBoundingClientRect()); const r = { whole: all.every((b) => b.top >= 0 && b.bottom <= innerHeight), smallest: Math.round(Math.min(...all.map((b) => b.width))), on: innerWidth + 'x' + innerHeight }; root.querySelector('.see').click(); return r; };
addEventListener('message', async (e) => { if (e.data && e.data.sheet) parent.postMessage({ k47: { sheet: sheet() } }, '*'); if (e.data && e.data.make) parent.postMessage({ k47: { made: await made().catch((x) => ({ error: String(x) })) } }, '*'); });
const s = root.querySelector('.strip').getBoundingClientRect();
parent.postMessage({ k47: { faults: f.faults, state: root.querySelector('.state').textContent, strip: [...root.querySelectorAll('.strip button')].map((b) => b.textContent), wide: s.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth } }, '*');
</script></body></html>`.replace(/\n/g, ' ');

const BAD = "{ name: 'Fixed', seconds: 1, draw(g) { g.fillStyle = '#fff'; g.fillRect(40, 40, 90, 60); } }, { name: 'Long', seconds: 2, draw(g, t) { g.fillStyle = '#fff'; g.font = '40px sans-serif'; g.fillText('Much too long a title', 60, 90); g.fillRect(t * 50, 150, 30, 20); } }";
const GOOD = "{ name: 'Title', seconds: 1, draw(g, t, s) { const a = write(g, 'A whole class', { y: 40, size: 34, show: prog(t, 0, 0.5) }); g.fillStyle = '#ff6b35'; g.fillRect(0, a.bottom + 10, mix(0, s.width, prog(t, 0, 1, 'linear')), 12); } }, { name: 'Bar', seconds: 1, fade: 0.3, draw(g, t, s) { g.fillStyle = '#4a6fa5'; g.fillRect(100, 160, 120, -120 * prog(t, 0.2, 0.9)); } }";

const said = (/** @type {any} */ h, /** @type {string} */ key) => h.waitFor((k) => { const m = /** @type {any} */ (window).__k47.find((/** @type {any} */ x) => k in x); return m || null; }, { timeout: 40000, args: [key] });
/** The last reply, once its page was checked. */
const row = (/** @type {any} */ h, /** @type {number} */ n) => h.waitFor((k) => {
    const all = [...document.querySelectorAll('#lolchat .chat-msg.assistant')]; const r = all[all.length - 1];
    if (all.length < k || !r || /** @type {any} */ (r).dataset.status === 'streaming' || !/** @type {any} */ (window).__k47checked) return null;
    const note = r.querySelector('.chat-msg-note'); const fix = /** @type {HTMLElement|null} */ (r.querySelector("[data-action='page-fix']"));
    return { note: note && !note.classList.contains('hidden') ? note.textContent : '', fix: !!fix && getComputedStyle(fix).display !== 'none' };
}, { timeout: 40000, args: [n] });

export default [
    {
        name: 'k47-a-film-made-of-code-says-what-is-wrong-and-becomes-an-mp4',
        needsMock: true,
        timeoutMs: 150000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.view('chat');
            await h.eval(() => {
                const w = /** @type {any} */ (window);
                w.__k47 = []; w.__k47checked = false;
                addEventListener('message', (e) => { if (e.data && e.data.k47) w.__k47.push(e.data.k47); });
                w.lol.studio.onEvent((/** @type {any} */ m) => { if (m && m.pageChecking === false) w.__k47checked = true; });
                w.LolChat.app.work.open('project');
            });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'film';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? true : null; }, { timeout: 15000 });
            await h.mock.reset();

            // 1. What is wrong, under the reply.
            await send(h, `write index.html: ${page(BAD)}`);
            const bad = await said(h, 'faults');
            h.eq(bad.faults.length, 2, JSON.stringify(bad));
            const first = await row(h, 1);
            h.assert(first.fix && /Shot “Fixed” does not move at all/.test(first.note) && /Shot “Long”: the text “Much too long a title” is cut by the edge/.test(first.note), JSON.stringify(first));
            h.assert(!/lol-motion\.mjs/.test(first.note), `the fault is in the film, not in the library: ${first.note}`);
            await h.screenshot('k47-faults');

            // 2. Put right, then made.
            await h.eval(() => { const w = /** @type {any} */ (window); w.__k47 = []; w.__k47checked = false; });
            await send(h, `write index.html: ${page(GOOD)}`);
            const good = await said(h, 'faults');
            h.eq([good.faults, good.state], [[], 'Nothing to report.'], JSON.stringify(good));
            h.assert(good.strip.length >= 6 && good.strip.length <= 12 && /^0\.1 s Title$/.test(good.strip[0]) && good.strip.some((/** @type {string} */ s) => /Bar · changes \d+ %/.test(s)), `the strip: ${JSON.stringify(good.strip)}`);
            h.assert(good.wide, 'the strip fits the Preview');
            const second = await row(h, 2);
            h.assert(!second.fix && !/Shot/.test(second.note), JSON.stringify(second));
            // Its contact sheet, whole: the person sends what shows (Annotate), and the agent must not take half a film for all of it.
            await h.eval(() => { /** @type {any} */ (document.querySelector('#lolchat .chat-proj-frame')).contentWindow.postMessage({ sheet: 1 }, '*'); });
            const { sheet } = await said(h, 'sheet');
            h.assert(sheet.whole && sheet.smallest >= 60, JSON.stringify(sheet));
            await h.eval(() => { /** @type {any} */ (document.querySelector('#lolchat .chat-proj-frame')).contentWindow.postMessage({ make: 1 }, '*'); });
            const { made } = await said(h, 'made');
            h.assert(!made.error, made.error);
            h.eq([made.name, made.pictures, made.size], ['Test film.mp4', 20, [320, 180]]);
            h.assert(/^Save the film \(\d+\.\d MB\)$/.test(made.words) && Math.abs(made.seconds - 2) < 0.11, JSON.stringify(made));
            h.assert(made.off.every((/** @type {number} */ x) => x < 6), `each picture of the file is the one drawn: ${JSON.stringify(made.off)}`);
            await h.screenshot('k47-film');
        },
    },
];
