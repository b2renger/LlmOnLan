// @ts-check
// The one door to the main process (studio plan §3.8.5, lint rule 10). NOTHING else in the chat
// tree may name `window.lol`, `lol.projects` or `ipcRenderer` — if a second module ever needs the
// main process, it goes through here or it does not happen.
//
// What this adds on top of the raw IPC:
//   - normalisation: every answer is {ok:true,...} or {ok:false, code, message}; a rejected invoke,
//     a missing handler and a garbled reply all become E_IO instead of a thrown error;
//   - degradation: with no `window.lol.projects` (an older shell binary, or the harness without the
//     compiled main output) the SAME interface is served from projects/memory.mjs, `kind()` says
//     'memory', and `notice()` hands every surface the one sentence it should show;
//   - a plain sentence per error code when main's answer has none (normalise), so no panel prints a raw E_*.
import { createMemoryProjects } from './memory.mjs';
import { t } from '../core/i18n.mjs';
import '../strings/projects.en.mjs';

const OPS = Object.freeze([
  'root', 'list', 'create', 'meta', 'update', 'forget', 'listFiles', 'read', 'readBinary',
  'write', 'writeBinary', 'remove', 'reveal', 'open', 'path',
]);

// The error codes we know, and the string key each one shows. A literal map, so lint rule 5 can
// see that every key a person could read really exists in strings/projects.en.mjs.
const ERR_KEY = {
  E_ROOT: 'projects.err_E_ROOT',
  E_ID: 'projects.err_E_ID',
  E_PATH: 'projects.err_E_PATH',
  E_EXT: 'projects.err_E_EXT',
  E_SIZE: 'projects.err_E_SIZE',
  E_QUOTA: 'projects.err_E_QUOTA',
  E_RATE: 'projects.err_E_RATE',
  E_MISSING: 'projects.err_E_MISSING',
  E_LOCKED: 'projects.err_E_LOCKED',
  E_CONFLICT: 'projects.err_E_CONFLICT',
  E_IO: 'projects.err_E_IO',
};
const CODES = new Set(Object.keys(ERR_KEY));

/** The preload's `lol` object, or null outside the app. The ONLY place the rule-10 token is read. */
function preloadRoot() {
  try {
    return typeof window !== 'undefined' && window.lol ? /** @type {any} */ (window.lol) : null;
  } catch {
    return null;   // a preload that throws on property access is a preload we do not have
  }
}

/**
 * One property of the preload's `lol` object, or null on a build that predates it or lacks any of `ops`.
 * @param {string} name @param {readonly string[]} ops
 */
function preloadProp(name, ops) {
  try {
    const root = preloadRoot();
    const api = root ? root[name] : null;
    if (!api || typeof api !== 'object') return null;
    for (const op of ops) if (typeof api[op] !== 'function') return null;
    return api;
  } catch {
    return null;   // a preload that throws on property access is a preload we do not have
  }
}

/** The preload's `projects` property, or null on a build that predates it. */
function door() {
  return preloadProp('projects', OPS);
}

/** What the Computer's debug log may ask of the main process (COMPUTER_PLAN addendum KG). */
const LOG_OPS = Object.freeze(['start', 'append', 'stop', 'mark', 'reveal', 'status']);

/**
 * The debug-log door (K7): the SAME rules as the projects door — every answer is {ok:true,...} or
 * {ok:false, code, message}, a rejected invoke becomes E_IO, and on a shell without the
 * `debugLog` property this returns null, so the Record switch is HIDDEN rather than dead.
 * @returns {null | {start(header: string): Promise<any>, append(text: string): Promise<any>,
 *   stop(footer?: string): Promise<any>, mark(): Promise<any>, reveal(): Promise<any>, status(): Promise<any>}}
 */
export function debugLogDoor() {
  const api = preloadProp('debugLog', LOG_OPS);
  if (!api) return null;
  /** @param {any} r */
  const shape = (r) => (r && typeof r === 'object' && (r.ok === true || typeof r.code === 'string')
    ? r : { ok: false, code: 'E_IO', message: 'no answer from the main process' });
  /** @param {string} op @param {any[]} args */
  const call = (op, args) => Promise.resolve()
    .then(() => api[op](...args))
    .then(shape, (/** @type {any} */ e) => ({ ok: false, code: 'E_IO', message: String(e && e.message ? e.message : e) }));
  return {
    start: (header) => call('start', [header]),
    append: (text) => call('append', [text]),
    stop: (footer) => call('stop', footer === undefined ? [] : [footer]),
    mark: () => call('mark', []),
    reveal: () => call('reveal', []),
    status: () => call('status', []),
  };
}

