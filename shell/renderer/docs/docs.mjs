// @ts-check
// The Docs tab, and the same page in its own window (window.html): the tutorials of tutorials.mjs, drawn. It needs no farm, no
// Open WebUI and no network. The last tutorial read is kept in localStorage, which the two windows share: so one goes on where
// the other stopped, with nothing said between them.
import { GROUPS, AIMS, TUTORIALS as ALL } from './tutorials.mjs';
import { offered } from '../chat/projects/offered.mjs';

export const TABS = Object.freeze({ owui: 'LOL Chat', motion: 'LOL Motion', chat: 'LOL Vibe', computer: 'LOL Computer' });
const KEY = 'lol:docs';
const last = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
const keep = (/** @type {string} */ id) => { try { localStorage.setItem(KEY, id); } catch { /* it opens on the first page */ } };

/** What a search looks in: every word of the tutorial, accents aside. @param {string} s */
export const plain = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[*_`’']/g, ' ').replace(/\s+/g, ' ');
/** Those of what people have: a feature that waits has its tutorial written, and not shown. */ export const TUTORIALS = ALL.filter((t) => !t.needs || offered[t.needs]);
const WORDS = new Map(TUTORIALS.map((t) => [t.id, plain([t.n, t.title, t.what, ...t.steps.map((s) => (Array.isArray(s) ? `${s[0]} ${s[1].fr} ${s[1].en}` : s)), ...(t.fail || []).flat(), t.leaves || ''].join(' '))]));
/** The tutorials that have every word asked for; those whose title has them come first. @param {string} q */
export function find(q) {
  const words = plain(q).trim().split(' ').filter(Boolean); if (!words.length) return [...TUTORIALS];
  const inTitle = (/** @type {any} */ t) => words.every((w) => plain(`${t.n} ${t.title}`).includes(w));
  return TUTORIALS.filter((t) => words.every((w) => (WORDS.get(t.id) || '').includes(w))).sort((a, b) => Number(inTitle(b)) - Number(inTitle(a)));
}

/** @param {string} tag @param {string} [cls] @param {string} [text] @returns {any} */
export const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
/** **ours**, __theirs__ and `typed` in a sentence. @param {string} text @param {string} [tag] @param {string} [cls] */
export const rich = (text, tag = 'p', cls = '') => {
  const p = make(tag, cls);
  for (const part of text.split(/(\*\*.+?\*\*|__.+?__|`.+?`)/)) {
    const m = /^(\*\*|__|`)(.+?)\1$/.exec(part);
    if (m) p.append(make(m[1] === '`' ? 'code' : 'b', m[1] === '`' ? '' : 'docs-key', m[2])); else if (part) p.append(part);
  }
  return p;
};

