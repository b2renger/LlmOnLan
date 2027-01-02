// @ts-check
// "Look in a folder" on the Agent box (docs/plans/EXPLORE_DOCUMENTS_PLAN.md step 2): one folder of a person's documents that the box may search and read.
// Main chooses it in the system's own window, reads it and keeps its text (src/main/documents.ts), under the graph's id and the box's together. So the graph
// holds the folder's NAME and nothing else (`settings.folder`, a label): a copy of it, or the same file on another computer, has the name and no folder, and
// then the box says so and does not run. What decides is always main's answer, never the label.
// "LOL Chat's notes and workspace" (step 4) is the same: a switch that main keeps for this box, and a mark in the graph (`settings.chat`). Only a run that a
// person started looks there: what they wrote for themselves is not for a page, a chat, a schedule or a program.
import { studioDoor } from '../../projects/bridge.mjs';
import { createDocumentsBox } from '../../ui/documents-box.mjs';
import { partFail } from './common.mjs';
import { t } from '../../core/i18n.mjs';
import '../../strings/parts-agent.en.mjs';

/** The name main keeps a box's folder under (documents.ts ▸ BOX). @param {string} graph @param {string} box */
export const boxKey = (graph, box) => `box-${graph}-${box}`;

/** This box's key, or '' where there is no graph. A chat or a page runs a copy of the graph, whose boxes are named run:<id> (computer/run-copy.mjs). @param {any} app @param {string} partId */
function keyOf(app, partId) {
  const session = app && app.host && app.host.session;
  const graph = session && typeof session.docId === 'function' ? session.docId() : '';
  return graph ? boxKey(graph, String(partId).replace(/^run:/, '')) : '';
}

/**
 * The folder of this box, for one run: null when it has none. Throws, in words, when the graph names one that was not chosen here: an answer that looks as if
 * the documents had been searched is worse than none.
 * Only a run that a person started looks through the folder again, which may send a changed file to the farm's reader. Every other one (a schedule, a device,
 * a page, a chat, a program) searches what was read before, and never LOL Chat.
 * @param {any} input the run's input @returns {Promise<null | {ask: (what: string, args: any) => Promise<any>, chat: '' | 'also' | 'only', note: string}>} `note`: what was not looked in, for the person
 */
export async function folderFor(input) {
  const key = keyOf(input.app, input.part.id);
  const door = key ? studioDoor() : null;
  const had = door ? await door.documents('state', key) : null;
  const settings = input.part.settings || {};
  const folder = !!(had && had.ok && had.folder);
  const name = String(settings.folder || '');
  if (!folder && name) throw partFail(t('parts.agentNoFolder', { name }), 'part');
  const person = !!(input.run && input.run.person === true);
  const was = (had && had.ok && had.chat) || {};
  let changed = !!was.changed;
  if (settings.chat === true && !was.on && !changed) throw partFail(t('parts.agentNoChat'), 'part');
  if (!door || !(folder || was.on || changed)) return null;
  // Open WebUI may have changed since: main looks, and switches it off.
  if (person && (folder || was.on)) { const r = await door.documents('refresh', key); changed = changed || !!(r && r.changed); }
  const note = changed ? t('parts.agentChatNotNow', { why: t('documents.chatChanged') }) : was.on && !person ? t('parts.agentChatNotRun') : '';
  if (note && !folder) throw partFail(changed ? note : t('parts.agentChatYou'), 'part');
  return { ask: (what, args) => door.documents('ask', key, what, args, person), chat: note || !was.on ? '' : folder ? 'also' : 'only', note };
}

/**
 * Main forgets the folders of the boxes that no graph here holds any more: not a saved one, not the open one, not what its Undo can bring back. Called with the
 * clearing of files, at the same moments (computer/media.mjs). Only when the graphs can be read: where the page keeps none (memory), or a read fails, nothing
 * goes. Main keeps back a folder given or read in the last minutes, whose graph may not be saved yet (documents.ts ▸ boxes).
 * @param {any} app @returns {Promise<number>} how many were forgotten
 */
