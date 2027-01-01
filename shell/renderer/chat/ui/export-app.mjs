// @ts-check
// "Export as an app…" in the Project panel's ⋯ (docs/plans/EXPORT_PROJECT_PLAN.md step 1): a box under the bar that says,
// before anything is written, what will not work outside and which files go; then main asks where (src/main/exportApp.ts).
// What goes of a graph is graph/outside.mjs's answer; the graphs are those the page names, and those a person let it run.
import { t } from '../core/i18n.mjs';
import { KV_KEYS } from '../core/types.mjs';
import { boxName, byName, namedTools, PAGES_KEY, toolOf } from '../graph/publish.mjs';
import { filled, leaving, lost } from '../graph/outside.mjs';
import { specMap } from '../graph/parts/index.mjs';
import '../strings/export.en.mjs';

/** Small enough for a laptop, and it reads pictures (ollama.com/library/gemma4, read 2027-01-01: "6.6GB - 9.5GB … Text, Image"). */
const SMALL = 'gemma4:e4b';
const OLLAMA = 'http://127.0.0.1:11434/v1';
const size = (/** @type {number} */ n) => (n < 1e6 ? t('export.kb', { n: Math.max(1, Math.round(n / 1e3)) }) : t('export.mb', { n: (n / 1e6).toFixed(1) }));
const total = (/** @type {{bytes: number}[]} */ list) => size(list.reduce((n, f) => n + f.bytes, 0));

/** The graphs the page runs, as they leave, the boxes that go with what a person put in them, and the boxes that will not work there. @param {any} app @param {string} project @param {any} plan what main read of the page */
export async function graphsOf(app, project, plan) {
  if (!plan.asks) return { graphs: [], filled: [], boxes: [] };
  const specs = specMap();
  const rows = await app.repo.listGraphs();
  const docs = new Map(rows.map((/** @type {any} */ d) => [d.id, d]));
  const tools = namedTools(rows.map((/** @type {any} */ d) => toolOf(d, specs)).filter(Boolean));
  const allowed = await app.repo.kvGet(PAGES_KEY, {}) || {};
  const named = new Set(plan.words.map((/** @type {string} */ w) => byName(tools, w)).filter(Boolean));
  const mine = tools.filter((x) => named.has(x) || (allowed[x.id] || []).some((/** @type {any} */ p) => p.project === project));
  const maxItems = await app.repo.kvGet(KV_KEYS.prefComputeMaxItems, undefined);
  const think = await app.repo.kvGet(KV_KEYS.prefComputeThink, undefined);
  const graphs = mine.map((x) => ({ name: x.name, title: x.title, maxItems, think, doc: leaving(docs.get(x.id), specs) }));
  // A picture by the name of its file, as a text by its first words.
  const nameOf = (/** @type {any} */ p) => boxName(p.type === 'image' ? { ...p, settings: { text: p.settings.name } } : p, specs);
  return {
    graphs, filled: graphs.flatMap((g) => filled(g.doc).map((p) => ({ graph: g.title, box: nameOf(p) }))),
    boxes: mine.flatMap((x) => lost(docs.get(x.id), specs).map(({ part, stops }) => ({ graph: x.title, box: boxName(part, specs), stops }))),
  };
}

