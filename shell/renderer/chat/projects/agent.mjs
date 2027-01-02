// @ts-check
// A LOL Vibe reply written by the IDE's coding agent (docs/plans/IDE_PLAN.md). The agent — DeepSeek Harness, run by the
// main process in the thread's project folder on the thread's model — answers in records, not tokens; this file
// turns them into the SAME shape net/run.mjs's startGeneration hands the controller ({done, abort}, onTail /
// onCheckpoint with {content, reasoning}), so the reply keeps the message tree, the stream view, Stop and the seat.
//   content   = what the agent said (its text blocks)
//   reasoning = its steps, one line each ("→ edit index.html ✓ (1 change)") — the reply's collapsible block
//   changes   = every edit it made ({path, oldText, newText}) and created: the files it made — the Changes tab
import { studioDoor } from './bridge.mjs';
import { profileFor } from './models.mjs';
import { classifyHttp } from '../net/errors.mjs';
import { t } from '../core/i18n.mjs';
import '../strings/agent.en.mjs';
import { offered } from './offered.mjs';

const RECAP_MAX = 6000;   // characters of earlier turns a fresh agent session starts with

/**
 * The recap a fresh agent session starts with: the thread before this prompt, newest kept, each turn clipped.
 * @param {Array<{role: string, content?: string, told?: Array<{text: string, heard: boolean}>}>} path the thread's messages BEFORE the new prompt
 * @param {boolean} [subject] a film whose folder has its subject whole, in the person's words (subject.md): the recap names it
 * @returns {string} '' when there is nothing earlier
 */
export function buildRecap(path, subject = false) {
  const lines = [];
  let room = RECAP_MAX;
  for (let i = path.length - 1; i >= 0 && room > 0; i--) {
    const m = path[i];
    const text = String((m && m.content) || '').trim();
    if (!m || (m.role !== 'user' && m.role !== 'assistant')) continue;
    const clip = (/** @type {string} */ x) => (x.length > 1200 ? `${x.slice(0, 1200)}…` : x);
    // What the person said while this reply was written ("Tell it") comes before it: it answers that too. One the agent
    // has not read is not history yet: it goes with the message (unread, below).
    const told = m.role === 'assistant' ? (m.told || []).filter((x) => x.heard).map((x) => t('agent.recapPerson', { text: clip(x.text) })) : [];
    if (text) told.push(m.role === 'user' ? t('agent.recapPerson', { text: clip(text) }) : t('agent.recapYou', { text: clip(text) }));
    if (!told.length) continue;
    const line = told.join('\n');
    if (line.length > room && lines.length) break;
    lines.unshift(line);
    room -= line.length;
  }
  return lines.length ? [t('agent.recapHead'), ...(subject ? [t('agent.recapSubject')] : []), ...lines, '', t('agent.recapNow')].join('\n') : '';
}

/**
 * "Tell it" (SPEAK_WHILE_IT_WORKS_PLAN): the replies that hold a sentence the agent never read (it was stopped, or failed,
 * or the app closed). It goes with the next message, before it, so the person never writes it twice.
 * @param {any[]} path @returns {{messages: any[], text: string}}
 */
export function unread(path) {
  const messages = (path || []).filter((m) => m && m.role === 'assistant' && (m.told || []).some((/** @type {any} */ x) => !x.heard));
  const said = messages.flatMap((m) => m.told.filter((/** @type {any} */ x) => !x.heard)).map((x) => t('agent.toldBefore', { text: x.text }));
  return { messages, text: said.length ? `${said.join('\n')}\n\n` : '' };
}

