// @ts-check
// The memory of LOL Vibe's coding agent (docs/plans/VIBE_CONTEXT_PLAN.md): how full it is, in the ring beside Send (ui/meter.mjs, which a project chat
// otherwise hides), its card, and "Compact now", by the card's button or by /compact in the message box.
//
// Every total comes from main (src/main/agentMemory.ts): what the farm counted for the agent's last step, and "about" when it is dsh's estimate. The
// three parts are always an estimate, and say so. A LEAF, like ui/meter.mjs: no loader row, app/context.mjs makes it.
import { t } from '../core/i18n.mjs';
import { SLOTS } from '../core/registry.mjs';
import { agentNeeds, compactedOf, getDoor, onMemory } from '../projects/agent.mjs';
import { chatModel } from '../projects/handover.mjs';
import { fmtTokens } from './meter.mjs';
import '../strings/memory.en.mjs';

const HOLDER = 'agent-memory';
/** The ring turns amber above this share of the way to the next compaction. */
const NEAR = 0.8;

/**
 * PURE. The ring for one state. `now` is main's figures or null (it holds nothing of the chat).
 * @param {any} now @param {boolean} working @returns {{share: number, near: boolean, working: boolean, title: string}}
 */
export function ringOf(now, working) {
  if (working) return { share: now ? Math.min(1, now.used / (now.compactAt || now.window)) : 0, near: false, working: true, title: t('memory.ringWorking') };
  if (!now) return { share: 0, near: false, working: false, title: t('memory.ringEmpty') };
  // Full is where it compacts, not the end of the window: the rest is the reply's room, and the chat never fills it.
  const share = Math.min(1, now.used / (now.compactAt || now.window));
  const say = { used: fmtTokens(now.used), window: fmtTokens(now.window) };
  return { share, near: share > NEAR, working: false, title: share > NEAR && now.compactAt ? t('memory.ringNear', say) : now.exact ? t('memory.ring', say) : t('memory.ringAbout', say) };
}

/**
 * PURE. Why "Compact now" cannot be pressed, or ''.
 * @param {{project: boolean, compacting: boolean, busy: boolean, now: any}} s
 */
export function whyNot(s) {
  if (!s.project) return t('memory.plain');
  if (s.compacting) return t('memory.already');
  if (s.busy) return t('memory.busy');
  return s.now ? '' : t('memory.nothing');
}

/** @param {string} tag @param {string} cls @param {string} [text] */
function h(tag, cls, text) { const el = document.createElement(tag); el.className = cls; if (text != null) el.textContent = text; return el; }

