// @ts-check
// "Documents…" in the Project panel's ⋯ (docs/plans/EXPLORE_DOCUMENTS_PLAN.md step 1): one folder of the person's documents, which the agent of this
// project may look into. A box under the bar says what will happen before anything is read; main chooses, reads and keeps (src/main/documents.ts), and
// this page never learns where the folder is.
import { t } from '../core/i18n.mjs';
import '../strings/documents.en.mjs';

const size = (/** @type {number} */ n) => (n < 1e6 ? t('documents.kb', { n: Math.max(1, Math.round(n / 1e3)) }) : t('documents.mb', { n: (n / 1e6).toFixed(n < 1e7 ? 1 : 0) }));
// Same-file literal keys (chat-lint rule 5).
const WHY = { empty: 'documents.why_empty', big: 'documents.why_big', refused: 'documents.why_refused', slow: 'documents.why_slow', moved: 'documents.why_moved', disk: 'documents.why_disk', changing: 'documents.why_changing', pages: 'documents.why_pages' };
const TROUBLE = { gone: 'documents.trouble_gone', huge: 'documents.trouble_huge', farm: 'documents.trouble_farm', key: 'documents.trouble_key', disk: 'documents.trouble_disk' };

/** What a choice holds, in sentences. PURE. @param {any} c main's answer to `choose` @returns {string[]} */
export function sheet(c) {
  const all = c.here + c.farm + c.others + c.links + c.over;
  return [t('documents.found', { name: c.name, count: all }), ...(c.farm ? [t('documents.farm', { count: c.farm, size: size(c.farmBytes) }), t('documents.model')] : []), ...(c.here ? [t('documents.here', { count: c.here })] : []),
    ...(c.others ? [t('documents.others', { count: c.others })] : []), ...(c.links ? [t('documents.links', { count: c.links })] : []), ...(c.over ? [t('documents.over', { count: c.over })] : []),
    t('documents.kept'), ...(c.farm && !c.reader ? [t('documents.noFarm')] : [])];
}
/** Where the reading is. PURE. @param {any} f main's folder */
export function progress(f) {
  const n = f.files.filter((/** @type {any} */ x) => x.what === 'read').length; const all = f.files.length;
  if (f.reading) return t('documents.reading', { n, all, file: f.now || '…' });
  const said = f.stopped && f.files.some((/** @type {any} */ x) => x.what === 'waits') ? t('documents.stopped', { n, all }) : t('documents.allRead', { n, all });
  const trouble = TROUBLE[/** @type {keyof typeof TROUBLE} */ (f.trouble)];
  return trouble ? `${said} ${t(trouble)}` : said;
}
/** @param {any} x a file of it */
const became = (x) => { const why = WHY[/** @type {keyof typeof WHY} */ (x.why)]; return why ? t(why, { n: x.pages }) : x.what === 'read' ? t('documents.isRead') : t('documents.isWaiting'); };