/**
 * The Fetch box's door (ecosystem plan v2 §4.2): ONE capped GET, run and checked in the main process
 * (src/main/io.ts: http(s) only, never this machine or link-local, never the farm's ports, ≤ 1 MB of
 * text). Every answer is {ok:true, url, status, contentType, text, bytes} or {ok:false, code,
 * message, status?}; on a shell without the `io` property this returns null, so the box can say why.
 * @returns {null | {get(url: string, opts?: {hosts?: string[]}): Promise<any>}}
 */
export function ioDoor() {
  const api = preloadProp('io', ['get']);
  if (!api) return null;
  return {
    get: (url, opts) => Promise.resolve()
      .then(() => (opts ? api.get(url, opts) : api.get(url)))
      .then((r) => (r && typeof r === 'object' && (r.ok === true || typeof r.code === 'string')
        ? r : { ok: false, code: 'E_NET', message: 'no answer from the main process' }),
      (e) => ({ ok: false, code: 'E_NET', message: String(e && e.message ? e.message : e) })),
  };
}

/**
 * What a Watch box needs to see (src/main/senses.ts): its engines and models, by name, checked by main. null on a shell
 * without it. `missing` is null when one of the files is not in this version. @returns {null | {missing(names: string[]): Promise<number|null>, read(name: string): Promise<any>, onProgress(fn: (name: string, got: number) => void): void}}
 */
export function sensesDoor() {
  const api = preloadProp('senses', ['missing', 'read', 'onProgress']);
  if (!api) return null;
  return {
    missing: (names) => Promise.resolve().then(() => api.missing(names)).then((n) => (n === null ? null : Number(n) || 0), () => 0),
    read: (name) => Promise.resolve().then(() => api.read(name))
      .then((r) => (r && typeof r === 'object' ? r : { ok: false, code: 'E_NET' }), (e) => ({ ok: false, code: 'E_DISK', message: String(e && e.message ? e.message : e) })),
    onProgress: (fn) => api.onProgress(fn),
  };
}

/**
 * The outputs door (ecosystem plan v2 §3.5): the Send box and the run bar's arm/panic control reach
 * the ONE choke point in main (src/main/outputs.ts) through here. null on a shell without it.
 * @returns {null | {send(req: any): Promise<any>, arm(on: boolean): Promise<boolean>, armed(): Promise<boolean>, panic(): Promise<any>}}
 */
export function outputsDoor() {
  const api = preloadProp('io', ['send', 'arm', 'armed', 'panic']);
  if (!api) return null;
  /** @param {string} op @param {any[]} args @param {any} fallback */
  const call = (op, args, fallback) => Promise.resolve().then(() => api[op](...args)).catch(() => fallback);
  return {
    send: (req) => call('send', [req], { ok: false, code: 'E_SEND', message: 'no answer from the main process' }),
    arm: (on) => call('arm', [!!on], false),
    armed: () => call('armed', [], false),
    panic: () => call('panic', [], { ok: false }),
  };
}

/**
 * The Home boxes' door (src/main/homeAssistant.ts, docs/HOME_ASSISTANT.md): read the devices a person picked, list the
 * home and a device's actions for Choose…, and one command — which main checks by every rule and keeps a dry run unless
 * the Computer's outputs are armed AND home commands are allowed. The token stays in main. Every answer is an object
 * with `ok` (read, entities, actions) or a `code` (command); a rejected invoke becomes {ok:false, code:'offline'}.
 * null on a shell without it.
 * @returns {null | {read(ids: string[], hours: number): Promise<any>, entities(): Promise<any>, actions(id: string): Promise<any>, command(req: {entity_id: string, action: string, data?: any}): Promise<any>}}
 */
export function homeDoor() {
  const api = preloadProp('home', ['read', 'entities', 'actions', 'command']);
  if (!api) return null;
  /** @param {string} op @param {any[]} args */
  const call = (op, args) => Promise.resolve().then(() => api[op](...args))
    .then((r) => (r && typeof r === 'object' ? r : { ok: false, code: 'offline', message: 'no answer from the main process' }),
      (e) => ({ ok: false, code: 'offline', message: String(e && e.message ? e.message : e) }));
  return {
    read: (ids, hours) => call('read', [Array.isArray(ids) ? ids.map(String) : [], Number(hours) || 0]),
    entities: () => call('entities', []),
    actions: (id) => call('actions', [String(id || '')]),
    command: (req) => call('command', [req]),
  };
}

