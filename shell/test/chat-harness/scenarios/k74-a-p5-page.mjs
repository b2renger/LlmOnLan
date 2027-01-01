// @ts-check
// VIBE_P5_PLAN, by real clicks and typing, over the mock dsh, with the client's own Preview and page check:
//   1. The agent writes a p5.js page the way it is told (studio.ts P5_LINE: vendor/p5/p5.min.js). The Preview asks for the file, the project
//      gets it, the sketch DRAWS (it reads its own pixels), and everything the page loaded came from the project: nothing from the internet.
//   2. The page check has nothing to say under the reply, where a page with p5 from the internet "was not checked".

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const PAGE = '<!doctype html><html><head><script src="vendor/p5/p5.min.js"></script></head><body style="margin:0"><script src="sketch.js"></script></body></html>';
/** A ball that bounces; at its 20th picture it says what it sees of itself and where its files came from. */
const sketch = (/** @type {string} */ first) => `let x, y; function setup() { createCanvas(300, 200); ${first} } `
    + 'function draw() { background(20, 30, 60); fill(255, 140, 0); noStroke(); circle(x, y, 60); x = (x + 1) % width; if (frameCount === 20) { loadPixels(); let n = 0; for (let i = 0; i < pixels.length; i += 4) if (pixels[i] > 200) n++; '
    + 'parent.postMessage({ lolP5: { ball: n, from: performance.getEntriesByType("resource").map((e) => e.name) } }, "*"); } }';

/** Typed in the message box and sent with the button. */
async function say(/** @type {any} */ h, /** @type {string} */ text) {
    await h.input.click('#chat-input');
    await h.input.type(text);
    await h.input.click('#chat-send');
}
/** What is under the n-th reply once its page was looked at ("Checking the page" has come and gone). */
async function checked(/** @type {any} */ h, /** @type {number} */ n) {
    const looking = (/** @type {number} */ k) => (/Checking the page/.test(document.querySelectorAll('#lolchat .chat-msg.assistant')[k - 1]?.textContent || '') ? true : null);
    await h.waitFor(looking, { timeout: 30000, args: [n] });
    await h.waitFor((/** @type {number} */ k) => (/Checking the page/.test(document.querySelectorAll('#lolchat .chat-msg.assistant')[k - 1]?.textContent || '') ? null : true), { timeout: 30000, args: [n] });
    await h.sleep(500);
    return h.eval((/** @type {number} */ k) => {
        const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[k - 1]; const note = r.querySelector('.chat-msg-note'); const fix = r.querySelector("[data-action='page-fix']");
        return { note: note && !note.classList.contains('hidden') ? note.textContent : '', fix: !!fix && getComputedStyle(fix).display !== 'none' };
    }, n);
}

export default [
    {
        name: 'k74-a-p5-page-draws-with-the-projects-own-p5-and-is-checked',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => {
                /** @type {any} */ (window).__lolP5 = [];
                addEventListener('message', (e) => { if (e.data && e.data.lolP5) /** @type {any} */ (window).__lolP5.push(e.data.lolP5); });
                window.LolChat.app.work.open('project');
                return true;
            });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.input.click('#lolchat .chat-proj-empty .chat-proj-name-in');
            await h.input.type('ball');
            await h.input.click('#lolchat .chat-proj-empty .chat-proj-new .chat-proj-create');
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? s : null; }, { timeout: 15000 });

            // 1. Drawn, with the project's own p5.
            await say(h, `write index.html: ${PAGE}\nalso write sketch.js: ${sketch('x = width / 2; y = height / 2;')}`);
            const drew = await h.waitFor(() => /** @type {any} */ (window).__lolP5[0] || null, { timeout: 30000 });
            h.assert(drew.ball > 2000, `the ball is drawn (${drew.ball} of its points are orange)`);
            const url = await h.eval(() => window.LolChat.debug.project.state().serveUrl);
            h.eq(drew.from.map((/** @type {string} */ f) => f.replace(url, '')).sort().join(' '), 'sketch.js vendor/p5/p5.min.js', 'everything came from the project');
            h.eq(JSON.stringify(await checked(h, 1)), JSON.stringify({ note: '', fix: false }), 'the page was checked, and nothing is said');
            const files = await h.waitFor(() => { const n = [...document.querySelectorAll('#lolchat .chat-proj-file')].map((b) => String(b.textContent || '')); return n.includes('vendor/p5/p5.min.js') ? n : null; }, { timeout: 10000 });
            h.assert(files.includes('vendor/p5/p5.min.js') && !files.some((/** @type {string} */ f) => /three|d3|matter/.test(f)), `p5 alone: ${files}`);
            const shot = await h.screenshot('k74-p5-drawn'); if (shot) h.note(`screenshot ${shot}`);
        },
    },
];
