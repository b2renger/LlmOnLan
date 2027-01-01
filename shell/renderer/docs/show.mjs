// @ts-check
// Show me (COMPUTER_USE_PLAN §1, step 1): the button beside a tutorial's step. The app goes to the right place and puts a ring with the
// step's number around the real button, the ring of the tutorial's picture. It only shows: the person presses. It sends nothing.
// From the Docs tab, which the app leaves, the step's sentence comes along on a small card; the Docs window stays beside the app, so there
// the card comes only to say what is missing. Nothing is put in Open WebUI's page: its steps have the tutorial's picture.
import { TUTORIALS, make, rich } from './docs.mjs';

const NEW = 'Press **New** first, at the top left.';
const CHATS = 'Open the list of chats first: the button at the top left.';
/** 'tutorial.step' → what it presses, in our own window; with a second word, what to do first when it is not on the screen. */
export const RINGS = Object.freeze(/** @type {Record<string, string | [string, string]>} */ ({
  'connect.1': '#status', 'connect.2': '#status',
  'tabs.1': '#view-owui', 'tabs.2': '#view-motion', 'tabs.3': '#view-chat', 'tabs.4': '#view-computer', 'tabs.5': '#view-docs',
  'settings.1': '#settings-btn', 'settings.2': '#change-folder', 'settings.3': '#check-app-update', 'settings.4': '#theme-toggle',
  'apps.1': '#pref-apps', 'apps.4': '#pref-apps-folder',
  'blender.1': '.pref-app:has(#pref-blender) summary', 'blender.2': '.pref-row:has(#pref-blender)', 'film-blender.1': '.pref-row:has(#pref-blender)',
  'twinmotion.2': '.pref-row:has(#pref-twinmotion)',
  'home.1': '#pref-home-url', 'home.4': '#pref-home-arm',
  'chat-computer.3': '#view-computer', 'suggest.3': '#view-seg',
  'page.1': '.chat-header-work',
  'chats.1': ['.chat-search-input', CHATS], 'chats.3': ['.chat-new-menu', CHATS], 'chats.4': ['.chat-header-system', 'Open a chat first, or write a first message: it is above the chat.'],
  'tour.1': '.comp-learn', 'template.1': '.comp-learn',
  'graph.1': '.comp-side-row [data-act="new"]', 'share-graph.2': '.comp-side-row [data-act="import"]',
  'list.1': ['.graph-add', NEW], 'where.1': ['.graph-add', NEW], 'watch.1': ['.graph-add', NEW],
}));

/** The part of it a person sees, [x, y, width, height]: cut by each box it scrolls in, and by the window. @param {Element} el */
function seen(el) {
  let { left: x0, top: y0, right: x1, bottom: y1 } = el.getBoundingClientRect();
  const cut = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ c, /** @type {number} */ d) => { x0 = Math.max(x0, a); y0 = Math.max(y0, b); x1 = Math.min(x1, c); y1 = Math.min(y1, d); };
  for (let p = el.parentElement; p; p = p.parentElement) if (getComputedStyle(p).overflow !== 'visible') { const r = p.getBoundingClientRect(); cut(r.left, r.top, r.right, r.bottom); }
  cut(0, 0, innerWidth, innerHeight);
  return x1 - x0 > 4 && y1 - y0 > 4 ? [x0, y0, x1 - x0, y1 - y0] : null;
}

