// @ts-check
// Critic R1 A8 (Package A, engine side) in the real app, with REAL input for every click:
//
//   "Write SVG, p5js and threejs do not work — I think the model needs more and better
//    instructions to be able to write in the context of the computer." — the owner.
//
// What is proven here, against the mock farm (never a real one — the rig check on gemma4:12b is
// the integrator's):
//   - a Write-… Instruction sends the sandbox's rules for its kind in the SYSTEM message and asks
//     for its planned max_tokens (critic S1-3: the 16384 ceiling clamped to what the prompt leaves
//     of the mock's 16k slot) — and the transcript's Sent tab, opened with a real click on the
//     box's strip, shows exactly that system text, that `max_tokens` and the seed;
//   - a CODE answer that hits max_tokens (`mock-length`: 200 tokens, then finish_reason "length")
//     is a named error on the box, never a success that draws half a program;
//   - a PROSE answer that hits max_tokens is kept, and the box says the end is missing.

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const COMPLETIONS = '/v1/chat/completions';

/** The Computer, shown, an EMPTY document open, the mock's counters at zero. */
async function open(/** @type {any} */ h) {
    await h.view('computer');
    await h.waitFor(() => (window.LolComputer && window.LolComputer.debug && window.LolComputer.debug.computer
        && window.LolComputer.debug.computer.docId() ? true : null), { timeout: 20000 });
    const failed = await h.eval(() => Object.keys((window.LolComputer && window.LolComputer.failed) || {}));
    for (const k of ['host', 'ask', 'transcript', 'drawer']) h.assert(!failed.includes(k), `the real ${k} module loaded`);
    const d = await h.computer.doc();
    if (d.parts.length) await h.computer.remove(d.parts.map((/** @type {any} */ p) => p.id));
    await h.mock.reset();
    return true;
}

const str = (/** @type {any} */ h, /** @type {string} */ key, /** @type {any} */ vars) =>
    h.eval((k, v) => window.LolComputer.app.t(k, v || undefined), key, vars || null);

const inBox = (/** @type {string} */ id, /** @type {string} */ sel) => `#lolcomputer .graph-part[data-id="${id}"] ${sel}`;

const partOf = (/** @type {any} */ h, /** @type {string} */ id) => h.eval((pid) => {
    const p = window.LolComputer.debug.computer.doc().parts.find((/** @type {any} */ x) => x.id === pid);
    return p ? JSON.parse(JSON.stringify(p)) : null;
}, id);

const markRun = (/** @type {any} */ h) => h.eval(() => {
    /** @type {any} */ (window).__k8genReport = window.LolComputer.app.host.runner.report();
    return true;
});
const runEnded = (/** @type {any} */ h) => h.waitFor(() => {
    const r = window.LolComputer.app.host.runner;
    return !r.running() && r.report() && r.report() !== /** @type {any} */ (window).__k8genReport ? true : null;
}, { timeout: 30000 });

/** Press a box's ▶ with a REAL click, and wait until THAT run is over. */
async function play(/** @type {any} */ h, /** @type {string} */ id) {
    await markRun(h);
    await h.input.click(`#lolcomputer .graph-part-play[data-part="${id}"]`);
    await runEnded(h);
}