/** @param {{app: any, door: any, make: (tag: string, cls: string, text?: string) => any, button: (label: string, cls: string, fn: () => void, tip?: string) => HTMLButtonElement}} o */
export function createExportBox({ app, door, make, button }) {
  const el = make('section', 'chat-proj-skills-box chat-proj-export');
  el.hidden = true;
  el.setAttribute('aria-label', t('export.title'));
  const status = make('p', 'chat-proj-note chat-proj-export-status');
  status.setAttribute('role', 'status');
  let epoch = 0;

  /** @param {string} title @param {any[]} files @param {boolean} ticks */
  const filesOf = (title, files, ticks) => {
    const box = make('details', 'chat-proj-export-files');
    const list = make('ul', 'chat-proj-export-list');
    list.append(...files.map((f) => {
      const li = make('li', '');
      const row = make(ticks ? 'label' : 'span', 'chat-proj-export-file');
      if (ticks) { const tick = make('input', 'chat-proj-export-tick'); tick.type = 'checkbox'; tick.value = f.path; row.append(tick); }
      row.append(make('span', 'chat-proj-skill-name', f.path), make('span', 'chat-proj-skill-kind', size(f.bytes)));
      li.append(row);
      return li;
    }));
    box.append(make('summary', '', title), list);
    return box;
  };
  /** One of the two places of the AI, with its fields. @param {string} value @param {string} words @param {any[]} fields */
  const place = (value, words, fields) => {
    const row = make('div', 'chat-proj-export-ai');
    const label = make('label', 'chat-proj-skill-row');
    const pick = make('input', '');
    pick.type = 'radio'; pick.name = 'chat-proj-export-ai'; pick.value = value;
    label.append(pick, make('span', '', words));
    row.append(label, ...fields);
    return { row, pick };
  };
  const field = (/** @type {string} */ words, /** @type {string} */ value, /** @type {string} */ cls) => {
    const label = make('label', 'chat-proj-export-field');
    const input = make('input', `chat-proj-sched-text ${cls}`);
    input.type = 'text'; input.value = value; input.spellcheck = false;
    label.append(make('span', '', words), input);
    return { label, input };
  };

  /** @param {string} project */
  async function open(project) {
    const mine = ++epoch;
    el.hidden = false;
    status.textContent = t('export.reading');
    el.replaceChildren(status);
    const plan = await door.exportPlan(project);
    if (mine !== epoch) return;
    if (!plan.ok) { status.textContent = plan.message; return; }
    const { graphs, filled: full, boxes } = await graphsOf(app, project, plan);
    if (mine !== epoch) return;

    const not = [
      ...boxes.map((b) => (b.stops ? t('export.boxStops', b) : t('export.boxStays', b))),
      ...(plan.asks && !graphs.length ? [t('export.noGraph')] : []),
      ...plan.ours.map((/** @type {string} */ file) => t('export.ours', { file })),
      ...plan.refused.map((/** @type {any} */ f) => (f.why === 'refs' ? t('export.refs', { file: f.path }) : t('export.ignored', { file: f.path }))),
      ...(plan.sites.length ? [t('export.sites', { list: plan.sites.slice(0, 5).join(', ') })] : []),
    ];
    const warn = make('ul', 'chat-proj-export-not');
    warn.append(...not.map((words) => make('li', '', words)));
    const own = make('ul', 'chat-proj-export-own');
    own.append(...full.map((b) => make('li', '', t('export.own', b))));
    const go = filesOf(t('export.go', { count: plan.copy.length, size: total(plan.copy) }), plan.copy, false);
    go.open = true;
    const stay = plan.others.length ? filesOf(t('export.stay', { count: plan.others.length }), plan.others, true) : null;

    const farm = (app.farm && app.farm.get()) || {};
    const small = field(t('export.model'), SMALL, 'chat-proj-export-small');
    const at = field(t('export.address'), farm.baseUrl || '', 'chat-proj-export-address');
    const big = field(t('export.model'), farm.defaultModel || '', 'chat-proj-export-model');
    const here = place('ollama', t('export.ollama'), [small.label]);
    const there = place('farm', t('export.farm'), [at.label, big.label, ...(farm.requiresKey ? [make('p', 'chat-proj-note', t('export.farmKey'))] : [])]);
    here.pick.checked = true;
    const ai = make('fieldset', 'chat-proj-export-where');
    ai.append(make('legend', '', t('export.where')), here.row, there.row, make('p', 'chat-proj-note', t('export.smaller')));

    const write = button(t('export.write'), 'chat-proj-export-write', async () => {
      const files = [...plan.copy.map((/** @type {any} */ f) => f.path), ...Array.from(el.querySelectorAll('.chat-proj-export-tick:checked'), (/** @type {any} */ x) => x.value)];
      const ollama = !graphs.length || here.pick.checked;
      write.disabled = true;
      status.textContent = t('export.writing');
      const r = await door.exportApp(project, { files, graphs: graphs.map(({ title: _t, ...g }) => g), address: ollama ? OLLAMA : at.input.value.trim(), model: (ollama ? small : big).input.value.trim() });
      write.disabled = false;
      if (mine !== epoch) return;
      status.textContent = r.ok ? t('export.done', { folder: r.folder, count: r.files }) : r.message;
    }, t('export.tipWrite'));
    el.replaceChildren(
      make('p', 'chat-proj-export-title', t('export.title')), make('p', 'chat-proj-note', t('export.intro')),
      ...(not.length ? [make('p', 'chat-proj-export-head', t('export.not')), warn] : [make('p', 'chat-proj-note', t('export.allWorks'))]),
      ...(graphs.length ? [make('p', 'chat-proj-note chat-proj-export-graphs', t('export.graphs', { list: graphs.map((g) => `“${g.title}”`).join(', ') }))] : []),
      ...(full.length ? [make('p', 'chat-proj-export-head', t('export.ownHead')), own] : []),
      go, ...(stay ? [stay] : []), ...(graphs.length ? [ai] : []), write, status);
    status.textContent = '';
  }
  const close = () => { epoch += 1; el.hidden = true; el.replaceChildren(); };
  return { el, close, toggle: (/** @type {string} */ project) => { if (el.hidden) void open(project); else close(); } };
}
