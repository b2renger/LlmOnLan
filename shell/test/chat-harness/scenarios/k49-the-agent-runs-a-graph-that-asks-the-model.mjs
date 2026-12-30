// @ts-check
// LOL Vibe's agent with "Use the Computer" on, in the real page with the REAL runner over the stand-in agent (test/mock-dsh.mjs):
// while its turn goes on it calls the Computer's tools, through the door main's MCP server calls (LolComputer.debug.mcp).
//   1. A graph whose box asks the model runs to its end during that turn: by run_graph, and as a published graph. The turn
//      holds this computer's one place for a request, and the agent waits for the graph: until 2026-12-30 the graph gave way
//      to it, so such a box never ran, and nothing said so (night n° 50: the agent told the person the farm had no model).
//      Before that, list_graphs gives the names the graph will have once a person publishes it, and they are those.
//   2. With the switch off the graph still gives way to the reply, and run_graph SAYS how the run ended.
//   3. run_graph on a run longer than a chat listens answers before its end, on the real runner (its unit test had a
//      stand-in whose run() returned at once, and hid that the real one waited to the end).

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const tool = (/** @type {any} */ h, /** @type {string} */ name, /** @type {any} */ args) => h.eval((n, a) => window.LolComputer.debug.mcp(n, a), name, args || {});
const json = (/** @type {any} */ out) => JSON.parse(out.text);
const turnOn = (/** @type {any} */ h) => h.waitFor(() => (document.querySelector('#lolchat .chat-msg.assistant[data-status="streaming"]') ? true : null), { timeout: 20000 });

async function slowTurn(/** @type {any} */ h) {
    await h.view('chat');
    await h.eval(() => { const i = /** @type {any} */ (document.getElementById('chat-input')); i.value = 'slow'; i.dispatchEvent(new Event('input', { bubbles: true })); /** @type {any} */ (document.getElementById('chat-form')).requestSubmit(); return true; });
    await turnOn(h);
}
const stopTurn = async (/** @type {any} */ h) => {
    await h.eval(() => { window.LolChat.app.controller.stop(); return true; });
    await h.waitFor(() => (window.LolChat.app.gov.state().foreground === 'idle' ? true : null), { timeout: 20000 });
};

export default [
    {
        name: 'k49-the-agent-runs-a-graph-that-asks-the-model-during-its-own-turn',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.view('computer');
            await h.waitFor(() => (window.LolComputer && window.LolComputer.debug.computer.docId() && window.LolComputer.app.published ? true : null), { timeout: 20000 });
            const made = json(await tool(h, 'new_graph', { title: 'Say it again' }));
            const note = json(await tool(h, 'add_box', { type: 'note', settings: { text: 'a cat' } }));
            const ask = json(await tool(h, 'add_box', { type: 'ask', settings: { instruction: 'Say it again.', model: 'mock-item' } }));
            const view = json(await tool(h, 'add_box', { type: 'markdown' }));
            await tool(h, 'connect_boxes', { from: note.id, to: ask.id });
            await tool(h, 'connect_boxes', { from: ask.id, to: view.id, label: 'Said again' });
            // What a page must write, known before a person publishes: the agent writes the page first (it guessed, and missed).
            const mine = async () => json(await tool(h, 'list_graphs')).find((/** @type {any} */ g) => g.id === made.id);
            const { published: early, ifPublished: soon } = await mine();
            h.eq([early, soon], [undefined, { run: 'say_it_again', what: '', inputs: [{ name: 'text', kind: 'text' }], outputs: [{ name: 'said_again', kind: 'text' }] }], 'the names to come');
            await h.click('#lolcomputer .comp-pub-open');
            await h.waitFor(() => (document.querySelector('#lolcomputer .comp-pub-on') ? true : null));
            await h.eval(() => { const w = /** @type {any} */ (document.querySelector('#lolcomputer .comp-pub-field textarea')); w.value = 'Says a text again.'; w.dispatchEvent(new Event('change', { bubbles: true })); return true; });
            await h.click('#lolcomputer .comp-pub-on');
            const [pub] = await h.waitFor(() => { const x = window.LolComputer.app.published.tools(); return x.length ? x.map((t) => t.name) : null; });
            const now = await mine();
            h.eq([now.published, now.ifPublished], [{ ...soon, what: 'Says a text again.' }, undefined], 'published with nothing else changed, those are its names');

            // A project chat, the Computer in the agent's hands, a turn that goes on.
            await h.view('chat');
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => { /** @type {any} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'page'; /** @type {any} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit(); return true; });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? true : null; }, { timeout: 15000 });
            const flip = () => h.eval(() => { /** @type {any} */ (document.querySelector('#lolchat .chat-proj-computer')).click(); return true; });
            const state = (/** @type {any} */ out, /** @type {any} */ box) => { const b = out.boxes.find((/** @type {any} */ x) => x.id === box.id); return [b.state, b.value]; };

            // 1. Use the Computer, on.
            await flip();
            await slowTurn(h);
            const ran = json(await tool(h, 'run_graph'));
            h.eq(state(ran, ask), ['done', 'item: a cat'], `the box asked the model during the agent's turn: ${JSON.stringify(ran).slice(0, 600)}`);
            h.eq(await tool(h, pub, { text: 'a dog' }), { text: 'item: a dog' }, 'and so did a published graph');
            h.eq(await h.eval(() => window.LolChat.app.gov.state().foreground), 'streaming', 'the turn was not disturbed');
            await stopTurn(h);

            // 2. Off: a reply that has nothing to do with the Computer still comes first, and the caller is told.
            await flip();
            await tool(h, 'set_box', { id: note.id, settings: { text: 'a bird' } });
            await slowTurn(h);
            const held = json(await tool(h, 'run_graph'));
            h.eq(state(held, ask)[0], 'stale', 'the graph gives way to the reply');
            h.assert(/answering something else/.test(held.ended || ''), `and says why it stopped: ${JSON.stringify(held.ended)}`);
            await stopTurn(h);

            // 3. Longer than a chat listens.
            await h.mock.state({ askDelayMs: 2500 });
            await h.eval(() => { const w = /** @type {any} */ (window); w.__lolChatTestFlags = { ...(w.__lolChatTestFlags || {}), publishedWaitMs: 400 }; return true; });
            const t0 = Date.now();
            const long = json(await tool(h, 'run_graph'));
            h.assert(/read_graph/.test(long.still_running || '') && Date.now() - t0 < 2000, `an answer before the end: ${Date.now() - t0} ms, ${JSON.stringify(long.still_running)}`);
            await h.waitFor(() => (window.LolComputer.debug.computer.running() ? null : true), { timeout: 20000 });
            h.eq(state(json(await tool(h, 'read_graph')), ask), ['done', 'item: a bird'], 'and read_graph gives the rest');
            await h.mock.state({ askDelayMs: 0 });
        },
    },
];