/**
 * The Computer's MCP server (src/main/mcp.ts): main carries a tool call to the page, the page answers.
 * null outside the app.
 * `published` hands main the tools a person's published graphs make (computer/published.mjs). `onPage`/`pageLine`: a
 * project's page asks for a graph (src/main/pageGraphs.ts), answered by lines {step} … then {out} or {error}.
 * @returns {{onCall: (fn: (msg: any) => void) => void, answer: (id: string, out: any) => Promise<any>, published: (list: any[]) => void, onPage: (fn: (msg: any) => void) => void, pageLine: (id: string, line: any) => void}|null}
 */
export function mcpDoor() {
  const api = preloadProp('mcp', ['onCall', 'answer']);
  if (!api) return null;
  return {
    onCall: (fn) => { try { api.onCall(fn); } catch { /* no main */ } },
    answer: (id, out) => Promise.resolve().then(() => api.answer(String(id), out)).catch(() => false),
    published: (list) => { try { api.published(list); } catch { /* an older shell: no published graphs */ } },
    onPage: (fn) => { try { api.onPage(fn); } catch { /* an older shell: no page asks */ } },
    pageLine: (id, line) => { try { api.pageLine(String(id), line); } catch { /* the page then hears the silence */ } },
  };
}

/**
 * USB serial's port chooser (P3a-2, src/main/serial.ts): main forwards the plugged-in boards when the
 * page's Web Serial asks for one; the page answers with the person's pick. null outside the app.
 * @returns {{onChoose: (fn: (list: any[]) => void) => void, chosen: (portId: string) => Promise<any>}|null}
 */
export function serialDoor() {
  const api = preloadProp('serial', ['onChoose', 'chosen']);
  if (!api) return null;
  return {
    onChoose: (fn) => { try { api.onChoose(fn); } catch { /* no main: nothing to choose */ } },
    chosen: (portId) => Promise.resolve().then(() => api.chosen(String(portId || ''))).catch(() => false),
  };
}

/**
 * The page's own window (VIBE_PAGE_PLAN step 2, src/main/pageWindow.ts): for render/page-panel.mjs beside the chat and
 * chat/page-window.mjs in that window, the preload's page-window calls and the theme's `getSettings`, each present only
 * when the preload has it. null outside the app. (They read `(window).lol` themselves until night n° 24, which lint rule
 * 10's pattern did not see.)
 * @returns {null | {pageWindowOpen?: Function, onPageWindow?: Function, pageWindowReady?: Function,
 *   pageWindowEdits?: Function, getSettings?: Function}}
 */
export function pageWindowDoor() {
  const root = preloadRoot();
  if (!root) return null;
  /** @type {any} */ const out = {};
  for (const k of ['pageWindowOpen', 'onPageWindow', 'pageWindowReady', 'pageWindowEdits', 'getSettings']) {
    if (typeof root[k] === 'function') out[k] = (/** @type {any[]} */ ...a) => root[k](...a);
  }
  return out;
}

/**
 * The window this page is in, brought forward by main (D-C7, src/main/util.ts bringForward): out of the taskbar, shown,
 * focused. Always resolves, true when main did it. null outside the app (the caller falls back to window.focus()).
 * @returns {{forward: () => Promise<boolean>}|null}
 */
export function windowDoor() {
  const api = preloadProp('appWindow', ['forward']);
  if (!api) return null;
  return { forward: () => Promise.resolve().then(() => api.forward()).then((r) => r === true, () => false) };
}

/** A sandbox frame of this page stopped answering: main ends its process, now (src/main/pageWindow.ts endGuest). False
 * outside the app, where the browser ends it in its own time. @param {string} name the frame's name @returns {boolean} */
export function endGuest(name) {
  const api = preloadProp('appWindow', ['endGuest']);
  try { return !!api && api.endGuest(name) === true; } catch { return false; }
}

