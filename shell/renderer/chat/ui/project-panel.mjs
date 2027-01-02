// @ts-check
// The Project panel — LOL Vibe's IDE (docs/plans/IDE_PLAN.md §3.3), the first tenant of the workbench. A thread bound to a
// project (thread.studio.projectId) is answered by the coding agent in that folder (app/controller.mjs →
// projects/agent.mjs); the chat's own composer is the prompt. This panel shows the folder: its files, the page
// running (Preview, served by main on 127.0.0.1 only), a file's code (edit, Save), and what the agent's last reply
// changed. Nothing here talks to the farm.
//
// Hidden means idle (workbench rule 3): hide() takes the Preview frame out of the page, so a running sketch stops.
import { SLOTS } from '../core/registry.mjs';
import { EV } from '../core/events.mjs';
import { t } from '../core/i18n.mjs';
import { getDoor, keepGoing, setKeepGoing, useComputer, setUseComputer, runCode, setRunCode, runCommands, setRunCommands, planFirst, setPlanFirst, inTheirLanguage, GOAL_ROUNDS } from '../projects/agent.mjs';
import { offered } from '../projects/offered.mjs';
import { setSchedule, clearSchedule, scheduleOf, onSchedules, MIN_EVERY_MIN } from '../projects/schedule.mjs';
import { profileFor, pickEditor } from '../projects/models.mjs';
import { tabEdit, newlineEdit, applyEdit } from '../computer/code-edit.mjs';
import { diffLines, hunks } from '../projects/linediff.mjs';
import { seesPictures, chatModel } from '../projects/handover.mjs';
import { createLayer, annotationName, annotationMessage } from '../projects/annotate.mjs';
import { readFilm, staysHere } from '../projects/film.mjs';
import { isChart } from '../projects/charts.mjs';
import { madeOfTable, writeByHand, lastEnding } from '../projects/bridge.mjs';
import { SIZES, SIDE_MIN, SIDE_MAX, side, sizeOf, fitScale } from '../projects/preview-sizes.mjs';
import { readImage } from '../computer/intake.mjs';
import { icon } from './layout.mjs';
import { installRow } from './agent-install.mjs';
import { createExportBox } from './export-app.mjs';
import { createDocumentsBox } from './documents-box.mjs';
import { servedFrame, servedTalk, createSandbox } from '../sandbox/host.mjs';
import { readNodeLink, graphProgram, MAX_NODES, MAX_LINKS } from '../sandbox/graph-view.mjs';
import '../strings/parts-preview.en.mjs';

/** graphify's output (graphify-out/graph.json), or any *graph.json: drawn, not served. */
const GRAPH_RE = /(^|\/)[^/]*graph\.json$/i;
import '../strings/project.en.mjs';
import '../strings/film.en.mjs';
/** Whether a message may leave now. A turn goes on in the chat it began in when another is opened: a press refused for that says so. @param {any} ap */
export const free = (ap) => { const yes = !ap.controller.isStreaming() && (!ap.gov || ap.gov.canStart('foreground') || ap.controller.isEnding()); if (!yes && ap.dialogs) ap.dialogs.toast((ap.gov && ap.gov.holdNote && ap.gov.holdNote()) || t('core.alreadyRunning')); return yes; };
/** One of our own messages, sent at a press in the person's place, under a reply. @param {any} ap @param {any} msg @param {string} text */
const sendOurs = async (ap, msg, text) => {
  // A seat wait holds the slot without streaming: a send then would leave the message with no reply (continue.mjs). Asked again after the read: a second press meanwhile sends nothing more.
  if (!ap.controller || !free(ap)) return; const said = inTheirLanguage(text, await ap.repo.getPath(msg.threadId).catch(() => [])); if (!free(ap)) return;
  void ap.controller.send({ threadId: msg.threadId, text: said, ...(msg.model ? { model: msg.model } : {}) });
};

/** Files the Code tab opens as text (the projects API's text extensions). */
const TEXT_RE = /\.(html?|m?js|css|json|md|txt|svg|csv|ya?ml|ini|glsl|frag|vert|ino|h|hpp|c|cpp)$/i;
/** Pictures and sounds the Preview can show on its own (main serves them with their type; anything else would download). */
const MEDIA_RE = /\.(png|jpe?g|gif|webp|ico|wav|mp3|ogg)$/i;
// A same-file literal map, so lint rule 5 can see every key a person reads.
const TAB_LABEL = { preview: 'project.tabPreview', code: 'project.tabCode', changes: 'project.tabChanges', history: 'project.tabHistory' };
/** PREVIEW_SIZES_PLAN: each size's name in the menu. @type {Record<string, string>} */
const SIZE_LABEL = {
  fit: 'project.size_fit', phone: 'project.size_phone', tablet: 'project.size_tablet', laptop: 'project.size_laptop',
  projector: 'project.size_projector', desktop: 'project.size_desktop', custom: 'project.size_custom',
};
const TAB_TIP = { preview: 'project.tipTabPreview', code: 'project.tipTabCode', changes: 'project.tipTabChanges', history: 'project.tipTabHistory' };

/** The open chat, bound to a project or not, as the panel's load() sees it (install sets it). @type {(id: string, bound: boolean) => void} */
let planSeen = () => { };
// PLAN_FIRST_NEW_CHAT_PLAN (b): *Plan first* pressed in a chat with no project yet. The Project panel opens and asks for
// one; the chat gets *Plan first* once it is bound. Forgotten at restart, as *Plan first* itself is.
/** @type {Set<string>} */ const planWish = new Set();
/** *Go back*, by project, while it writes the whole folder: a Save waits for it. Out of the panel, which goes at each change of tab. @type {Map<string, Promise<any>>} */ const going = new Map();
/** The open panel repaints its empty state with that sentence (createPanel sets it). */
let paintWish = () => { };

/** VIBE_REDESIGN_PLAN C3: the Project panel on screen (createPanel runs again each time it opens): its Keep going button
 *  and its model note, for the composer action and the model chip registered once in install(). @type {any} */
let panelNow = null;

/** @param {any} app */
export function install(app) {
  app.registry.add(SLOTS.WORKBENCH_PANELS, {
    id: 'project',
    order: 10,
    label: t('project.label'),
    icon: 'M8 7l-5 5 5 5M16 7l5 5-5 5',
    defaultWidth: 'split',
    available: () => true,
    create: (/** @type {HTMLElement} */ host, /** @type {any} */ a) => createPanel(host, a || app),
  });
  // "Plan first" (STUDENT_PLAN_MODE_PLAN): a plan's reply (controller.mjs sets `planning`) carries two buttons. Go ahead
  // always carries out the latest plan ("the plan above"): css/thread.css shows them, without a hover, on the newest
  // reply only (G14, 2026-11-23).
  const planReply = (/** @type {any} */ msg) => !!msg && msg.role === 'assistant' && msg.planning === true && msg.status === 'done';
  app.registry.add(SLOTS.MESSAGE_ACTIONS, {
    id: 'plan-go-ahead',
    order: 5,
    label: t('agent.goAhead'),
    hint: t('agent.tipGoAhead'),
    visible: planReply,
    run: (/** @type {any} */ msg, /** @type {any} */ a) => { void sendOurs(a || app, msg, t('agent.goAheadText')); },
  });
  app.registry.add(SLOTS.MESSAGE_ACTIONS, {
    id: 'plan-change',
    order: 6,
    label: t('agent.changePlan'),
    hint: t('agent.tipChangePlan'),
    visible: planReply,
    // The cursor goes to the message box, whose hint says what to write there (G14, 2026-11-23); the usual hint is back
    // at the next reply, however it was sent (Go ahead sends without the box), or in another chat.
    run: (/** @type {any} */ _msg, /** @type {any} */ a) => {
      const ap = a || app;
      const c = ap.composer;
      const input = ap.els && ap.els.input;
      if (input && ap.bus) {
        input.placeholder = t('agent.changePlanHint');
        /** @type {Array<() => void>} */ const offs = [];
        const back = () => { offs.forEach((off) => off()); input.placeholder = t('core.inputPlaceholder'); };
        offs.push(ap.bus.on(EV.STREAM_START, back), ap.bus.on(EV.THREAD_SELECTED, back));
      }
      if (c && typeof c.focus === 'function') c.focus();
    },
  });
  // VIBE_PAGE_ERRORS_PLAN: a reply whose page showed errors when it ran carries "Try to fix the errors" (the owner's
  // label): the errors go to the agent only on this click, as the person's own message. css/thread.css shows it as a
  // button on the newest reply only; once anything is sent after it, it is gone.
  app.registry.add(SLOTS.MESSAGE_ACTIONS, {
    id: 'page-fix',
    order: 4,
    label: t('agent.pageFix'),
    hint: t('agent.tipPageFix'),
    visible: (/** @type {any} */ msg) => !!msg && msg.role === 'assistant' && msg.status === 'done' && !!(msg.pageErrors && msg.pageErrors.fix),
    run: (/** @type {any} */ msg, /** @type {any} */ a) => { void sendOurs(a || app, msg, msg.pageErrors.fix); },
  });
  // The switch itself sits beside the message box, one per chat (the plan as approved; n° 11's question 7, default taken
  // 2026-11-21), shown in a chat bound to a project, where the coding agent answers. `planThread` follows the open
  // thread: its binding is read from the store, which answers asynchronously.
  let planThread = '';
  const refresh = () => {
    // A new chat bound to a project is answered by the coding agent: its empty state says so, not "press Project".
    const empty = app.els && app.els.empty;
    if (empty) {
      const [title, detail] = empty.querySelectorAll('p');
      const film = document.body.dataset.view === 'motion';      // LOL Motion: the chat beside a film
      if (title) title.textContent = film ? t('film.chatEmptyTitle') : planThread ? t('project.chatEmptyTitle') : t('core.emptyTitle');
      if (detail) detail.textContent = film ? t('film.chatEmptyDetail') : planThread ? t('project.chatEmptyDetail') : t('core.emptyDetail');
    }
    const c = app.composer;
    if (!c) return;
    if (typeof c.refreshActions === 'function') c.refreshActions();
    const above = typeof c.region === 'function' ? c.region('above') : null;
    if (above) above.textContent = planThread && planFirst(planThread) ? t('project.planFirstNote') : '';
  };
  document.addEventListener('lol:view', () => refresh());
  app.registry.add(SLOTS.COMPOSER_ACTIONS, {
    id: 'plan-first',
    order: 10,
    // (b): in a chat with no project too, where pressing it asks for one (owner 2026-11-23: plan before coding).
    visible: () => !!getDoor(),
    render: () => {
      const id = planThread;
      const tid = String((app.state && app.state.threadId) || '');
      const on = id ? planFirst(id) : planWish.has(tid);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chat-plan-first';
      b.textContent = on ? t('project.planFirstOn') : t('project.planFirst');
      b.title = !id ? t('project.tipPlanFirstNoProject') : on ? t('project.tipPlanFirstOn') : t('project.tipPlanFirst');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.addEventListener('click', () => {
        if (id) setPlanFirst(id, !planFirst(id));
        else if (planWish.has(tid)) planWish.delete(tid);
        else {
          // No chat yet: this makes it, as bind() does for a thread-less LOL Vibe.
          if (!tid && app.controller) app.controller.newThread();
          planWish.add(String((app.state && app.state.threadId) || ''));
          if (app.work) app.work.open('project');
          paintWish();
        }
        refresh();
      });
      return b;
    },
  });
  // VIBE_REDESIGN_PLAN C3 (owner, 2026-12-09): Keep going until done beside the message box, after Plan first, in a chat
  // bound to a project while its panel is up; the panel's own button (painted by its paintKeep) is the one shown.
  const panelUp = () => !!panelNow && panelNow.alive() && !!panelNow.projectId();
  app.registry.add(SLOTS.COMPOSER_ACTIONS, {
    id: 'keep-going',
    order: 11,
    visible: () => !!getDoor() && !!planThread && panelUp(),
    render: () => { panelNow.paintKeep(); return panelNow.keepBtn; },
  });
  // ...and the model chip's menu says how this chat's model does on code edits (the panel's note).
  if (app.modelChip && typeof app.modelChip.setNote === 'function') app.modelChip.setNote(() => (planThread && panelUp() && panelNow.note()) || null);
  // The panel binds a chat to a project without an event (the workbench writes its studio silently, BB-7): its load()
  // says so here at once.
  // A chat bound at last takes the *Plan first* asked for before (b).
  const takeWish = (/** @type {string} */ id) => { if (planWish.delete(id)) setPlanFirst(id, true); };
  let told = 0;      // what the panel said since: a record read before that is older, and does not speak (k24, a slow Mac)
  planSeen = (/** @type {string} */ id, /** @type {boolean} */ bound) => {
    if (!id || id !== (app.state && app.state.threadId)) return;
    told += 1;
    planThread = bound ? String(id) : '';
    if (bound) takeWish(String(id));
    refresh();
  };
  const follow = async () => {
    const id = app.state && app.state.threadId; const was = told;
    let bound = false;
    try {
      const th = id && app.repo && typeof app.repo.getThread === 'function' ? await app.repo.getThread(id) : null;
      bound = !!(th && th.studio && th.studio.projectId);
    } catch { /* not bound */ }
    if ((app.state && app.state.threadId) !== id || was !== told) return;   // another chat opened meanwhile: its own follow paints it
    planThread = bound ? String(id) : '';
    if (bound && id) takeWish(String(id));
    refresh();
  };
  if (app.bus) {
    app.bus.on(EV.THREAD_SELECTED, () => void follow());
    app.bus.on(EV.THREADS_CHANGED, () => void follow());
  }
}