export async function clearFolders(app) {
  const door = studioDoor();
  const repo = app && app.repo;
  if (!door || !repo) return 0;
  await repo.ready;
  if (repo.mode !== 'idb') return 0;
  const had = await door.documents('boxes', '');
  if (!had.ok || !had.boxes.length) return 0;
  /** @type {Set<string>} */ const held = new Set();
  const hold = (/** @type {any} */ g) => { for (const p of (g && g.parts) || []) if (p.type === 'agent') held.add(boxKey(g.id, p.id)); };
  await repo.runTx(['graphs'], 'readonly', async (/** @type {any} */ tx) => { for (const g of await tx.getAll('graphs')) hold(g); });
  const session = app.host.session;
  for (const g of [session.doc(), ...(session.history ? session.history() : [])]) hold(g);
  let n = 0;
  for (const key of had.boxes) if (!held.has(key) && (await door.documents('chat', key, false)).ok && (await door.documents('forget', key)).ok) n += 1;
  return n;
}

/** The row on the box's face: the folder's name, and the button that opens its sheet. @param {any} ctx the box's PartCtx @param {(to: {folder?: string, chat?: boolean}) => void} given what to write in the box: the folder's name, or '', and the mark of LOL Chat */
export function folderRow(ctx, given) {
  const row = document.createElement('div');
  row.className = 'graph-board graph-docs';
  const line = document.createElement('div');
  line.className = 'graph-board-line';
  const name = document.createElement('span');
  name.className = 'graph-board-name';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'graph-board-choose';
  btn.textContent = t('parts.agentFolder');
  btn.title = t('parts.agentFolderHint');
  const note = document.createElement('p');
  note.className = 'graph-board-note';
  note.textContent = t('parts.agentFolderNotHere');
  line.append(name, btn);
  row.append(line, note);

  const label = () => String((ctx.part.settings && ctx.part.settings.folder) || '');
  const chat = () => !!(ctx.part.settings && ctx.part.settings.chat === true);
  /** What main has for this box; undefined until it answered. @type {any} */ let held;
  let gone = false;
  const paint = () => {
    const has = held || {};
    name.textContent = [(has.folder && has.folder.name) || label(), (has.chat && has.chat.on) || chat() ? t('parts.agentChat') : ''].filter(Boolean).join(' + ') || t('parts.agentFolderNone');
    name.title = name.textContent || '';
    const changed = !!(has.chat && has.chat.changed);
    note.textContent = changed ? t('documents.chatChanged') : t('parts.agentFolderNotHere');
    note.hidden = held === undefined || !((label() && !has.folder) || changed || (chat() && !(has.chat && has.chat.on)));
  };
  async function look() {
    const door = studioDoor();
    const r = door ? await door.documents('state', keyOf(ctx.app, ctx.part.id)) : null;
    if (gone) return;
    held = r && r.ok ? r : null;
    paint();
  }
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    const door = studioDoor();
    const key = keyOf(ctx.app, ctx.part.id);
    if (!door || !key) return;
    ctx.app.dialogs.popover(btn, (/** @type {HTMLElement} */ el) => {
      el.classList.add('graph-docs-pop');
      el.tabIndex = -1; el.autofocus = true;   // the keys are the sheet's: Escape pressed on the button goes to the graph, which keeps it when a box is selected
      const box = createDocumentsBox({ door, graph: { label, chat, given: (to) => { given(to); void look(); } } });
      // It grows once main has answered: kept inside the window.
      const grown = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
        const over = el.getBoundingClientRect().bottom + 6 - window.innerHeight;
        if (over > 0) el.style.top = `${Math.max(6, el.getBoundingClientRect().top - over)}px`;
      }) : null;
      if (grown) grown.observe(el);
      el.addEventListener('toggle', (/** @type {any} */ ev) => { if (ev.newState === 'closed') { box.close(); if (grown) grown.disconnect(); void look(); } });
      el.appendChild(box.el);
      box.toggle(key);
    });
  });
  const marks = () => `${chat()} ${label()}`;
  let was = marks();
  paint();
  void look();
  return {
    node: row,
    /** An undo may bring the label back: what main has is asked again. */
    update() { if (marks() !== was) { was = marks(); void look(); } },
    destroy() { gone = true; },
  };
}