/** A fresh turn's state. */
export function emptyTurn() {
  return {
    // "Tell it": what the person said while it works, and whether the agent has read it.
    /** @type {Array<{id: string, text: string, heard: boolean}>} */ told: [],
    // sawToolCalls stays false: to the controller it means a farm tool call it cannot run, which is not this.
    content: '', reasoning: '', contentDeltas: 0, sawToolCalls: false,
    /** @type {Array<{path: string, oldText: string, newText: string}>} */ changes: [],
    /** @type {string[]} */ created: [],
    // The tool `files` moved, copied, deleted or made a folder. Its files are never in `changes` nor `created`: a program in
    // those passes for one the agent wrote, and a film gives it to Blender (ui/film-panel.mjs written).
    filed: false,
    // "Let the agent run commands": each command it asked for, in main's words, and what became of it. `printed` is never saved with the chat
    // (docs/context/privacy.md: what it printed stays with the farm's conversation and the agent's copy, not in a third place).
    /** @type {Array<{id: string, state: 'asked'|'running'|'no'|'done', command: string, why: string, project: string, ok?: boolean, how?: string, printed?: string}>} */ commands: [],
    // Its memory filled up and dsh compacted it by itself (VIBE_CONTEXT_PLAN). `summary`, what it goes on from, is never saved with the chat: it can quote
    // what a command printed, and after a restart the agent does not hold it any more.
    /** @type {Array<{id: string, by: 'itself'|'person', before: number, after: number, trimmed: boolean, summary?: string}>} */ compacted: [],
    /** @type {Record<string, {name: string, target: string}>} */ calls: {},
    // The tool call under way, for the live line (VIBE_REDESIGN_PLAN B): set by its call, cleared by its result.
    /** @type {{name: string, target: string}|null} */ current: null,
    outTokens: 0, stopReason: /** @type {string|null} */ (null), end: /** @type {string|null} */ (null),
    // "Keep going until done": the goal's phase, its round cap, the rounds dsh started, why it is blocked.
    goal: /** @type {string|null} */ (null), goalMax: 0, rounds: 0, blocked: '',
  };
}

/**
 * Fold one record from main into the turn (pure: returns the same object, changed).
 * @param {ReturnType<typeof emptyTurn>} s @param {any} rec
 */
export function applyRecord(s, rec) {
  if (!rec || typeof rec !== 'object') return s;
  const line = (/** @type {string} */ l) => { s.reasoning = s.reasoning ? `${s.reasoning}\n${l}` : l; };
  if (rec.kind === 'step') {
    const thought = String(rec.reasoning || '').trim();
    if (thought) line(thought);
    const text = String(rec.text || '').trim();
    if (text) { s.content = s.content ? `${s.content}\n\n${text}` : text; s.contentDeltas += 1; }
    if (Number.isFinite(rec.outTokens)) s.outTokens += rec.outTokens;
    s.stopReason = rec.stopReason || s.stopReason;
  } else if (rec.kind === 'call') {
    s.calls[String(rec.callId)] = { name: String(rec.name || ''), target: String(rec.target || '') };
    s.current = s.calls[String(rec.callId)];
  } else if (rec.kind === 'result') {
    const c = s.calls[String(rec.callId)] || { name: 'tool', target: '' };
    s.current = null;
    const diffs = Array.isArray(rec.diffs) ? rec.diffs : [];
    if (rec.ok) {
      const n = diffs.length;
      line(t('agent.stepOk', { name: c.name, target: c.target }).trim() + (n === 1 ? ' ' + t('agent.stepChanges', { n }) : n > 1 ? ' ' + t('agent.stepChangesMany', { n }) : ''));
      for (const d of diffs) s.changes.push({ path: String(d.path || ''), oldText: String(d.oldText || ''), newText: String(d.newText || '') });
      if (rec.created && c.target && !s.created.includes(c.target)) s.created.push(c.target);
      if (/^(move|copy|delete|make folder)$/.test(c.name)) s.filed = true;
    } else {
      line(t('agent.stepFailed', { name: c.name, target: c.target, error: String(rec.error || '').split('\n')[0] }));
    }
  } else if (rec.kind === 'compacting') {
    s.current = { name: 'compact', target: '' };
  } else if (rec.kind === 'compacted') {
    s.current = null;
    if (rec.why) { if (!s.reasoning.includes(t('agent.compactFailed'))) line(t('agent.compactFailed')); return s; }   // dsh tries again at each step
    s.compacted.push(compactedOf(rec, 'itself'));
    line(t('agent.compacted'));
  } else if (rec.kind === 'end') {
    s.end = String(rec.reason || '');
    // Cut at its token limit: main tells the agent, which goes on (studio.ts CUT_PROMPT); the step log says why nothing came.
    if (s.end === 'max-tokens' && !s.goal) line(t('agent.cut'));
  } else if (rec.kind === 'goal') {
    // "Keep going until done": dsh's goal as the model set it, then how it ended.
    const was = s.goal;
    s.goal = String(rec.phase || '');
    if (Number.isFinite(rec.max)) s.goalMax = Math.min(Number(rec.max), GOAL_ROUNDS);
    if (s.goal === 'active' && !was) line(t('agent.goalSet'));
    else if (s.goal === 'complete') line(t('agent.goalDone'));
    else if (s.goal === 'blocked') { s.blocked = String(rec.blocked || ''); line(t('agent.goalBlocked', { why: s.blocked || '—' })); }
  } else if (rec.kind === 'round') {
    s.rounds = Number(rec.n) || s.rounds;
    line(t('agent.round', { n: s.rounds, max: s.goalMax || GOAL_ROUNDS }));
  } else if (rec.kind === 'heard') {
    // "Tell it": the sentence is in what the model reads now; the step log keeps its place.
    const said = s.told.find((x) => x.id === String(rec.id));
    if (said && !said.heard) { said.heard = true; line(t('agent.heard')); }
  } else if (rec.kind === 'command') {
    let c = s.commands.find((x) => x.id === String(rec.id));
    if (!c) { c = { id: String(rec.id), state: 'asked', command: '', why: '', project: '' }; s.commands.push(c); }
    for (const k of ['state', 'command', 'why', 'project', 'ok', 'how', 'printed']) if (rec[k] !== undefined) /** @type {any} */ (c)[k] = rec[k];
  }
  return s;
}

