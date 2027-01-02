// @ts-check
// A film made of code in LOL Vibe (LOL_MOTION_PLAN step 1), whole: the page's library (assets/agent-page/lol-motion.mjs, with
// Mediabunny beside it) served by the project's own Preview server, in the real Preview frame, checked by the real page check.
//   1. A film with a shot that never moves and a text cut by the edge: the reply says so, in the film's words, with "Try to
//      fix the errors". Neither the agent nor the person has to see it.
//   2. The film put right: nothing to report, the strip of its pictures, then the .mp4 from the page's button, read back: its
//      length, its number of pictures, and each picture the one draw(t) makes.
// Then its styles (step 1b): every subject and every place in every style and palette, on a real canvas, and what the check hears in a
// styled film, where a textured ground hides an empty shot and grain hides a frozen one.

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
const page = (/** @type {string} */ shots, sound = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body><script type="module">
import { film, prog, mix } from '/lol-motion.mjs';
const tone = (s) => { const n = 8000 * s; const v = new DataView(new ArrayBuffer(44 + n * 2)); const put = (at, x) => [...x].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0))); put(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); put(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); put(36, 'data'); v.setUint32(40, n * 2, true); for (let i = 0; i < n; i += 1) v.setInt16(44 + i * 2, Math.sin(i / 3) * 6000, true); return URL.createObjectURL(new Blob([v.buffer], { type: 'audio/wav' })); };
const f = await film({ title: 'Test film', width: 320, height: 180, fps: 10, background: '#102040', shots: [${shots}]${sound} });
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
  const heard = await i.getPrimaryAudioTrack();
  return { name: a.download, words: a.textContent, music: heard ? await heard.computeDuration() : 0, seconds: await v.computeDuration(), pictures: (await v.computePacketStats()).packetCount, size: [v.displayWidth, v.displayHeight], off };
};
const sheet = () => { root.querySelector('.see').click(); const all = [...root.querySelectorAll('.strip button')].map((b) => b.getBoundingClientRect()); const r = { whole: all.every((b) => b.top >= 0 && b.bottom <= innerHeight), smallest: Math.round(Math.min(...all.map((b) => b.width))), low: Math.round(Math.max(...all.map((b) => b.bottom))), on: innerWidth + 'x' + innerHeight }; root.querySelector('.see').click(); return r; };
addEventListener('message', async (e) => { if (e.data && e.data.sheet) parent.postMessage({ k47: { sheet: sheet() } }, '*'); if (e.data && e.data.make) parent.postMessage({ k47: { made: await made().catch((x) => ({ error: String(x) })) } }, '*'); });
const s = root.querySelector('.strip').getBoundingClientRect();
parent.postMessage({ k47: { faults: f.faults, state: root.querySelector('.state').textContent, strip: [...root.querySelectorAll('.strip button')].map((b) => b.textContent), wide: s.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth } }, '*');
</script></body></html>`.replace(/\n/g, ' ');

const BAD = "{ name: 'Fixed', seconds: 1, draw(g) { g.fillStyle = '#fff'; g.fillRect(40, 40, 90, 60); } }, { name: 'Long', seconds: 2, draw(g, t) { g.fillStyle = '#fff'; g.font = '40px sans-serif'; g.fillText('Much too long a title', 60, 90); g.fillRect(t * 50, 150, 30, 20); } }";
const GOOD = "{ name: 'Title', seconds: 1, draw(g, t, s) { g.fillStyle = '#fff'; g.font = '34px sans-serif'; g.fillText('A whole class', 40, 70); g.fillStyle = '#ff6b35'; g.fillRect(0, 100, mix(0, s.width, prog(t, 0, 1, 'linear')), 12); } }, { name: 'Bar', seconds: 1, fade: 0.3, draw(g, t, s) { g.fillStyle = '#4a6fa5'; g.fillRect(100, 160, 120, -120 * prog(t, 0.2, 0.9)); } }";

/** Draws everything the library has, twice, other things in between: nothing throws, nothing is blank, the same moment is the same picture. */
const ALL = `<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body><script type="module">
import { film, prog, mix, style } from '/lol-motion.mjs';
import { STYLES } from '/lol-styles.mjs';
import { SUBJECTS, SETS } from '/lol-subjects.mjs';
const c = document.createElement('canvas'); c.width = 320; c.height = 180; const g = c.getContext('2d', { willReadFrequently: true });
const shot = (k, fn) => { g.reset(); k.begin(g, 0.7, true); if (fn) fn(); return g.getImageData(0, 0, 320, 180).data; };
const off = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n += 1; return n; };
const wrong = []; let drawn = 0; const seen = {};
for (const [name, S] of Object.entries(STYLES)) for (const palette of Object.keys(S.palettes)) {
  const k = style(name, { palette }); const bare = shot(k);
  const all = [...Object.keys(SUBJECTS).map((n) => [n, () => k.put(g, n, { x: 160, y: 170, size: 150, n: 6, w: 300, who: 3 })]), ...Object.keys(SETS).map((n) => [n, () => { k.set(g, n, { cam: { x: 200, zoom: 1.1 } }); k.front(g, n, { cam: { x: 200, zoom: 1.1 } }); }]), ['title', () => k.title(g, 'Bonjour', { size: 60 })], ['text', () => k.text(g, 'Bonjour')], ['bars', () => k.bars(g, [['a', 3], ['b', 7]])]];
  const first = all.map(([n, fn]) => { try { return shot(k, fn); } catch (e) { wrong.push(name + '.' + palette + ' ' + n + ': ' + e); return null; } });
  all.forEach(([n, fn], i) => { if (!first[i]) return; drawn += 1; const some = off(first[i], bare); if (some < 60) wrong.push(name + '.' + palette + ' ' + n + ': ' + some + ' pixels'); const again = off(first[i], shot(k, fn)); if (again) wrong.push(name + '.' + palette + ' ' + n + ': another picture, ' + again); });
  for (const [words, lines] of [['Un titre un peu', 1], ['Un titre un peu trop', 2], ['Un titre bien trop long pour tenir sur une ligne', 0]]) { const a = k.title(g, words, { x: 100, y: 10, size: 30 }); if (a.right > 320 || a.size < 8 || (lines === 1 && a.bottom - a.top > 40)) wrong.push(name + ' title: ' + JSON.stringify(a)); }
  if (!seen[name]) seen[name] = first[all.findIndex(([n]) => n === 'school')];
}
const names = Object.keys(seen); const alike = []; names.forEach((a, i) => names.slice(i + 1).forEach((b) => { if (off(seen[a], seen[b]) < 6000) alike.push(a + ' ' + b); }));
const k = style('papier'); const go = (t, a, b) => prog(t, a, b, 'linear'); const cam = (t) => ({ x: 160 + t * 12, zoom: 1.05 });
const f = await film({ title: 'Styles', style: k, width: 320, height: 180, fps: 10, shots: [
  { name: 'Empty', seconds: 1.5, draw() {} },
  { name: 'Frozen', seconds: 1.5, draw(g) { k.shape(g, 'M100 40H220V150H100Z', 'a'); } },
  { name: 'On somebody', seconds: 2, enter: 'cut', draw(g, t) { k.set(g, 'mer', { cam: cam(t) }); k.camera(g, cam(t), 1, () => k.put(g, 'robot', { x: 160, size: 150 })); k.title(g, 'Over the robot', { y: 60, size: 30, align: 'center' }); } },
  { name: 'Pale', seconds: 2, enter: 'cut', draw(g, t) { k.put(g, 'gear', { x: 260, size: 60 }); k.title(g, 'Hard to read', { y: 20, size: 30, color: 'ground' }); } },
  { name: 'Too soon', seconds: 2, enter: 'cut', draw(g, t) { k.put(g, 'gear', { x: 50 + t * 8, size: 60 }); k.title(g, 'Gone before it is read', { x: 90, y: 20, size: 18, show: go(t, 1.1, 1.4) }); if (t > 1.4) k.bars(g, [['Boys and girls of the sixth form', 3], ['Others', 5]], { x: 100, y: 60, w: 200, h: 110, p: 1 }); } },
  { name: 'Outside', seconds: 2, enter: 'cut', draw(g, t) { k.put(g, 'sun', { x: 60, y: -200, size: 60 }); k.put(g, 'person', { x: 240, y: 260, size: 300 }); k.put(g, 'gear', { x: 60, size: 60 }); } },
  { name: 'Backwards', seconds: 2, enter: 'cut', draw(g, t) { k.put(g, 'person', { x: 80 + t * 60, y: 170, size: 110, pose: 'walk', face: -1 }); } },
  { name: 'Good', seconds: 2.5, draw(g, t) { k.set(g, 'paysage', { cam: cam(t) }); k.camera(g, cam(t), 1, () => k.put(g, { hair: 'long', top: 'a' }, { x: 250 - t * 14, size: 90, pose: 'walk', face: -1 })); k.front(g, 'paysage', { cam: cam(t) }); k.title(g, 'All is well', { x: 16, y: 10, size: 30, show: go(t, 0, 0.6) }); } },
] });
await f.checked;
parent.postMessage({ k47: { styles: { drawn, wrong: wrong.slice(0, 12), alike, faults: f.faults, grounds: f.shots.map((s) => [...s.grounds].join(' + ')) } } }, '*');
</script></body></html>`.replace(/\n/g, ' ');

const said = (/** @type {any} */ h, /** @type {string} */ key) => h.waitFor((k) => { const m = /** @type {any} */ (window).__k47.find((/** @type {any} */ x) => k in x); return m || null; }, { timeout: 150000, args: [key] });      // GitHub's Mac draws with no graphics card: 40 s were not enough for every subject in every style
/** The last reply, once its page was checked; `told`: and once what the check found is written under it, which is a moment later. */
const row = (/** @type {any} */ h, /** @type {number} */ n, told = false) => h.waitFor((k, wants) => {
    const all = [...document.querySelectorAll('#lolchat .chat-msg.assistant')]; const r = all[all.length - 1];
    if (all.length < k || !r || /** @type {any} */ (r).dataset.status === 'streaming' || !/** @type {any} */ (window).__k47checked) return null;
    const note = r.querySelector('.chat-msg-note'); const fix = /** @type {HTMLElement|null} */ (r.querySelector("[data-action='page-fix']"));
    if (wants && (!note || note.classList.contains('hidden') || !fix)) return null;
    return { note: note && !note.classList.contains('hidden') ? note.textContent : '', fix: !!fix && getComputedStyle(fix).display !== 'none' };
}, { timeout: 40000, args: [n, told] }).catch(async (/** @type {any} */ e) => {
    // Red once in 2027-01 with nothing to read: what was on the screen.
    const now = await h.eval(() => { const all = [...document.querySelectorAll('#lolchat .chat-msg.assistant')]; const r = /** @type {any} */ (all[all.length - 1]); const note = r && r.querySelector('.chat-msg-note');
        return { replies: all.length, status: r && r.dataset.status, checked: /** @type {any} */ (window).__k47checked, note: note && [note.className, String(note.textContent).slice(0, 300)], fix: !!(r && r.querySelector("[data-action='page-fix']")), said: /** @type {any} */ (window).__k47.map((/** @type {any} */ x) => JSON.stringify(x).slice(0, 400)) }; });
    throw new Error(`${e.message}; on the screen: ${JSON.stringify(now)}`);
});

/** LOL Vibe open on a project, listening to what its page says. */
async function project(/** @type {any} */ h) {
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
}

export default [
    {
        name: 'k47-a-film-made-of-code-says-what-is-wrong-and-becomes-an-mp4',
        needsMock: true,
        timeoutMs: 150000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await project(h);

            // 1. What is wrong, under the reply.
            await send(h, `write index.html: ${page(BAD, ', sound: { file: tone(8), volume: 0.2 }')}`);
            const bad = await said(h, 'faults');
            h.eq(bad.faults.length, 3, JSON.stringify(bad));
            h.assert(bad.faults.some((/** @type {string} */ x) => /ends at .* and the film at .* For a music, write loop: true\.$/.test(x)), `a music longer than the film: ${JSON.stringify(bad.faults)}`);
            const first = await row(h, 1, true);
            h.assert(first.fix && /Shot “Fixed” does not move at all/.test(first.note) && /Shot “Long”: the text “Much too long a title” is cut by the edge/.test(first.note), JSON.stringify(first));
            h.assert(!/lol-motion\.mjs/.test(first.note), `the fault is in the film, not in the library: ${first.note}`);
            await h.screenshot('k47-faults');

            // 2. Put right, then made.
            await h.eval(() => { const w = /** @type {any} */ (window); w.__k47 = []; w.__k47checked = false; });
            await send(h, `write index.html: ${page(GOOD, ', sound: { file: tone(8), volume: 0.2, loop: true }')}`);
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
            // The Preview takes the panel's height: it was 300 px in any window until 2026-12-30.
            const [frame, body] = await h.eval(() => ['.chat-proj-frame', '.chat-work-body'].map((s) => Math.round(/** @type {HTMLElement} */ (document.querySelector(`#lolchat ${s}`)).getBoundingClientRect().height)));
            h.assert(frame > body - 160, `the Preview is ${frame} px high in a panel of ${body}`);
            await h.eval(() => { /** @type {any} */ (document.querySelector('#lolchat .chat-proj-frame')).contentWindow.postMessage({ make: 1 }, '*'); });
            const { made } = await said(h, 'made');
            h.assert(!made.error, made.error);
            h.eq([made.name, made.pictures, made.size], ['Test film.mp4', 20, [320, 180]]);
            h.assert(/^Save the film \(\d+\.\d MB\)$/.test(made.words) && Math.abs(made.seconds - 2) < 0.11 && Math.abs(made.music - 2) < 0.15, JSON.stringify(made));
            h.assert(made.off.every((/** @type {number} */ x) => x < 6), `each picture of the file is the one drawn: ${JSON.stringify(made.off)}`);
            await h.screenshot('k47-film');
        },
    },
    {
        // Every picture costs the same time on any computer: the film is still looking at itself long after the 4 s a page is given to run.
        name: 'k47-c-a-film-slow-to-look-at-itself-is-waited-for-and-its-last-shots-fault-is-said',
        needsMock: true,
        timeoutMs: 150000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await project(h);
            const slow = (/** @type {string} */ name, /** @type {string} */ x) => `{ name: '${name}', seconds: 2, draw(g, t) { const end = performance.now() + 150; while (performance.now() < end); g.fillStyle = '#fff'; g.fillRect(${x}, 60, 60, 40); } }`;
            await send(h, `write index.html: <!doctype html><html lang="en"><head><meta charset="utf-8"></head><body><script type="module">import { film } from '/lol-motion.mjs'; await film({ title: 'Slow', width: 320, height: 180, fps: 10, background: '#102040', shots: [${['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'].map((n) => slow(n, '20 + t * 60')).join(', ')}, ${slow('Last', '40')}] });</script></body></html>`);
            const r = await row(h, 1, true);
            h.assert(/Last/.test(r.note) && !/One|Two|Eight/.test(r.note), r.note);
            h.assert(r.fix, 'Try to fix the errors');
            h.note(r.note.replace(/\n/g, ' | ').slice(0, 200));
        },
    },
    {
        name: 'k47-b-every-subject-in-every-style-and-what-the-check-hears-in-a-styled-film',
        needsMock: true,
        timeoutMs: 240000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await project(h);
            await send(h, `write index.html: ${ALL}`);
            const { styles } = await said(h, 'styles');
            h.eq([styles.wrong, styles.alike], [[], []], JSON.stringify(styles));
            h.assert(styles.drawn > 700, `subjects, places and words, in each palette: ${styles.drawn}`);
            const faults = [/^Shot “Empty” draws nothing/, /^Shot “Frozen” does not move/, /^Shot “On somebody”: .*“Over the robot” goes over “robot”/, /^Shot “Outside”: the person's head is cut/, /^Shot “Outside”: “sun” is never in the picture/, /^Shot “Backwards”: a person walks backwards/, /^Shot “Too soon”: the text “Gone before it is read” is whole for 0\.[67] s only, and its 5 words take 1\.5 s to read: show it sooner/];   // the time to read after all the others: a console keeps its first lines; and the label of the bars, which comes later still, is never asked
            h.assert(styles.faults.length === faults.length && faults.every((x, n) => x.test(styles.faults[n])), JSON.stringify(styles.faults));
            // Words hard to read are no fault any more: the style puts a ground behind them, and the check measured it again.
            h.eq(styles.grounds, ['', '', 'Over the robot', 'Hard to read', '', '', '', ''], 'the texts that got a ground');
            await h.screenshot('k47-b');
        },
    },
];
