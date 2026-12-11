// @ts-check
// LOLVIBE_SKILLS_PLAN (the owner's yes of 2026-12-10 to a `slides` skill), in the real page with the REAL runner over the
// mock dsh and the client's own page check: the skill's own deck, read from its SKILL.md and written as the agent would,
// runs in the Preview and the page check finds nothing (no error, nothing from the internet); the deck shows one slide
// and its counter. What the skill teaches must run as is.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];

/** The `slides` skill's deck (its ```html block), on one line, plus a line that tells the client window what it shows. */
const DECK = (() => {
    const md = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets', 'skills', 'slides', 'SKILL.md'), 'utf8');
    const m = md.match(/```html\n(<!doctype html>[\s\S]*?)```/);
    return m ? m[1].split('\n').map((l) => l.trim()).join(' ') : '';
})();
const REPORT = '<script>setTimeout(() => parent.postMessage({ lolDeck: { shown: document.querySelectorAll(".deck > section.on").length, total: document.querySelectorAll(".deck > section").length, count: document.querySelector(".count").textContent } }, "*"), 300)</script>';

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
        name: 'k42-the-slides-skills-own-deck-runs-in-the-preview-one-slide-at-a-time-and-the-page-check-finds-nothing',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            h.assert(DECK.includes('class="deck"') && DECK.includes('@media print') && DECK.includes("addEventListener('keydown'"), 'the skill\'s deck was found in its SKILL.md');
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => {
                /** @type {any} */ (window).__lolDeck = [];
                addEventListener('message', (e) => { if (e.data && e.data.lolDeck) /** @type {any} */ (window).__lolDeck.push(e.data.lolDeck); });
                window.LolChat.app.work.open('project');
                return true;
            });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'deck';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? s : null; }, { timeout: 15000 });
            await send(h, `write index.html: ${DECK.replace('</body>', `${REPORT}</body>`)}`);
            await h.waitFor(() => { const r = document.querySelector('#lolchat .chat-msg.assistant'); return r && r.getAttribute('data-status') === 'done' ? true : null; }, { timeout: 20000 });
            const deck = await h.waitFor(() => { const a = /** @type {any} */ (window).__lolDeck; return a.length ? a[0] : null; }, { timeout: 20000 });
            h.eq(deck.shown, 1, 'one slide at a time');
            h.assert(deck.total >= 3, `the template's slides (${deck.total})`);
            h.eq(deck.count, `1 / ${deck.total}`, 'the counter');
            await h.waitFor(() => (/Checking the page/.test(document.querySelector('#lolchat .chat-msg.assistant')?.textContent || '') ? true : null), { timeout: 10000 });
            await h.waitFor(() => (/Checking the page/.test(document.querySelector('#lolchat .chat-msg.assistant')?.textContent || '') ? null : true), { timeout: 30000 });
            await h.sleep(500);
            const note = await h.eval(() => {
                const r = document.querySelector('#lolchat .chat-msg.assistant');
                const n = r && r.querySelector('.chat-msg-note');
                return n && !n.classList.contains('hidden') ? n.textContent : '';
            });
            h.eq(note, '', 'the page check finds no error and nothing from the internet');
            const shot = await h.screenshot('k42-slides-deck');
            if (shot) h.note(`screenshot ${shot}`);
        },
    },
];