/** One compaction, for the line under a reply. @param {any} r main's figures @param {'itself'|'person'} by */
export function compactedOf(r, by) {
  return { id: `c${Math.random().toString(36).slice(2, 12)}`, by, before: Number(r.before) || 0, after: Number(r.after) || 0, trimmed: r.trimmed === true, summary: String(r.summary || '') };
}

/** Main's cap on a loop's rounds (studio.ts GOAL_ROUNDS): the step log says "Round n of 10" even if the model asked for more. */
export const GOAL_ROUNDS = 10;

/** "Keep going until done", per project: a person's switch, off by default and forgotten at restart (like Share on the
 *  LAN) — a loop only ever runs because someone asked for it. */
const keep = new Set();
/** @param {string} projectId @param {boolean} on */
export function setKeepGoing(projectId, on) { if (on) keep.add(String(projectId)); else keep.delete(String(projectId)); }
/** @param {string} projectId */
export function keepGoing(projectId) { return keep.has(String(projectId)); }

/** "Use the Computer", per project: the same kind of switch — the agent gets the Computer's MCP tools (build and run
 *  graphs; devices only once a person arms the outputs). */
const computer = new Set();
/** @param {string} projectId @param {boolean} on */
export function setUseComputer(projectId, on) { if (on) computer.add(String(projectId)); else computer.delete(String(projectId)); }
/** @param {string} projectId */
export function useComputer(projectId) { return computer.has(String(projectId)); }

/** "Let the agent run its code", per project (VIBE_RUN_PLAN): the same kind of switch. The agent gets the tool `run`: its
 *  JavaScript, in a closed window of this app with no network, on a copy of the project's text files. */
const runs = new Set();
/** @param {string} projectId @param {boolean} on */
export function setRunCode(projectId, on) { if (on) runs.add(String(projectId)); else runs.delete(String(projectId)); }
/** @param {string} projectId */
export function runCode(projectId) { return runs.has(String(projectId)); }

/** "Let the agent run commands", per project (AGENT_COMMANDS_PLAN step 2): the same kind of switch. The agent gets the tool `command`, which asks;
 *  each command waits for a person's yes to it (answer below), and main runs it (src/main/agentCommand.ts). */
const commanders = new Set();
/** @param {string} projectId @param {boolean} on */
export function setRunCommands(projectId, on) { if (on) commanders.add(String(projectId)); else commanders.delete(String(projectId)); }
/** @param {string} projectId */
export function runCommands(projectId) { return offered.commands && commanders.has(String(projectId)); }

/** "Plan first", per thread (STUDENT_PLAN_MODE_PLAN as approved: beside the message box, one per chat; the default of
 *  n° 11's question 7, taken 2026-11-21): each message gets a plan and changes nothing — main's fence refuses every
 *  write while the agent plans — until the person approves it. Forgotten at restart. */