/**
 * The IDE's coding agent (src/main/studio.ts, docs/plans/IDE_PLAN.md): a prompt names a project id, a thread, a model and
 * the turn's own id — never a path, a URL or a password (the farm is main's). A turn's records arrive on onEvent,
 * tagged with that id. Every answer is {ok:true,...} or {ok:false, code, message}. null outside the app.
 * @returns {null | {prompt(o: any): Promise<any>, tell?: (o: any) => Promise<any>, stop(): Promise<any>, status(): Promise<any>,
 *   serve(projectId: string): Promise<any>, share(projectId: string, on: boolean): Promise<any>, install(): Promise<any>,
 *   history(projectId: string): Promise<any>, changes(projectId: string, oid: string): Promise<any>,
 *   commit(projectId: string, message: string): Promise<any>, restore(projectId: string, oid: string): Promise<any>,
 *   remote(projectId: string, url?: string): Promise<any>, token(projectId: string, token: string|null): Promise<any>,
 *   push(projectId: string): Promise<any>, pull(projectId: string): Promise<any>, capture(rect: any): Promise<any>,
 *   answer(o: any): Promise<any>, canCommand(projectId: string): Promise<any>, commands(): Promise<any>, commandsOff(projectId: string): Promise<any>,
 *   documents(what: string, id: string, ...args: any[]): Promise<any>, onEvent(fn: (msg: any) => void): void}}
 */
export function studioDoor() {
  const api = preloadProp('studio', ['prompt', 'stop', 'status', 'serve', 'onEvent']);
  if (!api) return null;
  /** @param {string} op @param {any[]} args */
  const call = (op, args) => Promise.resolve()
    .then(() => api[op](...args))
    // A refusal with words and no code (documents.ts, capture.ts) is an answer: its words are what the person reads.
    .then((r) => (r && typeof r === 'object' && (r.ok === true || typeof r.code === 'string' || typeof r.message === 'string')
      ? (r.ok === true ? r : { code: 'E_IO', ...r }) : { ok: false, code: 'E_IO', message: 'no answer from the main process' }),
    (e) => ({ ok: false, code: 'E_IO', message: String(e && e.message ? e.message : e) }));
  /** An op an older shell may lack. @param {string} op @param {any[]} args */
  const opt = (op, args) => (typeof api[op] === 'function' ? call(op, args)
    : Promise.resolve({ ok: false, code: 'E_RUNTIME', message: 'this app is too old for that' }));
  return {
    prompt: (o) => call('prompt', [o]),
    // Optional: an older shell cannot hear a sentence while its agent works ("Tell it").
    ...(typeof api.tell === 'function' ? { tell: (/** @type {any} */ o) => call('tell', [o]) } : {}),
    stop: () => call('stop', []),
    status: () => call('status', []),
    serve: (projectId) => call('serve', [String(projectId)]),
    // Optional, like install: an older shell cannot share on the LAN.
    share: (projectId, on) => (typeof api.share === 'function' ? call('share', [String(projectId), !!on])
      : Promise.resolve({ ok: false, code: 'E_RUNTIME', message: 'this app cannot share a project on the LAN' })),
    // Optional too: the coding agent's skills, each with a switch (SKILL_SWITCH_PLAN, studio.ts listSkills/moveSkill).
    skills: () => (typeof api.skills === 'function' ? call('skills', []) : Promise.resolve({ ok: false, code: 'E_RUNTIME', message: 'this app cannot list the skills' })),
    switchSkill: (name, on) => (typeof api.switchSkill === 'function' ? call('switchSkill', [String(name), !!on]) : Promise.resolve({ ok: false, code: 'E_RUNTIME', message: 'this app cannot switch a skill' })),
    openSkills: () => (typeof api.openSkills === 'function' ? call('openSkills', []) : Promise.resolve({ ok: false, code: 'E_RUNTIME', message: 'this app cannot open the skills folder' })),
    // "Let the agent run commands" (src/main/agentCommand.ts): main asks, by a record; this only carries the answer to that one question.
    answer: (o) => opt('answer', [o]),
    // "Compact now" (VIBE_CONTEXT_PLAN): the agent sums up what it holds of one chat; the person's Stop of that.
    compact: (o) => opt('compact', [o]),
    compactStop: () => opt('compactStop', []),
    canCommand: (projectId) => opt('canCommand', [String(projectId)]),
    commands: () => opt('commands', []),
    commandsOff: (projectId) => opt('commandsOff', [String(projectId)]),
    // Optional too: the project's history (src/main/projectGit.ts).
    history: (projectId) => opt('history', [String(projectId)]),
    changes: (projectId, oid) => opt('changes', [String(projectId), String(oid)]),
    commit: (projectId, message) => opt('commit', [String(projectId), String(message)]),
    restore: (projectId, oid) => opt('restore', [String(projectId), String(oid)]),
    // The remote: its address (set with `url`), the token (write-only: the page never reads one back), push, pull.
    remote: (projectId, url) => opt('remote', url === undefined ? [String(projectId)] : [String(projectId), String(url)]),
    token: (projectId, token) => opt('token', [String(projectId), token == null ? null : String(token)]),
    push: (projectId) => opt('push', [String(projectId)]),
    pull: (projectId) => opt('pull', [String(projectId)]),
    // "Export as an app…" (src/main/exportApp.ts): what would go, then the folder; the page never learns where.
    exportPlan: (projectId) => opt('exportPlan', [String(projectId)]),
    exportApp: (projectId, o) => opt('exportApp', [String(projectId), o]),
    // The folder of documents of a project, or of an Agent box (src/main/documents.ts): state, choose, accept, stop, again, forget, open; refresh, ask and boxes
    // for LOL Computer. This page never learns where it is.
    documents: (what, id, ...args) => opt('documents', [String(what), String(id), ...args]),
    // VIBE_ANNOTATE: the window's own pixels in a rectangle (src/main/capture.ts). Optional: an older shell has none.
    capture: (rect) => (typeof api.capture === 'function' ? call('capture', [rect])
      : Promise.resolve({ ok: false, code: 'E_RUNTIME', message: 'this app cannot picture the page' })),
    // Optional: a shell from before the runtime download has no install.
    install: () => (typeof api.install === 'function' ? call('install', [])
      : Promise.resolve({ ok: false, code: 'E_RUNTIME', message: 'this app cannot install the coding agent' })),
    onEvent: (fn) => { try { api.onEvent(fn); } catch { /* no main: no events */ } },
  };
}

