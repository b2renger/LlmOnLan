// @ts-check
// The live line under a reply on its way (VIBE_REDESIGN_PLAN B, approved by the owner 2026-12-09: "we need a way better
// user feedback to know when the model is working and generating"). PURE: a moment in, the words out. The view draws
// them (render/thread-view.mjs `live`), the controller and the seat wait say which moment it is.
//
// The moments: waiting for a seat · sent, no word yet (the farm reads the message) · thinking · writing (the pieces
// counted live: a piece may hold several tokens, hence "about") · the coding agent using a tool on a file · the page
// check after the reply.

import { t } from '../core/i18n.mjs';
import '../strings/render.en.mjs';

/**
 * @typedef {{
 *   phase: 'waiting'|'reading'|'thinking'|'writing'|'tool'|'asking'|'checking'|'compacting',
 *   agent?: boolean,                      // the coding agent's reply: its first step arrives whole
 *   since?: number,                       // when this reply (or this wait) started, app.now() ms
 *   seats?: {used: number, slots: number}|null,
 *   pieces?: number,                      // the answer's pieces so far
 *   writingSince?: number|null,           // when the first piece of the answer came
 *   tool?: {name: string, target: string}|null,
 *   round?: {n: number, max: number}|null,
 * }} LiveState
 */

/** PURE. "0:07", "1:23", "12:05". @param {number} ms */
export function clock(ms) {
  const s = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The coding agent's reading, at most: after it, the agent thinks. */
const AGENT_READS_MS = 10_000;

// Same-file literal keys (chat-lint rule 5).
const TOOL_WORD = {
  write: 'render.liveToolWrite', edit: 'render.liveToolEdit', read: 'render.liveToolRead', look: 'render.liveToolLook',
  search: 'render.liveToolSearch', goal: 'render.liveToolGoal', computer: 'render.liveToolComputer',
  compact: 'render.liveToolCompact', run: 'render.liveToolRun', files: 'render.liveToolFiles', command: 'render.liveToolCommand',
  documents: 'render.liveToolDocuments', document: 'render.liveToolRead',
};

/**
 * PURE. A tool call in words: the verb, and the file when the verb takes one.
 * @param {string} name dsh's tool name (`read`, `write`, `edit`, `grep`…; `Computer: …` for the Computer's)
 * @param {string} target the file or pattern studio.ts gives
 * @returns {{text: string, file: string|null}}
 */
export function toolWords(name, target) {
  const n = String(name || '').toLowerCase();
  const file = String(target || '').trim() || null;
  /** @type {keyof typeof TOOL_WORD|null} */
  let kind = null;
  if (/^computer:/.test(n)) kind = 'computer';
  else if (n === 'compact') kind = 'compact';        // not a tool: dsh sums up a memory that is nearly full
  else if (n === 'command') kind = 'command';        // LlmOnLan's own tool: a person said yes to it
  else if (n === 'run') kind = 'run';                // LlmOnLan's own tool: the agent's code, in a closed window
  else if (/^(files|make folder|move|copy|delete)$/.test(n)) kind = 'files';   // LlmOnLan's own tool too (agentFiles.ts filesStep)
  else if (n === 'search_documents') kind = 'documents';   // LlmOnLan's own two, on the person's folder of documents (documents.ts)
  else if (n === 'read_document') kind = 'document';
  else if (/goal/.test(n)) kind = 'goal';            // before "create": dsh's create_goal sets a goal, writes no file
  else if (/read_image|screenshot/.test(n)) kind = 'look';
  else if (/^(write|create)/.test(n)) kind = 'write';
  else if (/edit|patch|replace/.test(n)) kind = 'edit';
  else if (/^(read|view|cat)/.test(n)) kind = 'read';
  else if (/grep|glob|search|find|^ls$|list/.test(n)) kind = 'search';
  if (!kind) return { text: t('render.liveTool', { name: String(name || '').trim() || '…' }), file: null };
  const takesFile = kind === 'write' || kind === 'edit' || kind === 'read' || kind === 'look' || kind === 'document';
  return { text: t(TOOL_WORD[kind]), file: takesFile ? file : null };
}

/**
 * PURE. The line for a moment: what happens now, an optional file, and the details.
 * @param {LiveState} s @param {number} now app.now()
 * @returns {{text: string, file: string|null, sub: string[], tone: 'green'|'amber'}}
 */
export function liveLine(s, now) {
  const since = Number(s && s.since) || now;
  const elapsed = clock(now - since);
  const round = s && s.round && s.round.n ? [t('render.liveRound', { n: s.round.n, max: s.round.max || s.round.n })] : [];
  switch (s && s.phase) {
    case 'waiting': {
      const sub = [];
      if (s.seats && s.seats.slots) sub.push(t('render.liveSeats', { used: s.seats.used, slots: s.seats.slots }));
      sub.push(elapsed, t('render.liveSendsItself'));
      return { text: t('render.liveWaiting'), file: null, sub, tone: 'amber' };
    }
    case 'thinking':
      return { text: t('render.liveThinking'), file: null, sub: [...round, elapsed], tone: 'green' };
    case 'writing': {
      const pieces = Math.max(0, Number(s.pieces) || 0);
      const sub = [pieces === 1 ? t('render.liveToken') : t('render.liveTokens', { n: pieces })];
      // A speed only once the answer has run a second: before that it is noise.
      const ran = s.writingSince ? now - s.writingSince : 0;
      if (ran >= 1000 && pieces > 1) sub.push(t('render.liveSpeed', { n: Math.round(pieces / (ran / 1000)) }));
      return { text: t('render.liveWriting'), file: null, sub, tone: 'green' };
    }
    case 'tool': {
      const w = toolWords(s.tool ? s.tool.name : '', s.tool ? s.tool.target : '');
      return { text: w.text, file: w.file, sub: [...round, elapsed], tone: 'green' };
    }
    case 'compacting':
      return { text: t('render.liveToolCompact'), file: null, sub: [elapsed], tone: 'green' };
    case 'asking':
      return { text: t('render.liveAsking'), file: null, sub: round, tone: 'amber' };
    case 'checking':
      return { text: t('render.liveChecking'), file: null, sub: [t('render.liveFewSeconds')], tone: 'green' };
    case 'reading':
    default:
      // The coding agent's steps arrive whole: its first thoughts say nothing, for minutes at times, and the reading takes seconds.
      return { text: s && s.agent && now - since >= AGENT_READS_MS ? t('render.liveThinking') : t('render.liveReading'), file: null, sub: [elapsed], tone: 'green' };
  }
}
