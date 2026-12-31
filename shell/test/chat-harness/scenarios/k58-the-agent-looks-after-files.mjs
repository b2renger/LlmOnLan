// @ts-check
// AGENT_COMMANDS_PLAN step 1, the whole road with real clicks: the real plugin (studio.ts FILES_JS) over the mock dsh, main's
// own checks (agentFiles.ts), the step log, the list of files, "Plan first", and History, which gives back what was deleted.
// Each refusal is a unit test (agent-files.test.mjs), and the real dsh too (studio.test.mjs).
const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];

const visible = (/** @type {any} */ h, /** @type {string} */ sel) => h.waitFor((s) => { const el = document.querySelector(s); return el && el.getClientRects().length ? true : null; }, { timeout: 15000, args: [sel] });
/** Send `text` in the project's chat and wait for the reply's end → its status, words and step log. */
const ask = async (/** @type {any} */ h, /** @type {string} */ text) => {
    const n = await h.eval(() => document.querySelectorAll('#lolchat .chat-msg.assistant').length);
    await h.input.click('#chat-input');
    await h.eval((v) => { const i = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); return true; }, text);
    await h.input.key('Enter');
    await h.waitFor((k) => { const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[k]; const s = r && r.getAttribute('data-status'); return s && s !== 'streaming' ? true : null; }, { timeout: 40000, args: [n] });
    return h.eval((k) => {
        const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[k];
        const q = (/** @type {string} */ s) => { const el = r.querySelector(s); return el ? el.textContent || '' : ''; };
        return { status: r.getAttribute('data-status'), text: q('.chat-body'), log: q('.chat-reasoning') };
    }, n);
};

export default [
    {
        name: 'k58-the-agent-looks-after-files',
        needsMock: true,
        timeoutMs: 180000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh({ refreshMs: 500 });
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => { document.getElementById('chat-new').click(); window.LolChat.app.work.open('project'); return true; });
            await visible(h, '#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in');
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'files';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? true : null; }, { timeout: 15000 });
            const files = () => h.eval(async () => (await window.lol.projects.listFiles(window.LolChat.debug.project.state().projectId)).files.map((/** @type {any} */ f) => f.path).sort());

            // Two files, then they are arranged: no switch, no question; one line of the step log for each act, with its names.
            await ask(h, 'write one.txt: first\nalso write two.txt: second');
            const done = await ask(h, 'files folder notes; files move one.txt to notes/01-one.txt; files copy two.txt to notes/02-two.txt; files delete two.txt; files list');
            h.eq(done.status, 'done', JSON.stringify(done));
            for (const line of ['→ make folder notes ✓', '→ move one.txt → notes/01-one.txt ✓', '→ copy two.txt → notes/02-two.txt ✓', '→ delete two.txt ✓', '→ list the project ✓']) h.assert(done.log.includes(line), `"${line}" is in the step log: ${done.log}`);
            h.assert(/notes\/01-one\.txt\s+5 B/.test(done.text), `the list the model got: ${done.text}`);
            h.eq(await files(), ['notes/01-one.txt', 'notes/02-two.txt']);
            await h.waitFor(() => (window.LolChat.debug.project.state().files.join() === 'notes/01-one.txt,notes/02-two.txt' ? true : null), { timeout: 15000 });   // the list of files beside the chat follows

            await h.eval(() => { const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[1]; /** @type {HTMLElement} */ (r.querySelector('.chat-reasoning summary')).click(); r.scrollIntoView({ block: 'start' }); return true; });
            await h.screenshot('k58-steps');

            // Out of the project: refused, said, and nothing moved.
            const out = await ask(h, 'files move notes/01-one.txt to ../../else.txt; files delete .git');
            h.assert(/→ move notes\/01-one\.txt → \.\.\/\.\.\/else\.txt ✗ .*only files inside this project/.test(out.log), out.log);
            h.assert(/→ delete \.git ✗ .*history/.test(out.log), out.log);
            h.eq(await files(), ['notes/01-one.txt', 'notes/02-two.txt']);

            // Plan first: it lists, and changes nothing.
            await h.input.click('#lolchat .chat-composer-tools .chat-plan-first');
            const plan = await ask(h, 'files list; files delete notes');
            h.assert(/→ list the project ✓/.test(plan.log) && /→ delete notes ✗ .*planning/.test(plan.log), plan.log);
            h.eq(await files(), ['notes/01-one.txt', 'notes/02-two.txt'], 'a plan changed nothing');
            await h.input.click('#lolchat .chat-composer-tools .chat-plan-first');

            // One version for the reply that arranged them; the one before gives the two files back where they were.
            await h.input.click('#lolchat .chat-proj-tab-history');
            const log = await h.waitFor(() => { const s = window.LolChat.debug.project.state().history; return s.length ? s : null; }, { timeout: 20000 });
            h.eq([log.length, /^Agent: files folder notes;/.test(log[0]), /^Agent: write one\.txt/.test(log[1])], [2, true, true], JSON.stringify(log));
            await h.input.click('#lolchat .chat-proj-commit-row:nth-child(2) .chat-proj-commit');
            await visible(h, '#lolchat .chat-proj-go-back');
            await h.input.click('#lolchat .chat-proj-go-back');
            await h.waitFor(() => (window.LolChat.debug.project.state().history.length === 3 ? true : null), { timeout: 20000 });
            h.eq(await files(), ['one.txt', 'two.txt'], 'back where they were');
        },
    },
];