/** Whatever came back over IPC, shaped like an answer. @param {any} r */
function normalise(r) {
  if (!r || typeof r !== 'object') return { ok: false, code: 'E_IO', message: t('projects.err_E_IO') };
  if (r.ok === true) return r;
  const code = typeof r.code === 'string' && CODES.has(r.code) ? r.code : 'E_IO';
  const message = typeof r.message === 'string' && r.message ? r.message : t(ERR_KEY[code]);
  return { ok: false, code, message };
}

/**
 * Build the façade. Exported for the unit tests, which drive it with an injected door instead of
 * the real `window.lol` (the rule-10 token appears exactly once, in door() above).
 * @param {any} api the real backend, or null for the memory fallback
 * @param {any} [fallback] the memory backend to use when `api` is null (injectable for tests)
 */
export function createProjects(api, fallback) {
  const backend = api || fallback || createMemoryProjects();
  const real = !!api;

  /** @param {string} op */
  const call = (op) => async (/** @type {any[]} */ ...args) => {
    try {
      return normalise(await backend[op](...args));
    } catch (err) {
      // An IPC rejection is a bug on the other side, not a user error: say E_IO and keep going.
      console.warn(`[lolchat] projects.${op} failed`, err);
      return { ok: false, code: 'E_IO', message: t('projects.err_E_IO') };
    }
  };

  /** @type {any} */
  const out = {
    kind: () => (real ? 'real' : 'memory'),
    /** The one sentence a project surface shows when nothing is saved to disk (null when it is). */
    notice: () => (real ? null : t('projects.memoryNotice')),
  };
  for (const op of OPS) out[op] = call(op);
  return out;
}

/**
 * Render the degradation sentence into `host` (and nothing at all when the folder is real).
 * @param {HTMLElement} host @param {any} projects @returns {HTMLElement|null}
 */
export function renderNotice(host, projects) {
  const text = projects && typeof projects.notice === 'function' ? projects.notice() : null;
  if (!host || !text) return null;
  const p = host.ownerDocument.createElement('p');
  p.className = 'chat-projects-notice';
  p.setAttribute('role', 'note');
  p.textContent = text;
  host.appendChild(p);
  return p;
}

/**
 * What the page saves when the app quits (src/preload's onAppQuitting; main waits for it, archive A5). null outside the
 * app or on a preload that predates it.
 * @returns {{onQuitting: (fn: () => unknown) => void}|null}
 */
