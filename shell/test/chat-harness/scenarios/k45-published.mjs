// @ts-check
// A published graph (COMPUTER_BACKEND_PLAN step 2), in the real page with the real runner: a person publishes from the
// panel, a chat calls the tool through main's door (window.LolComputer.debug.mcp), with the Computer HIDDEN, since the
// person is in Open WebUI. The rules (names, what goes in, what comes out) are unit-tested in computer-publish.test.mjs.
//   1. publish, call hidden, two calls at once: one after the other, each its own text; the person's graph is untouched.
//   2. one run at a time, a Stop that ends the whole line, a run longer than a chat listens, and never while the outputs
//      are armed.

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const COMPLETIONS = '/v1/chat/completions';

async function open(/** @type {any} */ h) {
    await h.view('computer');
    await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() && window.LolComputer.app.published ? true : null), { timeout: 20000 });
}
const tool = (/** @type {any} */ h, /** @type {string} */ name, /** @type {any} */ args) => h.eval((n, a) => window.LolComputer.debug.mcp(n, a), name, args || {});
const tools = (/** @type {any} */ h) => h.eval(() => window.LolComputer.app.published.tools().map((x) => ({ name: x.name, inputs: Object.keys(x.inputSchema.properties) })));
/** Change a field of the panel as a person does. */
const fill = (/** @type {any} */ h, /** @type {string} */ sel, /** @type {string} */ v) => h.eval((s, x) => {
    const el = /** @type {any} */ (document.querySelector(`#lolcomputer .comp-pub ${s}`));
    if (!el) throw new Error(`no ${s} in the panel`);
    el.value = x;
    el.dispatchEvent(new Event('change', { bubbles: true }));
}, sel, v);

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
    await fill(h, '.comp-pub-field input', 'Répète après moi');
    await fill(h, '.comp-pub-field textarea', 'Says a text again.');
    await h.click('#lolcomputer .comp-pub-on');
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

            await h.eval(() => window.lol.io.arm(true));
            const armed = await tool(h, name, { text: 'x' });
            await h.eval(() => window.lol.io.arm(false));
            h.eq(armed.isError, true);
            h.assert(/outputs are armed/.test(armed.text), armed.text);
        },
    },
];
