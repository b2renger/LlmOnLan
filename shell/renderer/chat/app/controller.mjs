// @ts-check
// The controller: threads, the send pipeline and one generation at a time (plan §3.4, §3.6.2).
//
// Contract (plan §3.4):
//   createController(app) → {
//     newThread(init?) → Thread /* SYNC */, selectThread(id), current() → {thread, path},
//     send(draft), generate(opts) → GenerationResult|null, preview(opts) → RequestDraft,
//     stop(), isStreaming(), refreshView(),
//     abortThread(id) /* additive (fix round 2): stop + settle the reply of a thread being deleted */ }
//
// It is the ONLY module that talks to net/run.mjs, and it owns the order of §3.6.2:
//   gov.acquire → farm busy? (local note, no request) → key missing? (local note, no request) →
//   draftFromPath → REQUEST_TRANSFORMS → toOpenAIBody → startGeneration → first-chunk observers →
//   paint + checkpoint → stats/notes → STREAM_OBSERVERS.onDone → repo.finalize → release.
//
// Parity with v0.1.45 (chat.js) that the harness pins:
//   - the farm-busy answer is a LOCAL assistant message, never a request (chat.js:184-196);
//   - a failure while the farm is busy says the busy sentence instead of the raw error
//     (chat.js:296-299);
//   - stats read `N tok · X.X tok/s · first token Y.YYs` (one decimal, then TWO — chat.js:293);
//   - no usage in the stream → one token per content delta.
//
// This module deliberately touches no DOM global (it drives app.view / app.composer instead), so
// shell/test/chat/unit/controller.test.mjs can run the real thing in Node against fakes.

import { EV } from '../core/events.mjs';
import { SLOTS } from '../core/registry.mjs';
import { t } from '../core/i18n.mjs';
import { draftFromPath, resolveParams, toOpenAIBody } from '../net/request.mjs';
import { startGeneration } from '../net/run.mjs';
import { classifyThrown, describe } from '../net/errors.mjs';
import '../strings/composer.en.mjs';

/** The §3.6.2 first-chunk trigger: the observers see the answer's opening, not a stray token. */
const FIRST_CHUNK_CHARS = 40;
/** Params the farm is allowed to hear about (plan §3.6.3). Applied by the `params-resolve`
 *  transform this module registers at order 250. */
const PARAMS_TRANSFORM_ORDER = 250;
const TITLE_MAX = 60;
/** How many deleted thread ids the controller remembers (enough for any in-flight write). */
const DEAD_KEPT = 50;

/** The first sentence of the first user message, whitespace collapsed, ≤ 60 chars. */
export function titleFrom(text) {
  const flat = String(text == null ? '' : text).replace(/\s+/g, ' ').trim();
  if (!flat) return null;
  const sentence = /^[\s\S]*?[.!?](?:\s|$)/.exec(flat);
  let title = (sentence ? sentence[0] : flat).trim();
  if (title.length > TITLE_MAX) title = title.slice(0, TITLE_MAX).trim();
  return title || null;
}

/** @param {string} previous @param {string} next */
function joinReasoning(previous, next) {
  const a = previous || '';
  const b = next || '';
  if (a && b) return `${a}\n\n${b}`;
  return a || b;
}

/**
 * @param {import('../core/types.mjs').App} app
 */