export function quitDoor() {
  const root = preloadRoot();
  if (!root || typeof root.onAppQuitting !== 'function') return null;
  return { onQuitting: (fn) => root.onAppQuitting(fn) };
}

/**
 * What this page would lose at a quit, written now. The LOL Vibe reply on its way (archive A5), and what waits up to 500 ms
 * for a pause: a draft, a chat's settings, the code being typed, the open graph. Then the store's queue. A quit can be
 * faster than that pause: Cmd+Q on a Mac asks nothing, and stopping Open WebUI does not always give the page that long (a
 * real client lost a draft so, 2026-12-31: the release check's A5).
 * The chat and the Computer each call it with their own app, which holds only some of these. @param {any} app
 */
export async function saveAtQuit(app) {
  const { controller, drafts, work, page, drawer, host, repo } = app;
  await Promise.allSettled([
    async () => controller && controller.saveStreaming && controller.saveStreaming(),
    async () => drafts && drafts.flush(),
    async () => work && work.flush && work.flush(),
    async () => page && page.flush && page.flush(),
    async () => { try { if (drawer && drawer.flush) drawer.flush(); } finally { if (host) await host.store.flush(); } },
  ].map((save) => save()));
  if (repo && repo.flush) await repo.flush();
}

/** @param {any} app */
export function install(app) {
  app.projects = createProjects(door());
  app.projects.renderNotice = (/** @type {HTMLElement} */ host) => renderNotice(host, app.projects);
  const quit = quitDoor();
  if (quit) quit.onQuitting(() => saveAtQuit(app));
}

/** A film's shots changed by hand in EffectCraft or AniCraft (src/main/handWork.ts), or null on a build without it. */
export function handDoor() { return preloadProp('hand', ['apps', 'watch', 'base', 'open', 'onEvent']); }
/** The tables a person gave to a film (src/main/tables.ts), or null on a build without it. */
export function tablesDoor() { return preloadProp('tables', ['of', 'add', 'remove', 'seen']); }
/** Is there, in this project, a picture or a clip that was made of a table? No answer is a yes. @param {string} projectId */
export async function madeOfTable(projectId) { const door = tablesDoor(); return !!door && await door.seen(projectId).catch(() => true) !== false; }
/** A film's tables, without their rows. @param {string} projectId @returns {Promise<{id: string, name: string, columns: {name: string, kind: string, unit: string}[], rows: number}[]>} */
export async function tablesOf(projectId) { const door = tablesDoor(); const l = door && projectId ? await door.of(projectId).catch(() => null) : null; return Array.isArray(l) ? l : []; }
/** What the person's own hand writes in a project, the last of it: the list of a film (ui/film-panel.mjs), a file saved in the Code tab, or the whole folder at *Go back* and *Pull*. Kept here: a panel goes at each change of tab, its write does not. @type {Map<string, Promise<any>>} */ const hands = new Map();
/** Written after what is being written there; a write that fails is told to who asked for it, not to who waits. @param {string} projectId @param {() => Promise<any>} write @returns {Promise<any>} */
export function writeByHand(projectId, write) { const p = (hands.get(projectId) || Promise.resolve()).then(write, write); hands.set(projectId, p.catch(() => {})); return p; }
/** Who reads what a person sees of a project waits for this first. @param {string} projectId @returns {Promise<any>|undefined} */
export const lastByHand = (projectId) => hands.get(projectId);
/** What the person had set in a film and a reply wrote over, while it is put back (ui/film-panel.mjs ▸ STREAM_END). Of every film together: two chats can hold the same one. @type {Set<Promise<any>>} */ const endings = new Set();
/** @param {Promise<any>} work one that fails is over too @returns {Promise<any>} */
export function ending(work) { const p = work.catch(() => {}).then(() => { endings.delete(p); }); endings.add(p); return p; }
/** Who begins from a film, or writes in its folder, just after a reply waits for this first. Before `writeByHand`, never inside it: the putting back itself waits for the last write by hand. @returns {Promise<any>|undefined} */
export const lastEnding = () => (endings.size ? Promise.all(endings) : undefined);
/** A film's shot made by ComfyQ (src/main/shotJobs.ts), or null on a build without it. */
export function shotsDoor() { return preloadProp('shots', ['cards', 'guide', 'tables', 'blender', 'of', 'make', 'stop', 'took', 'scenes', 'scene', 'sceneStop', 'onEvent']); }
