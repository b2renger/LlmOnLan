// @ts-check
// The Docs in their own window. Its three buttons ask main (docsWindow.ts): show a tab of the app, stay in front, go back in the tab.
import { mountDocs } from './docs.mjs';

const lol = /** @type {any} */ (window).lol;
const light = matchMedia('(prefers-color-scheme: light)');
const paint = async () => { const { theme } = await lol.getSettings(); const now = theme === 'system' ? (light.matches ? 'light' : 'dark') : theme; document.documentElement.classList.toggle('light', now === 'light'); document.documentElement.classList.toggle('dark', now !== 'light'); };
const ask = (/** @type {any} */ what) => { void lol.docsWindow(what); };
mountDocs(/** @type {HTMLElement} */ (document.getElementById('docs')), { where: 'window', go: (view) => ask({ do: 'go', view }), pin: (on) => ask({ do: 'pin', on }), back: () => ask({ do: 'back' }) });
void paint(); addEventListener('focus', () => { void paint(); }); light.addEventListener('change', () => { void paint(); });
