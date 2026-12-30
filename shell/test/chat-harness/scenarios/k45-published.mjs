// @ts-check
// A published graph (COMPUTER_BACKEND_PLAN step 2), in the real page with the real runner: a person publishes from the
// panel, a chat calls the tool through main's door (window.LolComputer.debug.mcp), with the Computer HIDDEN, since the
// person is in Open WebUI. The rules (names, what goes in, what comes out) are unit-tested in computer-publish.test.mjs.
//   1. publish, call hidden, two calls at once: one after the other, each its own text; the person's graph is untouched.
//   2. one run at a time, a Stop that ends the whole line and says so, a run longer than a chat listens, a chat that hangs
//      up, and never while the outputs are armed.
//   3. a call's Send box is a dry run even when it starts while the person is being asked to arm the outputs, and its Code
//      box runs while they open another graph.

import * as dgram from 'node:dgram';

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const COMPLETIONS = '/v1/chat/completions';

async function open(/** @type {any} */ h) {
    await h.view('computer');
    await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() && window.LolComputer.app.published ? true : null), { timeout: 20000 });
}
const tool = (/** @type {any} */ h, /** @type {string} */ name, /** @type {any} */ args) => h.eval((n, a) => window.LolComputer.debug.mcp(n, a), name, args || {});
const tools = (/** @type {any} */ h) => h.eval(() => window.LolComputer.app.published.tools().map((x) => ({ name: x.name, inputs: Object.keys(x.inputSchema.properties) })));
/** Text -> Instruction -> Preview (Markdown), the shape of the templates, published from the panel. */
async function publish(/** @type {any} */ h, /** @type {string} */ model) {
    const note = await h.computer.place('note', 40, 40);
    const ask = await h.computer.place('ask', 360, 40);
    const view = await h.computer.place('preview', 700, 40);
    await h.computer.set(note, { text: 'the person\'s own text' });
    await h.computer.set(ask, { instruction: 'Say it again.', model });
    await h.computer.set(view, { mode: 'markdown' });
    h.eq((await h.computer.wire(note, ask, 'in')).ok, true, 'the text feeds the instruction');
    h.eq((await h.computer.wire(ask, view, 'content')).ok, true, 'which feeds the preview');
    await h.click('#lolcomputer .comp-pub-open');
    await h.waitFor(() => (document.querySelector('#lolcomputer .comp-pub-on') ? true : null));
    // As a person does it: each field is left by pressing on the next one (the words typed second were lost, 2026-12-30).
    await h.input.click('#lolcomputer .comp-pub-field input');
    await h.input.key('a', { ctrl: true });
    await h.input.type('Répète après moi');
    await h.input.click('#lolcomputer .comp-pub-field textarea');
    await h.input.type('Says a text again.');
    await h.input.click('#lolcomputer .comp-pub-on');
    const kept = await h.eval(() => { const p = /** @type {any} */ (window).LolComputer.debug.computer.doc().settings.publish; return [p.name, p.what, p.on]; });
    h.eq(JSON.stringify(kept), JSON.stringify(['Répète après moi', 'Says a text again.', true]), 'the name, the words typed right after it, and the switch pressed right after them');
    await h.waitFor(() => (document.querySelector('#lolcomputer .comp-pub-ok') ? true : null));
    return { note, ask, view };
}

