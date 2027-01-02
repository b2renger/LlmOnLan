// @ts-check
// "Documents…" in the Project panel's ⋯ (docs/plans/EXPLORE_DOCUMENTS_PLAN.md step 1): one folder of the person's documents, which the agent of this
// project may look into. A box under the bar says what will happen before anything is read; main chooses, reads and keeps (src/main/documents.ts), and
// this page never learns where the folder is. Under it, "LOL Chat's notes and workspace" (step 4): a switch that main keeps, off at first. The Agent box of LOL Computer opens the same one (step 2, graph/parts/agent-folder.mjs), in the words of a graph.
import { t } from '../core/i18n.mjs';
import '../strings/documents.en.mjs';

const size = (/** @type {number} */ n) => (n < 1e6 ? t('documents.kb', { n: Math.max(1, Math.round(n / 1e3)) }) : t('documents.mb', { n: (n / 1e6).toFixed(n < 1e7 ? 1 : 0) }));
// Same-file literal keys (chat-lint rule 5).
/** @type {Record<string, string>} */ const WHY = { empty: 'documents.why_empty', big: 'documents.why_big', refused: 'documents.why_refused', slow: 'documents.why_slow', moved: 'documents.why_moved', disk: 'documents.why_disk', changing: 'documents.why_changing', pages: 'documents.why_pages' };
/** @type {Record<string, string>} */ const TROUBLE = { gone: 'documents.trouble_gone', huge: 'documents.trouble_huge', farm: 'documents.trouble_farm', key: 'documents.trouble_key', disk: 'documents.trouble_disk' };
/** What a project and a graph are not told in the same words. */
/** @type {Record<string, string>} */ const CHAT = { intro: 'documents.intro', kept: 'documents.kept', reading: 'documents.reading', looked: 'documents.looked', tipForget: 'documents.tipForget', forgotten: 'documents.forgotten', farm: 'documents.trouble_farm', key: 'documents.trouble_key' };
/** @type {Record<string, string>} */ const GRAPH = { intro: 'documents.graphIntro', kept: 'documents.graphKept', reading: 'documents.graphReading', looked: 'documents.graphLooked', tipForget: 'documents.graphTipForget', forgotten: 'documents.graphForgotten', farm: 'documents.graphFarm', key: 'documents.graphKey' };
/** @typedef {(key: string, vars?: any) => string} Words */
/** @type {Words} */ const inChat = (key, vars) => t(CHAT[key], vars);
/** @type {Words} */ const inGraph = (key, vars) => t(GRAPH[key], vars);

/** What a choice holds, in sentences. PURE. @param {any} c main's answer to `choose` @param {Words} [w] @returns {string[]} */
export function sheet(c, w = inChat) {
  const all = c.here + c.farm + c.others + c.links + c.over;
  return [t('documents.found', { name: c.name, count: all }), ...(c.farm ? [t('documents.farm', { count: c.farm, size: size(c.farmBytes) }), t('documents.model')] : []), ...(c.here ? [t('documents.here', { count: c.here })] : []),
    ...(c.others ? [t('documents.others', { count: c.others })] : []), ...(c.links ? [t('documents.links', { count: c.links })] : []), ...(c.over ? [t('documents.over', { count: c.over })] : []),
    w('kept'), ...(w === inGraph ? [t('documents.graphWho'), t('documents.graphOut')] : []), ...(c.farm && !c.reader ? [t('documents.noFarm')] : [])];
}
/** Where the reading is. PURE. @param {any} f main's folder @param {Words} [w] */
export function progress(f, w = inChat) {
  const n = f.files.filter((/** @type {any} */ x) => x.what === 'read').length; const all = f.files.length;
  if (f.reading) return w('reading', { n, all, file: f.now || '…' });
  const said = f.stopped && f.files.some((/** @type {any} */ x) => x.what === 'waits') ? t('documents.stopped', { n, all }) : t('documents.allRead', { n, all });
  return Object.hasOwn(TROUBLE, f.trouble) ? `${said} ${(Object.hasOwn(CHAT, f.trouble) ? w(f.trouble) : t(TROUBLE[f.trouble]))}` : said;
}
/** @param {any} x a file of it */
const became = (x) => (Object.hasOwn(WHY, x.why) ? t(WHY[x.why], { n: x.pages }) : x.what === 'read' ? t('documents.isRead') : t('documents.isWaiting'));

