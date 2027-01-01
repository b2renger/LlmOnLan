// @ts-check
// A film's tables, as a person gives them (MOTION_IDEAS_PLAN step 3). One box where a table is pasted or a file is read (projects/tables.mjs), which shows
// how each column was understood and the very words that go to the farm's model; it is kept (src/main/tables.ts) at their yes, and nothing before.
//
// And the offer to make one of the lines of a table pasted where a sentence goes. It stands under each field whose words the agent of a film gets: those
// of the film panel, the message box (a message, and “Tell it”), a sent message changed, a note on a picture. While it stands, that field sends and
// saves nothing: the person makes a table of the lines, or says that they stay in the text and go to the farm's model.
import { SLOTS } from '../core/registry.mjs';
import { EV } from '../core/events.mjs';
import { t } from '../core/i18n.mjs';
import { KINDS, MOST, decode, readTable, tableLine, idFor, tableIn, without } from '../projects/tables.mjs';
import { readFilm } from '../projects/film.mjs';
import { tablesDoor, tablesOf } from '../projects/bridge.mjs';
import '../strings/film.en.mjs';

/** @type {Record<string, string>} */ const KIND_NAME = { names: 'film.tableNames', date: 'film.tableDates', number: 'film.tableNumbers', share: 'film.tableShares' };
/** @type {Record<string, string>} */ const NOT_READ = { E_HEAVY: 'film.tableHeavy', E_WORKBOOK: 'film.tableWorkbook', E_BINARY: 'film.tableBinary', E_NO_CELLS: 'film.tableNoCells', E_QUOTE: 'film.tableQuote', E_COLUMNS: 'film.tableColumns', E_CELLS: 'film.tableCells', E_ONLY_NAMES: 'film.tableOnlyNames', E_ROWS: 'film.tableRows' };
/** @type {Record<string, string>} */ const WRONG = { number: 'film.tableNotNumber', unit: 'film.tableOtherUnit', 'no-numbers': 'film.tableNoNumbers' };
/** @type {Record<string, string>} */ const NOTED = { title: 'film.tableTitle', short: 'film.tableShort', nothing: 'film.tableNothing', total: 'film.tableTotal' };
/** @type {Record<string, string>} */ const MARK = { ',': 'film.tableComma', '.': 'film.tablePoint' };
/** @type {Record<string, string>} */ const NOT_KEPT = { E_HEAVY: 'film.tableHeavy', E_MANY: 'film.tableMany' };
/** Lines of the table that are shown, and things said of it. */ const SHOWN = 6;
const FILE = /\.(csv|tsv|txt)$/i;