export default [
    {
        name: 'k45-a-published-graph-answers-a-chat-while-the-computer-is-hidden',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await open(h);
            h.eq(await tools(h), [], 'nothing is published at the start');
            const ids = await publish(h, 'mock-item');
            h.eq(await tools(h), [{ name: 'graph_repete_apres_moi', inputs: ['text'] }], 'one tool, with a name a program can use');
            await h.screenshot('k45-panel');
            const before = await h.computer.doc();
            await h.computer.save();
            await h.mock.reset();

            await h.view('chat');   // the person is elsewhere: the Computer is hidden
            const [a, b] = await Promise.all([tool(h, 'graph_repete_apres_moi', { text: 'premier' }), tool(h, 'graph_repete_apres_moi', { text: 'second' })]);
            h.eq([a.isError, a.text, b.isError, b.text], [undefined, 'item: premier', undefined, 'item: second'], `each call its own answer: ${JSON.stringify([a, b])}`);
            const posts = await h.mock.log({ path: COMPLETIONS });
            h.eq(posts.length, 2, 'one request a call');
            h.assert(posts[1].ts > posts[0].ts, 'one after the other');

            const none = await tool(h, 'graph_repete_apres_moi', {});
            h.eq(none.isError, true, 'an input left out is said');
            h.assert(/Give a text for: text/.test(none.text), none.text);
            h.eq((await tool(h, 'graph_nothing', {})).isError, true, 'an unknown name is an error');

            await h.view('computer');
            const after = await h.computer.doc();
            h.eq(after.parts.map((/** @type {any} */ p) => [p.id, p.settings.text, p.state, p.value]), before.parts.map((/** @type {any} */ p) => [p.id, p.settings.text, p.state, p.value]), 'the person\'s graph is as they left it');
            h.eq((await h.computer.journal()).length, 0, 'and its run history is theirs');
            h.eq(await h.eval(() => document.querySelector('#lolcomputer .comp-published').hidden), true, 'the banner is gone');

            // A new page still has the tool, read from the library; the person takes it back from the panel.
            await h.click('#lolcomputer .comp-pub-on');
            h.eq(await tools(h), [], 'unpublished');
            const gone = await tool(h, 'graph_repete_apres_moi', { text: 'x' });
            h.eq(gone.isError, true);
            await h.computer.set(ids.note, { text: 'still mine' });
        },
    },
    {
        name: 'k45-one-run-at-a-time-stop-and-armed-outputs',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await open(h);
            const ids = await publish(h, 'mock-slow');
            const name = 'graph_repete_apres_moi';
            /** Two calls started and not waited for; their answers land on window.__k45. */
            await h.eval((n) => {
                const w = /** @type {any} */ (window);
                w.__k45 = [];
                for (const text of ['one', 'two']) w.LolComputer.debug.mcp(n, { text }).then((/** @type {any} */ r) => w.__k45.push(r));
            }, name);
            await h.waitFor(() => (!document.querySelector('#lolcomputer .comp-published').hidden ? true : null));
            h.assert(/Répète après moi/.test(await h.eval(() => document.querySelector('#lolcomputer .comp-published').textContent)), 'the Computer says which graph a chat is running');
            await h.screenshot('k45-banner');
            const mine = await h.computer.run();
            h.eq(mine && mine.busy, true, 'the person\'s run waits its turn');
            h.eq((await tool(h, 'run_graph')).isError, true, 'and a model\'s');
            await h.eval(() => document.querySelector('#lolcomputer .comp-published button').click());
            await h.waitFor(() => (/** @type {any} */ (window).__k45.length === 2 ? true : null), { timeout: 20000 });
            const got = await h.eval(() => /** @type {any} */ (window).__k45);
            h.assert(got.every((/** @type {any} */ r) => r.isError), `Stop ends both: ${JSON.stringify(got)}`);
            h.assert(got.every((/** @type {any} */ r) => /The person stopped it\. Do not call it again/.test(r.text)), `and neither invites another try: ${JSON.stringify(got)}`);
            h.eq(await h.eval(() => window.LolComputer.app.published.running()), false, 'the line is empty');

            // A run longer than a chat listens: "still running", then the same text joins it, and nothing starts twice.
            await h.computer.set(ids.ask, { model: 'mock-item' });
            await h.mock.reset();
            await h.mock.state({ askDelayMs: 1500 });
            const patience = (/** @type {number} */ ms) => h.eval((v) => { const w = /** @type {any} */ (window); w.__lolChatTestFlags = { ...(w.__lolChatTestFlags || {}), publishedWaitMs: v }; }, ms);
            await patience(400);
            const first = await tool(h, name, { text: 'a long one' });
            h.assert(!first.isError && /still running.*\(\d+ boxes done so far\).*exactly the same text/.test(first.text), `the chat is told: ${JSON.stringify(first)}`);
            const other = await tool(h, name, { text: 'another' });
            h.assert(/still running, behind another one/.test(other.text), other.text);
            await patience(0);
            h.eq(await tool(h, name, { text: 'a long one' }), { text: 'item: a long one' }, 'the next call gets that run\'s answer');
            h.eq(await tool(h, name, { text: 'another' }), { text: 'item: another' });
            h.eq((await h.mock.log({ path: COMPLETIONS })).length, 2, 'nothing started twice');
            await h.mock.state({ askDelayMs: 0 });
            h.eq(await tool(h, name, { text: 'another' }), { text: 'item: another' }, 'once answered, the same text is a new run');
            h.eq((await h.mock.log({ path: COMPLETIONS })).length, 3);

            // Stop in the chat hangs up (src/main/mcp.ts tells the page): the run goes on while another chat waits for it, and
            // ends with the last one, so the person can run their own graph again at once.
            await h.computer.set(ids.ask, { model: 'mock-slow' });
            await h.eval((n) => {
                const w = /** @type {any} */ (window);
                w.__hang = [new AbortController(), new AbortController()];
                for (const c of w.__hang) void w.LolComputer.debug.mcp(n, { text: 'for no one' }, c.signal);
            }, name);
            await h.waitFor(() => (window.LolComputer.app.published.executing() ? true : null), { timeout: 5000 });
            await h.eval(() => /** @type {any} */ (window).__hang[0].abort());
            await new Promise((r) => setTimeout(r, 300));
            h.eq(await h.eval(() => window.LolComputer.app.published.running()), true, 'one chat still waits for it');
            await h.eval(() => /** @type {any} */ (window).__hang[1].abort());
            await h.waitFor(() => (window.LolComputer.app.published.running() ? null : true), { timeout: 1500 });

            await h.eval(() => window.lol.io.arm(true));
            const armed = await tool(h, name, { text: 'x' });
            await h.eval(() => window.lol.io.arm(false));
            h.eq(armed.isError, true);
            h.assert(/outputs are armed/.test(armed.text), armed.text);
        },
    },
    {
        name: 'k45-a-call-stays-a-dry-run-and-its-code-box-runs-while-another-graph-is-open',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            const udp = dgram.createSocket('udp4');
            let packets = 0;
            udp.on('message', () => { packets += 1; });
            await new Promise((r) => udp.bind(0, '127.0.0.1', () => r(null)));
            try {
                await h.fresh();
                await open(h);
                const ids = await publish(h, 'mock-item');
                const code = await h.computer.place('code', 700, 340);
                await h.computer.set(code, { code: 'return "seen: " + inputs.in[0];' });
                const send = await h.computer.place('send', 1040, 340);
                await h.computer.set(send, { transport: 'osc', host: '127.0.0.1', port: udp.address().port, address: '/lol/text' });
                h.eq((await h.computer.wire(ids.ask, code, 'in')).ok, true, 'the instruction feeds the code');
                h.eq((await h.computer.wire(code, send, 'in')).ok, true, 'which feeds a real device');
                // The code's answer comes out too: ticked in the panel, as a person does.
                await h.eval(() => {
                    const row = [...document.querySelectorAll('#lolcomputer .comp-pub-doors:last-of-type .comp-pub-row')].find((r) => /^Code/.test(r.textContent || ''));
                    if (!row) throw new Error('no Code row in "What comes out"');
                    /** @type {any} */ (row.querySelector('input[type=checkbox]')).click();
                });
                const name = 'graph_repete_apres_moi';
                await h.mock.reset();
                await h.mock.state({ askDelayMs: 2500 });

                // The question is on screen when the chat calls: OK arms nothing, and says why.
                const btn = '#lolcomputer .comp-run-outputs';
                await h.input.click(btn);
                await h.waitFor(() => (document.querySelector('dialog.chat-dialog[open]') ? true : null), { timeout: 5000 });
                await h.eval((n) => { const w = /** @type {any} */ (window); w.__k45 = null; w.LolComputer.debug.mcp(n, { text: 'un mot' }).then((/** @type {any} */ r) => { w.__k45 = r; }); }, name);
                await h.waitFor(() => (window.LolComputer.app.published.executing() ? true : null), { timeout: 5000 });
                await h.input.click('dialog.chat-dialog[open] .chat-dialog-ok');
                await h.waitFor(() => (/A run is going/.test(document.body.innerText) ? true : null), { timeout: 5000 });
                h.eq(await h.eval(() => window.lol.io.armed()), false, 'the outputs stay disarmed');

                // The person opens another graph while the instruction is being answered: the Code box still runs.
                const was = await h.eval(() => window.LolComputer.debug.computer.docId());
                await h.eval(() => window.LolComputer.debug.library.create('Something else'));
                await h.waitFor((id) => { const now = window.LolComputer.debug.computer.docId(); return now && now !== id ? true : null; }, { timeout: 10000, args: [was] });
                h.eq(await h.eval(() => window.LolComputer.app.published.running()), true, 'the call goes on');
                const got = await h.waitFor(() => /** @type {any} */ (window).__k45, { timeout: 30000 });
                h.assert(!got.isError && /item: un mot/.test(got.text) && /seen: item: un mot/.test(got.text), `both answers: ${JSON.stringify(got)}`);
                await new Promise((r) => setTimeout(r, 300));
                h.eq(packets, 0, 'nothing reached the device');
                h.eq((await h.computer.doc()).parts.length, 0, 'the graph they opened is still empty');
            } finally { udp.close(); }
        },
    },
];