/** @param {HTMLElement} host @param {{ where: 'tab' | 'window', go: (view: string) => void, show?: (at: string) => void, rings?: Record<string, unknown>, ask?: (q: string) => Promise<{ at?: { id: string, step: number } | null, error?: string }>, detach?: () => void, back?: () => void, pin?: (on: boolean) => void }} o */
export function mountDocs(host, o) {
  /** @param {string} text @param {string} cls @param {() => void} fn */
  const button = (text, cls, fn) => { const b = make('button', cls, text); b.type = 'button'; b.addEventListener('click', fn); return b; };

  const root = make('div', `docs docs-${o.where}`);
  const bar = make('div', 'docs-bar');
  const home = button('All tutorials', 'docs-btn docs-home', () => open(''));
  const search = make('input', 'docs-search'); search.type = 'search'; search.placeholder = 'Search the tutorials'; search.setAttribute('aria-label', 'Search the tutorials');
  bar.append(home, search);
  // A question: the button sends it, with the tutorials' text, to the farm's model (ask.mjs); the field alone searches here and sends nothing.
  const said = make('p', 'docs-said'); said.setAttribute('role', 'status'); const tell = (/** @type {string} */ text) => { said.textContent = text; };
  if (o.ask) {
    const put = o.ask; search.placeholder = 'Search, or ask a question'; search.maxLength = 400;
    const b = button('Ask', 'docs-btn docs-ask', () => {
      const q = search.value.trim(); if (!q) { search.focus(); return; }
      b.disabled = true; tell('The farm’s model looks for the right tutorial…');
      void put(q).catch((e) => ({ error: String((e && e.message) || e), at: null })).then(({ at, error }) => {
        b.disabled = false; if (search.value.trim() !== q) { tell(''); return; }   // another question is being written: this answer is late
        if (error || !at) { tell(error || `No tutorial answers “${q}”.`); return; }
        search.value = ''; root.classList.remove('is-searching'); open(at.id, at.step, `“${q}”: ${at.step ? `step ${at.step} of this tutorial` : 'this tutorial'}. The farm’s model chose it, and it can be wrong.`);
      });
    });
    b.title = 'Your question and the text of these tutorials go to the farm’s model, which finds the right one. Nothing is kept.'; bar.append(b);
  }
  if (o.detach) { const b = button('Open in a window', 'docs-btn', o.detach); b.title = 'The tutorials beside the app: a small window that stays in front'; bar.append(b); }
  if (o.pin) {
    const label = make('label', 'docs-pin'); const box = make('input'); box.type = 'checkbox'; box.checked = true; box.addEventListener('change', () => o.pin && o.pin(box.checked));
    label.append(box, 'Stay in front'); bar.append(label);
  }
  if (o.back) bar.append(button('Back in the tab', 'docs-btn', o.back));
  const list = make('nav', 'docs-list'); list.setAttribute('aria-label', 'Tutorials');
  const page = make('article', 'docs-page'); page.tabIndex = -1;
  const body = make('div', 'docs-body'); body.append(list, page);
  root.append(bar, said, body); host.replaceChildren(root);

  let now = '';
  function paintList() {
    const q = search.value; const hits = find(q);
    const line = (/** @type {any} */ t) => { const b = button('', 'docs-line', () => open(t.id)); b.append(make('span', 'docs-n', String(t.n)), make('span', '', t.title)); if (t.id === now) b.setAttribute('aria-current', 'page'); return b; };
    if (q.trim()) { list.replaceChildren(make('h2', '', hits.length ? `${hits.length} found` : 'Nothing found'), ...hits.map(line)); return; }
    list.replaceChildren(...GROUPS.flatMap((g) => [make('h2', '', g.name), ...TUTORIALS.filter((t) => t.group === g.id).map(line)]));
  }

  function first() {
    const cards = make('div', 'docs-aims');
    for (const a of AIMS) {
      const c = make('section', 'docs-aim'); c.append(make('h2', '', a.want));
      for (const id of a.ids) { const t = TUTORIALS.find((x) => x.id === id); if (t) c.append(button(t.title, 'docs-link', () => open(t.id))); }
      cards.append(c);
    }
    page.replaceChildren(make('h1', '', 'What do you want to do?'), rich(`${TUTORIALS.length} short tutorials, one a feature. Each has the words to type, in French and in English.`, 'p', 'docs-what'), cards);
  }

  /** @param {{fr: string, en: string}} say */
  const words = (say) => {
    const box = make('div', 'docs-say');
    for (const [lang, text] of Object.entries(say)) {
      const row = make('div', 'docs-say-row'); const p = make('p', '', text); p.lang = lang;
      const copy = button('Copy', 'docs-btn docs-copy', () => { void navigator.clipboard.writeText(text).then(() => { copy.textContent = 'Copied'; }, () => { getSelection()?.selectAllChildren(p); copy.textContent = 'Press Ctrl+C'; }).then(() => { setTimeout(() => { copy.textContent = 'Copy'; }, 1500); }); });
      copy.setAttribute('aria-label', `Copy: ${text}`);
      row.append(make('span', 'docs-lang', lang.toUpperCase()), p, copy); box.append(row);
    }
    return box;
  };

  /** @param {any} t */
  function one(t) {
    const head = make('header'); const g = GROUPS.find((x) => x.id === t.group);
    head.append(make('p', 'docs-where', `Tutorial ${t.n} · ${g ? g.name : ''}`), make('h1', '', t.title), rich(t.what, 'p', 'docs-what'));
    const kids = [head];
    const fig = make('button', 'docs-fig'); fig.type = 'button'; fig.title = 'Larger'; const img = make('img'); img.alt = `${t.title}, in LlmOnLan`; img.src = new URL(`./img/${t.id}.webp`, import.meta.url).href;
    img.addEventListener('error', () => fig.remove()); fig.append(img); fig.addEventListener('click', () => { fig.classList.toggle('is-large'); }); kids.push(fig);
    const ol = make('ol', 'docs-steps');
    t.steps.forEach((/** @type {any} */ s, /** @type {number} */ i) => {
      const li = make('li'); li.append(rich(Array.isArray(s) ? s[0] : s)); const at = `${t.id}.${i + 1}`; const { show, rings } = o;
      if (show && rings && (rings[at] || (o.where === 'tab' && at in rings))) { const b = button('Show me', 'docs-btn docs-show-me', () => show(at)); b.setAttribute('aria-label', `Show me step ${i + 1}`); li.append(b); }
      if (Array.isArray(s)) li.append(words(s[1])); ol.append(li);
    });
    kids.push(ol);
    if (t.tab) kids.push(button(`Open ${/** @type {any} */ (TABS)[t.tab]}`, 'docs-btn docs-go', () => o.go(t.tab)));
    if (t.fail) { const dl = make('dl', 'docs-fail'); for (const [see, act] of t.fail) dl.append(rich(see, 'dt'), rich(act, 'dd')); kids.push(make('h2', '', 'If it does not work'), dl); }
    if (t.leaves) kids.push(make('h2', '', 'What leaves this computer'), rich(t.leaves));
    const i = TUTORIALS.indexOf(t); const foot = make('div', 'docs-foot');
    if (i > 0) foot.append(button(`‹ ${TUTORIALS[i - 1].title}`, 'docs-link', () => open(TUTORIALS[i - 1].id)));
    if (i < TUTORIALS.length - 1) { const n = button(`${TUTORIALS[i + 1].title} ›`, 'docs-link docs-next', () => open(TUTORIALS[i + 1].id)); foot.append(n); }
    kids.push(foot); page.replaceChildren(...kids);
  }

  function open(/** @type {string} */ id, step = 0, says = '') {
    const t = TUTORIALS.find((x) => x.id === id); now = t ? t.id : ''; keep(now); tell(says);
    root.classList.toggle('is-first', !t);
    if (t) one(t); else first();
    page.scrollTop = 0; paintList();
    const li = step ? page.querySelector(`.docs-steps > li:nth-child(${step})`) : null; if (li) {
      // Again once the tutorial's picture is there: before, the page is too short to scroll, and the picture then pushes the step out of sight.
      const look = () => li.scrollIntoView({ block: 'center' }); const img = page.querySelector('.docs-fig img');
      li.setAttribute('aria-current', 'step'); look(); if (img) img.addEventListener('load', look, { once: true });
    }
    const at = list.querySelector('[aria-current]'); if (at) at.scrollIntoView({ block: 'nearest' });
  }
  search.addEventListener('input', () => { tell(''); root.classList.toggle('is-searching', !!search.value.trim()); paintList(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const big = page.querySelector('.is-large'); if (big) big.classList.remove('is-large'); } });
  open(last());
  return { open, current: () => now, refresh: () => open(last()) };
}