/** A number as nobody can read it wrong: a narrow space between the thousands, a point before the decimals. @param {number} n */
const plain = (n) => n.toLocaleString('en', { maximumFractionDigits: 12 }).replace(/,/g, '\u202f');
/** @param {Document} doc */
const maker = (doc) => (/** @type {string} */ tag, cls = '', /** @type {string} */ text = '') => { const e = /** @type {any} */ (doc.createElement(tag)); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
/** @param {any} make @param {string} words @param {string} cls @param {() => void} fn */
const button = (make, words, cls, fn) => { const b = make('button', `chat-proj-btn ${cls}`, words); b.type = 'button'; b.addEventListener('click', fn); return b; };

/** A table as a person knows it: its number, and the name of its file when it has one. @param {{id: string, name: string}} x */ export const tableLabel = (x) => { const n = t('film.tableNo', { n: x.id.slice(6) }); return x.name ? `${n}, ${x.name}` : n; };
/** Lines that a person left in a text: they are not offered again. In memory only. @type {Set<string>} */ const left = new Set();
/** Said yes to before the film is made: kept with it, as it is made. Not the panel's own: the panel goes when the person looks elsewhere. @type {{id: string, table: any}[]} */ const pending = [];
/** What shows the tables of a film. @type {Set<() => void>} */ const hears = new Set();

/** What the box opens on: a text or a file, and what was said of it when it opens again. @typedef {{text?: string, file?: File, name?: string, said?: import('../projects/tables.mjs').Said}} Start */
/** The box. @param {any} app @param {Start} start @param {(columns: any[]) => string} idOf the number that this table would have
 *  @returns {Promise<{id: string, table: {name: string, columns: any[], rows: any[][]}, start: Start}|null>} */
async function tableBox(app, start, idOf) {
  const doc = document; const make = maker(doc); const box = make('div', 'film-table');
  /** @type {import('../projects/tables.mjs').Said} */ let said = start.said || {}; let name = start.name || ''; let wide = 0; /** @type {any} */ let r = null; let id = ''; /** @type {any} */ let ok = null;
  const area = make('textarea', 'film-table-paste'); area.rows = 5; area.spellcheck = false; area.wrap = 'off'; area.placeholder = t('film.tablePaste'); area.setAttribute('aria-label', t('film.tablePaste')); area.value = start.text || '';
  const picker = make('input'); picker.type = 'file'; picker.accept = '.csv,.tsv,.txt'; const from = make('span', 'film-table-from', name);
  const top = make('div', 'film-table-top'); top.append(button(make, t('film.tableFile'), 'film-table-file', () => { picker.value = ''; picker.click(); }), from);
  const why = make('div', 'film-table-why'); why.setAttribute('role', 'status'); const marks = make('div', 'film-table-marks');
  const firstBox = make('input'); firstBox.type = 'checkbox'; const first = make('label', 'film-table-first'); first.append(firstBox, t('film.tableFirst'));
  const room = make('div', 'film-table-room'); const notes = make('ul', 'film-table-notes');
  const goes = make('div', 'film-table-goes'); const words = make('p', 'film-table-line'); goes.append(make('p', '', t('film.tableGoes')), words, make('p', '', t('film.tableStays')));
  box.append(top, area, why, marks, first, room, notes, goes);

  /** A thing said of the table; its line is shown in the text above at a press. @param {string} words_ @param {number} [line] */
  const told = (words_, line) => { if (!line) return make('p', '', words_); const b = button(make, words_, 'film-table-told', () => { const l = area.value.split('\n'); const at = l.slice(0, line - 1).reduce((/** @type {number} */ n, /** @type {string} */ x) => n + x.length + 1, 0); area.focus(); area.setSelectionRange(at, at + (l[line - 1] || '').length); }); b.title = t('film.tableShow'); return b; };
  const most = (/** @type {any[]} */ l, /** @type {(x: any) => HTMLElement} */ each) => [...l.slice(0, SHOWN).map(each), ...(l.length > SHOWN ? [make('p', '', t('film.tableMore', { n: l.length - SHOWN }))] : [])];
  const whole = () => !!r && r.ok && !r.wrong.length && r.open.every((/** @type {any} */ o) => o.as);
  /** What was read, without the fields again: a name is being typed. */
  const say = () => {
    if (ok) ok.disabled = !whole(); goes.hidden = !whole(); if (!whole()) return;
    id = idOf(r.columns); words.textContent = tableLine({ id, columns: r.columns, rows: r.rows });
  };
  function show() {
    const text = area.value; r = text.trim() ? readTable(text, said) : null;
    if (r && r.ok && wide && r.columns.length !== wide && (said.names || said.kinds)) { said = { marks: said.marks }; r = readTable(text, said); }
    wide = r && r.ok ? r.columns.length : 0; const good = !!r && r.ok; first.hidden = room.hidden = notes.hidden = !good; marks.replaceChildren(); say();
    if (!r) { why.replaceChildren(); return; }
    if (!r.ok) { why.replaceChildren(told(t(/** @type {any} */ (NOT_READ[r.code] || 'film.tableNoCells'), { line: r.line, has: r.has, want: r.want, most: MOST.columns }) + (r.code === 'E_CELLS' && r.sep === ',' ? ` ${t('film.tableCellsComma')}` : ''), r.line)); return; }
    why.replaceChildren(...most(r.wrong, (x) => told(t(/** @type {any} */ (WRONG[x.code]), { line: x.line, column: x.column, cell: x.cell, unit: x.unit }), x.line)));
    // 1,234: neither reading is taken before the person says which.
    for (const mark of new Set(r.open.map((/** @type {any} */ o) => o.mark))) {
      const l = r.open.filter((/** @type {any} */ o) => o.mark === mark); const o = l[0]; const g = make('div', 'film-table-mark'); g.setAttribute('role', 'group');
      const ask = make('p', '', t('film.tableTwo', { cell: o.cell, line: o.line, column: o.column })); g.setAttribute('aria-label', ask.textContent);
      const pick = (/** @type {'decimal'|'thousands'} */ as, /** @type {number} */ n, /** @type {string} */ how) => { const b = button(make, t('film.tableAs', { n: plain(n), mark: t(/** @type {any} */ (MARK[/** @type {string} */ (mark)])), how }), 'film-table-as', () => { said = { ...said, marks: { ...said.marks, [/** @type {string} */ (mark)]: as } }; again(`as-${mark}-${as}`); }); b.dataset.k = `as-${mark}-${as}`; b.setAttribute('aria-pressed', String(o.as === as)); return b; };
      g.append(ask, pick('thousands', o.thousands, t('film.tableThousands')), pick('decimal', o.decimal, t('film.tableDecimals'))); marks.append(g);
    }
    firstBox.checked = r.first;
    const table = make('table'); const head = make('tr'); const kinds = make('tr');
    r.columns.forEach((/** @type {any} */ c, /** @type {number} */ i) => {
      const n = make('input', 'film-table-name'); n.value = c.name; n.maxLength = MOST.name; n.dataset.k = `name-${i}`; n.setAttribute('aria-label', t('film.tableNameOf', { n: i + 1 }));
      n.addEventListener('input', () => { said = { ...said, names: { ...said.names, [i]: n.value } }; r = readTable(area.value, said); say(); }); n.addEventListener('change', () => again());
      const k = make('select', 'film-select'); k.dataset.k = `kind-${i}`; k.setAttribute('aria-label', t('film.tableKindOf', { name: c.name })); k.append(...KINDS.map((x) => { const o = make('option', '', t(/** @type {any} */ (KIND_NAME[x]))); o.value = x; return o; })); k.value = c.kind;
      k.addEventListener('change', () => { said = { ...said, kinds: { ...said.kinds, [i]: k.value } }; again(`kind-${i}`); });
      const th = make('th'); th.scope = 'col'; th.append(n); head.append(th); const td = make('td'); td.append(k); kinds.append(td);
    });
    const thead = make('thead'); thead.append(head, kinds); const body = make('tbody'); const asked = new Set(r.open.filter((/** @type {any} */ o) => !o.as).map((/** @type {any} */ o) => `${o.line} ${o.column}`));      // nobody has said yet what these are: as they are written
    r.rows.slice(0, SHOWN).forEach((/** @type {any[]} */ row, /** @type {number} */ n) => { const tr = make('tr'); row.forEach((cell, i) => { const c = r.columns[i]; const open_ = asked.has(`${r.lines[n]} ${c.name}`); const td = make('td', open_ ? 'is-number is-open' : typeof cell === 'number' ? 'is-number' : cell === null ? 'is-empty' : '', open_ ? `${r.raw[n][i]} ?` : cell === null ? '–' : typeof cell === 'number' ? `${plain(cell)}${c.unit ? ` ${c.unit}` : ''}` : cell); td.title = cell === null ? t('film.tableEmpty') : r.raw[n][i]; tr.append(td); }); body.append(tr); });
    table.append(thead, body); room.replaceChildren(table, make('p', '', r.rows.length > SHOWN ? t('film.tableFew', { count: r.rows.length - SHOWN, n: plain(r.rows.length - SHOWN) }) : ''));
    notes.replaceChildren(...most(r.notes, (x) => { const li = make('li'); li.append(told(t(/** @type {any} */ (NOTED[x.code]), { line: x.line, column: x.column, cell: x.cell }), x.line)); return li; }));
  }
  /** The same, and the focus where it was. @param {string} [key] */
  const again = (key) => { const a = /** @type {any} */ (doc.activeElement); const k = key || (a && box.contains(a) && a.dataset.k) || ''; show(); const el = k && [...box.querySelectorAll('[data-k]')].find((x) => /** @type {any} */ (x).dataset.k === k); if (el) /** @type {any} */ (el).focus(); };
  /** @param {File} file */
  const open = async (file) => {
    const got = file.size > MOST.bytes ? { ok: false, code: 'E_HEAVY' } : decode(new Uint8Array(await file.arrayBuffer())); said = {}; wide = 0; const g = /** @type {any} */ (got);
    if (!g.ok) { area.value = ''; name = ''; from.textContent = file.name; show(); why.replaceChildren(make('p', '', t(/** @type {any} */ (NOT_READ[g.code])))); return; }
    name = file.name.slice(0, MOST.file); area.value = g.text; from.textContent = g.as === 'utf-8' ? name : t('film.tableCode', { name, code: g.as }); show(); area.scrollTop = 0;
  };
  picker.addEventListener('change', () => { if (picker.files && picker.files[0]) void open(picker.files[0]); });
  area.addEventListener('input', (/** @type {InputEvent} */ e) => { if (e.inputType === 'insertFromPaste' || !area.value.trim()) said = {}; if (!area.value.trim()) { name = ''; from.textContent = ''; } show(); });
  firstBox.addEventListener('change', () => { said = { marks: said.marks, kinds: said.kinds, first: firstBox.checked }; show(); });
  box.addEventListener('keydown', (/** @type {KeyboardEvent} */ e) => { if (e.key === 'Enter' && /** @type {any} */ (e.target).tagName === 'INPUT') e.preventDefault(); });      // Enter in a name is not a yes to the whole
  const yes = app.dialogs.confirm({ title: t('film.tableBox'), body: box, ok: t('film.tableKeep'), focus: 'body' }); const dialog = box.closest('dialog'); ok = dialog && dialog.querySelector('.chat-dialog-ok');
  show(); if (start.file) await open(start.file);
  return (await yes) && whole() ? { id, table: { name, columns: r.columns, rows: r.rows }, start: { text: area.value, name, said } } : null;
}

/** The table of a film, or of the one that is being prepared: the box, then kept. @param {any} app @param {string} projectId '' : not made yet @param {Start} [start] @returns {Promise<boolean>} */
async function give(app, projectId, start = {}) {
  const door = tablesDoor(); if (!door) return false; const say = (/** @type {string} */ words) => { app.dialogs.toast(words); return false; };
  const have = projectId ? (await tablesOf(projectId)).map((x) => x.id) : pending.map((x) => x.id); if (have.length >= MOST.tables) return say(t('film.tableMany'));
  const f = projectId ? await app.projects.read(projectId, 'film.json') : null; const film = f && f.ok ? /** @type {any} */ (readFilm(f.text)).film || null : null;
  // One that could not be kept opens again as it was: pasted lines may be nowhere else.
  for (let from = start; ;) {
    const got = await tableBox(app, from, (columns) => idFor(film, have, columns)); if (!got) return false;
    if (!projectId) { pending.push({ id: got.id, table: got.table }); break; }
    const w = await door.add(projectId, got.id, got.table).catch(() => null); if (w && w.ok) break; say(notKept(w)); from = got.start;
  }
  for (const fn of [...hears]) fn(); return true;
}
/** @param {any} w main's answer */ const notKept = (w) => { const code = String((w && w.code) || '?'); return NOT_KEPT[code] ? t(/** @type {any} */ (NOT_KEPT[code])) : t('film.tableNotKept', { why: code }); };

/** The offer of one field. @param {any} app
 *  @param {{text: () => string, set: (s: string) => void, put: (el: HTMLElement) => void, give: (start: {text: string}) => Promise<boolean>}} o
 *  @returns {{holds: () => boolean, hide: () => void}} `holds`: the lines of a table are in this text, and nobody said what to do with them */
function offerFor(app, o) {
  /** @type {any} */ let el = null; const hide = () => { if (el) el.hidden = true; };
  const holds = () => {
    const at = tableIn(o.text(), left); if (!at || !tablesDoor()) { hide(); return false; }
    if (!el) {
      const make = maker(document); el = make('div', 'film-table-offer'); el.setAttribute('role', 'status'); const words = make('p');
      el.append(words, button(make, t('film.tableMake'), 'film-table-make btn-accent', () => { const now = tableIn(o.text(), left); if (!now) { hide(); return; } void o.give({ text: now.text }).then((made) => { if (!made) return; const at_ = tableIn(o.text(), left); if (at_ && at_.text === now.text) o.set(without(o.text(), at_)); holds(); }); }),
        button(make, t('film.tableLeave'), 'film-table-leave', () => { const now = tableIn(o.text(), left); if (now) left.add(now.text); if (!holds()) o.set(o.text()); }));
    }
    if (!el.isConnected) o.put(el);
    const n = at.text.split('\n').filter((/** @type {string} */ x) => x.trim()).length; el.querySelector('p').textContent = t('film.tableOffer', { n }); el.hidden = false; return true;
  };
  return { holds, hide };
}
/** A field of the page. Its new text is told as if it had been typed there, then left. @param {any} box */
const inBox = (box) => ({ text: () => String(box.value || ''), set: (/** @type {string} */ s) => { box.value = s; box.dispatchEvent(new Event('input', { bubbles: true })); box.dispatchEvent(new Event('change', { bubbles: true })); } });

/** The tables in the film's panel: the button, those the film has, and the offer of its fields. @param {any} app @param {any} doc @param {() => string} film the open film, '' at the start @param {() => void} [changed] one came, or went */
export function createTables(app, doc, film, changed = () => {}) {
  const make = maker(doc); const el = make('div', 'film-tables'); el.hidden = !tablesDoor(); const list = make('ul', 'film-table-list'); const hint = make('p', 'chat-proj-note', t('film.tableHint'));
  const open = button(make, t('film.tableGive'), 'film-table-give', () => { void give(app, film()); }); open.title = t('film.tipTable'); el.append(open, list, hint);
  /** @type {any[]} */ let shown = [];
  async function paint() {
    if (!tablesDoor()) return; const of = film(); const l = of ? await tablesOf(of) : pending.map((p) => ({ id: p.id, name: p.table.name, columns: p.table.columns, rows: p.table.rows.length })); if (of !== film()) return; shown = l; hint.hidden = !l.length;
    list.replaceChildren(...l.map((x) => {
      const li = make('li'); const label = t('film.tableNo', { n: x.id.slice(6) }); const span = make('span', '', t('film.tableRow', { count: x.rows, name: tableLabel(x), columns: x.columns.map((/** @type {any} */ c) => c.name).join(', '), n: plain(x.rows) })); span.title = span.textContent;
      const out = button(make, '×', 'film-table-out', () => { void app.dialogs.confirm({ title: t('film.tableOutTitle', { name: label }), body: t('film.tableOutBody'), ok: t('film.tableOutOk') }).then(async (/** @type {boolean} */ yes) => { if (!yes) return; const door = tablesDoor(); if (of && door) { const w = await door.remove(of, x.id).catch(() => null); if (!w || !w.ok) app.dialogs.toast(t('film.tableNotOut', { why: String((w && w.code) || '?') })); } else pending.splice(0, pending.length, ...pending.filter((p) => p.id !== x.id)); void paint(); }); });
      out.setAttribute('aria-label', t('film.tableOut', { name: label })); out.title = out.getAttribute('aria-label'); li.append(span, out); return li;
    }));
    changed();
  }
  const hear = () => { void paint(); }; hears.add(hear);
  return {
    el, paint, off() { hears.delete(hear); }, shown: () => shown,
    /** @param {any} box @param {HTMLElement} note the line under it */ offer: (box, note) => offerFor(app, { ...inBox(box), put: (x) => note.after(x), give: (start) => give(app, film(), start) }),
    /** The film exists: its tables are kept, before the agent hears of it. They are let go of when the film is whole: what is given back does it. @param {string} id @returns {Promise<() => void>} */
    async settle(id) { const door = tablesDoor(); const its = [...pending]; for (const p of its) { const w = door && await door.add(id, p.id, p.table).catch(() => null); if (!w || !w.ok) throw new Error(notKept(w)); } return () => { pending.splice(0, pending.length, ...pending.filter((p) => !its.includes(p))); }; },
  };
}

/** The message box and the other fields outside the panel, for the chat of a film: also when it is open in LOL Vibe. @param {any} app */
export function install(app) {
  /** @type {Map<string, boolean>} */ const films = new Map();
  /** The film of the open chat, or ''. Asked of the store: the controller's copy of a new chat does not have its project yet. A project that cannot be read may be a film. */
  const filmHere = async () => { const at = app.state && app.state.threadId; const th = at && app.repo ? await app.repo.getThread(at) : null; const id = String((th && th.studio && th.studio.projectId) || ''); if (!id || !app.projects) return ''; if (!films.has(id)) { const m = await app.projects.meta(id); if (!m || !m.ok) return id; films.set(id, m.project.kind === 'film'); } return films.get(id) ? id : ''; };
  const toFilm = async (/** @type {any} */ start) => { const id = await filmHere(); return id ? give(app, id, start) : false; };
  const message = offerFor(app, { text: () => app.composer.getDraft().text, set: (s) => app.composer.setText(s), put: (el) => app.composer.region('above').after(el), give: toFilm });
  const stops = async () => { if (!tableIn(app.composer.getDraft().text, left) || !(await filmHere())) { message.hide(); return false; } return message.holds(); };
  app.registry.add(SLOTS.BEFORE_SEND, { id: 'film-table', order: 1, stage: 'gate', tells: true, run: async (/** @type {any} */ draft) => ((await stops()) ? null : draft) });
  app.bus.on(EV.DRAFT_CHANGE, () => { if (app.composer) void stops(); });
  /** @type {WeakMap<any, ReturnType<typeof offerFor>>} */ const boxes = new WeakMap();
  app.filmTables = {
    /** Another field whose words the agent gets, as they are about to go. @param {any} box @returns {Promise<boolean>} */
    async stops(box) { if (!tableIn(box.value, left) || !(await filmHere())) return false; let o = boxes.get(box); if (!o) { o = offerFor(app, { ...inBox(box), put: (el) => box.after(el), give: toFilm }); boxes.set(box, o); } return o.holds(); },
    /** Files dropped on the chat of a film: the tables among them are opened here, one box after the other, and none is put in the film's folder. @param {File[]} files @returns {boolean} */
    took(files) { const its = files.filter((f) => FILE.test(f.name)); if (!its.length || document.body.dataset.view !== 'motion' || !tablesDoor()) return false; void (async () => { for (const file of its) await toFilm({ file }); })(); return true; },
  };
}