const plans = new Set();
/** @param {string} threadId @param {boolean} on */
export function setPlanFirst(threadId, on) { if (on) plans.add(String(threadId)); else plans.delete(String(threadId)); }
/** @param {string} threadId */
export function planFirst(threadId) { return !!threadId && plans.has(String(threadId)); }
/** The message "Go ahead" sends under a plan: a message that says exactly this is carried out, never planned again
 *  (so Regenerate on it carries out too), with or without its line on the language. No state between the click and the turn. @param {string} text */
export function isGoAhead(text) { const [head, ...rest] = String(text || '').trim().split('\n'); return head.trim() === t('agent.goAheadText') && rest.every((l) => l.startsWith('Answer in ')); }
/** One of our own messages, sent in the person's place and in English, with the line that keeps the agent's answer in their language: after it, an agent asked in French
 *  had answered in English. It quotes their first words; "the language of my other messages" was not enough for Glimmer (2027-01-01). A film of LOL Motion, whose first
 *  message is ours, says its language itself: that line, again. ponytail: a person who changes language on the way is answered in the first one.
 *  @param {string} text @param {Array<any>} path the conversation, as repo.getPath gives it */
export function inTheirLanguage(text, path) {
  const said = (path || []).filter((m) => m && m.role === 'user').map((m) => String(m.content || '').trim()).filter(Boolean);
  const film = said.map((s) => (/\nAnswer in [A-Z][^\n"“.]*\.$/.exec(s) || [])[0]).find(Boolean); if (film) return text + film;
  const own = (said[0] || '').replace(/\s+/g, ' '); return own ? `${text}\n${t('agent.theirLanguage', { words: own.length > 80 ? `${own.slice(0, 79)}…` : own })}` : text;
}

/** How a finished turn reads as a result, from its state and main's end. @param {ReturnType<typeof emptyTurn>} s @param {{reason: string, error?: string}} done */
export function resultOf(s, done) {
  const local = (/** @type {string} */ message, kind = 'local') => ({ kind, status: null, code: null, message, farmMessage: message, retryAfter: null });
  if (done.reason === 'stopped') return { status: 'aborted', abortedBy: 'user', error: null };
  if (done.reason === 'refused') return { status: 'error', error: local(done.error || t('agent.noApp')) };
  if (done.reason === 'error') return { status: 'error', error: local(done.error || t('agent.endedEarly', { reason: 'error' }), 'stream_error') };
  // Multi-user 1.6: the farm's seat gate refused a step (main reports the 429 as 'seats-full'; dsh no longer retries it).
  // The same seats_full a plain reply gets, so the seat-wait holds this reply and sends it again when a seat frees.
  // dsh writes pi-ai's "429: <the farm's error JSON>" (or "429 <its sentence>"); net/errors reads the sentence out.
  if (done.reason === 'seats-full') {
    const body = String(done.error || '').replace(/^429:?\s*/, '');
    const e = classifyHttp({ status: 429, bodyText: body });
    return { status: 'error', error: e.farmMessage || !body ? e : { ...e, message: body, farmMessage: body } };
  }
  // A loop that ended before its goal: what was done is kept (in the reply and the files), and the note says why.
  const LOOP_END = { 'max-tokens': 'agent.loopMaxTokens', stalled: 'agent.loopStalled', 'round-limit': 'agent.loopRoundLimit', blocked: 'agent.loopBlocked' };
  if (s.goal && done.reason in LOOP_END) {
    const why = t(/** @type {any} */ (LOOP_END)[done.reason], { max: s.goalMax || GOAL_ROUNDS, why: s.blocked || '—' });
    return { status: 'error', error: local(why, 'stream_error') };
  }
  if (done.reason === 'max-tokens' || (!s.content && /length|max/i.test(String(s.stopReason || '')))) return { status: 'error', error: local(t('agent.outOfRoom'), 'stream_error') };
  if (done.reason !== 'completed') return { status: 'error', error: local(t('agent.endedEarly', { reason: done.reason }), 'stream_error') };
  // No word: point to the Changes tab only when this reply changed or made a file (the tab shows the last reply's; for
  // one that changed nothing it says so). No tool call at all (Gemma 4 on Ollama sometimes only thinks, then stops): say
  // it did nothing, and how to go on.
  const changed = s.changes.length > 0 || s.created.length > 0;
  if (!s.content) s.content = changed ? t('agent.noAnswer') : s.filed ? t('agent.noAnswerFiles') : s.commands.some((c) => c.state === 'done') ? t('agent.noAnswerCommands') : Object.keys(s.calls).length ? t('agent.noAnswerNoChange') : t('agent.noAction');
  return { status: 'done', abortedBy: null, error: null };
}

/** @type {Map<string, (msg: any) => void>} */
const turns = new Map();
/** @type {Set<(p: any) => void>} */
const installers = new Set();
/** VIBE_PAGE_ERRORS_PLAN: who waits for a turn's page check, which main sends a few seconds AFTER the turn's end.
 *  @type {Map<string, (check: any) => void>} */
const pageWaits = new Map();
/** VIBE_REDESIGN_PLAN B: who shows "Checking the page" for a turn: main says when its check starts (true) and ends (false).
 *  @type {Map<string, (on: boolean) => void>} */
const checkingWaits = new Map();
/** VIBE_CONTEXT_PLAN: who shows how full the agent's memory is (ui/agent-memory.mjs). @type {(m: {threadId: string|null, now: any}) => void} */
let memoryTo = () => {};
/** @param {(m: {threadId: string|null, now: any}) => void} fn */
export function onMemory(fn) { getDoor(); memoryTo = fn; }
/** @type {ReturnType<typeof studioDoor>|false|null} */
let door = null;

/** The ONE subscription to main's studio events (the preload's has no unsubscribe): turns and install progress. */
export function getDoor() {
  if (door === null) {
    door = studioDoor() || false;
    if (door) door.onEvent((m) => {
      if (m && m.install) { for (const f of installers) f(m.install); return; }
      if (m && m.memory) { memoryTo(m.memory); return; }
      if (m && typeof m.pageChecking === 'boolean') {
        const f = checkingWaits.get(m.turnId);
        if (f) { if (!m.pageChecking) checkingWaits.delete(m.turnId); f(m.pageChecking); }
        return;
      }
      if (m && m.pageCheck) {
        const f = pageWaits.get(m.turnId);
        if (f) { pageWaits.delete(m.turnId); f(m.pageCheck); }
        return;
      }
      const h = m && turns.get(m.turnId);
      if (h) h(m);
    });
  }
  return door || null;
}

/** Hear when a turn's page check starts and ends (the live line's last moment). A new wait drops the older ones, as
 *  main checks one page at a time. @param {string} turnId @param {(on: boolean) => void} fn */
export function onPageChecking(turnId, fn) {
  getDoor();
  for (const [id, f] of checkingWaits) { if (id !== turnId) { checkingWaits.delete(id); f(false); } }
  checkingWaits.set(turnId, fn);
}

/** Hear a turn's page check, once. Main checks one page at a time and a new turn cancels the last check, so a new
 *  wait drops the older ones. @param {string} turnId @param {(check: any) => void} fn */
export function onPageCheck(turnId, fn) {
  getDoor();
  pageWaits.clear();
  pageWaits.set(turnId, fn);
}

/**
 * PURE: what goes under the reply from a page check (main's pageCheck.ts), or null when there is nothing to say.
 * `fix` is the message "Try to fix the errors" sends, or null when there is nothing to fix (a page loading code from
 * the internet was not checked; a page that only reaches outside ran clean).
 * @param {{errors?: string[], outside?: string|null, reached?: boolean, reachedHosts?: string[], stalled?: boolean, no3d?: boolean, lost?: {at: string, moved: boolean}}|null|undefined} c
 * @returns {{note: string, fix: string|null}|null}
 */
export function pageNote(c) {
  if (!c) return null;
  if (c.outside) return { note: t('agent.pageOutside', { host: c.outside }), fix: null };
  if (c.no3d) return { note: t('agent.pageNo3d'), fix: null };
  const errors = (c.errors || []).slice();
  if (c.stalled) errors.push(t('agent.pageStalled'));
  // Last: after an error of the code, a value that is not a number is often what came of it.
  if (c.lost) {
    const [, file, line] = /^(.*):(\d+)$/.exec(c.lost.at || '') || [];
    errors.push((c.lost.moved ? t('agent.pageLostMove') : t('agent.pageLost')) + (file ? t('agent.pageLostAt', { file, line }) : '.'));
  }
  // Named when the check said where (a reply saved before 2026-12-09 has no hosts: the general sentence).
  const hosts = Array.isArray(c.reachedHosts) ? c.reachedHosts.filter((h) => typeof h === 'string' && h) : [];
  const reached = hosts.length ? t('agent.pageReachedFrom', { hosts: hosts.join(', ') }) : t('agent.pageReached');
  if (!errors.length) return c.reached ? { note: reached, fix: null } : null;
  const shown = errors.slice(0, 5).map((e) => `• ${e}`);
  if (errors.length > 5) shown.push(t('agent.pageErrorsMore', { n: errors.length - 5 }));
  if (c.reached) shown.push(reached);
  const head = errors.length === 1 ? t('agent.pageErrorsOne') : t('agent.pageErrorsMany', { n: errors.length });
  return { note: [head, ...shown].join('\n'), fix: t('agent.pageFixText', { errors: errors.map((e) => `- ${e}`).join('\n') }) };
}

/** Hear the runtime download's progress ({phase, percent}). @param {(p: any) => void} fn @returns {() => void} off */
export function onInstall(fn) {
  getDoor();
  installers.add(fn);
  return () => { installers.delete(fn); };
}

/**
 * PURE: does this chat's model see pictures (PICTURE_TO_PAGE)? The turn declares picture input to the agent from it, and
 * projects/handover.mjs takes a pasted picture on it. Asked for the name the chat uses and the model behind it, as the
 * Computer asks (graph/parts/instruction.mjs): a 'no' for either is blind, a 'yes' sees, nothing known does not.
 * @param {any} farm app.farm @param {string} model @returns {boolean}
 */
export function seesPictures(farm, model) {
  if (!farm || typeof farm.cap !== 'function' || !model) return false;
  const info = typeof farm.modelInfo === 'function' ? farm.modelInfo(model) : null;
  const ids = [model, info && info.underlying].filter(Boolean);
  const verdicts = ids.map((id) => farm.cap(id, 'vision'));
  return !verdicts.includes('no') && verdicts.includes('yes');
}

/**
 * What a message of this project starts the agent for. While none of it changes, main keeps the agent's process, and with it what the agent
 * remembers (studio.ts ▸ needs): Send gives it, and "Compact now", which is refused when the next message would start the agent again.
 * @param {any} farm app.farm @param {string} projectId @param {string} model
 */
export function agentNeeds(farm, projectId, model) {
  const info = model && farm.modelInfo ? farm.modelInfo(model) : null;
  return {
    projectId, model,
    // The model behind a farm alias ("assistant" on llama.cpp) is what the profile knows; one it does not know gets the farm's own reply limit.
    maxTokens: profileFor((info && info.underlying) || model, (farm.get() || {}).replyTokens, info).maxTokens,
    // A person's switches in the Project panel, off by default and forgotten at restart: "Keep going until done", "Use the Computer", "Let the
    // agent run its code", and "Let the agent run commands", where each one still waits for a yes.
    goal: keepGoing(projectId), computer: useComputer(projectId), run: runCode(projectId), commands: runCommands(projectId),
    // PICTURE_TO_PAGE: the agent may read a picture (read_image) only when the farm says this model sees them.
    vision: seesPictures(farm, model),
  };
}

/**
 * One agent turn, shaped like a generation.
 * @param {{projectId: string, threadId: string, model: string, text: string, recap?: string, maxTokens?: number, goal?: boolean, computer?: boolean, run?: boolean, commands?: boolean, plan?: boolean, vision?: boolean, images?: {data: string, mimeType: string}[],
 *   told?: Array<{id: string, text: string, heard: boolean}>, onAccepted?: () => void,
 *   onTail?: (state: any) => void, onCheckpoint?: (state: any) => void, now?: () => number, door?: any}} o
 * @returns {{done: Promise<any>, abort: (reason?: string) => void, canTell: () => boolean, tell: (text: string) => Promise<any>, answer: (id: string, say: 'yes'|'no'|'left') => Promise<any>, state: ReturnType<typeof emptyTurn>, turnId: string}}
 */
export function startAgentTurn(o) {
  const d = o.door || getDoor();
  const now = o.now || (() => Date.now());
  const started = now();
  const s = emptyTurn();
  if (o.told) s.told = o.told;   // the same reply again, after a wait for a seat: what was said stays under it
  let accepted = false;
  const turnId = `t${started.toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  /** @type {(r: any) => void} */ let settle = () => {};
  const done = new Promise((r) => { settle = r; });
  let finished = false;

  const finish = (/** @type {{reason: string, error?: string}} */ end) => {
    if (finished) return;
    finished = true;
    turns.delete(turnId);
    // Main ends a command with the turn, but this side may close first (Stop): the card says it too.
    for (const c of s.commands) {
      if (c.state === 'asked') Object.assign(c, { state: 'no', how: t('agent.commandNotAnswered') });
      else if (c.state === 'running') Object.assign(c, { state: 'done', ok: false, how: t('agent.commandStopped') });
    }
    const r = resultOf(s, end);
    if (o.onCheckpoint) o.onCheckpoint(s);
    const durationMs = now() - started;
    settle({
      status: r.status, abortedBy: r.abortedBy || null, content: s.content, reasoning: s.reasoning || null,
      reasoningMs: durationMs, usage: null, agentSteps: Object.keys(s.calls).length,
      finishReason: s.stopReason, ttftMs: null, durationMs, tokPerSec: null, error: r.error, sawToolCalls: false,
    });
  };

  if (!d) {
    finish({ reason: 'refused', error: t('agent.noApp') });
    return { done, abort: () => {}, canTell: () => false, tell: async () => ({ ok: false }), answer: async () => ({ ok: false }), state: s, turnId };
  }
  turns.set(turnId, (m) => {
    if (m.rec) {
      applyRecord(s, m.rec);
      if (o.onTail) o.onTail(s);
      if (o.onCheckpoint) o.onCheckpoint(s);
    }
    if (m.done) finish(m.done);
  });
  const ask = { turnId, projectId: o.projectId, threadId: o.threadId, model: o.model, text: o.text, ...(o.recap ? { recap: o.recap } : {}), ...(o.maxTokens ? { maxTokens: o.maxTokens } : {}), ...(o.goal ? { goal: true } : {}), ...(o.computer ? { computer: true } : {}), ...(o.run ? { run: true } : {}), ...(o.commands ? { commands: true } : {}), ...(o.plan ? { plan: true } : {}), ...(o.vision ? { vision: true } : {}), ...(o.images && o.images.length ? { images: o.images } : {}) };
  Promise.resolve(d.prompt(ask)).then((r) => {
    if (!r || r.ok !== true) { finish({ reason: 'refused', error: (r && r.message) || t('agent.endedEarly', { reason: 'error' }) }); return; }
    accepted = true;
    if (o.onAccepted) o.onAccepted();
  });
  // "Tell it": only once the agent has the message (before, there is no turn to tell) and until it ends.
  const canTell = () => accepted && !finished && typeof d.tell === 'function';
  const shown = () => { if (o.onTail) o.onTail(s); if (o.onCheckpoint) o.onCheckpoint(s); };
  return {
    done,
    abort: () => { void Promise.resolve(d.stop()); finish({ reason: 'stopped' }); },
    canTell,
    /** Main's answer: refused (E_IDLE: it has just finished), the sentence is not under the reply and stays the caller's. */
    tell: async (/** @type {string} */ text) => {
      if (!canTell()) return { ok: false, code: 'E_IDLE' };
      const said = { id: `m${now().toString(36)}${Math.random().toString(36).slice(2, 10)}`, text, heard: false };
      s.told.push(said);   // before the answer: "read" may come first
      const r = await d.tell({ turnId, id: said.id, text });
      if (!r || r.ok !== true) s.told = s.told.filter((x) => x !== said);
      shown();
      return r || { ok: false };
    },
    /** The person's answer to one command, by its number. Main says what became of it, by a record. */
    answer: async (id, say) => (finished || typeof d.answer !== 'function' ? { ok: false, code: 'E_IDLE' } : (await d.answer({ turnId, id, say })) || { ok: false }),
    state: s,
    turnId,
  };
}