export function createController(app) {
  /** @type {{thread: any, path: any[]}} */
  let cur = { thread: null, path: [] };
  /** @type {{generation: any, msgId: string, threadId: string, projectId: string, dead: boolean, saveNow?: () => number}|null} */
  let active = null;
  /** A reply was announced (STREAM_START) and its generation does not exist yet: it counts as streaming. */ let starting = false;
  /** A message was sent, and its chat is being read: the farm's place is not taken yet. It counts as streaming too: a second message added meanwhile had no answer. Each message has its own mark. @type {object|null} */ let preparing = null; /** Stop was pressed then. */ let halted = false;
  /** A reply has said its end, and is being put away: its place is not given back yet. A message sent then waits for that. */ let ending = false;
  /** Resolves when the running generate() has finished (its finally has run). `stopped`: Stop was pressed before there
   *  was a generation to abort. */
  /** @type {{promise: Promise<void>, done: () => void, stopped?: boolean}|null} */
  let inflight = null;
  let previews = 0;                    // how many were asked: only the newest is heard (preview)

  const repo = () => app.repo;
  const caps = () => (app.farm ? app.farm.get() : null);
  const list = (/** @type {string} */ slot) => app.registry.list(slot);

  // A thread deleted UNDER a running generation (the sidebar's ×, or anything else): the farm must
  // stop generating — it is holding a seat for an answer nobody will ever read — and nothing may be
  // written back into the thread that no longer exists. The id is remembered (the last DEAD_KEPT),
  // so checkpoint and finalize are no-ops even when the delete lands in the last microtasks of the
  // generation, after `active` was cleared: a resurrected message would be an orphan row the next
  // boot's recoverInterrupted turns into an "interrupted" reply in a thread with no sidebar entry.
  /** @type {string[]} */
  const deadThreads = [];
  const isDead = (/** @type {string|null} */ id) => !!id && deadThreads.indexOf(id) >= 0;

  // §2.6 AU.4: a feature that paints a message the reader may have navigated away from guards its
  // view write. generate() is one of them — the seat wait resends into the thread the wait belongs
  // to, which is NOT necessarily the thread on screen — so every view write below asks this first.
  // Without it a freed seat streamed another conversation's answer into whatever chat was open,
  // including a brand-new empty one, until the post-stream refreshView() rebuilt the path.
  const onScreen = (/** @type {string|null} */ id) => !id || id === app.state.threadId;
  app.bus.on(EV.THREADS_CHANGED, (/** @type {any} */ p) => {
    if (!p || p.reason !== 'delete') return;
    const ids = Array.isArray(p.ids) ? p.ids : [];
    for (const id of ids) {
      if (typeof id !== 'string' || isDead(id)) continue;
      deadThreads.push(id);
      if (deadThreads.length > DEAD_KEPT) deadThreads.shift();
    }
    if (!active || !ids.includes(active.threadId)) return;
    active.dead = true;
    try { active.generation.abort('user'); } catch (err) { console.warn('[lolchat] abort threw', err); }
  });

  // "Let the agent run commands" (AGENT_COMMANDS_PLAN): the answer from the card goes to the turn; and when the person moves to another project, the
  // command that waits is a No. One asked while another chat was open already waits for them: only a move says it.
  app.bus.on(EV.COMMAND_ANSWER, (/** @type {any} */ p) => { if (active && p && typeof active.generation.answer === 'function') void active.generation.answer(String(p.id), p.say === 'yes' ? 'yes' : 'no'); });
  const moved = async (/** @type {string|null} */ id) => {
    const on = active;
    const waits = on && on.projectId ? ((on.generation.state || {}).commands || []).find((/** @type {any} */ c) => c.state === 'asked') : null;
    if (!on || !waits) return;
    const th = id && repo() ? await repo().getThread(id) : null;
    if (String((th && th.studio && th.studio.projectId) || '') !== on.projectId) void on.generation.answer(waits.id, 'left');
  };
  app.bus.on(EV.THREAD_SELECTED, (/** @type {any} */ p) => void moved(p && p.threadId ? p.threadId : null));
  app.bus.on(EV.THREADS_CHANGED, (/** @type {any} */ p) => { if (active && p && p.reason === 'update' && Array.isArray(p.ids) && p.ids.includes(active.threadId)) void moved(active.threadId); });

  /** @param {string} text */
  function toast(text) {
    if (app.dialogs) app.dialogs.toast(text, { kind: 'info' });
    else if (app.els && app.els.live) app.els.live.textContent = text;
  }

  // The one transform this unit owns (plan §3.6.3, order 250): call > thread > recipe.
  app.registry.add(SLOTS.REQUEST_TRANSFORMS, {
    id: 'params-resolve',
    order: PARAMS_TRANSFORM_ORDER,
    apply(req) {
      req.params = resolveParams(req.paramLayers);
    },
  });

  /** SIBLINGS is empty until P2-U3; `showPath` still wants a Map. */
  async function siblingsFor(thread, path) {
    const provider = app.registry.first(SLOTS.SIBLINGS);
    if (!provider) return new Map();
    try {
      return (await provider.provide(thread, path)) || new Map();
    } catch (err) {
      console.warn('[lolchat] siblings provider threw', err);
      return new Map();
    }
  }

  /** @param {string|null} threadId the chat that was read @param {any} thread @param {any[]} path @param {Map<any, any>} [siblings] already read */
  async function show(threadId, thread, path, siblings) {
    if (threadId !== app.state.threadId) return;   // another chat was opened while this one was read: it stays on screen
    cur = { thread: thread || null, path: path || [] };
    if (!app.view) return;
    const near = siblings || await siblingsFor(thread, path);
    if (threadId === app.state.threadId) app.view.showPath(thread || null, path || [], { siblings: near });
  }
  /** Messages written since the client started. A read is a copy: one that a write overtook is an older chat. */
  let puts = 0; app.bus.on(EV.MESSAGE_PUT, () => { puts += 1; });

  /**
   * Build the RequestDraft for a path: draftFromPath, then every REQUEST_TRANSFORMS item in order.
   * @param {{thread: any, path: any[], mode: 'new'|'continue', model: string|null, params: any,
   *          draft: any, preview: boolean, extraBlocks?: any[], extraTurns?: any[], noImages?: boolean}} o
   */
  async function buildRequest(o) {
    const c = caps();
    const req = draftFromPath(o.path, {
      model: o.model,
      mode: o.mode,
      engine: c ? c.engine : null,
      // §3.3/§3.6.3: meta.budget is the NUMBER of tokens (FarmCaps.budget is the {tokens,
      // advertised, source} object; the meter reads `source` off the caps, not off the draft).
      budget: c && c.budget ? c.budget.tokens : null,
      paramLayers: {
        recipe: {},
        thread: (o.thread && o.thread.params) || {},
        call: o.params || {},
      },
    });
    if (Array.isArray(o.extraBlocks) && o.extraBlocks.length && req.messages.length) {
      req.messages[req.messages.length - 1].blocks.push(...o.extraBlocks);
    }
    // extraTurns (P2 kickoff contract change, plan §2.6 AC): whole EXTRA WIRE TURNS appended after
    // the path, request-only and never stored. `extraBlocks` can only grow the LAST message, and
    // the continue fallback needs a trailing USER turn after the assistant prefill ("Continue
    // exactly where you stopped…"), which no block on the assistant can be. msgId is null, which is
    // what tells budget-trim (P2-U2) never to drop it.
    if (Array.isArray(o.extraTurns)) {
      for (const turn of o.extraTurns) {
        const blocks = turn && Array.isArray(turn.blocks) ? turn.blocks.filter(Boolean) : [];
        if (!blocks.length) continue;
        req.messages.push({
          msgId: null,
          role: turn.role === 'assistant' ? 'assistant' : 'user',
          pinned: false,
          blocks,
        });
      }
    }
    const ctx = {
      app,
      thread: o.thread || null,
      draft: o.draft || null,
      attachments: (/** @type {string} */ id) => (repo() ? repo().getAttachment(id) : Promise.resolve(null)),
      caps: c,
      preview: !!o.preview,
    };
    for (const transform of list(SLOTS.REQUEST_TRANSFORMS)) {
      await transform.apply(req, ctx);
    }
    if (o.noImages) {
      for (const m of req.messages) m.blocks = m.blocks.filter((/** @type {any} */ b) => b.type !== 'image');
    }
    return req;
  }

  /** The readable note for a failed generation (parity: the busy sentence wins). */
  function noteFor(err, busy) {
    let text = '';
    try {
      const d = describe(err, t, { busy });
      const title = (d && d.title) ? String(d.title) : '';
      const body = (d && d.body) ? String(d.body) : '';
      // The busy body is a whole sentence that already contains the title ("The server is busy"
      // vs "⏳ The server is busy: {label}. Try again in a moment."), and the Set only dedupes
      // byte-identical bits - so joining them read the same sentence twice in a row.
      text = (title && body && body.includes(title))
        ? body
        : [...new Set([title, body].filter(Boolean))].join(' — ');
    } catch (e) {
      console.warn('[lolchat] describe() threw', e);
    }
    if (!text) text = t('core.errorNote', { message: (err && (err.message || err.kind)) || '' });
    // With a busy farm the sentence IS the answer (chat.js:296-299) — nothing else is appended.
    const busyLabel = busy && busy.label;
    if (!busyLabel && err && err.farmMessage && !text.includes(err.farmMessage)) {
      text = `${text} — ${err.farmMessage}`;
    }
    return text;
  }

  /** @param {any} result @param {number} deltas the content-delta count (the no-usage fallback) */
  function statsFrom(result, deltas) {
    if (result && Number.isFinite(result.agentSteps)) {
      return {
        promptTokens: null, completionTokens: null, ttftMs: null, tokPerSec: null,
        finishReason: result.finishReason || null,
        text: result.agentSteps === 1
          ? t('core.agentStatsOne', { seconds: ((Number(result.durationMs) || 0) / 1000).toFixed(1) })
          : t('core.agentStats', { steps: result.agentSteps, seconds: ((Number(result.durationMs) || 0) / 1000).toFixed(1) }),
      };
    }
    const usage = (result && result.usage) || null;
    const completion = usage && usage.completion_tokens != null ? Number(usage.completion_tokens) : null;
    const tokens = completion != null && completion > 0 ? completion : deltas;
    if (!tokens) return null;
    const ttftMs = Number(result && result.ttftMs) || 0;
    let tokPerSec = Number(result && result.tokPerSec);
    if (!Number.isFinite(tokPerSec) || tokPerSec <= 0 || completion == null) {
      const genSec = Math.max(0.001, ((Number(result && result.durationMs) || 0) - ttftMs) / 1000);
      tokPerSec = tokens / genSec;
    }
    return {
      promptTokens: usage && usage.prompt_tokens != null ? Number(usage.prompt_tokens) : null,
      completionTokens: tokens,
      ttftMs: ttftMs || null,
      tokPerSec,
      finishReason: (result && result.finishReason) || null,
      text: t('core.stats', {
        tokens,
        tokPerSec: tokPerSec.toFixed(1),
        ttft: (ttftMs / 1000).toFixed(2),
      }),
    };
  }

  /**
   * A local answer (busy / missing password / no farm): never a request.
   *
   * A NEW reply row becomes the note: finalize, show. A generation INTO an existing message is a
   * different thing, because that message already holds text that belongs to the reader (docs
   * review SA-8): a Continue that cannot run used to overwrite the partial answer with the busy
   * sentence (or with '') and finalize it to IndexedDB — the text the reader wanted to continue
   * was gone. Now:
   *   - Continue (`mode: 'continue'`): the message is not touched at all — it stays continuable —
   *     and the reason is a toast;
   *   - any other `into` (the seat wait's resend): content and reasoning stay, the reason goes in
   *     `error`, and the row leaves 'waiting'.
   * Either way STREAM_END is emitted once the row is settled, so a feature waiting on this message
   * (the seat wait, which only lets go on STREAM_END) is released instead of holding the composer
   * until Stop (SA-10).
   * @param {any} target @param {{into: boolean, mode: string}} how
   * @param {{status: string, content: string|null, error: any}} note
   */
  async function localNote(target, how, { status, content, error }) {
    if (how.into && how.mode === 'continue' && target.status !== 'waiting') {
      const why = (error && error.message) || content || '';
      if (why) toast(why);
      return null;
    }
    // A seat wait's resend of a Continue lands here too (status 'waiting'): the partial answer
    // stays, but the row must still leave 'waiting' and STREAM_END must fire (SA-10).
    if (how.into) {
      target.status = 'error';
      target.error = error || { kind: 'busy', code: null, message: content || '', retryAfter: null };
    } else {
      target.status = status;
      if (content != null) target.content = content;
      if (error !== undefined) target.error = error;
    }
    target.updatedAt = app.now();
    if (!target.reasoning) target.reasoning = null;
    await repo().finalize(target);
    if (app.view && onScreen(target.threadId)) app.view.upsert(target);
    app.bus.emit(EV.STREAM_END, { message: target, result: { status: target.status, error: target.error || null, local: true } });
    return null;
  }

  /**
   * Hand the caret back to the composer after a reply — but only if the reader was not busy
   * somewhere else. Focusing unconditionally committed a half-typed sidebar rename (it saves on
   * blur) and yanked the caret out of search, the inline editor and the system-prompt popover
   * (docs review SA-12).
   */
  function composerMayTakeFocus() {
    if (typeof document === 'undefined') return true;
    const el = document.activeElement;
    if (!el || el === document.body) return true;
    const els = app.els || /** @type {any} */ ({});
    return el === els.input || el === els.send || el === els.stop;
  }

  /** A message, from its chat to the end of its reply (`send`). @param {any} d @param {string} text @param {any[]} extraParts */
  async function deliver(d, text, extraParts) {
    let thread = null;
    // A scheduled message names its thread (projects/schedule.mjs), which may not be the one on screen: it goes
    // there or nowhere (a deleted thread gets no new one).
    const named = typeof d.threadId === 'string' && d.threadId ? d.threadId : null;
    if (named || app.state.threadId) thread = await repo().getThread(named || app.state.threadId);
    if (!thread && !named) thread = api.newThread();
    if (!thread) return;
    const here = onScreen(thread.id);

    const firstTurn = !thread.headId;
    // DROP_TO_MESSAGE_PLAN: a picture's chip becomes the chat's attachment now that the chat exists (app/pictures.mjs).
    const kept = app.pictures && typeof app.pictures.keep === 'function' ? await app.pictures.keep(thread.id, extraParts) : extraParts;
    /** @type {any[]} */
    const parts = text ? [{ type: 'text', text }, ...kept] : kept;
    const user = repo().appendMessage(thread.id, {
      role: 'user',
      content: text,
      parts,
      recipeId: d.recipeId || null,
      status: 'done',
      ...(d.vars ? { vars: d.vars } : {}),
    });
    if (here) {
      cur.thread = thread;
      cur.path = [...cur.path, user];
      if (app.view) app.view.upsert(user);
    }

    if (firstTurn && thread.titleSource === 'auto') {
      const title = titleFrom(text);
      if (title) {
        thread.title = title;
        await repo().updateThread(thread.id, { title });
      }
    }
    if (app.sidebar) app.sidebar.render();

    await api.generate({
      threadId: thread.id,
      parentId: user.id,
      model: d.model || null,
      params: d.params || null,
      recipeId: d.recipeId || null,
      draft: d,
      mode: 'new',
    });
    if (app.sidebar) app.sidebar.render();
  }

  const api = {
    /** SYNCHRONOUS (plan §4 P1-U2): the record, the selection and the empty view, no awaits.
     * @param {any} [init] */
    newThread(init) {
      if (!repo()) return null;
      const thread = repo().createThread(init || {});
      cur = { thread, path: [] };
      // `created:true` tells the model picker this selection is a thread nobody has used yet, so
      // a held pick may be written onto it (a sidebar click carries no `created` and never is).
      app.bus.emit(EV.THREAD_SELECTED, { threadId: thread.id, created: true });
      if (app.view) app.view.showPath(thread, [], { siblings: new Map() });
      if (app.sidebar) app.sidebar.render();
      return thread;
    },

    /** @param {string|null} id */
    async selectThread(id) {
      app.bus.emit(EV.THREAD_SELECTED, { threadId: id || null });
      if (!id || !repo()) {
        await show(null, null, []);
        return null;
      }
      const thread = await repo().getThread(id);
      const path = thread ? await repo().getPath(id) : [];
      await show(id, thread, path);
      return thread;
    },

    current() {
      return { thread: cur.thread, path: cur.path.slice() };
    },

    /** @param {import('../core/types.mjs').Draft} draft */
    async send(draft) {
      if (!repo()) return;
      const d = draft || /** @type {any} */ ({});
      const text = typeof d.text === 'string' ? d.text.trim() : '';
      const extraParts = Array.isArray(d.parts) ? d.parts.slice() : [];
      if (!text && !extraParts.length) return;
      // Refused before it is in the chat, where it would stay without an answer.
      const taken = () => { if (!app.gov || app.gov.canStart('foreground')) return false; toast((app.gov.holdNote && app.gov.holdNote()) || t('core.alreadyRunning')); return true; };
      if (preparing) { toast(t('core.alreadyRunning')); return; }
      if (!ending && taken()) return;
      const mine = preparing = {}; halted = false;
      try { if (ending && inflight) await inflight.promise; if (!taken()) await deliver(d, text, extraParts); } finally { if (preparing === mine) { preparing = null; halted = false; } }
    },

    /**
     * One generation, start to finish (plan §3.6.2).
     * @param {any} [opts]
     * @returns {Promise<any|null>}
     */
    async generate(opts) {
      const o = opts || {};
      if (!repo() || !app.farm) return null;
      const threadId = o.threadId || app.state.threadId;
      if (!threadId) return null;
      const thread = await repo().getThread(threadId);
      if (!thread) return null;

      const holder = o.holder || 'send';
      const release = app.gov
        ? app.gov.acquire('foreground', { holder, abort: () => api.stop() })
        : () => {};
      if (!release) {
        toast(t('core.alreadyRunning'));
        return null;
      }

      // EVERYTHING after acquire() runs inside the try whose finally releases the slot. It used
      // to start below the placeholder write, so a throw from caps()/modelInfo()/appendMessage()
      // escaped with the foreground slot still held: the composer then refused every later send
      // ("A reply is already running") until the window was reloaded, and stop() could not clear
      // it either because `active` was never set.
      /** @type {any} */
      let target = null;
      /** Hoisted: the catch below has to be able to END the stream it opened, or the row stays
       *  `streaming` for ever and thread-view's ensureRow() short-circuits every later repaint. */
      /** @type {any} */
      let stream = null;
      let settle = () => {};
      inflight = { promise: new Promise((res) => { settle = () => res(); }), done: () => settle(), stopped: halted }; halted = false;
      try {
        const c = caps() || /** @type {any} */ ({});
        const mode = o.mode === 'continue' ? 'continue' : 'new';
        const model = o.model
          || (thread.modelSource === 'user' && thread.model ? thread.model : null)
          || c.defaultModel
          || null;
        const info = model && app.farm.modelInfo ? app.farm.modelInfo(model) : null;

        target = o.into || null;
        const how = { into: !!o.into, mode };
        if (!target) {
          target = repo().appendMessage(threadId, {
            role: 'assistant',
            parentId: o.parentId === undefined ? (thread.headId || null) : o.parentId,
            status: 'streaming',
            model,
            underlying: info ? info.underlying || null : null,
            farmName: c.name || null,
            farmId: c.id || null,
          });
          // Only the thread on screen owns `cur`: a scheduled reply into another thread must not join its path.
          if (onScreen(threadId)) cur.path = [...cur.path, target];
        }
        // The farm is switching model/backend: answer with the reason instead of a network error.
        if (c.busy && c.busy.label) {
          const percent = c.busy.percent != null ? t('core.busyPercent', { percent: c.busy.percent }) : '';
          return await localNote(target, how, {
            status: 'local',
            content: t('core.busyNote', { label: c.busy.label, percent }),
            error: null,
          });
        }
        // COMFYQ_PLAN step 2: with Generate on, the reply comes from ComfyQ's own data (app/comfyq.mjs), not from the
        // chat's model: no request to the model, no seat. A continue or a regenerate is the model's, as before.
        // Only what a person typed: the app's own messages to the agent name their chat (Go ahead, Try to fix, a
        // schedule: projects/schedule.mjs, ui/project-panel.mjs) and stay the model's (review 2026-12-24 L12).
        const typed = !(o.draft && typeof o.draft.threadId === 'string' && o.draft.threadId);
        if (mode === 'new' && !how.into && typed && app.comfyq && typeof app.comfyq.active === 'function' && app.comfyq.active()) {
          const said = o.draft && typeof o.draft.text === 'string' ? o.draft.text : '';
          const row = target;
          // Its text is markdown (a numbered list, a guide with links): drawn as a body, still a note (render/thread-view.mjs).
          row.markdown = true;
          // A job followed after this reply rewrites it as it waits, runs and ends (its results as the row's parts),
          // also after a restart of the app: comfyq.mjs keeps which reply it is.
          const update = app.comfyq.writer(row);
          return await localNote(target, how, { status: 'local', content: await app.comfyq.answer(threadId, said, c, { draft: o.draft || null, update, row }), error: null });
        }
        if (c.keyMissing) {
          return await localNote(target, how, {
            status: 'error',
            content: '',
            error: { kind: 'key_missing', code: null, message: t('composer.keyMissingNote'), retryAfter: null },
          });
        }
        // No farm at all: say so. Without this the pipeline ran on to `${null}/chat/completions`,
        // which resolves against file:// and fails — the row then blamed the network while the
        // picker, correctly, read "no farm".
        if (!c.present || !c.baseUrl) {
          return await localNote(target, how, {
            status: 'error',
            content: '',
            error: { kind: 'network', code: null, message: t('composer.noFarmNote'), retryAfter: null },
          });
        }

        const head = mode === 'continue'
          ? target.id
          : (o.parentId === undefined ? target.parentId : o.parentId);
        const path = await repo().getPath(threadId, head || null);
        // A thread bound to a project (thread.studio.projectId) is answered by the IDE's coding agent in that
        // folder (docs/plans/IDE_PLAN.md): same reply row, same Stop, same seat — a different writer. It keeps its own
        // history, so no request body is built; a fresh agent session gets a recap of this path instead. Loaded
        // only here, so a broken agent module costs project threads alone.
        const projectId = thread.studio && thread.studio.projectId && mode !== 'continue' ? String(thread.studio.projectId) : '';
        const agentMod = projectId ? await import('../projects/agent.mjs') : null;
        /** @type {any} */
        let body = null;
        if (!agentMod) {
          const req = await buildRequest({
            thread, path, mode, model, params: o.params || null, draft: o.draft || null,
            preview: false, extraBlocks: o.extraBlocks, extraTurns: o.extraTurns, noImages: !!o.noImages,
          });
          target.params = req.params || null;
          // Image blocks carry their own dataUrl by then (P3-U1's transform sets it).
          body = toOpenAIBody(req, {});
        }

        const baseContent = mode === 'continue' ? (target.content || '') : '';
        const baseReasoning = mode === 'continue' ? (target.reasoning || '') : '';
        const baseReasoningMs = mode === 'continue' ? (target.reasoningMs || 0) : 0;
        if (mode !== 'continue') { target.content = ''; target.reasoning = null; delete target.commands; }
        target.status = 'streaming';

        // Painted ONLY into the thread the reader is looking at (§2.6 AU.4). Elsewhere `stream`
        // stays null and the tail below upserts nothing: the store is still written on every
        // checkpoint, so coming back to that thread shows the answer.
        if (app.view && onScreen(threadId)) {
          app.view.upsert(target);
          stream = app.view.beginStream(target.id);
        }
        if (app.composer) app.composer.setBusy(true);
        /** @type {Promise<any>[]} */ const first = [];
        /** What the agent is told after the message, and that no text of the chat keeps: put there by whoever is in `first`. @type {string[]} */ const also = [];
        starting = true; preparing = null;
        app.bus.emit(EV.STREAM_START, { message: target, first, also });
        for (const obs of list(SLOTS.STREAM_OBSERVERS)) {
          if (typeof obs.onStart !== 'function') continue;
          try { obs.onStart(target, app); } catch (err) { console.warn(`[lolchat] observer "${obs.id}" onStart threw`, err); }
        }

        // VIBE_REDESIGN_PLAN B: the live line under the reply, what happens now (render/live-line.mjs). Redrawn when the
        // moment changes, else at most four times a second; the view's own tick moves the seconds.
        const liveId = target.id;
        const liveSince = app.now();
        let liveKey = '';
        let liveAt = 0;
        let writingSince = 0;
        const say = (/** @type {any} */ state) => {
          if (!app.view || typeof app.view.live !== 'function') return;
          const key = `${state.phase}|${state.tool ? `${state.tool.name}|${state.tool.target}` : ''}|${state.round ? state.round.n : ''}`;
          const at = app.now();
          if (key === liveKey && at - liveAt < 250) return;
          liveKey = key;
          liveAt = at;
          app.view.live(liveId, { since: liveSince, ...state });
        };
        // A resend out of a seat wait keeps "Waiting for a seat" until its first word: a 429 again would make the line
        // blink between the two at every try.
        const resumed = !!(app.view && typeof app.view.liveOf === 'function' && (app.view.liveOf(liveId) || {}).phase === 'waiting');
        if (!resumed) say({ phase: 'reading', agent: !!agentMod });

        /** @type {any} */
        let lastState = null;
        let deltas = 0;
        let seen = 0;
        // 'go' paints as it streams; continue mode holds the brush until the observers decide.
        let decision = mode === 'continue' && list(SLOTS.STREAM_OBSERVERS).some((x) => typeof x.onFirstChunk === 'function')
          ? 'pending'
          : 'go';
        let asked = false;
        /** @type {Promise<any>} */
        let decided = Promise.resolve();
        /** @type {any} */
        let generation = null;
        /** "Plan first": this agent turn plans and changes nothing. */
        let planned = false;
        // VIBE_PAGE_ERRORS_PLAN: what main's page check found after this agent turn (it comes seconds after the end),
        // put on the reply once the reply is saved, whichever comes first.
        /** @type {{note: string, fix: string|null}|null} */
        let pageFound = null;
        let replySaved = false;
        const applyPage = async () => {
          if (!pageFound || !target || isDead(threadId)) return;
          const now = await repo().patchMessage(target.id, () => ({ pageErrors: pageFound, updatedAt: app.now() }));   // pinned, or compacted, since
          if (now && app.view && onScreen(threadId)) app.view.upsert(now);
        };

        const paint = () => {
          if (!stream || decision !== 'go') return;
          const st = lastState || { content: '', reasoning: '' };
          stream.paint(baseContent + (st.content || ''), joinReasoning(baseReasoning, st.reasoning || '') || null);
        };

        const maybeFirstChunk = (/** @type {boolean} */ finished) => {
          if (asked) return;
          const text = (lastState && lastState.content) || '';
          if (!finished && text.length < FIRST_CHUNK_CHARS && !text.includes('\n')) return;
          asked = true;
          const observers = list(SLOTS.STREAM_OBSERVERS).filter((x) => typeof x.onFirstChunk === 'function');
          if (!observers.length) { decision = 'go'; return; }
          decided = (async () => {
            for (const obs of observers) {
              let verdict = null;
              try {
                verdict = await obs.onFirstChunk({ msg: target, text, mode, partial: baseContent }, app);
              } catch (err) {
                console.warn(`[lolchat] observer "${obs.id}" onFirstChunk threw`, err);
              }
              if (verdict === 'abort') {
                decision = 'abort';
                if (generation) generation.abort('observer');
                return;
              }
            }
            decision = 'go';
            paint();
          })();
        };

        // "Tell it": what the person said meanwhile, on the reply and under it (kept with it at the next checkpoint).
        const showTold = (/** @type {any} */ state) => {
          if (!agentMod || !state || !state.told || (!state.told.length && !target.told)) return;
          target.told = state.told.length ? state.told.map((/** @type {any} */ x) => ({ ...x })) : undefined;
          if (app.view && typeof app.view.told === 'function') app.view.told(target.id, target.told, true);
        };
        // "Let the agent run commands": the question and what became of it, on the reply and under it. What a command printed is not kept with the chat.
        const keepCommands = (/** @type {any} */ state) => {
          if (state && state.commands && state.commands.length) target.commands = state.commands.map((/** @type {any} */ { printed: _not, ...c }) => c); else delete target.commands;
        };
        // Its memory filled up and was compacted meanwhile (VIBE_CONTEXT_PLAN): the figures are kept with the reply, the summary is not.
        const keepCompacted = (/** @type {any} */ state) => {
          if (state && state.compacted && state.compacted.length) target.compacted = state.compacted.map((/** @type {any} */ { summary: _not, ...c }) => c); else delete target.compacted;
        };
        const showCompacted = (/** @type {any} */ state) => {
          if (!agentMod || !state || !state.compacted || state.compacted.length === (target.compacted || []).length) return;
          keepCompacted(state);
          if (app.view && typeof app.view.compacted === 'function') app.view.compacted(target.id, state.compacted);
        };
        let askedFor = '';
        const showCommands = (/** @type {any} */ state) => {
          if (!agentMod || !state || !state.commands || !state.commands.length) return;
          keepCommands(state);
          if (app.view && typeof app.view.commands === 'function') app.view.commands(target.id, state.commands, true);
          const q = state.commands.find((/** @type {any} */ c) => c.state === 'asked');
          if (!q || q.id === askedFor) return;
          askedFor = q.id;
          if (!onScreen(threadId)) toast(t('agent.commandWaits'));
          else if (app.view && !app.view.isStuck()) toast(t('render.cmdAnnounce'));   // the person reads further up
        };
        const onTail = (/** @type {any} */ state) => {
          lastState = state;
          showTold(state);
          showCommands(state);
          showCompacted(state);
          const len = (state && state.content && state.content.length) || 0;
          if (len > seen) { deltas += 1; seen = len; }
          if (agentMod) {
            // The coding agent: the tool under way, else it is thinking about its next step; the round in a loop.
            const round = state && state.rounds ? { n: state.rounds, max: state.goalMax || agentMod.GOAL_ROUNDS } : null;
            const asks = !!(state && state.commands && state.commands.some((/** @type {any} */ c) => c.state === 'asked'));
            say(asks ? { phase: 'asking', round } : state && state.current ? { phase: 'tool', tool: state.current, round } : { phase: 'thinking', round });
          } else if (len) {
            if (!writingSince) writingSince = app.now();
            say({ phase: 'writing', pieces: Number(state.contentDeltas) || deltas, writingSince });
          } else if (state && state.reasoning) say({ phase: 'thinking' });
          maybeFirstChunk(false);
          paint();
        };
        const onCheckpoint = (/** @type {any} */ state) => {
          lastState = state || lastState;
          if (decision === 'abort') return;
          if ((active && active.dead) || isDead(threadId)) return;   // deleted: never write it back
          target.content = baseContent + ((lastState && lastState.content) || '');
          target.reasoning = joinReasoning(baseReasoning, (lastState && lastState.reasoning) || '') || null;
          repo().checkpoint(target);
        };
        // Stop is on screen from the moment the slot is taken: a press while the chat was read and the documents searched,
        // or the chat deleted meanwhile, ends the reply here, and nothing is asked (it was lost, and the reply written
        // whole: 2026-12-30).
        const calledOff = () => !!(inflight && inflight.stopped) || isDead(threadId);
        if (calledOff()) {
          generation = { abort: () => {}, done: Promise.resolve({ status: 'aborted', abortedBy: 'user' }) };
        } else if (agentMod) {
          await Promise.allSettled(first);      // LOL Motion lists the programs that were there: read after the agent's first write, its own would pass for a stranger's
          const asked = path.length ? path[path.length - 1] : null;
          const askedText = String((asked && asked.role === 'user' && asked.content) || '');
          // "Plan first": a person's switch beside the message box, for this chat; the plan's "Go ahead" is carried out.
          planned = agentMod.planFirst(threadId) && !agentMod.isGoAhead(askedText);
          // DROP_TO_MESSAGE_PLAN: the pictures sent with the message go to the agent as dsh's own picture blocks.
          const images = app.pictures && asked && asked.role === 'user' ? await app.pictures.forAgent(asked.parts, model || '') : [];
          if (agentMod.useComputer(projectId) && app.gov) app.gov.lend(holder);   // its agent waits for the graphs it runs
          const of = path.length > 1 && app.projects ? await app.projects.meta(projectId) : null; const subject = !!(of && of.ok && of.project.kind === 'film' && (await app.projects.read(projectId, 'subject.md')).ok);
          // "Tell it": a sentence the agent never read (it was stopped, or failed) goes before this message, once.
          const missed = agentMod.unread([...path, ...(how.into ? [target] : [])]);
          generation = agentMod.startAgentTurn({
            // The project, the model and the person's switches: what main starts the agent for.
            ...agentMod.agentNeeds(app.farm, projectId, model || ''), threadId,
            text: [missed.text + (askedText || (images.length ? app.pictures.onlyText() : '')), ...also].join('\n\n'),
            images,
            recap: agentMod.buildRecap(path.slice(0, -1), subject),
            plan: planned,
            told: how.into && Array.isArray(target.told) ? target.told : [],
            onAccepted: () => {
              for (const m of missed.messages) {
                for (const x of m.told) x.heard = true;
                if (m !== target) void repo().putMessage(m);
                if (app.view && onScreen(threadId)) { if (m === target) app.view.told(m.id, m.told, true); else app.view.upsert(m); }
              }
              // Stop is there since the message left; Tell it, from now on.
              if (app.composer) app.composer.setBusy(true);
            },
            onTail, onCheckpoint,
          });
          // VIBE_REDESIGN_PLAN B: the page check's moment, from main's start to its end.
          if (typeof agentMod.onPageChecking === 'function' && generation.turnId) {
            agentMod.onPageChecking(generation.turnId, (/** @type {boolean} */ on) => {
              if (!app.view || typeof app.view.live !== 'function') return;
              const now = typeof app.view.liveOf === 'function' ? app.view.liveOf(liveId) : null;
              if (now && now.phase === 'compacting') return;   // "Compact now" pressed meanwhile: the line is its, to its end
              app.view.live(liveId, on ? { phase: 'checking', since: app.now() } : null);
            });
          }
          if (typeof agentMod.onPageCheck === 'function' && generation.turnId) {
            agentMod.onPageCheck(generation.turnId, (/** @type {any} */ check) => {
              pageFound = agentMod.pageNote(check);
              if (replySaved) void applyPage();
            });
          }
        } else {
          generation = startGeneration({
            url: `${c.baseUrl}/chat/completions`,
            headers: { 'content-type': 'application/json', ...(app.farm.headers() || {}) },
            body,
            requiresKey: !!c.requiresKey,
            onFirstToken: () => {},
            onTail,
            onCheckpoint,
          });
        }
        // saveNow: the app quits (archive A5), so the text so far goes to the store now, not at the next checkpoint.
        active = { generation, msgId: target.id, threadId, projectId, dead: false, saveNow: () => { onCheckpoint(lastState); return String(target.content || '').length; } }; starting = false;
        if (calledOff()) generation.abort('user');   // pressed while the agent's pictures were read

        const result = await generation.done;
        maybeFirstChunk(true);
        await decided;
        const dead = !!(active && active.dead) || isDead(threadId);
        active = null;

        // The thread this was writing into was deleted mid-stream: the generation is already
        // aborted, there is nothing to finalize and nothing to paint.
        if (dead) {
          if (stream) stream.end(target);
          return { status: 'aborted', abortedBy: 'user', content: '', reasoning: null, reasoningMs: null, usage: null, finishReason: null, ttftMs: null, durationMs: null, tokPerSec: null, error: null };
        }

        const st = lastState || {};
        const newContent = result && result.content != null ? result.content : (st.content || '');
        const newReasoning = result && result.reasoning != null ? result.reasoning : (st.reasoning || '');
        const aborted = decision === 'abort';

        target.content = aborted ? baseContent : baseContent + newContent;
        target.reasoning = (aborted ? baseReasoning : joinReasoning(baseReasoning, newReasoning)) || null;
        const reasoningMs = baseReasoningMs + (Number(result && result.reasoningMs) || 0);
        target.reasoningMs = reasoningMs || null;
        target.sawToolCalls = !!(st.sawToolCalls || (result && result.sawToolCalls));
        // The agent's edits and new files ride on the reply: the Project panel's Changes tab reads them there.
        if (agentMod && generation && generation.state) {
          target.changes = generation.state.changes.slice(0, 50);
          target.created = generation.state.created.slice(0, 50);
          keepCommands(generation.state);
          keepCompacted(generation.state);
          // "Plan first": a plan's reply carries Go ahead and Change the plan (ui/project-panel.mjs); a redo without it does not.
          if (planned) target.planning = true; else delete target.planning;
          // A redo starts with no page note: this turn's check, if any, brings its own.
          delete target.pageErrors;
        }
        target.updatedAt = app.now();

        const stats = statsFrom(result, Number(st.contentDeltas) || deltas);
        const busyAtFailure = (caps() || {}).busy || null;
        /** @type {any} */
        const out = {
          status: result ? result.status : 'error',
          abortedBy: aborted ? 'observer' : (result ? result.abortedBy : null),
          content: target.content,
          reasoning: target.reasoning,
          reasoningMs: target.reasoningMs,
          usage: (result && result.usage) || null,
          finishReason: (result && result.finishReason) || null,
          ttftMs: (result && result.ttftMs) || null,
          durationMs: (result && result.durationMs) || null,
          tokPerSec: stats ? stats.tokPerSec : null,
          error: (result && result.error) || null,
        };

        if (out.status === 'error' && out.error) {
          let handled = false;
          for (const handler of list(SLOTS.ERROR_HANDLERS)) {
            try {
              if (await handler.handle(out.error, target, app, { mode })) { handled = true; break; }
            } catch (err) {
              console.warn(`[lolchat] error handler "${handler.id}" threw`, err);
            }
          }
          if (!handled) {
            target.status = 'error';
            target.error = {
              kind: out.error.kind || 'http',
              code: out.error.code == null ? null : out.error.code,
              message: noteFor(out.error, busyAtFailure),
              retryAfter: out.error.retryAfter == null ? null : out.error.retryAfter,
            };
            if (stats) target.stats = stats;
          }
        } else if (out.status === 'aborted' || aborted) {
          target.status = aborted && baseContent ? 'done' : 'aborted';
          target.error = null;
          if (stats) target.stats = stats;
        } else {
          target.status = 'done';
          target.error = null;
          target.stats = stats;
          // The farm answered with a tool call we can neither run nor show.
          if (target.sawToolCalls && !String(target.content || '').trim()) {
            target.status = 'error';
            target.error = { kind: 'tool_calls', code: null, message: t('composer.toolCallsNote'), retryAfter: null };
          }
        }

        for (const obs of list(SLOTS.STREAM_OBSERVERS)) {
          if (typeof obs.onDone !== 'function') continue;
          try { await obs.onDone(target, out, app); } catch (err) { console.warn(`[lolchat] observer "${obs.id}" onDone threw`, err); }
        }
        if (!isDead(threadId)) await repo().finalize(target);
        if (stream) stream.end(target);
        else if (app.view && onScreen(threadId)) app.view.upsert(target);
        ending = true; app.bus.emit(EV.STREAM_END, { message: target, result: out });
        replySaved = true;
        void applyPage();
        if (app.registry.first(SLOTS.SIBLINGS)) await api.refreshView();
        return out;
      } catch (err) {
        // Anything the pipeline itself threw (a transform, a bad body): keep the partial, say why.
        const classified = classifyThrown(err);
        if (!target) {
          // The throw beat the placeholder (a repo write that rejected, a farm shim that threw):
          // there is nothing to annotate, but the slot below is still released.
          console.error('[lolchat] generate() failed before the reply row existed', err);
          toast(noteFor(classified, (caps() || {}).busy || null));
          return { status: 'error', abortedBy: null, content: '', reasoning: null, reasoningMs: null, usage: null, finishReason: null, ttftMs: null, durationMs: null, tokPerSec: null, error: classified };
        }
        target.status = 'error';
        target.error = {
          kind: (classified && classified.kind) || 'http',
          code: (classified && classified.code) || null,
          message: noteFor(classified, (caps() || {}).busy || null),
          retryAfter: null,
        };
        target.updatedAt = app.now();
        // The store is ALSO what may have thrown us in here: its rejection must not escape a second
        // time, or generate() rejects, the stream below is never ended and the row is stuck.
        if (!isDead(threadId)) {
          try { await repo().finalize(target); } catch (e) { console.warn('[lolchat] finalize failed on the error path', e); }
        }
        // The row has to LEAVE the streaming state here or it is stuck for ever: ensureRow()
        // short-circuits on a row a stream owns, so every later upsert/showPath would skip it.
        if (stream) stream.end(target);
        else if (app.view && onScreen(threadId)) app.view.upsert(target);
        app.bus.emit(EV.STREAM_END, { message: target, result: { status: 'error', error: classified } });
        return { status: 'error', abortedBy: null, content: target.content, reasoning: target.reasoning, reasoningMs: target.reasoningMs, usage: null, finishReason: null, ttftMs: null, durationMs: null, tokPerSec: null, error: classified };
      } finally {
        active = null; starting = ending = false;
        // The live line ends with the generation, but only the moments it owns: a wait the seat wait set (a 429) or a
        // page check that already started outlives it (VIBE_REDESIGN_PLAN B).
        if (target && app.view && typeof app.view.liveOf === 'function') {
          const lv = app.view.liveOf(target.id);
          // A waiting line stays only while the row itself still waits (a 429 again); a resend that ended another way
          // (a 502, the farm busy, Stop before its first word) must not leave "Waiting for a seat" ticking under it.
          if (lv && lv.phase !== 'checking' && !(lv.phase === 'waiting' && target.status === 'waiting')) app.view.live(target.id, null);
        }
        release();
        // DERIVED, never asserted (§3.6.2: "a hold placed by a handler survives"). A handler that
        // re-armed a hold during the stream leaves the governor busy on purpose; forcing Send back
        // then offered a button whose own doSubmit refuses, with Stop hidden.
        if (app.composer) {
          app.composer.setBusy(app.gov ? app.gov.state().foreground !== 'idle' : false);
          if (composerMayTakeFocus()) app.composer.focus();
        }
        if (inflight) { const f = inflight; inflight = null; f.done(); }
      }
    },

    /** The request the next send WOULD make: transforms with ctx.preview, no network, no writes. */
    async preview(opts) {
      const o = opts || {}; const mine = ++previews;
      const threadId = o.threadId || app.state.threadId || null;
      const thread = threadId && repo() ? await repo().getThread(threadId) : null;
      const mode = o.mode === 'continue' ? 'continue' : 'new';
      /** @type {any[]} */
      let path = [];
      if (threadId && repo()) path = await repo().getPath(threadId, o.parentId === undefined ? undefined : o.parentId);
      if (o.draft) {
        const text = typeof o.draft.text === 'string' ? o.draft.text : '';
        path = [...path, {
          id: 'draft', threadId: threadId || 'draft', parentId: path.length ? path[path.length - 1].id : null,
          role: 'user', createdAt: app.now(), updatedAt: app.now(),
          parts: text ? [{ type: 'text', text }, ...(o.draft.parts || [])] : (o.draft.parts || []),
          content: text, reasoning: null, reasoningMs: null, sawToolCalls: false,
          model: null, underlying: null, farmName: null, farmId: null, params: null,
          recipeId: o.draft.recipeId || null, stats: null, status: 'done', error: null, pinned: false,
        }];
      }
      const c = caps() || /** @type {any} */ ({});
      const model = (o.draft && o.draft.model)
        || (thread && thread.modelSource === 'user' && thread.model ? thread.model : null)
        || c.defaultModel || null;
      const req = await buildRequest({
        thread, path, mode, model, params: (o.draft && o.draft.params) || o.params || null,
        draft: o.draft || null, preview: true, extraBlocks: o.extraBlocks, extraTurns: o.extraTurns,
        noImages: !!o.noImages,
      });
      if (mine === previews) app.bus.emit(EV.REQUEST_PREVIEW, { request: req });   // a slower count of an older text would stay on the ring
      return req;
    },

    /** Abort the stream; with nothing streaming, the first active CANCEL_HANDLERS item. */
    stop() {
      if (active && active.generation) {
        try { active.generation.abort('user'); } catch (err) { console.warn('[lolchat] abort threw', err); }
        return true;
      }
      for (const handler of list(SLOTS.CANCEL_HANDLERS)) {
        let isActive = false;
        try { isActive = !!handler.active(app); } catch (err) { console.warn(`[lolchat] cancel handler "${handler.id}" threw`, err); }
        if (!isActive) continue;
        try { handler.cancel(app); } catch (err) { console.warn(`[lolchat] cancel handler "${handler.id}" threw`, err); }
        return true;
      }
      if (inflight || preparing) { if (inflight) inflight.stopped = true; if (preparing) halted = true; return true; }   // the request is still being prepared: generate() reads it
      return false;
    },

    /** Can the person say something to the reply on screen while it is written? LOL Vibe's coding agent only ("Tell it"). */
    canTell() {
      return !!(active && !active.dead && active.threadId === app.state.threadId && typeof active.generation.canTell === 'function' && active.generation.canTell());
    },

    /** "Tell it": to the agent at work. Answers main's {ok}; refused, the words stay the caller's. @param {string} text */
    async tell(text) {
      return active && api.canTell() ? active.generation.tell(text) : { ok: false };
    },

    isStreaming() {
      return !!active || starting || !!preparing;
    },
    /** The last reply has said its end, and its place is not given back yet: a message sent now waits for it, and leaves. */
    isEnding() { return ending; },

    /**
     * The app quits (main's before-quit, through the bridge): the reply on its way is written with its text so far and
     * the store flushed, so the reopen finds it `interrupted` with its words and Continue (archive A5: a quit in a
     * reply's first second used to keep nothing, its text reaching the store only at the 1 s checkpoint).
     */
    async saveStreaming() {
      /** @type {number|null} */ let saved = null;
      if (active && typeof active.saveNow === 'function') {
        try { saved = Number(active.saveNow()) || 0; } catch (err) { console.warn('[lolchat] saving the reply at the quit threw', err); }
      }
      if (repo()) await repo().flush();
      // The quit's own line, so a check can hear that it ran (the release check's A5 listens for it).
      console.info(`[lolchat] quit: ${saved == null ? 'nothing on its way' : `the reply on its way saved, ${saved} characters`}`);
    },

    /**
     * Abort the generation streaming into `threadId` and WAIT for it to settle. Deleting a thread
     * uses it: without the abort the farm keeps generating (and keeps the seat it gave this client)
     * for an answer nobody will ever read, and the governor stays busy so every later send is
     * refused. Awaiting the settle also means the delete cascade runs after the last write.
     * @param {string|null} threadId
     * @returns {Promise<boolean>} whether anything was aborted
     */
    async abortThread(threadId) {
      if (!threadId || !active || active.threadId !== threadId) return false;
      api.stop();
      const wait = inflight ? inflight.promise : null;
      if (wait) await wait;
      return true;
    },

    async refreshView() {
      const threadId = app.state.threadId;
      if (!threadId || !repo()) {
        await show(null, null, []);
        return;
      }
      // Read again when a message was written meanwhile: Stop pressed on a waiting row during the read left "waiting" on
      // screen for ever. Three times at most: a chat that is written all the time is shown as last read.
      for (let left = 3; ; left -= 1) {
        const was = puts;
        const thread = await repo().getThread(threadId);
        const path = thread ? await repo().getPath(threadId) : [];
        const siblings = await siblingsFor(thread, path);
        if (puts !== was && left > 1 && threadId === app.state.threadId) continue;
        await show(threadId, thread, path, siblings);
        return;
      }
    },
  };

  return api;
}