/** @param {any} app @param {{agent: (view: any) => void}} meter */
export function createAgentMemory(app, meter) {
  /** main's figures, by chat @type {Map<string, any>} */ const known = new Map();
  /** the open chat, when it is tied to a project @type {string|null} */ let thread = null;
  /** it has messages */ let begun = false;
  /** the chat whose memory is being compacted @type {string|null} */ let compacting = null;
  /** the card on the screen, or the last one @type {{el: HTMLElement, close: () => void}|null} */ let card = null;

  const busy = () => !!app.gov && app.gov.state().foreground !== 'idle';
  const state = () => ({ project: !!thread, compacting: !!compacting, busy: busy(), now: thread ? known.get(thread) || null : null });
  const replies = () => { const c = app.controller && app.controller.current(); return ((c && c.path) || []).filter((/** @type {any} */ m) => m && m.role === 'assistant'); };

  function paint() {
    const now = thread ? known.get(thread) : null;
    // A new chat has nothing to say: no ring.
    meter.agent(thread && (now || begun) ? { ...ringOf(now, compacting === thread), build } : null);
    if (card && card.el.isConnected) { card.el.replaceChildren(); build(card.el, card.close); }
  }

  /** The card (ui/dialogs.mjs popover). @param {HTMLElement} el @param {() => void} close */
  function build(el, close) {
    card = { el, close };
    const now = thread ? known.get(thread) : null;
    const box = h('div', 'chat-meter-break chat-mem');
    box.append(h('div', 'chat-meter-title', t('memory.title')));
    const row = (/** @type {string} */ key, /** @type {string} */ val, cls = '') => { const r = h('div', `chat-meter-row ${cls}`); if (cls) r.prepend(h('span', 'chat-mem-dot')); r.append(h('span', 'chat-meter-key', key), h('span', 'chat-meter-val', val)); box.append(r); };
    const notes = h('div', 'chat-meter-note');
    const note = (/** @type {string} */ text) => notes.append(h('p', 'chat-meter-line', text));
    if (now) {
      const say = { used: fmtTokens(now.used), window: fmtTokens(now.window) };
      const bar = h('div', 'chat-mem-bar'); bar.setAttribute('aria-hidden', 'true');
      for (const part of ['rules', 'talk', 'read']) { const s = h('span', `chat-mem-${part}`); s.style.width = `${Math.min(100, (100 * now[part]) / now.window)}%`; bar.append(s); }
      if (now.compactAt) { const mark = h('span', 'chat-mem-mark'); mark.style.left = `${Math.min(100, (100 * now.compactAt) / now.window)}%`; bar.append(mark); }
      box.append(h('div', 'chat-mem-used', now.exact ? t('memory.usedOf', say) : t('memory.usedOfAbout', say)), bar);
      row(t('memory.rules'), t('memory.about', { n: fmtTokens(now.rules) }), 'is-rules');
      row(t('memory.talk'), t('memory.about', { n: fmtTokens(now.talk) }), 'is-talk');
      row(t('memory.read'), t('memory.about', { n: fmtTokens(now.read) }), 'is-read');
      note(now.compactAt ? t('memory.auto', { at: fmtTokens(now.compactAt), window: say.window }) : t('memory.never'));
      note(t('memory.safe'));
    } else note(t('memory.empty'));
    const why = whyNot(state());
    const go = /** @type {HTMLButtonElement} */ (h('button', 'btn-accent chat-mem-now', compacting && compacting === thread ? t('memory.working') : t('memory.now')));
    go.type = 'button'; go.disabled = !!why; go.title = why || t('memory.tipNow');
    go.addEventListener('click', () => { close(); void compact(); });   // the chat says the rest, and the card is over it
    const fresh = /** @type {HTMLButtonElement} */ (h('button', 'btn-ghost chat-mem-new', t('memory.fresh')));
    fresh.type = 'button'; fresh.title = t('memory.tipFresh');
    fresh.addEventListener('click', () => { close(); app.els.newBtn.click(); });
    if (why && now) note(why);
    const buttons = h('div', 'chat-mem-btns'); buttons.append(go, fresh);
    box.append(notes, buttons);
    el.append(box);
  }

  /** "Compact now". The chat's place is held meanwhile, so nothing is sent and Stop ends it (CANCEL_HANDLERS below). */
  async function compact() {
    const door = getDoor();
    const threadId = thread;
    const why = whyNot(state());
    if (why || !threadId || !door) { if (why) app.dialogs.toast(why); return false; }
    const last = replies().pop();
    compacting = threadId;
    app.gov.hold(HOLDER, { note: t('memory.hold') });
    const live = (/** @type {any} */ on) => { if (last && app.view && app.view.live) app.view.live(last.id, on); };
    live({ phase: 'compacting', since: app.now() });
    paint();
    const th = await app.repo.getThread(threadId);
    const model = (app.picker && app.picker.value()) || chatModel(th, app.farm.get());   // the next message's, as Send reads it
    const r = await door.compact({ threadId, ...agentNeeds(app.farm, String((th && th.studio && th.studio.projectId) || ''), model) });
    compacting = null;
    live(null);
    app.gov.release(HOLDER);
    if (r.ok && last) {
      const one = compactedOf(r, 'person');
      const { summary: _not, ...kept } = one;
      const now = await app.repo.patchMessage(last.id, (/** @type {any} */ m) => ({ compacted: [...(m.compacted || []), kept] }));   // null: the chat was deleted meanwhile
      if (now && app.state.threadId === threadId && app.view && app.view.compacted) app.view.compacted(last.id, [...now.compacted.slice(0, -1), one]);
    } else if (!r.ok) app.dialogs.toast(r.message, { ms: 8000 });
    paint();
    return !!r.ok;
  }

  onMemory((m) => {
    if (m.threadId === null) known.clear(); else known.set(m.threadId, m.now);
    paint();
  });
  if (app.gov) app.gov.onChange(() => paint());
  app.registry.add(SLOTS.CANCEL_HANDLERS, {
    id: 'agent-memory', order: 50, active: () => !!compacting,
    cancel: () => { const door = getDoor(); if (door) void door.compactStop(); },
  });

  const api = {
    /** The open chat, when the coding agent answers it; else null. @param {string|null} threadId @param {boolean} has it has messages */
    show(threadId, has) { thread = threadId; begun = has; paint(); },
    /**
     * /compact in the message box is not a message. → 'no': it is one; 'taken': done, the box empties; 'kept': said why not, the words stay.
     * @param {string} text
     */
    typed(text) {
      const m = /^\/compact(?:\s+(\S[\s\S]*))?$/i.exec(String(text || '').trim());
      if (!m) return 'no';
      const why = m[1] ? t('memory.noWords') : whyNot(state());
      if (why) { app.dialogs.toast(why, { ms: 8000 }); return 'kept'; }
      void compact();
      return 'taken';
    },
    compact,
    state: () => ({ ...state(), thread }),
  };
  return api;
}