/**
 * @param {HTMLElement} host @param {any} app
 */
function createPanel(host, app) {
  const doc = host.ownerDocument || document;
  const door = getDoor();
  /** @param {string} tag @param {string} [cls] @param {string} [text] */
  const make = (tag, cls, text) => {
    const e = doc.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  /** @param {string} label @param {string} cls @param {() => void} fn @param {string} [tip] what it does, where the label alone does not say */
  const button = (label, cls, fn, tip) => {
    const b = /** @type {HTMLButtonElement} */ (make('button', `chat-proj-btn ${cls}`, label));
    b.type = 'button';
    if (tip) b.title = tip;
    b.addEventListener('click', fn);
    return b;
  };
  // VIBE_REDESIGN_PLAN C3 (owner, 2026-12-09): a button shown as an icon keeps its words for a screen reader, its title
  // and anyone reading its text (the words sit in a visually hidden span).
  /** @param {HTMLElement} b @param {string|string[]} d @param {string} [label] */
  const iconize = (b, d, label) => {
    const words = label != null ? label : (b.textContent || '');
    b.replaceChildren(icon(d), make('span', 'visually-hidden', words));
    b.setAttribute('aria-label', words);
    b.classList.add('chat-proj-icon');
    return b;
  };
  /** @param {HTMLElement} b @param {string} words */
  const setWords = (b, words) => {
    const s = b.querySelector('.visually-hidden');
    if (s) s.textContent = words; else b.textContent = words;
    b.setAttribute('aria-label', words);
  };
  const ICONS = {
    chevron: 'm6 9 6 6 6-6',
    folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
    browser: ['M14 4h6v6', 'M20 4l-9 9', 'M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'],
    share: ['M3.5 12a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0', 'M15.5 6a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0', 'M15.5 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0', 'm8.2 10.8 7.6-3.6', 'm8.2 13.2 7.6 3.6'],
    more: ['M4.5 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0', 'M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0', 'M17.5 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0'],
    reload: ['M20 11a8 8 0 1 0-2.3 5.7', 'M20 4v7h-7'],
    annotate: 'M4 20h4L19 9l-4-4L4 16z',
    turn: ['M4 12a8 8 0 0 1 14-5.3', 'M20 12a8 8 0 0 1-14 5.3', 'M18 3v4h-4', 'M6 21v-4h4'],
  };
  const saveKeys = /Mac/i.test(String((doc.defaultView && doc.defaultView.navigator && doc.defaultView.navigator.platform) || '')) ? '⌘S' : 'Ctrl+S';

  /** @type {any} */ let thread = null;
  let projectId = '';
  let projectName = '';
  /** @type {Array<{path: string, size: number, mtime: number}>} */ let files = [];
  let tab = 'preview';
  let openFile = '';
  let openMtime = 0;
  /** What the Code tab last read or saved: an editor holding anything else holds a person's unsaved edit. */
  let openText = '';
  let serveUrl = '';
  let reloads = 0;
  let visible = false;
  let epoch = 0;

  const root = make('div', 'chat-proj');
  host.replaceChildren(root);

  const install = installRow(doc, door);   // the agent not installed yet: one button
  root.append(install.el);

  // ---- the unbound state: pick or make a project ----------------------------------------------------
  const empty = make('div', 'chat-proj-empty');
  const emptyTitle = make('h3', 'chat-proj-title', t('project.emptyTitle'));
  const emptyBody = make('p', 'chat-proj-note', t('project.emptyBody'));
  const form = /** @type {HTMLFormElement} */ (make('form', 'chat-proj-new'));
  const nameIn = /** @type {HTMLInputElement} */ (make('input', 'chat-proj-name-in'));
  nameIn.type = 'text';
  nameIn.maxLength = 48;
  nameIn.placeholder = t('project.newPlaceholder');
  nameIn.setAttribute('aria-label', t('project.newPlaceholder'));
  const createBtn = /** @type {HTMLButtonElement} */ (make('button', 'chat-proj-btn chat-proj-create', t('project.create')));
  createBtn.type = 'submit';
  createBtn.title = t('project.tipCreate');
  form.append(nameIn, createBtn);
  const list = make('ul', 'chat-proj-list');
  const status = make('p', 'chat-proj-note chat-proj-status');
  status.setAttribute('role', 'status');
  empty.append(emptyTitle, emptyBody, form, list, status);

  // ---- the bound state -----------------------------------------------------------------------------
  const main = make('div', 'chat-proj-main');
  const bar = make('div', 'chat-proj-bar');
  const nameEl = make('span', 'chat-proj-name');
  const other = button(t('project.other'), 'chat-proj-other', () => { void bind(''); }, t('project.tipOther'));
  const folder = button(t('project.folder'), 'chat-proj-folder', () => { if (projectId && app.projects) void app.projects.reveal(projectId); }, t('project.tipFolder'));
  const browser = /** @type {HTMLAnchorElement} */ (make('a', 'chat-proj-btn chat-proj-browser', t('project.browser')));
  browser.target = '_blank';
  browser.rel = 'noopener';
  browser.title = t('project.tipBrowser');
  // Share on the LAN (owner, 2026-09-28): a person's toggle per project, off by default, forgotten at restart.
  /** @type {string[]} */ let lanUrls = []; let lanMoved = false;   // its number is not the one it had: another program holds that one
  const shareBtn = button(t('project.share'), 'chat-proj-share', () => { void toggleShare(); }, t('project.tipShare'));
  // Keep going until done (owner, 2026-09-29: agent loops, started only by a person): the same kind of switch.
  const keepBtn = button(t('project.keepGoing'), 'chat-proj-keep', () => {
    if (!projectId) return;
    setKeepGoing(projectId, !keepGoing(projectId));
    paintKeep();
  }, t('project.tipKeepGoing'));
  // On a schedule (owner, 2026-09-29): a message this app sends by itself into this chat, set by a person, forgotten
  // at restart (projects/schedule.mjs). The button opens a small form under the bar.
  const schedBtn = button(t('project.schedule'), 'chat-proj-sched', () => { schedBox.hidden = !schedBox.hidden; paintSched(); }, t('project.tipSchedule'));
  // Use the Computer (owner, 2026-09-29: the agent's reach = its project + the Computer and devices): the same kind of
  // switch; only when this session serves the Computer's MCP (status().computer).
  let computerOk = false;
  const compBtn = button(t('project.useComputer'), 'chat-proj-computer', () => {
    if (!projectId || !computerOk) return;
    setUseComputer(projectId, !useComputer(projectId));
    paintComputer();
  }, t('project.tipUseComputer'));
  // Let the agent run its code (owner, 2026-12-30, VIBE_RUN_PLAN step 2): the same kind of switch, off until a person asks.
  const runBtn = button(t('project.runCode'), 'chat-proj-run', () => {
    if (!projectId) return;
    setRunCode(projectId, !runCode(projectId));
    paintRun();
  }, t('project.tipRunCode'));
  // Let the agent run commands (owner, 2026-12-31, AGENT_COMMANDS_PLAN step 2): the same kind of switch. Before it goes on, main tries what keeps a
  // command inside this project (agentCommand.ts wallDown); where that does not hold, the switch stays off and says why.
  let cmdWhy = '';
  const cmdBtn = button(t('project.runCommands'), 'chat-proj-cmd', async () => {
    if (!projectId || !door) return;
    const id = projectId;
    if (runCommands(id)) { setRunCommands(id, false); cmdWhy = ''; paintCmd(); await door.commandsOff(id); return; }
    cmdBtn.disabled = true;
    cmdWhy = t('project.runCommandsTrying');
    paintCmd();
    const r = await door.canCommand(id);
    cmdBtn.disabled = false;
    const why = r && r.ok ? r.why : String((r && r.message) || t('project.runCommandsFailed'));
    if (!why) setRunCommands(id, true);
    if (id !== projectId) return;
    cmdWhy = why || '';
    paintCmd();
  }, t('project.tipRunCommands'));
  // Every command it asked for, on this computer only: the file is main's (studio.ts commands), read when the box opens.
  const cmdListBtn = button(t('project.commandList'), 'chat-proj-cmd-list-btn', () => {
    cmdBox.hidden = !cmdBox.hidden;
    if (!cmdBox.hidden) void loadCommands();
  }, t('project.tipCommandList'));
  // SKILL_SWITCH_PLAN (owner, 2026-12-09): the coding agent's skills, each with a switch; a box under the bar, like the
  // schedule's. Off moves the skill's folder to DATA_DIR/skills.off (studio.ts moveSkill); the agent then stops when idle,
  // so each chat's next message starts with the new list.
  const skillsBtn = button(t('project.skills'), 'chat-proj-skills-btn', () => {
    skillsBox.hidden = !skillsBox.hidden;
    if (!skillsBox.hidden) void loadSkills();
  }, t('project.tipSkills'));
  // Export as an app… (EXPORT_PROJECT_PLAN step 1): a folder that runs without LlmOnLan; a box under the bar says first what goes. Not for a film, which is saved as a video.
  const exporting = createExportBox({ app, door, make, button });
  const exportBtn = button(t('export.button'), 'chat-proj-export-btn', () => { if (projectId) exporting.toggle(projectId); }, t('export.tip'));
  // Documents… (EXPLORE_DOCUMENTS_PLAN step 1): a folder of the person's, which the agent of this project looks into. Not for a film.
  const documents = createDocumentsBox({ door, make, button });
  const documentsBtn = button(t('documents.button'), 'chat-proj-docs-btn', () => { if (projectId) documents.toggle(projectId); }, t('documents.tip'));
  // VIBE_REDESIGN_PLAN C3: one line — the name and its ▾ (Other project), three icons, and ⋯ for what a person sets
  // less often (the same buttons, in a small menu). Keep going until done moved beside the message box (a composer
  // action below), with Plan first.
  iconize(other, ICONS.chevron, t('project.other'));
  iconize(folder, ICONS.folder);
  iconize(browser, ICONS.browser);
  iconize(shareBtn, ICONS.share);
  const moreBtn = iconize(button('', 'chat-proj-more', () => setMore(moreMenu.hidden), t('project.tipMore')), ICONS.more, t('project.more'));
  moreBtn.setAttribute('aria-haspopup', 'menu');
  moreBtn.setAttribute('aria-expanded', 'false');
  const moreMenu = make('div', 'chat-proj-more-menu');
  moreMenu.setAttribute('role', 'menu');
  moreMenu.hidden = true;
  moreMenu.append(documentsBtn, exportBtn, schedBtn, skillsBtn, compBtn, runBtn, cmdBtn, cmdListBtn);
  cmdBtn.hidden = cmdListBtn.hidden = true;   // from the first instant: painted only once the project is read (below), and on a slow Mac they were there before that (projects/offered.mjs)
  const moreWrap = make('div', 'chat-proj-more-wrap');
  moreWrap.append(moreBtn, moreMenu);
  /** @param {boolean} open */
  const setMore = (open) => { moreMenu.hidden = !open; moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false'); };
  moreMenu.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('button')) setMore(false); });
  moreMenu.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setMore(false); moreBtn.focus(); } });
  // Named, so destroy() takes it off the document again (review 2026-12-16 L4: each opening added one more).
  const onDownMore = (/** @type {Event} */ e) => { if (!moreMenu.hidden && !(e.target instanceof Node && moreWrap.contains(e.target))) setMore(false); };
  doc.addEventListener('pointerdown', onDownMore, true);
  bar.append(nameEl, other, folder, browser, shareBtn, moreWrap);
  const skillsBox = make('div', 'chat-proj-skills-box');
  skillsBox.hidden = true;
  const skillsList = make('ul', 'chat-proj-skills');
  skillsList.setAttribute('aria-label', t('project.skills'));
  const skillsNote = make('p', 'chat-proj-note chat-proj-skills-note');
  skillsNote.setAttribute('role', 'status');
  const skillsOpen = button(t('project.skillsOpen'), 'chat-proj-skills-open', () => {
    if (door && typeof door.openSkills === 'function') void Promise.resolve(door.openSkills()).then((r) => { if (r && r.ok === false) skillsNote.textContent = String(r.message || ''); });
  }, t('project.tipSkillsOpen'));
  skillsBox.append(make('p', 'chat-proj-note', t('project.skillsIntro')), skillsList, skillsNote, skillsOpen);
  /** @param {any[]} list */
  const paintSkills = (list) => {
    skillsList.replaceChildren(...list.map((/** @type {any} */ s) => {
      const li = make('li', 'chat-proj-skill');
      const row = make('label', 'chat-proj-skill-row');
      const box = /** @type {HTMLInputElement} */ (make('input', 'chat-proj-skill-on'));
      box.type = 'checkbox';
      box.checked = !!s.on;
      box.dataset.skill = String(s.name);
      box.addEventListener('change', async () => {
        if (!door || typeof door.switchSkill !== 'function') return;
        const want = box.checked;
        for (const b of /** @type {HTMLInputElement[]} */ (Array.from(skillsList.querySelectorAll('input')))) b.disabled = true;
        const r = await door.switchSkill(String(s.name), want);
        if (r && r.ok) { paintSkills(r.skills || []); skillsNote.textContent = want ? t('project.skillOnNow', { name: s.name }) : t('project.skillOffNow', { name: s.name }); return; }
        skillsNote.textContent = String((r && r.message) || t('project.skillsFailed'));
        void loadSkills();
      });
      row.append(box, make('span', 'chat-proj-skill-name', String(s.name)), make('span', 'chat-proj-skill-kind', s.bundled ? t('project.skillBundled') : t('project.skillYours')));
      li.append(row);
      if (s.description) li.append(make('span', 'chat-proj-skill-desc', String(s.description)));
      return li;
    }));
  };
  async function loadSkills() {
    if (!door || typeof door.skills !== 'function') { skillsNote.textContent = t('project.noApp'); return; }
    const r = await door.skills();
    if (r && r.ok) paintSkills(r.skills || []);
    else skillsNote.textContent = String((r && r.message) || t('project.skillsFailed'));
  }
  const cmdBox = make('div', 'chat-proj-skills-box chat-proj-cmd-box');
  cmdBox.hidden = true;
  const cmdIntro = make('p', 'chat-proj-note');
  cmdIntro.setAttribute('role', 'status');
  const cmdList = make('ul', 'chat-proj-skills chat-proj-cmds');
  cmdList.setAttribute('aria-label', t('project.commandList'));
  cmdBox.append(cmdIntro, cmdList);
  async function loadCommands() {
    const r = door ? await door.commands() : null;
    if (!r || !r.ok) { cmdIntro.textContent = String((r && r.message) || t('project.noApp')); return; }
    const all = Array.isArray(r.commands) ? r.commands : [];
    cmdIntro.textContent = !all.length ? t('project.commandsNone') : all.length > 200 ? t('project.commandsMore', { file: r.file, n: all.length }) : t('project.commandsKept', { file: r.file });
    cmdList.replaceChildren(...all.slice(0, 200).map((/** @type {any} */ c) => {
      const li = make('li', 'chat-proj-skill');
      const when = Number.isFinite(c.at) ? new Date(c.at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
      li.append(make('span', 'chat-proj-skill-kind', t('project.commandWhen', { when, project: c.project })), make('pre', 'chat-proj-cmd-text', String(c.command || '')), make('span', 'chat-proj-skill-kind', String(c.how || '')));
      return li;
    }));
  }
  const shareNote = make('p', 'chat-proj-note chat-proj-share-note');
  shareNote.setAttribute('role', 'status');
  const keepNote = make('p', 'chat-proj-note chat-proj-keep-note');
  keepNote.setAttribute('role', 'status');
  const compNote = make('p', 'chat-proj-note chat-proj-computer-note');
  compNote.setAttribute('role', 'status');
  const runNote = make('p', 'chat-proj-note chat-proj-run-note');
  runNote.setAttribute('role', 'status');
  const cmdNote = make('p', 'chat-proj-note chat-proj-cmd-note');
  cmdNote.setAttribute('role', 'status');
  const schedBox = make('div', 'chat-proj-sched-box');
  schedBox.hidden = true;
  const schedKind = /** @type {HTMLSelectElement} */ (make('select', 'chat-proj-sched-kind'));
  schedKind.setAttribute('aria-label', t('project.schedKindLabel'));
  const optEvery = /** @type {HTMLOptionElement} */ (make('option', '', t('project.schedEvery')));
  optEvery.value = 'every';
  const optAt = /** @type {HTMLOptionElement} */ (make('option', '', t('project.schedAt')));
  optAt.value = 'at';
  schedKind.append(optEvery, optAt);
  schedKind.addEventListener('change', () => paintSched());
  const schedMin = /** @type {HTMLInputElement} */ (make('input', 'chat-proj-sched-min'));
  schedMin.type = 'number';
  schedMin.min = String(MIN_EVERY_MIN);
  schedMin.value = '60';
  schedMin.setAttribute('aria-label', t('project.schedMinLabel'));
  const schedTime = /** @type {HTMLInputElement} */ (make('input', 'chat-proj-sched-time'));
  schedTime.type = 'time';
  schedTime.value = '08:00';
  schedTime.setAttribute('aria-label', t('project.schedTimeLabel'));
  const schedText = /** @type {HTMLTextAreaElement} */ (make('textarea', 'chat-proj-sched-text'));
  schedText.rows = 2;
  schedText.placeholder = t('project.schedPlaceholder');
  schedText.setAttribute('aria-label', t('project.schedTextLabel'));
  const schedStart = button(t('project.schedStart'), 'chat-proj-sched-start', () => { void startSched(); }, t('project.tipSchedStart'));
  const schedStop = button(t('project.schedStop'), 'chat-proj-sched-stop', () => { if (projectId) clearSchedule(projectId); }, t('project.tipSchedStop'));
  const schedNote = make('p', 'chat-proj-note chat-proj-sched-note');
  schedNote.setAttribute('role', 'status');
  const schedRow = make('div', 'chat-proj-sched-row');
  schedRow.append(schedKind, schedMin, schedTime, schedStart, schedStop);
  schedBox.append(schedText, schedRow, schedNote);
  const offSchedules = onSchedules(() => paintSched());
  const model = make('p', 'chat-proj-note chat-proj-model');
  const cols = make('div', 'chat-proj-cols');
  const fileList = make('ul', 'chat-proj-files');
  fileList.setAttribute('aria-label', t('project.files'));
  const view = make('div', 'chat-proj-view');
  // VIBE_REDESIGN_PLAN C3: the files are a small menu at the end of the tabs' line, not a column.
  const filesBtn = button(t('project.filesMenu'), 'chat-proj-files-btn', () => setFiles(filesPop.hidden), t('project.tipFilesMenu'));
  filesBtn.append(icon(ICONS.chevron, { size: 14 }));
  filesBtn.setAttribute('aria-haspopup', 'menu');
  filesBtn.setAttribute('aria-expanded', 'false');
  const filesPop = make('div', 'chat-proj-files-pop');
  filesPop.hidden = true;
  filesPop.append(fileList);
  const filesWrap = make('div', 'chat-proj-files-wrap');
  filesWrap.append(filesBtn, filesPop);
  /** @param {boolean} open */
  const setFiles = (open) => { filesPop.hidden = !open; filesBtn.setAttribute('aria-expanded', open ? 'true' : 'false'); };
  fileList.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('button')) setFiles(false); });
  filesPop.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setFiles(false); filesBtn.focus(); } });
  const onDownFiles = (/** @type {Event} */ e) => { if (!filesPop.hidden && !(e.target instanceof Node && filesWrap.contains(e.target))) setFiles(false); };
  doc.addEventListener('pointerdown', onDownFiles, true);
  const tabs = make('div', 'chat-proj-tabs');
  tabs.setAttribute('role', 'tablist');
  /** @type {Record<string, HTMLButtonElement>} */ const tabBtn = {};
  for (const id of /** @type {Array<'preview'|'code'|'changes'|'history'>} */ (['preview', 'code', 'changes', 'history'])) {
    const b = button(t(TAB_LABEL[id]), `chat-proj-tab chat-proj-tab-${id}`, () => { tab = id; paintTabs(); if (id === 'preview') mountFrame(); }, t(TAB_TIP[id]));
    b.setAttribute('role', 'tab');
    tabBtn[id] = b;
    tabs.append(b);
  }
  // Preview
  const panePreview = make('div', 'chat-proj-pane chat-proj-pane-preview');
  const previewNote = make('p', 'chat-proj-note');
  const reload = button(t('project.reload'), 'chat-proj-reload', () => { reloads += 1; mountFrame(true); }, t('project.tipReload'));
  /** @type {HTMLIFrameElement|null} */ let frame = null;
  // VIBE_ANNOTATE step 2: marks drawn over the Preview, a comment, and the marked picture to the agent. The frame sits in
  // its own box so the layer covers exactly it; the layer's bar sits above, outside the picture.
  const annotate = button(t('project.annotate'), 'chat-proj-annotate', () => { void toggleAnnotate(); }, t('project.tipAnnotate'));
  annotate.setAttribute('aria-pressed', 'false');
  annotate.hidden = true;
  // PREVIEW_SIZES_PLAN: the Preview at a screen's size (projects/preview-sizes.mjs), kept per project while the app runs.
  const sizeSelect = /** @type {HTMLSelectElement} */ (make('select', 'chat-proj-size'));
  sizeSelect.title = t('project.tipSize');
  sizeSelect.setAttribute('aria-label', t('project.sizeLabel'));
  for (const s of SIZES) {
    const o = /** @type {HTMLOptionElement} */ (make('option', '', s.w ? `${t(SIZE_LABEL[s.id])} ${s.id === 'custom' ? '' : `${s.w} × ${s.h}`}`.trim() : t(SIZE_LABEL[s.id])));
    o.value = s.id;
    sizeSelect.append(o);
  }
  const sizeW = /** @type {HTMLInputElement} */ (make('input', 'chat-proj-size-side'));
  const sizeH = /** @type {HTMLInputElement} */ (make('input', 'chat-proj-size-side'));
  for (const [inp, label] of /** @type {[HTMLInputElement, string][]} */ ([[sizeW, t('project.sizeWidth')], [sizeH, t('project.sizeHeight')]])) {
    inp.type = 'number'; inp.min = String(SIDE_MIN); inp.max = String(SIDE_MAX); inp.step = '1';
    inp.setAttribute('aria-label', label);
  }
  const sizeTurn = button('⟲', 'chat-proj-size-turn', () => { const c = choiceOf(); sizeChoice.set(projectId, { ...c, turned: !c.turned }); applySize(); }, t('project.sizeTurn'));
  sizeTurn.setAttribute('aria-label', t('project.sizeTurn'));
  const sizeShown = make('span', 'chat-proj-size-shown');
  // Shown with the page, as Annotate is: nothing to size before there is a page (mountFrame, unmountFrame).
  sizeSelect.hidden = true; sizeW.hidden = true; sizeH.hidden = true; sizeTurn.hidden = true;
  /** @type {Map<string, {id: string, w?: number, h?: number, turned?: boolean}>} */ const sizeChoice = new Map();
  const choiceOf = () => sizeChoice.get(projectId) || { id: 'fit' };
  sizeSelect.addEventListener('change', () => { sizeChoice.set(projectId, { ...choiceOf(), id: sizeSelect.value }); applySize(); });
  const typed = () => { sizeChoice.set(projectId, { ...choiceOf(), w: side(sizeW.value, 1024), h: side(sizeH.value, 768) }); applySize(); };
  sizeW.addEventListener('change', typed);
  sizeH.addEventListener('change', typed);
  const previewHead = make('div', 'chat-proj-preview-head');
  iconize(reload, ICONS.reload);
  iconize(annotate, ICONS.annotate);
  iconize(sizeTurn, ICONS.turn, t('project.sizeTurn'));
  previewHead.append(reload, annotate, sizeSelect, sizeW, sizeH, sizeTurn, sizeShown);
  const annotHost = make('div', 'chat-proj-annot-host');
  const frameWrap = make('div', 'chat-proj-frame-wrap');
  frameWrap.hidden = true;
  /** @type {any} */ let layer = null;
  /** The marks of each project, kept until Clear (or the panel goes). @type {Map<string, any[]>} */
  const annotMarks = new Map();
  // The graph view's own sandbox (made on first use) and its live guest.
  const graphMount = make('div', 'chat-proj-graph');
  graphMount.hidden = true;
  /** @type {any} */ let sandbox = null;
  /** @type {any} */ let graphLive = null;
  panePreview.append(previewHead, annotHost, previewNote, frameWrap, graphMount);
  // Code
  const paneCode = make('div', 'chat-proj-pane chat-proj-pane-code');
  const codeHead = make('div', 'chat-proj-code-head');
  const codeName = make('span', 'chat-proj-code-name');
  const save = button(t('project.save'), 'chat-proj-save', () => { void saveFile(); }, t('project.tipSave', { keys: saveKeys }));
  const codeNote = make('span', 'chat-proj-note chat-proj-code-note');
  codeNote.setAttribute('role', 'status');
  codeHead.append(codeName, save, codeNote);
  const area = /** @type {HTMLTextAreaElement} */ (make('textarea', 'chat-proj-code'));
  area.spellcheck = false;
  area.setAttribute('wrap', 'off');
  area.setAttribute('aria-label', t('project.tabCode'));
  paneCode.append(codeHead, area);
  // Changes
  const paneChanges = make('div', 'chat-proj-pane chat-proj-pane-changes');
  // History: every reply and Save is a commit (src/main/projectGit.ts); going back is a new commit.
  const paneHistory = make('div', 'chat-proj-pane chat-proj-pane-history');
  const commitList = make('ul', 'chat-proj-commits');
  const commitView = make('div', 'chat-proj-commit-view');
  paneHistory.append(commitList, commitView);

  // GitHub (or any git server over https): the address, a token (write-only: main keeps it, encrypted), Push, Pull.
  const gitBox = /** @type {HTMLDetailsElement} */ (make('details', 'chat-proj-git'));
  gitBox.append(make('summary', 'chat-proj-git-title', t('project.gitTitle')));
  const remoteIn = /** @type {HTMLInputElement} */ (make('input', 'chat-proj-name-in chat-proj-remote-in'));
  remoteIn.type = 'url';
  remoteIn.placeholder = t('project.remotePlaceholder');
  remoteIn.setAttribute('aria-label', t('project.remotePlaceholder'));
  const tokenIn = /** @type {HTMLInputElement} */ (make('input', 'chat-proj-name-in chat-proj-token-in'));
  tokenIn.type = 'password';
  tokenIn.autocomplete = 'off';
  tokenIn.placeholder = t('project.tokenPlaceholder');
  tokenIn.setAttribute('aria-label', t('project.tokenPlaceholder'));
  const gitNote = make('p', 'chat-proj-note chat-proj-git-note');
  gitNote.setAttribute('role', 'status');
  const tokenNote = make('p', 'chat-proj-note chat-proj-token-note');
  const gitRow = (/** @type {HTMLElement[]} */ ...els) => { const r = make('div', 'chat-proj-new'); r.append(...els); return r; };
  const gitAct = async (/** @type {() => Promise<any>} */ fn, /** @type {string} */ ok) => {
    gitNote.textContent = t('project.working');
    // One at a time: a second click on Push while the first is still going did it twice.
    const buttons = Array.from(gitBox.querySelectorAll('button'));
    for (const b of buttons) b.disabled = true;
    let r = null;
    try { r = await fn(); } finally { for (const b of buttons) b.disabled = false; }
    gitNote.textContent = r && r.ok ? ok : String((r && r.message) || '');
    await loadRemote();
    if (r && r.ok) { reloads += 1; await refreshFiles(); picked = ''; await loadHistory(); mountFrame(true); void refreshOpen(); }
  };
  const remoteHost = () => { try { return new URL(remoteIn.value).host; } catch { return ''; } };
  gitBox.append(
    gitRow(remoteIn, button(t('project.saveRemote'), 'chat-proj-save-remote', () => { if (door) void gitAct(() => door.remote(projectId, remoteIn.value.trim()), t('project.remoteSaved')); }, t('project.tipSaveRemote'))),
    gitRow(tokenIn,
      button(t('project.saveToken'), 'chat-proj-save-token', () => { if (!tokenIn.value) { tokenIn.focus(); return; } if (door) { const v = tokenIn.value; tokenIn.value = ''; void gitAct(() => door.token(projectId, v), t('project.tokenStored')); } }, t('project.tipSaveToken')),
      button(t('project.forgetToken'), 'chat-proj-forget-token', () => { if (door) void gitAct(() => door.token(projectId, null), t('project.tokenForgotten')); }, t('project.tipForgetToken'))),
    tokenNote,
    gitRow(
      button(t('project.push'), 'chat-proj-push', () => { if (door) void gitAct(() => door.push(projectId), t('project.pushed', { host: remoteHost() })); }, t('project.tipPush')),
      // Written by the person's hand, as Go back is: the film opened meanwhile, and a message, wait for what it brings.
      button(t('project.pull'), 'chat-proj-pull', () => { const of = projectId; if (door) void gitAct(async () => { await lastEnding(); return writeByHand(of, () => door.pull(of)); }, t('project.pulled', { host: remoteHost() })); }, t('project.tipPull'))),
    gitNote,
  );
  paneHistory.prepend(gitBox);

  /** The address loadRemote last put in the field. Only a field still showing it (or empty) follows the saved address,
   *  so what a person typed is never replaced: a refused http:// address stays there to fix, and an address typed while
   *  a reload was on its way is the one Save sends (it was wiped: the k24 harness flake, found 2026-11-20). */
  let shownRemote = '';
  /** The remote and the token's state (never the token) for this project. */
  async function loadRemote() {
    if (!door || !projectId) return;
    const r = await door.remote(projectId);
    if (!(r && r.ok)) return;
    if (document.activeElement !== remoteIn && (remoteIn.value === shownRemote || !remoteIn.value)) remoteIn.value = r.url || '';
    shownRemote = r.url || '';
    const h = remoteHost();
    tokenNote.textContent = !r.token.safe ? t('project.tokenUnsafe')
      : !r.url ? '' : r.token.saved ? t('project.tokenSaved', { host: h }) : t('project.tokenNone', { host: h });
  }
  /** @type {Array<{oid: string, message: string, author: string, time: number}>} */ let commits = [];
  let picked = '';
  const tabsRow = make('div', 'chat-proj-tabs-row');
  tabsRow.append(tabs, filesWrap);
  view.append(tabsRow, panePreview, paneCode, paneChanges, paneHistory);
  cols.append(view);
  main.append(bar, shareNote, keepNote, compNote, runNote, cmdNote, schedBox, skillsBox, cmdBox, documents.el, exporting.el, model, cols);
  root.append(empty, main);

  // ---- behaviour -----------------------------------------------------------------------------------

  const caps = () => (app.farm && typeof app.farm.get === 'function' ? app.farm.get() : null);
  /** The model the next message goes to: the picker's, as the composer sends it. */
  const onScreen = () => (app.picker && typeof app.picker.value === 'function' && app.picker.value())
    || (thread && thread.modelSource === 'user' && thread.model) || (caps() && caps().defaultModel) || '';

  /** A project chat starts on a model that is good at edits when the farm serves one (never over a person's pick). */
  async function preferGoodModel() {
    const id = app.state.threadId;
    if (!app.picker || typeof app.picker.set !== 'function' || !id) return;
    const row = app.repo ? await app.repo.getThread(id) : null;
    // Read after the wait: a person may have picked one meanwhile, which the record does not say yet, or opened another chat.
    const c = caps();
    if (!c || app.state.threadId !== id) return;
    const current = onScreen();
    const chosen = app.picker.picked() === current || !!(row && row.modelSource === 'user' && row.model === current);
    const next = pickEditor(current, c.models || [], chosen);
    if (next && next !== current) app.picker.set(next, { byUser: true });
  }

  function paintModel() {
    const shown = onScreen();
    // Judge the model behind a farm alias ("assistant" on llama.cpp), named as the farm names it.
    const info = shown && app.farm && typeof app.farm.modelInfo === 'function' ? app.farm.modelInfo(shown) : null;
    const m = (info && info.underlying) || shown;
    const p = profileFor(m, null, info);
    model.textContent = !m ? '' : p.edits === 'good' ? t('project.modelGood', { model: m })
      : p.edits === 'weak' ? t('project.modelWeak', { model: m })
      : p.tried ? t('project.modelTried', { model: m, tried: p.tried }) : t('project.modelUnknown', { model: m });
    model.classList.toggle('is-warn', p.edits === 'weak');
    // VIBE_REDESIGN_PLAN C3: the note lives in the model chip's menu (setNote below); a warning stays in sight here.
    model.hidden = p.edits !== 'weak';
  }
  // VIBE_REDESIGN_PLAN C3: what install()'s composer action and the model chip's note read from the panel on screen.
  panelNow = { keepBtn, paintKeep, projectId: () => projectId, note: () => model.textContent || null, alive: () => root.isConnected };
  if (app.composer && typeof app.composer.refreshActions === 'function') app.composer.refreshActions();

  /** Why a schedule could not start (chat-lint rule 5: a literal map). */
  const SCHED_WHY = { text: 'project.schedNoText', thread: 'project.schedNoThread', spec: 'project.schedBadTime' };

  async function startSched() {
    if (!projectId) return;
    if (schedText.value.trim() && app.filmTables && await app.filmTables.stops(schedText)) return;      // in a film's chat: the lines of a table do not go in silence
    const spec = schedKind.value === 'at' ? { at: schedTime.value } : { every: Number(schedMin.value) };
    // The model the picker shows now: a typed message carries it in its draft, and a scheduled one must too (on a farm
    // known only by its address there is no default to fall back on — the real run on qwen3.8 found it).
    const model = app.picker && typeof app.picker.value === 'function' ? String(app.picker.value() || '') : '';
    const r = setSchedule(app, projectId, { spec, text: schedText.value, threadId: (app.state && app.state.threadId) || '', model });
    if (!r.ok) schedNote.textContent = t(/** @type {any} */ (SCHED_WHY)[r.why] || SCHED_WHY.spec, { min: MIN_EVERY_MIN });
  }

  function paintSched() {
    const s = projectId ? scheduleOf(projectId) : null;
    schedBtn.hidden = !door;
    schedBtn.textContent = s ? t('project.scheduleOn') : t('project.schedule');
    schedBtn.title = s ? t('project.tipScheduleOn') : t('project.tipSchedule');
    schedBtn.setAttribute('aria-pressed', s ? 'true' : 'false');
    if (s) {
      schedKind.value = 'at' in s.spec ? 'at' : 'every';
      if ('at' in s.spec) schedTime.value = s.spec.at; else schedMin.value = String(s.spec.every);
      schedText.value = s.text;
    }
    const at = schedKind.value === 'at';
    schedMin.hidden = at;
    schedTime.hidden = !at;
    schedStart.hidden = !!s;
    schedStop.hidden = !s;
    for (const el of [schedKind, schedMin, schedTime, schedText]) /** @type {any} */ (el).disabled = !!s;
    const when = s && Number.isFinite(s.next) ? new Date(s.next).toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '';
    const vars = { next: when, runs: s ? s.runs : 0, skipped: s ? s.skipped : 0 };
    schedNote.textContent = !s ? t('project.schedOff', { min: MIN_EVERY_MIN })
      : s.skipped ? t('project.schedOnSkipped', vars) : t('project.schedOn', vars);
  }

  function paintComputer() {
    const on = !!projectId && computerOk && useComputer(projectId);
    compBtn.hidden = !door;
    compBtn.disabled = !computerOk;
    compBtn.textContent = on ? t('project.useComputerOn') : t('project.useComputer');
    compBtn.title = !computerOk ? t('project.tipUseComputerOff') : on ? t('project.tipUseComputerOn') : t('project.tipUseComputer');
    compBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    compNote.textContent = on ? t('project.useComputerNote') : '';
  }

  function paintRun() {
    const on = !!projectId && runCode(projectId);
    runBtn.hidden = !door;
    runBtn.textContent = on ? t('project.runCodeOn') : t('project.runCode');
    runBtn.title = on ? t('project.tipRunCodeOn') : t('project.tipRunCode');
    runBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    runNote.textContent = on ? t('project.runCodeNote') : '';
  }

  function paintCmd() {
    const on = !!projectId && runCommands(projectId);
    cmdBtn.hidden = cmdListBtn.hidden = !door || !offered.commands;
    cmdBtn.textContent = on ? t('project.runCommandsOn') : t('project.runCommands');
    cmdBtn.title = on ? t('project.tipRunCommandsOn') : t('project.tipRunCommands');
    cmdBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    cmdNote.textContent = on ? t('project.runCommandsNote') : cmdWhy;
  }

  function paintKeep() {
    const on = !!projectId && keepGoing(projectId);
    keepBtn.hidden = !door;
    keepBtn.textContent = on ? t('project.keepGoingOn') : t('project.keepGoing');
    keepBtn.title = on ? t('project.tipKeepGoingOn') : t('project.tipKeepGoing');
    keepBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    keepNote.textContent = on ? t('project.keepGoingNote', { max: GOAL_ROUNDS }) : '';
  }

  function paintShare() {
    shareBtn.hidden = !door;
    setWords(shareBtn, lanUrls.length ? t('project.unshare') : t('project.share'));
    shareBtn.title = lanUrls.length ? t('project.tipUnshare') : t('project.tipShare');
    shareBtn.setAttribute('aria-pressed', lanUrls.length ? 'true' : 'false');
    shareNote.textContent = lanUrls.length ? [t('project.shared', { urls: lanUrls.join(' · ') }), lanMoved ? t('project.sharedMoved') : ''].filter(Boolean).join(' ') : '';
    if (lanUrls.length) void sayWhatStays(projectId, lanUrls);
  }
  /** A film that is shared: what of it the other computer does not get. @param {string} of @param {string[]} urls */
  async function sayWhatStays(of, urls) {
    const read = async (/** @type {string} */ at) => { const r = app.projects ? await app.projects.read(of, at) : null; return r && r.ok ? String(r.text) : ''; };
    const list = readFilm(await read('film.json')); if (!list.ok) return;
    const no = await staysHere(list.film, read); if (of !== projectId || urls !== lanUrls) return;
    const names = (/** @type {string[]} */ l) => l.slice(0, 5).map((x) => `“${x}”`).join(', ') + (l.length > 5 ? '…' : '');
    const said = [no.shots.length ? t('project.sharedNoRefs', { shots: names(no.shots) }) : '', no.sound ? t('project.sharedNoSound') : ''].filter(Boolean);
    if (said.length) shareNote.append(` ${said.join(' ')}`);
  }

  async function toggleShare() {
    if (!door || !projectId) return;
    const on = !lanUrls.length;
    shareBtn.disabled = true;
    const r = await door.share(projectId, on);
    shareBtn.disabled = false;
    if (r && r.ok) {
      lanUrls = r.urls || []; lanMoved = !!r.moved;
      paintShare();
      if (on && !lanUrls.length) shareNote.textContent = t('project.sharedNoLan');
      return;
    }
    shareNote.textContent = String((r && r.message) || '');
  }

  async function loadHistory() {
    if (!door || !projectId) return;
    void loadRemote();
    const mine = epoch;
    const r = await door.history(projectId);
    if (mine !== epoch) return;
    commits = r && r.ok ? r.commits : [];
    if (!commits.some((c) => c.oid === picked)) picked = commits.length ? commits[0].oid : '';
    paintHistory();
    if (picked) void showCommit(picked);
    else commitView.replaceChildren(make('p', 'chat-proj-note', r && !r.ok ? String(r.message || '') : t('project.noHistory')));
  }

  function paintHistory() {
    commitList.replaceChildren(...commits.map((c) => {
      const li = make('li', 'chat-proj-commit-row');
      const b = button(c.message, 'chat-proj-commit', () => { picked = c.oid; paintHistory(); void showCommit(c.oid); }, c.message);
      b.classList.toggle('is-open', c.oid === picked);
      li.append(b, make('span', 'chat-proj-note chat-proj-commit-time', new Date(c.time).toLocaleString()));
      return li;
    }));
  }

  /** One commit: going back to it (unless it is the newest), and what it changed, file by file. @param {string} oid */
  async function showCommit(oid) {
    if (!door) return;
    const mine = epoch;
    const r = await door.changes(projectId, oid);
    if (mine !== epoch || oid !== picked) return;
    /** @type {HTMLElement[]} */ const out = [];
    const at = commits.findIndex((c) => c.oid === oid);
    if (at > 0) {
      const back = button(t('project.goBack'), 'chat-proj-go-back', () => { back.disabled = true; void goBack(oid).finally(() => { back.disabled = false; }); }, t('project.tipGoBack'));
      out.push(back);
    }
    else if (at === 0) out.push(make('p', 'chat-proj-note', t('project.latest')));
    if (r && !r.ok) out.push(make('p', 'chat-proj-note', String(r.message || '')));
    for (const f of (r && r.ok ? r.files : [])) {
      const box = make('div', 'chat-proj-change');
      box.append(make('p', 'chat-proj-change-path', f.path));
      if (f.binary) { box.append(make('p', 'chat-proj-note', t('project.binaryChanged'))); out.push(box); continue; }
      const pre = make('pre', 'chat-proj-diff');
      for (const l of hunks(diffLines(f.before, f.after))) {
        const cls = l.kind === '-' ? 'chat-proj-del' : l.kind === '+' ? 'chat-proj-add' : l.kind === '…' ? 'chat-proj-gap' : 'chat-proj-keep';
        pre.append(make('span', cls, l.kind === '…' ? '…\n' : `${l.kind} ${l.text}\n`));
      }
      box.append(pre);
      out.push(box);
    }
    commitView.replaceChildren(...out);
  }

  /** Make the files what they were at `oid` — a new commit, so it can be undone the same way. @param {string} oid */
  async function goBack(oid) {
    if (!door) return;
    const of = projectId; if (lastEnding()) await lastEnding();      // just after a reply, or what is put back then would be written over the version they go back to
    const work = writeByHand(of, () => door.restore(of, oid)); going.set(of, work); const r = await work;
    if (!(r && r.ok)) { commitView.prepend(make('p', 'chat-proj-note', String((r && r.message) || ''))); return; }
    if (r.left && r.left.length && app.dialogs) app.dialogs.toast(t('project.linksLeft', { list: r.left.join(', ') }), { kind: 'info' });
    reloads += 1;
    await refreshFiles();
    picked = '';
    await loadHistory();
    void refreshOpen();
  }

  function paintTabs() {
    for (const [id, b] of Object.entries(tabBtn)) {
      b.setAttribute('aria-selected', id === tab ? 'true' : 'false');
      b.classList.toggle('is-on', id === tab);
    }
    panePreview.hidden = tab !== 'preview';
    paneCode.hidden = tab !== 'code';
    paneChanges.hidden = tab !== 'changes';
    paneHistory.hidden = tab !== 'history';
    if (tab !== 'preview') unmountFrame();
    if (tab === 'history') void loadHistory();
  }

  /** The page to show: the open .html file, or a picture or sound picked in the list, else index.html. */
  const pagePath = () => (/\.html?$/i.test(openFile) || MEDIA_RE.test(openFile) ? openFile : 'index.html');

  /** The size the Preview is at, or null for Fit. */
  const sizeNow = () => sizeOf(choiceOf());

  /** PREVIEW_SIZES_PLAN: the frame at the chosen screen's size in CSS pixels, scaled down to fit the panel (never up).
   * Fit is today's frame: no inline size at all. The controls follow the choice of the open project. */
  function applySize() {
    const c = choiceOf();
    const s = sizeOf(c);
    sizeSelect.value = c.id;
    const custom = c.id === 'custom';
    sizeW.hidden = !custom; sizeH.hidden = !custom;
    sizeTurn.hidden = !s;
    if (custom && s) { sizeW.value = String(c.turned ? s.h : s.w); sizeH.value = String(c.turned ? s.w : s.h); }
    frameWrap.classList.toggle('is-sized', !!s);
    if (!frame) { sizeShown.textContent = ''; return; }
    if (!s) {
      frame.style.removeProperty('width'); frame.style.removeProperty('height');
      frame.style.removeProperty('transform'); frame.style.removeProperty('left');
      sizeShown.textContent = '';
      return;
    }
    const box = frameWrap.getBoundingClientRect();
    const k = fitScale(s.w, s.h, box.width, box.height);
    frame.style.width = `${s.w}px`;
    frame.style.height = `${s.h}px`;
    frame.style.transform = `scale(${k})`;
    frame.style.left = `${Math.max(0, Math.round((box.width - s.w * k) / 2))}px`;
    sizeShown.textContent = t('project.sizeShown', { w: s.w, h: s.h, pct: Math.round(k * 100) });
  }
  const sizeWatch = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { if (frame && sizeNow()) applySize(); }) : null;
  if (sizeWatch) sizeWatch.observe(frameWrap);

  function unmountFrame() {
    closeAnnotate();
    annotate.hidden = true;
    sizeSelect.hidden = true; sizeW.hidden = true; sizeH.hidden = true; sizeTurn.hidden = true;
    sizeShown.textContent = '';
    frameWrap.hidden = true;
    if (frame) { frame.remove(); frame = null; }
    if (graphLive) { graphLive.stop(); graphLive = null; }
    graphMount.hidden = true;
  }

  /** A graph.json (graphify's node-link) opened from the file list: drawn by the Computer's viewer
   * (sandbox/graph-view.mjs) in this panel's OWN sandbox guest — drag, zoom, pan; never the served page. */
  async function mountGraph() {
    const mine = epoch;
    const r = app.projects ? await app.projects.read(projectId, openFile) : null;
    if (mine !== epoch || !visible || tab !== 'preview') return;
    let graph;
    try {
      graph = readNodeLink(r && r.ok ? r.text : '');
    } catch (err) {
      const e = /** @type {any} */ (err);
      const message = e.code === 'not-json' ? t('parts.previewGraphNotJson', { reason: String(e.message) }) : t('parts.previewGraphNoNodes');
      previewNote.textContent = e.line ? t('parts.previewError', { message, line: e.line }) : message;
      return;
    }
    if (!sandbox) { sandbox = createSandbox({ doc }); sandbox.mount(graphMount); }
    graphMount.hidden = false;
    const box = graphMount.getBoundingClientRect();
    const size = { w: Math.max(240, Math.round(box.width) || 480), h: Math.max(240, Math.round(box.height) || 360) };
    graphLive = sandbox.live({
      mount: graphMount, mode: 'dom', size, inputs: { width: size.w, height: size.h, mode: 'dom' },
      code: graphProgram(graph, {
        tooMany: t('parts.previewGraphTooMany', { nodes: graph.total.nodes, links: graph.total.links, maxNodes: MAX_NODES, maxLinks: MAX_LINKS }),
        empty: t('parts.previewGraphEmpty'),
      }),
    });
  }

  /** @param {boolean} [again] */
  function mountFrame(again) {
    if (!visible || tab !== 'preview' || !projectId) { unmountFrame(); return; }
    if (GRAPH_RE.test(openFile)) {
      if (graphLive && !again) return;
      unmountFrame();
      previewNote.textContent = '';
      void mountGraph();
      return;
    }
    const page = pagePath();
    const has = files.some((f) => f.path === page);
    previewNote.textContent = !door ? t('project.noApp') : has ? '' : t('project.noIndex', { page });
    if (!door || !serveUrl || !has) { unmountFrame(); return; }
    const src = `${serveUrl}${page.split('/').map(encodeURIComponent).join('/')}?r=${reloads}`;
    if (frame && frame.getAttribute('src') === src && !again) return;
    unmountFrame();
    frame = servedFrame(doc, src, t('project.tabPreview'));   // host.mjs: the one module that makes iframes
    frame.className = 'chat-proj-frame';
    // The page, loaded, may have had files copied in for it (three.js under vendor/three/, studio.ts ensureVendorThree):
    // Files ▾ lists them now, not when the panel is next opened (review 2026-12-21 L9).
    frame.addEventListener('load', () => { void refreshFiles(); });
    frameWrap.prepend(frame);
    frameWrap.hidden = false;
    annotate.hidden = false;
    sizeSelect.hidden = false;
    applySize();
  }

  function closeAnnotate() {
    if (layer) { layer.destroy(); layer = null; }
    annotate.setAttribute('aria-pressed', 'false');
  }
  /** @param {string} text */
  const toastOf = (text) => { if (app.dialogs && typeof app.dialogs.toast === 'function') app.dialogs.toast(text, { kind: 'error' }); };

  /** Could a table of the person's be read in a picture of this project? A list that cannot be read may hold a chart. @param {string} id */
  async function showsTable(id) {
    const list = await app.projects.read(id, 'film.json'); const film = list && list.ok ? readFilm(list.text) : null;
    return await madeOfTable(id) || (film ? !film.ok || film.film.shots.some(isChart) : !list || list.code !== 'E_MISSING');
  }

  async function toggleAnnotate() {
    if (layer) { closeAnnotate(); return; }
    if (!frame || !projectId) return;
    // A picture goes to the model: only one the farm says sees pictures (the same rule as a pasted picture).
    const caps = app.farm && typeof app.farm.get === 'function' ? app.farm.get() : null;
    // The chat as stored now: the model menu may have changed since the panel loaded it.
    const th = thread && app.repo ? await app.repo.getThread(thread.id) : thread;
    const seen = !!app.projects && await showsTable(projectId);
    if (layer || !frame) return;
    if (seen) { toastOf(t('project.annotChart')); return; }
    if (!seesPictures(app.farm, chatModel(th, caps))) { toastOf(t('project.annotBlind')); return; }
    const marks = annotMarks.get(projectId) || [];
    annotMarks.set(projectId, marks);
    layer = createLayer(doc, frameWrap, annotHost, { marks, onSend: (c) => { void sendAnnotation(c); }, onClose: closeAnnotate });
    annotate.setAttribute('aria-pressed', 'true');
  }

  /** Picture the Preview with its marks (main, capture.ts), save it in refs/annotations/, send comment + sentence. */
  async function sendAnnotation(/** @type {string} */ comment) {
    if (!layer || !frame || !app.projects) return;
    const pid = projectId;
    const tid = thread && thread.id;
    const page = pagePath();
    layer.busy(true);
    try {
      if (await showsTable(pid)) { closeAnnotate(); toastOf(t('project.annotChart')); return; }      // a clip of a table may have come since the layer was opened
      await layer.painted();
      const box = frameWrap.getBoundingClientRect();
      const cap = door && typeof door.capture === 'function'
        ? await door.capture({ x: box.left, y: box.top, width: box.width, height: box.height })
        : { ok: false, message: t('project.noApp') };
      if (!cap || !cap.ok) throw new Error((cap && cap.message) || 'no picture');
      const bytes = Uint8Array.from(atob(cap.base64), (ch) => ch.charCodeAt(0));
      const img = await readImage(new File([bytes], 'annotation.png', { type: 'image/png' }));
      if ('error' in img) throw new Error(String(img.error));
      const listed = await app.projects.listFiles(pid);
      const rel = annotationName(new Date(), listed && listed.ok ? listed.files.map((/** @type {any} */ f) => f.path) : []);
      const w = await app.projects.writeBinary(pid, rel, String(img.dataUrl).replace(/^data:[^,]*,/, ''));
      if (!w || !w.ok) throw new Error((w && w.message) || 'not saved');
      doc.dispatchEvent(new CustomEvent('lolchat:project-files', { detail: { projectId: pid } }));
      // Another project or chat opened meanwhile: the picture is saved, the message is not sent there.
      if (projectId !== pid || !thread || thread.id !== tid) return;
      closeAnnotate();
      // Through the composer's own Send: a farm already busy keeps the draft, as any message.
      const s = sizeNow();
      const seen = s ? { w: s.w, h: s.h, name: t(SIZE_LABEL[choiceOf().id] || 'project.size_custom') } : null;
      if (app.composer && typeof app.composer.setText === 'function') app.composer.setText(annotationMessage(comment, rel, page, seen));
      const form = app.els && app.els.form;
      if (form && typeof form.requestSubmit === 'function') form.requestSubmit();
    } catch (e) {
      toastOf(t('project.annotFailed', { why: String(/** @type {any} */ (e).message || e).replace(/\.+$/, '') }));
      if (layer) layer.busy(false);
    }
  }

  function paintFiles() {
    const rows = files.map((f) => {
      const li = make('li', 'chat-proj-file-row');
      const b = button(f.path, 'chat-proj-file', () => { void openInCode(f.path); }, f.path);
      b.classList.toggle('is-open', f.path === openFile);
      li.append(b);
      return li;
    });
    fileList.replaceChildren(...(rows.length ? rows : [make('li', 'chat-proj-note', t('project.noFiles'))]));
  }

  /** The newest agent reply on this thread's path that changed something. */
  function lastChanges() {
    const cur = app.controller && typeof app.controller.current === 'function' ? app.controller.current() : null;
    const path = cur && cur.thread && thread && cur.thread.id === thread.id ? cur.path : [];
    for (let i = path.length - 1; i >= 0; i--) {
      const m = path[i];
      if (m && m.role === 'assistant' && (Array.isArray(m.changes) || Array.isArray(m.created))) return m;
    }
    return null;
  }

  function paintChanges() {
    const m = lastChanges();
    const out = [];
    for (const p of (m && m.created) || []) out.push(make('p', 'chat-proj-change-new', t('project.newFile', { path: p })));
    for (const c of (m && m.changes) || []) {
      const box = make('div', 'chat-proj-change');
      box.append(make('p', 'chat-proj-change-path', c.path));
      const pre = make('pre', 'chat-proj-diff');
      for (const line of String(c.oldText || '').split('\n')) pre.append(make('span', 'chat-proj-del', `- ${line}\n`));
      for (const line of String(c.newText || '').split('\n')) pre.append(make('span', 'chat-proj-add', `+ ${line}\n`));
      box.append(pre);
      out.push(box);
    }
    paneChanges.replaceChildren(...(out.length ? out : [make('p', 'chat-proj-note', t('project.noChanges'))]));
  }

  async function refreshFiles() {
    if (!projectId || !app.projects) return;
    const mine = epoch;
    const r = await app.projects.listFiles(projectId);
    if (mine !== epoch) return;
    files = r && r.ok ? r.files.slice().sort((a, b) => a.path.localeCompare(b.path)) : [];
    exportBtn.hidden = documentsBtn.hidden = files.some((f) => f.path === 'film.json');
    paintFiles();
  }

  /** @param {string} rel */
  async function openInCode(rel) {
    openFile = rel;
    paintFiles();
    if (!TEXT_RE.test(rel)) {
      // A picture or a sound is shown by the Preview; anything else (a font…) cannot be shown here at all.
      const media = MEDIA_RE.test(rel);
      codeName.textContent = rel; area.value = ''; openText = ''; area.disabled = true; save.disabled = true;
      codeNote.textContent = media ? t('project.binary') : t('project.binaryOther');
      tab = media ? 'preview' : 'code'; paintTabs(); mountFrame(); return;
    }
    const mine = epoch;
    const r = await app.projects.read(projectId, rel);
    if (mine !== epoch) return;
    codeName.textContent = rel;
    area.disabled = !(r && r.ok);
    save.disabled = area.disabled;
    area.value = r && r.ok ? r.text : '';
    openText = area.value;
    openMtime = r && r.ok ? r.mtime : 0;
    codeNote.textContent = r && r.ok ? '' : String((r && r.message) || '');
    // A graph (graphify's graph.json) opens as a drawing in the Preview; its text waits in Code.
    tab = GRAPH_RE.test(rel) ? 'preview' : 'code';
    paintTabs();
    if (tab === 'preview') mountFrame(true);
  }

  async function saveFile() {
    if (!projectId || !openFile || area.disabled) return;
    const of = projectId; const rel = openFile; const text = area.value; const mtime = openMtime; if (lastEnding()) await lastEnding();
    // After a Go back at work, which wrote over it, in no version; not after a Pull, which can be long (it is refused then, and this is kept). Who reads the project, or writes it whole, waits for it.
    const w = Promise.resolve(going.get(of)).then(() => app.projects.write(of, rel, text, mtime ? { ifMtime: mtime } : undefined)); void writeByHand(of, () => w);
    const r = await w;
    if (r && r.ok) {
      if (of === projectId && rel === openFile) { openMtime = r.mtime; openText = text; codeNote.textContent = t('project.saved'); }
      reloads += 1; void refreshFiles();
      if (door) void door.commit(of, rel);   // a person's Save is a commit too
      return;
    }
    codeNote.textContent = r && r.code === 'E_CONFLICT' ? t('project.conflict') : String((r && r.message) || '');
  }

  /**
   * The open text file changed on disk (a reply, Go back, Pull): show the new text in the Code tab, whichever tab is
   * up — a Code tab left stale showed the old file and its Save was then refused. A person's unsaved edit is never
   * overwritten: the editor keeps it, and Save's mtime check says the file moved.
   */
  async function refreshOpen() {
    const rel = openFile;
    if (!projectId || !rel || !TEXT_RE.test(rel) || area.value !== openText) return;
    const mine = epoch;
    const r = await app.projects.read(projectId, rel);
    if (mine !== epoch || rel !== openFile || area.value !== openText || !(r && r.ok)) return;
    area.value = r.text;
    openText = r.text;
    openMtime = r.mtime;
  }

  /** Tab indents, Enter keeps the indent, Ctrl+S saves — the Computer's editor rules (code-edit.mjs). */
  area.addEventListener('keydown', (/** @type {KeyboardEvent} */ ev) => {
    if (ev.isComposing) return;
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 's') { ev.preventDefault(); void saveFile(); return; }
    /** @type {any} */ let e = null;
    if (ev.key === 'Tab') e = tabEdit(area.value, area.selectionStart, area.selectionEnd, ev.shiftKey);
    else if (ev.key === 'Enter' && !ev.shiftKey && !ev.altKey && !ev.ctrlKey) e = newlineEdit(area.value, area.selectionStart, area.selectionEnd);
    else return;
    ev.preventDefault();
    if (!e) return;
    area.setSelectionRange(e.from, e.to);
    let done = false;
    try { done = doc.execCommand('insertText', false, e.insert); } catch { done = false; }
    if (!done) area.value = applyEdit(area.value, e);
    area.setSelectionRange(e.selStart, e.selEnd);
  });

  paintWish = () => { if (!projectId) void paintEmpty(); };
  async function paintEmpty() {
    const mine = epoch;
    const r = app.projects ? await app.projects.list() : null;
    if (mine !== epoch) return;
    const rows = (r && r.ok ? r.projects : []).filter((p) => !p.hidden).sort((a, b) => b.updatedAt - a.updatedAt).map((p) => {
      const li = make('li', 'chat-proj-list-row');
      li.append(button(p.name, 'chat-proj-pick', () => { void bind(p.id); }, t('project.tipPick')));
      return li;
    });
    list.replaceChildren(...rows);
    const notes = [];
    if (planWish.has(String((app.state && app.state.threadId) || ''))) notes.push(t('project.planFirstNeedsProject'));
    if (app.projects && typeof app.projects.notice === 'function' && app.projects.notice()) notes.push(app.projects.notice());
    if (!door) notes.push(t('project.noApp'));
    status.textContent = notes.join(' ');
  }

  /** Bind this thread to a project ('' unbinds). A thread-less LOL Vibe gets a new thread first. @param {string} id */
  async function bind(id) {
    if (id && !app.state.threadId && app.controller) {
      app.controller.newThread();
      if (app.work) app.work.open('project');
    }
    if (app.work && typeof app.work.setStudio === 'function') app.work.setStudio({ projectId: id || null });
    if (id) await preferGoodModel();
  }

  form.addEventListener('submit', (/** @type {Event} */ ev) => {
    ev.preventDefault();
    const name = nameIn.value.trim();
    if (!name) { nameIn.focus(); return; }           // the button with no name did nothing at all: show where it goes
    if (!app.projects) return;
    createBtn.disabled = true;
    void app.projects.create({ name, kind: 'dom' }).then((/** @type {any} */ r) => {
      createBtn.disabled = false;
      if (r && r.ok) { nameIn.value = ''; void bind(r.project.id); } else status.textContent = String((r && r.message) || '');
    });
  });

  /** Everything the panel shows follows (thread, projectId). @param {any} ctx */
  async function load(ctx) {
    epoch += 1;
    const mine = epoch;
    thread = ctx && ctx.thread ? ctx.thread : thread;
    // The binding comes from this ctx: its studio, else ITS thread's. Not from `thread` kept from an earlier ctx: a new
    // chat has none yet, and the chat it came from bound it back to that project on Other project (2026-12-23).
    const own = ctx && ctx.thread;
    const id = (ctx && ctx.studio && ctx.studio.projectId) || (own && own.studio && own.studio.projectId) || '';
    // The git address too: one typed for the last project is not this one's (loadRemote fills an empty field).
    if (id !== projectId) { exporting.close(); documents.close(); projectId = id; openFile = ''; files = []; serveUrl = ''; area.value = ''; openText = ''; codeName.textContent = ''; tab = 'preview'; remoteIn.value = ''; shownRemote = ''; cmdWhy = ''; }
    planSeen(app.state && app.state.threadId, !!projectId);
    empty.hidden = !!projectId;
    main.hidden = !projectId;
    paintModel();
    void install.check();
    if (!projectId) { unmountFrame(); await paintEmpty(); return; }
    const meta = app.projects ? await app.projects.meta(projectId) : null;
    if (mine !== epoch) return;
    projectName = meta && meta.ok ? meta.project.name : projectId;
    nameEl.textContent = projectName;
    if (door) {
      // Asked every time: main answers from its cache, and says whether this project is shared on the LAN.
      const s = await door.serve(projectId);
      if (mine !== epoch) return;
      serveUrl = s && s.ok ? s.url : '';
      lanUrls = s && s.ok && Array.isArray(s.lan) ? s.lan : []; lanMoved = !!(s && s.moved);
      const st = typeof door.status === 'function' ? await door.status() : null;
      if (mine !== epoch) return;
      computerOk = !!(st && st.computer);
    }
    paintShare();
    paintKeep();
    paintComputer();
    paintRun();
    paintCmd();
    paintSched();
    // The folder was moved or deleted outside LlmOnLan: say so, rather than an empty list and "no index.html yet".
    if (meta && !meta.ok && meta.code === 'E_MISSING') shareNote.textContent = t('project.gone');
    browser.href = serveUrl || '#';
    browser.hidden = !serveUrl;
    await refreshFiles();
    if (mine !== epoch) return;
    paintTabs();
    paintChanges();
    mountFrame();
  }

  // A reply finished on this thread: the agent may have changed the folder.
  const onEnd = (/** @type {any} */ p) => {
    const m = p && p.message;
    if (!projectId || !m || !thread || m.threadId !== thread.id) return;
    reloads += 1;
    void refreshFiles().then(() => {
      paintChanges(); mountFrame(true);
      void refreshOpen();
      if (tab === 'history') { picked = ''; void loadHistory(); }
    });
  };
  const off = app.bus.on(EV.STREAM_END, onEnd);
  // The picker announces every change of the effective model on #chat-model (ui/model-picker.mjs announce()).
  const onModel = () => paintModel();
  doc.addEventListener('lolchat:model', onModel);
  // A picture or an SVG handed over (app/pictures.mjs): the Files list shows it at once, not at the next reply's end.
  const onRefs = (/** @type {any} */ e) => { if (projectId && e && e.detail && e.detail.projectId === projectId) void refreshFiles(); };
  doc.addEventListener('lolchat:project-files', onRefs);
  // The page called prompt(), which this app does not have (src/preload/index.ts): said here, the page cannot.
  const win = doc.defaultView;
  const onPrompt = (/** @type {MessageEvent} */ e) => { if (frame && servedTalk(frame).from(e) && e.data && e.data.lol === 'prompt') previewNote.textContent = t('project.noPrompt'); };
  if (win) win.addEventListener('message', onPrompt);

  return {
    show(/** @type {any} */ ctx) { visible = true; void load(ctx); },
    hide() { visible = false; unmountFrame(); },
    onThread(/** @type {any} */ ctx) { void load(ctx); },
    destroy() {
      visible = false;
      epoch += 1;
      unmountFrame();
      if (sandbox) { sandbox.destroy(); sandbox = null; }
      if (typeof off === 'function') off();
      install.off();
      offSchedules();
      doc.removeEventListener('lolchat:model', onModel);
      doc.removeEventListener('lolchat:project-files', onRefs);
      if (win) win.removeEventListener('message', onPrompt);
      doc.removeEventListener('pointerdown', onDownMore, true);
      doc.removeEventListener('pointerdown', onDownFiles, true);
      if (sizeWatch) sizeWatch.disconnect();
      closeAnnotate();
      host.replaceChildren();
    },
    debug: {
      state: () => ({ projectId, projectName, files: files.map((f) => f.path), tab, openFile, serveUrl, lan: lanUrls.slice(), planFirst: !!projectId && planFirst(String((app.state && app.state.threadId) || '')), keepGoing: !!projectId && keepGoing(projectId), useComputer: !!projectId && computerOk && useComputer(projectId), computerOk, runCode: !!projectId && runCode(projectId), schedule: projectId ? scheduleOf(projectId) : null, history: commits.map((c) => c.message), frame: frame ? frame.getAttribute('src') : null, graph: graphLive ? graphLive.state() : null }),
    },
  };
}
