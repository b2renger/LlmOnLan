// @ts-check
// LOL_MOTION_PLAN step 7b (sculta, bundled 2026-12-30), in the real page with the REAL runner over the mock dsh, the
// client's own page check, and the page the `solid` skill teaches:
//   1. The agent writes that page: the Preview, asked for vendor/sculta/ and vendor/three/ the first time, copies both
//      into the project, and the object DRAWS (a 16 x 16 sample of its own canvas, in the frame it was rendered); the
//      page check finds nothing, so no note and no "Try to fix" under the reply.
//   2. The same page with a part that floats: the page draws too, and the reply says which piece is loose, with
//      "Try to fix the errors" beside it. That sentence is what a model needs to put it right.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/, /solid: the object is in 2 separate pieces/];

/** The skill's page on one line (the mock dsh writes what follows "write index.html: "): the program inside its
 *  backticks keeps its lines as \n escapes. `probe` runs once the object is on screen. */
const page = (/** @type {(t: string) => string} */ change = (t) => t) => {
    const md = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets', 'skills', 'solid', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
    const html = change((/```html\n(<!doctype html>[\s\S]*?)```/.exec(md) || ['', ''])[1])
        .replace(/`([^`]*)`/, (_m, code) => `\`${code.replace(/\n/g, '\\n')}\``)
        .replace('view(made);', 'const { renderer } = view(made); let best = 0;'
            + 'for (const ms of [200, 700, 1500]) setTimeout(() => requestAnimationFrame(() => { const g = renderer.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, px = new Uint8Array(4), seen = new Set();'
            + ' for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) { g.readPixels(Math.floor(w * (i + .5) / 16), Math.floor(h * (j + .5) / 16), 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); seen.add(px.join()); }'
            + ' best = Math.max(best, seen.size); if (ms === 1500) document.querySelector("[data-save=stl]").click(); if (ms === 1500) parent.postMessage({ lolSolid: { colours: best, size: made.size, problems: made.problems, buffer: [w, h] } }, "*"); }), ms);');
    return html.split('\n').map((l) => l.trim()).join(' ');
};

const send = (/** @type {any} */ h, /** @type {string} */ text) => h.eval((v) => {
    const input = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input'));
    const form = /** @type {HTMLFormElement} */ (document.getElementById('chat-form'));
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
    if (setter && setter.set) setter.set.call(input, v); else input.value = v;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    form.requestSubmit();
    return true;
}, text);

/** Send, wait for the reply, its page's message and its page check; the note under it. */
async function turn(/** @type {any} */ h, /** @type {number} */ n, /** @type {string} */ html) {
    await h.eval(() => { /** @type {any} */ (window).__lolSolid = []; return true; });
    await send(h, `write index.html: ${html}`);
    await h.waitFor((i) => { const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[i]; return r && r.getAttribute('data-status') === 'done' ? true : null; }, { timeout: 20000, args: [n] });
    const drew = await h.waitFor(() => { const a = /** @type {any} */ (window).__lolSolid; return a.length ? a[0] : null; }, { timeout: 30000 });
    await h.waitFor((i) => (/Checking the page/.test(document.querySelectorAll('#lolchat .chat-msg.assistant')[i]?.textContent || '') ? null : true), { timeout: 30000, args: [n] });
    return drew;
}
const noteOf = (/** @type {any} */ h, /** @type {number} */ n) => h.eval((i) => {
    const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[i];
    const note = r && r.querySelector('.chat-msg-note');
    const fix = /** @type {HTMLElement|null} */ (r && r.querySelector("[data-action='page-fix']"));
    return { note: note && !note.classList.contains('hidden') ? String(note.textContent) : '', fixShown: !!fix && getComputedStyle(fix).display !== 'none' };
}, n);

export default [
    {
        name: 'k50-a-solid-object-draws-in-the-preview-and-a-part-that-floats-is-said-under-the-reply',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh();
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => {
                addEventListener('message', (e) => { if (e.data && e.data.lolSolid) /** @type {any} */ (window).__lolSolid.push(e.data.lolSolid); });
                window.LolChat.app.work.open('project');
                return true;
            });
            await h.waitFor(() => (document.querySelector('#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in') ? true : null));
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'cup';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? s : null; }, { timeout: 15000 });

            // 1. The skill's page, as it teaches it.
            const cup = await turn(h, 0, page());
            h.eq(cup.problems, [], 'nothing wrong with the cup');
            h.eq(cup.size.map(Math.round), [107, 80, 90], 'its size in millimetres');
            h.assert(cup.colours >= 5, `it drew, not one flat colour (${cup.colours} colours in 256 samples of ${cup.buffer})`);
            await h.sleep(500);
            const quiet = await noteOf(h, 0);
            h.eq(quiet, { note: '', fixShown: false }, 'the page check found nothing: both vendor folders are the project\'s own');
            const shot = await h.screenshot('k50-a-cup');
            if (shot) h.note(`screenshot ${shot}`);

            // Its button gives the file for the printer: a binary STL, 84 bytes and 50 a triangle.
            let file = null;
            for (let i = 0; i < 40 && !file; i++) { file = h.downloads().find((/** @type {any} */ d) => d.name === 'cup.stl' && d.state === 'completed') || null; if (!file) await h.sleep(100); }
            h.assert(file && file.bytes > 5000 && (file.bytes - 84) % 50 === 0, `"Save STL" saved cup.stl: ${JSON.stringify(h.downloads())}`);

            // 2. The handle moved away from the cup.
            const loose = await turn(h, 1, page((t) => t.replace('[(36, 0, 20), (62, 0, 26), (62, 0, 62), (36, 0, 70)]', '[(56, 0, 20), (82, 0, 26), (82, 0, 62), (56, 0, 70)]')));
            h.assert(loose.problems.length === 1 && /something floats/.test(loose.problems[0]), `the page says it: ${loose.problems}`);
            const said = await h.waitFor((i) => {
                const note = document.querySelectorAll('#lolchat .chat-msg.assistant')[i]?.querySelector('.chat-msg-note');
                return note && !note.classList.contains('hidden') && note.textContent ? true : null;
            }, { timeout: 15000, args: [1] }).then(() => noteOf(h, 1));
            h.assert(/in 2 separate pieces instead of 1: something floats/.test(said.note), `under the reply: ${said.note}`);
            h.eq(said.fixShown, true, '"Try to fix the errors" is offered');
            const s2 = await h.screenshot('k50-a-handle-that-floats');
            if (s2) h.note(`screenshot ${s2}`);
        },
    },
];