let stop = () => {};
/** @param {string} at @param {{ from: 'tab' | 'window', show: (view: string) => void, prefs: (page: string) => void, ring: (rect: number[]) => void }} o `prefs('')` closes Preferences */
export function showMe(at, o) {
  stop();
  const [id, n] = at.split('.'); const t = TUTORIALS.find((x) => x.id === id); const step = t && t.steps[Number(n) - 1]; if (!step) return false;
  const [want, first] = /** @type {string[]} */ ([]).concat(RINGS[at] || []);
  // Where it is: a page of Preferences, the bar at the top (always there), or else the tutorial's tab.
  const sec = want ? /** @type {HTMLElement | null} */ (document.querySelector(want)?.closest('.pref-sec') || null) : null;
  o.prefs((sec && sec.dataset.page) || ''); if (!sec && t.tab && !(want || '').startsWith('#')) o.show(t.tab);

  const layer = make('div', 'docs-show'); layer.popover = 'manual';
  const ring = make('div', 'docs-ring'); ring.hidden = true; ring.append(make('span', '', n));
  const card = make('div', 'docs-card'); card.setAttribute('role', 'group'); card.setAttribute('aria-label', `Tutorial: ${t.title}`); card.hidden = o.from === 'window';
  const missing = rich(first || 'It is not on the screen now.', 'p', 'docs-card-first'); missing.hidden = true;
  const button = (/** @type {string} */ text, /** @type {() => void} */ fn) => { const b = make('button', 'docs-btn', text); b.type = 'button'; b.addEventListener('click', fn); return b; };
  const said = make('div'); said.setAttribute('aria-live', 'polite'); said.append(rich(Array.isArray(step) ? step[0] : step), missing);
  const foot = make('div', 'docs-card-foot');
  if (o.from === 'tab') foot.append(button('Back to the tutorial', () => { stop(); o.prefs(''); o.show('docs'); }));
  if (o.from === 'tab' && t.steps[Number(n)]) foot.append(button('Next', () => showMe(`${id}.${Number(n) + 1}`, o)));
  const close = button('×', () => stop()); close.classList.add('docs-card-x'); close.setAttribute('aria-label', 'Close');
  card.append(make('p', 'docs-where', `${t.title} · ${n} of ${t.steps.length}`), close, said);
  if (!want && t.tab === 'owui') { const img = make('img'); img.alt = ''; img.src = new URL(`./img/${id}.webp`, import.meta.url).href; img.addEventListener('error', () => img.remove()); card.append(img); }
  card.append(foot); layer.append(ring, card); document.body.append(layer); layer.showPopover();

  let on = true; let pressed = !want; let was = ''; let el = /** @type {Element | undefined} */ (undefined); let found = false; let since = performance.now(); let timer = 0;
  const place = (/** @type {number[] | null} */ r) => {
    ring.hidden = !r; if (r) ring.style.cssText = `left:${r[0] - 4}px;top:${r[1] - 4}px;width:${r[2] + 8}px;height:${r[3] + 8}px`;
    ring.classList.toggle('is-left', !!r && r[0] <= 24); ring.classList.toggle('is-top', !!r && r[1] <= 24);
    const w = card.offsetWidth; const h = card.offsetHeight; const X = innerWidth - w - 16; const Y = innerHeight - h - 16;
    const over = (/** @type {number[]} */ [a, b]) => (r ? Math.max(0, Math.min(a + w, r[0] + r[2] + 20) - Math.max(a, r[0] - 20)) * Math.max(0, Math.min(b + h, r[1] + r[3] + 20) - Math.max(b, r[1] - 20)) : 0);
    const [x, y] = [[X, Y], [16, Y], [X, 16], [16, 16]].sort((a, b) => over(a) - over(b))[0];   // the corner that hides the ring least, the first of them
    card.style.left = `${x}px`; card.style.top = `${y}px`;
  };
  const frame = () => {
    if (!on) return;
    if (!pressed && !(el && el.checkVisibility())) {
      el = [...document.querySelectorAll(want)].find((e) => e.checkVisibility() && e.getBoundingClientRect().width > 4);
      if (el) { const r = el.getBoundingClientRect(); const s = seen(el); if (!s || s[2] * s[3] < r.width * r.height - 4) el.scrollIntoView({ block: r.height > innerHeight / 2 ? 'start' : 'center' }); }
    }
    const r = !pressed && el ? seen(el) : null; const now = performance.now(); if (el) since = now;
    if (found && !el && o.from === 'window' && now - since > 1000) { stop(); return; }   // it went away with its page
    missing.hidden = pressed || found || !!el || now - since < 4000; if (o.from === 'window') card.hidden = missing.hidden;
    const key = `${r} ${innerWidth} ${innerHeight} ${card.offsetHeight}`; if (key !== was) { was = key; place(r); }
    if (r && !found) { found = true; o.ring(r.map(Math.round)); }
    timer = r ? requestAnimationFrame(frame) : window.setTimeout(frame, 200);
  };
  const press = (/** @type {Event} */ e) => { if (el && el.contains(/** @type {Node} */ (e.target))) { pressed = true; el = undefined; if (o.from === 'window') stop(); } };
  // Escape takes the ring away and does nothing else: in LOL Vibe it would also stop the reply being written.
  const key = (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); stop(); } };
  document.addEventListener('click', press, true); window.addEventListener('keydown', key, true);
  stop = () => { on = false; cancelAnimationFrame(timer); clearTimeout(timer); layer.remove(); document.removeEventListener('click', press, true); window.removeEventListener('keydown', key, true); stop = () => {}; };
  frame();
  return true;
}