/** @param {string} tag @param {string} cls @param {string} [text] */
const plain = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text != null) e.textContent = text; return e; };
/** @param {string} label @param {string} cls @param {() => void} fn @param {string} [tip] */
const pressed = (label, cls, fn, tip) => { const b = /** @type {HTMLButtonElement} */ (plain('button', `chat-proj-btn ${cls}`, label)); b.type = 'button'; if (tip) b.title = tip; b.addEventListener('click', fn); return b; };

/** @param {{door: any, make?: (tag: string, cls: string, text?: string) => any, button?: (label: string, cls: string, fn: () => void, tip?: string) => HTMLButtonElement,
 *   graph?: {label: () => string, chat: () => boolean, given: (to: {folder?: string, chat?: boolean}) => void}}} o `graph`: this is a box of a graph, which holds the folder's name and the mark of LOL Chat: how to read them, and what to write in it */
export function createDocumentsBox({ door, make = plain, button = pressed, graph }) {
  const w = graph ? inGraph : inChat;
  const el = make('section', 'chat-proj-skills-box chat-proj-docs');
  el.hidden = true;
  el.setAttribute('aria-label', t('documents.title'));
  const status = make('p', 'chat-proj-note chat-proj-docs-status');
  status.setAttribute('role', 'status');
  let epoch = 0;
  const title = (/** @type {string} */ words) => make('p', 'chat-proj-export-title', words);
  const line = (/** @type {any[]} */ ...buttons) => { const row = make('div', 'chat-proj-sched-row'); row.append(...buttons); return row; };

  /** One of main's answers, unless another project is on the screen by then. @param {string} what @param {string} project @param {any[]} args @returns {Promise<any>} */
  const ask = async (what, project, ...args) => {
    const mine = epoch;
    const all = () => /** @type {HTMLButtonElement[]} */ (Array.from(el.querySelectorAll('button, input')));
    for (const b of all()) b.disabled = true;
    const r = await door.documents(what, project, ...args);
    if (mine !== epoch) return null;
    for (const b of all()) b.disabled = false;
    if (!r.ok) { status.textContent = r.message; return null; }
    return r;
  };
  /** @param {string} project */
  const choose = (project) => button(t('documents.choose'), 'chat-proj-docs-main chat-proj-docs-choose', () => void pick(project));
  /** @param {string} project */
  async function pick(project) {
    status.textContent = t('documents.choosing');
    const c = await ask('choose', project);
    if (!c) return;
    if (c.closed) { status.textContent = ''; return; }
    epoch += 1;   // the folder it replaces may still be read: it no longer paints this box
    const list = make('div', 'chat-proj-docs-sheet');
    list.append(...sheet(c, w).slice(1).map((words) => make('p', 'chat-proj-note', words)));
    status.textContent = '';
    el.replaceChildren(title(sheet(c)[0]), list, line(button(t('documents.read'), 'chat-proj-docs-main chat-proj-docs-read', async () => { if (!await ask('accept', project)) return; if (graph) graph.given({ folder: c.name }); void show(project); }), button(t('documents.cancel'), 'chat-proj-docs-cancel', () => void show(project))), status);
  }

  /** LOL Chat's notes and workspace: a switch of its own. @param {string} project @param {any} c main's word on it */
  const chatRows = (project, c) => {
    if (!c || !c.can) return [];
    const row = make('label', 'chat-proj-skill-row chat-proj-docs-chat');
    const box = make('input', 'chat-proj-docs-chat-on');
    box.type = 'checkbox';
    box.checked = !!c.on;
    box.addEventListener('change', async () => {
      const on = box.checked;
      const r = await ask('chat', project, on);
      if (!r) { box.checked = !on; return; }
      if (graph) graph.given({ chat: on });
      void show(project);
    });
    row.append(box, make('span', '', t('documents.chat')));
    const lost = !!graph && !c.on && !c.changed && graph.chat();   // the graph wants them, and this box was not given them here
    return [row, make('p', 'chat-proj-note', graph ? t('documents.chatGraph') : t('documents.chatSays')),
      ...(c.changed || lost ? [make('p', 'chat-proj-note chat-proj-docs-chat-why', c.changed ? t('documents.chatChanged') : t('documents.chatNotHere'))] : []),
      ...(graph && (c.changed || lost) ? [line(button(t('documents.chatWithout'), 'chat-proj-docs-chat-without', async () => { if (!await ask('chat', project, false)) return; graph.given({ chat: false }); void show(project); }))] : [])];
  };
  /** The project's folder as it is now; while it is read, again each second. @param {string} project @param {string} [said] */
  async function show(project, said = '') {
    const mine = ++epoch;
    const r = await door.documents('state', project);
    if (mine !== epoch) return;
    const f = r.ok ? r.folder : null;
    status.textContent = r.ok ? said : r.message;
    if (!f) {
      const name = graph ? graph.label() : '';   // the graph names a folder that this box does not have here
      el.replaceChildren(title(t('documents.title')), make('p', 'chat-proj-note', name ? t('documents.graphNotHere', { name }) : w('intro')),
        name ? line(choose(project), button(t('documents.graphWithout'), 'chat-proj-docs-without', () => { /** @type {any} */ (graph).given({ folder: '' }); void show(project); })) : choose(project), ...chatRows(project, r.ok && r.chat), status);
      return;
    }
    status.textContent = said || progress(f, w);
    const act = (/** @type {string} */ label, /** @type {string} */ cls, /** @type {string} */ what, /** @type {string} */ tip = '', after = '') => button(label, cls, async () => { if (!await ask(what, project)) return; if (graph && what === 'forget') graph.given({ folder: '' }); void show(project, after); }, tip || undefined);
    const left = f.files.some((/** @type {any} */ x) => x.what !== 'read');
    const files = make('details', 'chat-proj-export-files');
    const ul = make('ul', 'chat-proj-export-list');
    ul.append(...f.files.map((/** @type {any} */ x) => { const li = make('li', 'chat-proj-export-file'); li.append(make('span', 'chat-proj-skill-name', x.name), make('span', 'chat-proj-skill-kind', became(x))); return li; }));
    files.append(make('summary', '', t('documents.files')), ul,
      ...(f.over ? [make('p', 'chat-proj-note', t('documents.more', { count: f.over }))] : []),
      ...(f.others ? [make('p', 'chat-proj-note', t('documents.notKind', { count: f.others, list: f.some.join(', ') + (f.others > f.some.length ? '…' : '') }))] : []));
    el.replaceChildren(title(f.name), status, ...(f.reading ? [] : [files]), make('p', 'chat-proj-note', w('looked')), ...(graph ? [make('p', 'chat-proj-note', t('documents.graphWho'))] : []),
      line(...(f.reading ? [act(t('documents.stop'), 'chat-proj-docs-stop', 'stop')] : left ? [act(t('documents.rest'), 'chat-proj-docs-rest', 'again')] : []),
        button(t('documents.open'), 'chat-proj-docs-open', () => void ask('open', project)), button(t('documents.other'), 'chat-proj-docs-other', () => void pick(project)),
        act(t('documents.forget'), 'chat-proj-docs-forget', 'forget', w('tipForget'), w('forgotten'))), ...chatRows(project, r.chat));
    while (f.reading && mine === epoch) {
      await new Promise((ok) => setTimeout(ok, 1000));
      const now = mine === epoch ? await door.documents('state', project) : null;
      if (!now || mine !== epoch) return;
      if (!now.ok || !now.folder || !now.folder.reading) { void show(project); return; }
      status.textContent = progress(now.folder, w);
    }
  }
  const close = () => { epoch += 1; el.hidden = true; el.replaceChildren(); };
  return { el, close, toggle: (/** @type {string} */ project) => { if (!el.hidden) { close(); return; } el.hidden = false; void show(project); } };
}
