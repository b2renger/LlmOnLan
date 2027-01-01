// @ts-check
// AGENT_COMMANDS_PLAN step 2, the whole road with real clicks and real keys: the switch, the real plugin (studio.ts COMMAND_JS) over the mock dsh, the card and its two
// buttons, the wall of this computer started from a real Electron (main.cjs `wall`), the versions, the list. Where there is no wall to use (GitHub, a Mac)
// nothing is run, and what a command did is not looked at. What a command cannot do is agent-command.test.mjs's; each way to a No is studio.test.mjs's too.
import fs from 'node:fs';
import path from 'node:path';

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];
const REPLY = '#lolchat .chat-msg.assistant';

const visible = (/** @type {any} */ h, /** @type {string} */ sel) => h.waitFor((s) => { const el = document.querySelector(s); return el && el.getClientRects().length ? true : null; }, { timeout: 15000, args: [sel] });
/** Send `text`; → which reply it is. */
const send = async (/** @type {any} */ h, /** @type {string} */ text) => {
    const n = await h.eval((s) => document.querySelectorAll(s).length, REPLY);
    await h.input.click('#chat-input');
    await h.eval((v) => { const i = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); return true; }, text);
    await h.input.key('Enter');
    return n;
};
/** The last card of the reply on the screen, once it waits for an answer and its buttons can be pressed. */
const asks = (/** @type {any} */ h) => h.waitFor((s) => {
    const r = [...document.querySelectorAll(s)].pop(); const c = r && r.querySelector('.chat-cmd[data-state="asked"]'); const b = c && c.querySelector('button[data-say="yes"]');
    return b && !b.disabled ? { text: c.querySelector('.chat-cmd-text').textContent, all: c.textContent, live: (r.querySelector('.chat-liveline-text') || {}).textContent } : null;
}, { timeout: 20000, args: [REPLY] });
/** The reply's end → its status, words, and its cards. */
const ended = async (/** @type {any} */ h, /** @type {number} */ n) => {
    await h.waitFor((s, k) => { const r = document.querySelectorAll(s)[k]; const st = r && r.getAttribute('data-status'); return st && st !== 'streaming' ? true : null; }, { timeout: 60000, args: [REPLY, n] });
    return h.eval((s, k) => {
        const r = document.querySelectorAll(s)[k];
        return { status: r.getAttribute('data-status'), text: r.querySelector('.chat-body').textContent, buttons: r.querySelectorAll('.chat-cmd button').length,
            cards: [...r.querySelectorAll('.chat-cmd')].map((c) => ({ state: c.getAttribute('data-state'), ok: c.getAttribute('data-ok'), how: (c.querySelector('.chat-cmd-how') || {}).textContent, printed: (c.querySelector('.chat-cmd-out') || {}).textContent || '' })) };
    }, REPLY, n);
};
const flip = async (/** @type {any} */ h) => {
    await h.input.click('#lolchat .chat-proj-more');
    await visible(h, '#lolchat .chat-proj-cmd');
    await h.input.click('#lolchat .chat-proj-cmd');
    return h.waitFor(() => { const b = document.querySelector('#lolchat .chat-proj-cmd'); return b.disabled ? null : { on: b.getAttribute('aria-pressed'), words: b.textContent, note: document.querySelector('#lolchat .chat-proj-cmd-note').textContent }; }, { timeout: 40000 });
};
const project = async (/** @type {any} */ h, /** @type {string} */ name) => {
    await h.eval(() => { document.getElementById('chat-new').click(); window.LolChat.app.work.open('project'); return true; });
    await visible(h, '#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in');
    await h.eval((v) => {
        /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = v;
        /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
        return true;
    }, name);
    return h.waitFor((v) => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectName === v && s.serveUrl ? s.projectId : null; }, { timeout: 15000, args: [name] });
};

