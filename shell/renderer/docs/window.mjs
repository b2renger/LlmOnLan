// @ts-check
// The Docs in their own window. Its buttons ask main (docsWindow.ts): show a tab of the app, show where a step is, stay in front, go back in the tab.
import { mountDocs } from './docs.mjs';
import { RINGS } from './show.mjs';

const lol = /** @type {any} */ (window).lol;
const light = matchMedia('(prefers-color-scheme: light)');
const paint = async () => { const { theme } = await lol.getSettings(); const now = theme === 'system' ? (light.matches ? 'light' : 'dark') : theme; document.documentElement.classList.toggle('light', now === 'light'); document.documentElement.classList.toggle('dark', now !== 'light'); };
const ask = (/** @type {any} */ what) => { void lol.docsWindow(what); };
// A question goes through the main window, which knows the farm; its answer comes back with the same number.
let n = 0; const waits = new Map(); lol.onDocsWindow((/** @type {any} */ ev) => { const ok = ev.type === 'answer' && waits.get(ev.n); if (ok) { waits.delete(ev.n); ok(ev.answer); } });
const question = async (/** @type {string} */ q) => { n += 1; const mine = n; const answer = new Promise((ok) => waits.set(mine, ok)); return await lol.docsWindow({ do: 'ask', q, n: mine }) ? answer : { error: 'LlmOnLan did not take the question.' }; };
mountDocs(/** @type {HTMLElement} */ (document.getElementById('docs')), { where: 'window', go: (view) => ask({ do: 'go', view }), show: (at) => ask({ do: 'show', at }), rings: RINGS, ask: question, pin: (on) => ask({ do: 'pin', on }), back: () => ask({ do: 'back' }) });
void paint(); addEventListener('focus', () => { void paint(); }); light.addEventListener('change', () => { void paint(); });