export default [
    {
        name: 'k8-gen-write-svg-sends-the-rules-and-4096-and-the-sent-tab-shows-them',
        needsMock: true,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            await open(h);
            const ins = await h.computer.place('ask', 60, 40);
            await h.computer.set(ins, { code: 'svg', shape: 'text', instruction: 'A sun over two hills.', model: 'mock-code' });
            await play(h, ins);

            const [sent] = await h.mock.log({ path: COMPLETIONS });
            h.assert(sent && sent.body, 'one request left');
            // Critic S1-3: the ceiling (16384) clamped to the mock's 16k slot minus the prompt — what
            // the plan says is exactly what goes out, and it is well over the old 4096.
            const planned = (await h.computer.preview(ins)).call.maxTokens;
            h.eq(sent.body.max_tokens, planned, 'a code answer asks for its planned max_tokens');
            h.assert(planned > 4096 && planned < 16384, `clamped to the slot: ${planned}`);
            h.eq(typeof sent.body.seed, 'number', 'with a seed');
            const system = (sent.body.messages || []).filter((/** @type {any} */ m) => m.role === 'system')
                .map((/** @type {any} */ m) => (typeof m.content === 'string' ? m.content : '')).join('\n');
            const rules = await str(h, 'parts.genSystemSvg');
            h.assert(system.endsWith(rules), 'the SVG rules ride the system message, after the frozen SYSTEM');
            h.assert(system.includes('xmlns="http://www.w3.org/2000/svg"'), 'and name the namespace an <img> needs');
            const user = (sent.body.messages || []).find((/** @type {any} */ m) => m.role === 'user');
            const prompt = typeof user.content === 'string' ? user.content : '';
            h.eq(prompt, '# Instruction\nA sun over two hills.', 'the person\'s instruction is the task only');

            const part = await partOf(h, ins);
            h.eq(part.state, 'done');
            h.eq(part.value.format, 'svg', 'the answer landed as an SVG');
            h.assert(/^<svg[\s>]/.test(part.value.data), `unfenced: ${String(part.value.data).slice(0, 40)}`);

            // The Sent tab, opened the way a person opens it: a real click on the box's strip.
            await h.input.click(inBox(ins, '.graph-ins-strip'));
            const shown = await h.waitFor(() => {
                const body = document.querySelector('#lolcomputer .comp-tx-body');
                const text = body ? body.textContent || '' : '';
                return text.includes('max_tokens') ? text : null;
            });
            h.assert(shown.includes(rules.split('\n')[0]), 'the Sent tab shows the SVG rules');
            h.assert(shown.includes(`max_tokens: ${planned}`), 'and the real (clamped) max_tokens');
            h.assert(shown.includes(await str(h, 'computer.genTxSeedNewLast', { seed: sent.body.seed })),
                'and the seed: new each run, and the one the answer came from');
        },
    },
    {
        name: 'k8-gen-a-cut-off-sketch-is-a-named-error-and-cut-prose-says-so',
        needsMock: true,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            await open(h);
            const sketch = await h.computer.place('ask', 60, 40);
            await h.computer.set(sketch, { code: 'p5', shape: 'text', instruction: 'A spiral.', model: 'mock-length' });
            await play(h, sketch);
            const cut = await partOf(h, sketch);
            h.eq(cut.state, 'error', 'half a program is not a program');
            const sketchMax = (await h.computer.preview(sketch)).call.maxTokens;
            h.eq(cut.error, await str(h, 'parts.errCutOff', { n: sketchMax }), 'and the box says why, and what to do');
            const shownError = await h.eval((sel) => ((document.querySelector(sel) || {}).textContent || ''), inBox(sketch, '.graph-part-error'));
            h.eq(shownError, cut.error, 'on the box itself');

            const essay = await h.computer.place('ask', 460, 40);
            await h.computer.set(essay, { instruction: 'A long essay.', model: 'mock-length' });
            await play(h, essay);
            const prose = await partOf(h, essay);
            h.eq(prose.state, 'done', 'prose that was cut is still worth reading');
            h.eq(prose.stats.cut, true);
            const chip = await h.eval((sel) => {
                const el = /** @type {any} */ (document.querySelector(sel));
                return el && !el.hidden && el.getClientRects().length > 0 ? el.textContent : '';
            }, inBox(essay, '.graph-ins-cut'));
            const essayMax = (await h.computer.preview(essay)).call.maxTokens;
            h.eq(chip, await str(h, 'parts.genCutChip', { n: essayMax }), 'and the box says the end is missing');
            const posts = await h.mock.log({ path: COMPLETIONS });
            // Critic S1-3: prose's ceiling is 8192 and the slot leaves it whole; code is clamped.
            h.eq(posts.map((/** @type {any} */ p) => p.body.max_tokens), [sketchMax, essayMax], 'each sends what its plan says');
            h.eq(essayMax, 8192, 'prose: its whole 8192 ceiling fits the 16k slot');
        },
    },
    {
        // SKETCH_RETRY_PLAN (the owner, 2026-12-07: "error once"), what a teacher sees: the model's first sketch calls a
        // function it never wrote; the box draws it once, asks once more with the error, and says so; the second sketch
        // draws in the Preview; the run bar counts 2 generations. A run whose first sketch draws shows no such line.
        name: 'k8-gen-a-sketch-that-fails-on-its-own-code-is-asked-once-more-and-says-so',
        needsMock: true,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            await open(h);
            const broken = ['function setup() {', '  createCanvas(400, 300);', '  noLoop();', '}', '', 'function draw() {',
                '  background(30, 30, 40);', '  drawLeaf(200, 150);', '}'].join('\n');
            await h.mock.state({ codeReplies: [`Here it is:\n\n\`\`\`javascript\n${broken}\n\`\`\``] });   // then the mock's own sketch
            const writer = await h.computer.place('ask', 60, 40);
            await h.computer.set(writer, { code: 'p5', shape: 'text', instruction: 'Autumn leaves.', model: 'mock-code' });
            const sketch = await h.computer.place('preview', 520, 40);
            await h.computer.set(sketch, { mode: 'p5' });
            h.eq((await h.computer.wire(writer, sketch, 'content')).ok, true, 'the writer feeds the sketch box');

            await markRun(h);
            await h.input.click('#lolcomputer .comp-run-all');
            await runEnded(h);
            const posts = await h.mock.log({ path: COMPLETIONS });
            h.eq(posts.length, 2, 'two generations: the first sketch, then the one asked again');
            const lastUser = (/** @type {any} */ p) => {
                const m = [...p.body.messages].reverse().find((/** @type {any} */ x) => x.role === 'user');
                return typeof m.content === 'string' ? m.content : JSON.stringify(m.content);
            };
            h.assert(/drawLeaf is not defined \(line 8\)/.test(lastUser(posts[1])), `the second ask carries the error and its line: ${lastUser(posts[1]).slice(-400)}`);
            h.assert(lastUser(posts[1]).includes('drawLeaf(200, 150);'), 'and the code that threw it');
            const w = await partOf(h, writer);
            h.eq(w.state, 'done');
            h.assert(/^drawLeaf is not defined \(line 8\)$/.test(String(w.stats && w.stats.fixed)), `the box keeps why: ${JSON.stringify(w.stats)}`);
            const chip = await h.eval((sel) => {
                const el = /** @type {any} */ (document.querySelector(sel));
                return el && !el.hidden && el.getClientRects().length > 0 ? el.textContent : '';
            }, inBox(writer, '.graph-ins-fixed'));
            h.eq(chip, await str(h, 'parts.genFixedChip', { error: w.stats.fixed }), 'and says it on the box');
            h.eq((await partOf(h, sketch)).state, 'done', 'the second sketch draws in the Preview');
            const gens = await h.eval(() => (document.querySelector('#lolcomputer .comp-run-gens') || {}).textContent || '');
            h.assert(/\b2\b/.test(gens), `the run bar counts 2 generations: "${gens.trim()}"`);

            // The brief changed, Run all again: the mock's first answer now draws, so one generation and no such line.
            // (An unchanged graph has nothing stale: Run all would run nothing.)
            await h.computer.set(writer, { instruction: 'Autumn leaves, at night.' });
            await markRun(h);
            await h.input.click('#lolcomputer .comp-run-all');
            await runEnded(h);
            h.eq((await h.mock.log({ path: COMPLETIONS })).length, 3, 'one more generation, not two');
            const again = await partOf(h, writer);
            h.eq(again.stats && again.stats.fixed, undefined, 'nothing to say');
            const gone = await h.eval((sel) => { const el = /** @type {any} */ (document.querySelector(sel)); return !!el && el.hidden; }, inBox(writer, '.graph-ins-fixed'));
            h.eq(gone, true, 'the line is gone from the box');
        },
    },
    {
        // Review n° 30 M2 (the owner's yes, 2026-12-08): the model's first sketch never returns (a loop in setup). Its draw
        // stalls with no line; before, no second ask, and the Preview's own draw met the sandbox rebuilding ("The sandbox
        // could not start"). Now the loop counts as the sketch's own error: asked once more with the sandbox's sentence,
        // and the second sketch draws in the Preview.
        name: 'k8-gen-a-sketch-that-loops-is-asked-once-more-and-the-preview-draws-the-second',
        needsMock: true,
        allowConsoleErrors: FARM_ERRORS,
        async run(h) {
            await open(h);
            const looping = ['function setup() {', '  createCanvas(400, 300);', '  let i = 0;', '  while (true) { i++; }', '}', '',
                'function draw() {', '  background(30, 30, 40);', '}'].join('\n');
            await h.mock.state({ codeReplies: [`Here it is:\n\n\`\`\`javascript\n${looping}\n\`\`\``] });   // then the mock's own sketch
            const writer = await h.computer.place('ask', 60, 40);
            await h.computer.set(writer, { code: 'p5', shape: 'text', instruction: 'Rain on a window.', model: 'mock-code' });
            const sketch = await h.computer.place('preview', 520, 40);
            await h.computer.set(sketch, { mode: 'p5' });
            h.eq((await h.computer.wire(writer, sketch, 'content')).ok, true, 'the writer feeds the sketch box');

            await markRun(h);
            await h.input.click('#lolcomputer .comp-run-all');
            await runEnded(h);
            const posts = await h.mock.log({ path: COMPLETIONS });
            h.eq(posts.length, 2, 'two generations: the sketch that looped, then the one asked again');
            const lastUser = (/** @type {any} */ p) => {
                const m = [...p.body.messages].reverse().find((/** @type {any} */ x) => x.role === 'user');
                return typeof m.content === 'string' ? m.content : JSON.stringify(m.content);
            };
            const looped = await str(h, 'sandbox.errTimeout');
            h.assert(lastUser(posts[1]).includes(looped), `the second ask carries the sandbox's sentence: ${lastUser(posts[1]).slice(-300)}`);
            h.assert(lastUser(posts[1]).includes('while (true) { i++; }'), 'and the code that looped');
            const w = await partOf(h, writer);
            h.eq(w.state, 'done');
            h.eq(String(w.stats && w.stats.fixed), looped, 'the box keeps why');
            const p = await partOf(h, sketch);
            h.note(`the sandbox after the run: ${JSON.stringify(await h.computer.call('sandbox'))}`);
            h.eq(p.state, 'done', `the second sketch draws in the Preview, not "could not start": ${JSON.stringify(p.error || null)}`);
            const gens = await h.eval(() => (document.querySelector('#lolcomputer .comp-run-gens') || {}).textContent || '');
            h.assert(/\b2\b/.test(gens), `the run bar counts 2 generations: "${gens.trim()}"`);
        },
    },
];