export default [
    {
        name: 'k59-the-agent-asks-to-run-a-command',
        needsMock: true,
        timeoutMs: 300000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh({ refreshMs: 500 });
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            // What is not offered (projects/offered.mjs) has no switch at all. Then the client as people have it: the word is not given here.
            await h.eval(async () => { (await import(new URL('../../renderer/chat/projects/offered.mjs', location.href).href)).offered.commands = false; return true; });
            await project(h, 'Nothing offered'); h.eq(await h.eval(() => [...document.querySelectorAll('#lolchat .chat-proj-cmd, #lolchat .chat-proj-cmd-list-btn')].map((b) => /** @type {HTMLElement} */ (b).hidden)), [true, true]);
            await h.fresh({ refreshMs: 500 }); await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            const id = await project(h, 'commands');
            const dir = path.join(h.tmpDir, 'projects', id);
            const outside = path.join(h.tmpDir, 'outside.txt');
            const real = await h.eval(() => /** @type {any} */ (window).lolHarness.commandWall(''));
            if (!real) console.log('     (no wall to use on this computer: nothing is run)');

            // Off, as it comes: the agent has no such tool. A computer without the wall: it stays off, and says why.
            const off = await ended(h, await send(h, 'command: echo 1'));
            h.assert(/Unknown tool: command/.test(off.text) && !off.cards.length, JSON.stringify(off));
            await h.eval(() => /** @type {any} */ (window).lolHarness.commandWall('No wall here.'));
            const shut = await flip(h);
            h.eq([shut.on, shut.note], ['false', 'No wall here.']);
            await h.eval(() => /** @type {any} */ (window).lolHarness.commandWall(''));
            const on = await flip(h);
            h.eq([on.on, on.words], ['true', 'Let the agent run commands: on']);
            h.assert(/Nothing runs before you say yes/.test(on.note) && /send files anywhere/.test(on.note), on.note);

            // The question: whole, nothing hidden, and it takes neither the keyboard nor a click meant for something else.
            const words = "Set-Content made.txt 'by a command'; Get-Content made.txt\\nSet-Content ..\\..\\outside.txt x # \u202etxt";
            let n = await send(h, `command: ${words}`);
            const early = await h.waitFor((s) => { const b = [...document.querySelectorAll(`${s} .chat-cmd button`)]; return b.length ? b.map((x) => x.disabled) : null; }, { timeout: 20000, args: [REPLY] });
            h.eq(early, [true, true], 'not at once');
            const q = await asks(h);
            h.eq(q.text, "Set-Content made.txt 'by a command'; Get-Content made.txt⏎\nSet-Content ..\\..\\outside.txt x # ⟨U+202E⟩txt");
            h.assert(/^The agent asks to run a command in commands/.test(q.all) && /What it says it is for: to see/.test(q.all) && /It can read any file of yours and use the internet\. LlmOnLan keeps it from changing files outside this project\. This does not hold for a program that is already open, like Blender or Docker, or for a file that also has a name in this project\./.test(q.all), q.all);
            h.eq(q.live, 'Waiting for your answer: may it run this command?');
            h.eq(await h.eval(() => (document.activeElement && document.activeElement.closest('.chat-cmd') ? 'on the card' : 'not on it')), 'not on it');
            await h.input.click('#chat-input'); await h.input.key('Enter');
            await h.screenshot('k59-question');
            await h.sleep(400);
            h.assert(!fs.existsSync(path.join(dir, 'made.txt')), 'Enter in the message box answers nothing');
            // By the keyboard alone: Shift+Tab from the message box reaches the card's buttons.
            const reached = [];
            for (let i = 0; i < 25 && !reached.includes('no'); i++) { await h.input.key('Tab', { shift: true }); reached.push(await h.eval(() => (document.activeElement ? document.activeElement.getAttribute('data-say') || '' : ''))); }
            h.assert(reached.includes('no'), `the No is reached: ${reached}`);
            await h.input.key('Enter');
            const no = await ended(h, n);
            h.eq([no.status, no.cards.map((/** @type {any} */ c) => [c.state, c.how])], ['done', [['no', 'You said no.']]]);
            h.assert(/The person said no/.test(no.text) && !fs.existsSync(path.join(dir, 'made.txt')), no.text);

            // Run it.
            n = await send(h, `command: ${words}`);
            await asks(h);
            await h.input.click('#lolchat .chat-cmd[data-state="asked"] button[data-say="yes"]');
            const ran = await ended(h, n);
            h.eq([ran.status, ran.cards.length, ran.cards[0].state, ran.buttons], ['done', 1, 'done', 0], JSON.stringify(ran));
            if (real) {
                h.assert(/by a command/.test(ran.cards[0].printed) && /outside\.txt/.test(ran.cards[0].printed), `what it printed: ${ran.cards[0].printed}`);
                h.eq(fs.readFileSync(path.join(dir, 'made.txt'), 'utf8').trim(), 'by a command');
            }
            h.assert(!fs.existsSync(outside), 'nothing outside the project');
            await h.screenshot('k59-after');
            const kept = await h.eval(async () => { const m = (await window.LolChat.app.repo.getPath(window.LolChat.app.state.threadId)).pop(); return JSON.stringify(m.commands); });
            h.assert(/"state":"done"/.test(kept) && !/printed/.test(kept), `what it printed is not kept with the chat: ${kept}`);

            // A long one is never cut nor scrolled inside: its last line is above the buttons.
            n = await send(h, `command: ${Array.from({ length: 40 }, (_, i) => `echo ${i}`).join('\\n')}`);
            const long = await asks(h);
            h.assert(/A long command \(\d+ characters\): read it from its first word/.test(long.all) && /echo 39$/.test(long.text), long.all.slice(0, 200));
            const box = await h.eval(() => { const c = document.querySelector('#lolchat .chat-cmd[data-state="asked"]'); const p = c.querySelector('.chat-cmd-text'); return { whole: p.scrollHeight <= p.clientHeight + 1 && p.scrollWidth <= p.clientWidth + 1, above: p.getBoundingClientRect().bottom <= c.querySelector('.chat-cmd-btns').getBoundingClientRect().top }; });
            h.eq(box, { whole: true, above: true });
            await h.screenshot('k59-long');
            // Another project: a No.
            const first = await h.eval(() => window.LolChat.app.state.threadId);
            await h.eval(() => { document.getElementById('chat-new').click(); return true; });
            await h.waitFor(async () => { const l = await window.lol.studio.commands(); return l.commands[0].how === 'Not run: you left the project, or began a new chat, before you answered.' ? true : null; }, { timeout: 15000 });
            await h.eval(async (t) => { await window.LolChat.app.controller.selectThread(t); window.LolChat.app.work.open('project'); return true; }, first);
            h.eq((await ended(h, n)).cards.map((/** @type {any} */ c) => c.how), ['Not run: you left the project, or began a new chat, before you answered.']);

            // Stop, and the switch: a No.
            n = await send(h, 'command: echo 1');
            await asks(h);
            await h.input.click('#chat-stop');
            const stopped = await ended(h, n);
            h.eq([stopped.status, stopped.buttons, stopped.cards.map((/** @type {any} */ c) => c.how)], ['aborted', 0, ['Not run: the reply was stopped.']]);
            n = await send(h, 'command: echo 1');
            await asks(h);
            h.eq((await flip(h)).on, 'false');
            h.eq((await ended(h, n)).cards.map((/** @type {any} */ c) => c.how), ['Not run: you switched the commands off.']);
            const gone = await ended(h, await send(h, 'command: echo 1'));
            h.assert(/Unknown tool: command/.test(gone.text), gone.text);

            // The list, on this computer only.
            await h.input.click('#lolchat .chat-proj-more');
            await visible(h, '#lolchat .chat-proj-cmd-list-btn');
            await h.input.click('#lolchat .chat-proj-cmd-list-btn');
            const list = await h.waitFor(() => { const b = document.querySelector('#lolchat .chat-proj-cmd-box'); const l = [...b.querySelectorAll('li')].map((x) => x.textContent); return l.length ? { note: b.querySelector('p').textContent, l } : null; }, { timeout: 15000 });
            h.eq(list.l.length, 5, JSON.stringify(list.l));      // the No, the yes, the one left, the Stop, the switch: what the agent has no tool for is not asked
            h.assert(/commands\.jsonl/.test(list.note) && /switched the commands off/.test(list.l[0]) && /made\.txt/.test(list.l[4]) && /You said no\./.test(list.l[4]), JSON.stringify(list).slice(0, 600));
            await h.screenshot('k59-list');

            // LlmOnLan closed while one waited: the card is there without its buttons.
            h.eq((await flip(h)).on, 'true');
            n = await send(h, 'command: echo 1');
            await asks(h);
            const thread = await h.eval(() => window.LolChat.app.state.threadId);
            await h.eval(async () => { await window.LolChat.app.controller.saveStreaming(); return true; });
            await h.reload();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => /** @type {any} */ (window).lolHarness.restartStudio());   // the app's window does it by itself at a reload (index.ts)
            await h.eval(async (t) => { await window.LolChat.app.controller.selectThread(t); return true; }, thread);
            const closed = await ended(h, n);
            h.eq([closed.buttons, closed.cards.map((/** @type {any} */ c) => c.how)], [0, ['Not run: LlmOnLan closed before you answered.']], JSON.stringify(closed));
            h.eq(await h.eval(async () => (await window.lol.studio.commands()).commands[0].how), 'Not run: the reply was stopped.');
        },
    },
];
