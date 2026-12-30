// @ts-check
// SKILL_SWITCH_PLAN (approved by the owner 2026-12-09 11:09): the Project panel's Skills… lists the coding agent's
// skills with a switch each. Off moves the skill's folder to DATA_DIR/skills.off (the real studio.ts over the mock dsh);
// an agent start, which seeds the bundled skills, does not bring it back; on again restores it.
const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];

/** Send in the CURRENT thread (h.submit starts a new one, which would unbind the project). */
const send = (/** @type {any} */ h, /** @type {string} */ text) => h.eval((v) => {
    const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input'));
    const form = /** @type {HTMLFormElement} */ (document.getElementById('chat-form'));
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
    if (setter && setter.set) setter.set.call(input, v); else input.value = v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    form.requestSubmit();
    return true;
}, text);

export default [
    {
        name: 'k37-a-skill-switched-off-in-the-project-panel-stays-off-across-an-agent-start-and-comes-back-on',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => { window.LolChat.app.work.open('project'); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'skills';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId ? s : null; }, { timeout: 15000 });

            // Skills…: the eight that come with LlmOnLan, on, each with its description.
            await h.eval(() => { /** @type {HTMLButtonElement} */ (document.querySelector('#lolchat .chat-proj-skills-btn')).click(); return true; });
            const rows = await h.waitFor(() => {
                const r = Array.from(document.querySelectorAll('#lolchat .chat-proj-skill')).map((li) => ({
                    name: (li.querySelector('.chat-proj-skill-name') || {}).textContent,
                    on: /** @type {HTMLInputElement} */ (li.querySelector('input')).checked,
                    kind: (li.querySelector('.chat-proj-skill-kind') || {}).textContent,
                    desc: (li.querySelector('.chat-proj-skill-desc') || {}).textContent || '',
                }));
                return r.length >= 9 ? r : null;
            }, { timeout: 10000 });
            for (const n of ['agent-page', 'computer-box', 'computer-page', 'devices', 'graphify', 'motion', 'ponytail', 'shader-art', 'slides', 'solid', 'threejs']) {
                const r = rows.find((x) => x.name === n);
                h.assert(r && r.on && r.kind === 'comes with LlmOnLan' && r.desc.length > 10, `${n}: ${JSON.stringify(r)}`);
            }
            await h.screenshot('k37-skills');

            // shader-art off: the note says so, and main lists it off.
            const flip = (/** @type {string} */ n) => h.eval((name) => { const b = /** @type {HTMLInputElement} */ (document.querySelector(`#lolchat .chat-proj-skill-on[data-skill="${name}"]`)); b.click(); return true; }, n);
            await flip('shader-art');
            await h.waitFor(() => (/shader-art is off/.test((document.querySelector('#lolchat .chat-proj-skills-note') || {}).textContent || '') ? true : null), { timeout: 10000 });
            const off = await h.eval(async () => (await /** @type {any} */ (window).lol.studio.skills()).skills.find((/** @type {any} */ s) => s.name === 'shader-art'));
            h.eq(off.on, false, 'main lists it off');

            // A message: the agent starts, which seeds the bundled skills; shader-art stays off.
            await send(h, 'write index.html: <h1>skills</h1>');
            await h.waitFor(() => { const r = document.querySelector('#lolchat .chat-msg.assistant'); return r && r.getAttribute('data-status') === 'done' ? true : null; }, { timeout: 20000 });
            const after = await h.eval(async () => (await /** @type {any} */ (window).lol.studio.skills()).skills.find((/** @type {any} */ s) => s.name === 'shader-art'));
            h.eq(after.on, false, 'an agent start did not bring it back');

            // On again.
            await h.eval(() => { /** @type {HTMLButtonElement} */ (document.querySelector('#lolchat .chat-proj-skills-btn')).click(); /** @type {HTMLButtonElement} */ (document.querySelector('#lolchat .chat-proj-skills-btn')).click(); return true; });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-skill-on[data-skill="shader-art"]') ? true : null), { timeout: 10000 });
            await flip('shader-art');
            await h.waitFor(() => (/shader-art is on/.test((document.querySelector('#lolchat .chat-proj-skills-note') || {}).textContent || '') ? true : null), { timeout: 10000 });
            const on = await h.eval(async () => (await /** @type {any} */ (window).lol.studio.skills()).skills.find((/** @type {any} */ s) => s.name === 'shader-art'));
            h.eq(on.on, true, 'back on');
        },
    },
];
