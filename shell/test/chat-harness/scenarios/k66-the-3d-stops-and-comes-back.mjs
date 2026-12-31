// @ts-check
// The computer's graphics program restarts, and Chromium refuses 3D to every film for some minutes (GitHub's Mac, 2026-12-31: the refusal lasted more than two
// minutes there, and the agent was asked to correct shots that had nothing wrong). In the real page with the real runner over the mock dsh: a film with a shot
// of lol-scene.mjs and one of lol-matter.mjs whose first shot makes the browser refuse, in Chromium's own words, until a moment. LOL Motion says it, the agent is
// asked for nothing, and the film comes back by itself, whole. That Chromium itself says those words was read in its source, not seen here.

const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/, /^Shot “/, /^Plan « /, /WebGL/];
const st = (/** @type {any} */ h) => h.eval(() => window.LolChat.debug.film.state());
const until = (/** @type {any} */ h, /** @type {(s: any) => any} */ ok, timeout = 40000) => h.waitFor((/** @type {string} */ src) => {
    const d = window.LolChat.debug.film; const s = d && d.state(); return s && (0, eval)(src)(s) ? s : null;
}, { timeout, args: [String(ok)] }).catch(async (/** @type {Error} */ e) => { const s = await st(h); throw new Error(`${e.message}\nwanted ${ok}\nis ${JSON.stringify({ says: s.says, busy: s.busy, checked: s.checked, rests: s.rests, states: s.states, faults: s.faults })}`); });
const say = (/** @type {any} */ h, /** @type {string} */ text) => h.eval((/** @type {string} */ x) => { const a = window.LolChat.app; void a.controller.send({ threadId: a.state.threadId, text: x }); return true; }, text);
const users = (/** @type {any} */ h) => h.eval(() => document.querySelectorAll('#lolchat .chat-msg.user').length);

export default [
    {
        name: 'k66-the-3d-of-the-computer-stops-the-film-waits-and-comes-back',
        needsMock: true,
        timeoutMs: 120000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh(); await h.view('motion');
            await h.waitFor(() => (document.querySelector('#lolchat .film-home:not([hidden]) .film-about') && window.LolChat.app.farm.get().present ? true : null));
            const film = { title: 'Une pause', lang: 'fr', width: 1280, height: 720, style: 'matiere', palette: 'studio', shots: [{ id: '01-a', name: 'La balle', seconds: 2, ask: 'Une balle.', maker: '3d' }, { id: '02-b', name: 'La graine', seconds: 2, ask: 'Une graine.' }] };
            await h.eval(() => { const e = /** @type {any} */ (document.querySelector('.film-about')); e.value = 'write film.json: {"title":"Une pause","lang":"fr","style":"matiere","shots":[]}'; e.dispatchEvent(new Event('input', { bubbles: true })); /** @type {any} */ (document.querySelector('.film-make')).click(); return true; });
            await until(h, (s) => s.projectId && !s.busy && s.film);
            // The first shot's file is where the refusal is played: every canvas gets the event and the null that Chromium gives.
            const refused = (/** @type {number} */ end) => `const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (n, o) { if (!/webgl/.test(n) || Date.now() > ${end}) return real.call(this, n, o); this.dispatchEvent(new WebGLContextEvent('webglcontextcreationerror', { statusMessage: 'Web page caused context loss and was blocked' })); return null; };`;
            const ball = "export default () => space((w) => { w.light('studio'); w.ground('ground'); const b = w.ball('ball', 1, { color: 'a' }); w.drop(b, 0.1, 1.2, 3); w.camera([b]); });";
            const seed = "import { spring } from '/lol-stage.mjs'; export default () => ({ ground: 'night', size: 'close', from: 'front', see: 'seed', words: [{ say: 'Le 7 mars', on: 'caption', at: 0.2 }], things: (t) => ({ seed: [{ kind: 'ball', at: [0, 0.5, 0], size: [0.4 + 0.2 * spring(t, 0.2, 1, 0.5), 0.5, 0.4], color: '#e0483a' }] }) });";
            const end = Date.now() + 9000;
            await say(h, `write film.json: ${JSON.stringify(film)}\nalso write shots/01-a/shot.mjs: import { space } from '/lol-scene.mjs'; ${refused(end)} ${ball}\nalso write shots/02-b/shot.mjs: ${seed}`);
            const stopped = await until(h, (s) => !s.busy && s.rests); const asked = await users(h);
            h.assert(/comes back by itself/.test(stopped.says), stopped.says); h.eq([stopped.checked, stopped.faults], [false, []], 'nothing of it is a fault of the film'); await h.screenshot('k66-rests');
            const back = await until(h, (s) => s.checked && !s.rests && !s.busy, 60000); h.assert(Date.now() > end, 'not before the browser gives 3D again');
            h.eq([back.states, back.faults, back.pictures.sort()], [[['01-a', 'made'], ['02-b', 'made']], [], ['01-a', '02-b']]); h.assert(!/comes back by itself/.test(back.says), back.says);
            await h.sleep(1000); h.eq(await users(h), asked, 'the agent was asked for nothing');
            const reply = await h.eval(() => /** @type {HTMLElement} */ (document.querySelector('#lolchat .chat-thread, #lolchat')).innerText); h.assert(!/Try to fix the errors/.test(reply), 'no button to correct what is not a fault'); h.assert(/this page was not checked/.test(reply), 'and the reply says why'); await h.screenshot('k66-back');
        },
    },
];