/** @param {{door: any, make: (tag: string, cls: string, text?: string) => any, button: (label: string, cls: string, fn: () => void, tip?: string) => HTMLButtonElement}} o */
export function createDocumentsBox({ door, make, button }) {
  const el = make('section', 'chat-proj-skills-box chat-proj-export chat-proj-docs');
  el.hidden = true;
  el.setAttribute('aria-label', t('documents.title'));
  const status = make('p', 'chat-proj-note chat-proj-docs-status');
  status.setAttribute('role', 'status');
  let epoch = 0;
  const title = (/** @type {string} */ words) => make('p', 'chat-proj-export-title', words);
  const line = (/** @type {any[]} */ ...buttons) => { const row = make('div', 'chat-proj-sched-row'); row.append(...buttons); return row; };

  /** One of main's answers, unless another project is on the screen by then. @param {string} what @param {string} project @returns {Promise<any>} */
  const ask = async (what, project) => {
    const mine = epoch;
    for (const b of el.querySelectorAll('button')) b.disabled = true;
    const r = await door.documents(what, project);
    if (mine !== epoch) return null;
    for (const b of el.querySelectorAll('button')) b.disabled = false;
    if (!r.ok) { status.textContent = r.message; return null; }
    return r;
  };
  /** @param {string} project */
  const choose = (project) => button(t('documents.choose'), 'chat-proj-export-write chat-proj-docs-choose', () => void pick(project));
  /** @param {string} project */
  async function pick(project) {
    status.textContent = t('documents.choosing');
    const c = await ask('choose', project);
    if (!c) return;
    if (c.closed) { status.textContent = ''; return; }
    epoch += 1;   // the folder it replaces may still be read: it no longer paints this box
    const list = make('div', 'chat-proj-docs-sheet');
    list.append(...sheet(c).slice(1).map((words) => make('p', 'chat-proj-note', words)));
    status.textContent = '';
    el.replaceChildren(title(sheet(c)[0]), list, line(button(t('documents.read'), 'chat-proj-export-write chat-proj-docs-read', async () => { if (await ask('accept', project)) void show(project); }), button(t('documents.cancel'), 'chat-proj-docs-cancel', () => void show(project))), status);
  }

  /** The project's folder as it is now; while it is read, again each second. @param {string} project @param {string} [said] */
  async function show(project, said = '') {
    const mine = ++epoch;
    const r = await door.documents('state', project);
    if (mine !== epoch) return;
    const f = r.ok ? r.folder : null;
    status.textContent = r.ok ? said : r.message;
    if (!f) { el.replaceChildren(title(t('documents.title')), make('p', 'chat-proj-note', t('documents.intro')), choose(project), status); return; }
    status.textContent = said || progress(f);
    const act = (/** @type {string} */ label, /** @type {string} */ cls, /** @type {string} */ what, /** @type {string} */ tip = '', after = '') => button(label, cls, async () => { if (await ask(what, project)) void show(project, after); }, tip || undefined);
    const left = f.files.some((/** @type {any} */ x) => x.what !== 'read');
    const files = make('details', 'chat-proj-export-files');
    const ul = make('ul', 'chat-proj-export-list');
    ul.append(...f.files.map((/** @type {any} */ x) => { const li = make('li', 'chat-proj-export-file'); li.append(make('span', 'chat-proj-skill-name', x.name), make('span', 'chat-proj-skill-kind', became(x))); return li; }));
    files.append(make('summary', '', t('documents.files')), ul,
      ...(f.over ? [make('p', 'chat-proj-note', t('documents.more', { count: f.over }))] : []),
      ...(f.others ? [make('p', 'chat-proj-note', t('documents.notKind', { count: f.others, list: f.some.join(', ') + (f.others > f.some.length ? '…' : '') }))] : []));
    el.replaceChildren(title(f.name), status, ...(f.reading ? [] : [files]), make('p', 'chat-proj-note', t('documents.looked')),
      line(...(f.reading ? [act(t('documents.stop'), 'chat-proj-docs-stop', 'stop')] : left ? [act(t('documents.rest'), 'chat-proj-docs-rest', 'again')] : []),
        button(t('documents.open'), 'chat-proj-docs-open', () => void ask('open', project)), button(t('documents.other'), 'chat-proj-docs-other', () => void pick(project)),
        act(t('documents.forget'), 'chat-proj-docs-forget', 'forget', t('documents.tipForget'), t('documents.forgotten'))));
    while (f.reading && mine === epoch) {
      await new Promise((ok) => setTimeout(ok, 1000));
      const now = mine === epoch ? await door.documents('state', project) : null;
      if (!now || mine !== epoch) return;
      if (!now.ok || !now.folder || !now.folder.reading) { void show(project); return; }
      status.textContent = progress(now.folder);
    }
  }
  const close = () => { epoch += 1; el.hidden = true; el.replaceChildren(); };
  return { el, close, toggle: (/** @type {string} */ project) => { if (!el.hidden) { close(); return; } el.hidden = false; void show(project); } };
}
