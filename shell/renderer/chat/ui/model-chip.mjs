// @ts-check
// The model chip: the model's NAME at the top right of every chat (VIBE_REDESIGN_PLAN A1, approved by the owner
// 2026-12-09: "we do not know what model actually runs … we need the name of the model displayed"). A FEATURE.
//
// The chip shows the farm's dot and the model's short name ("Qwen3.6 35B-A3B"); its menu lists every model the farm
// serves by its full name with the alias in grey, then the farm's line (engine, seats, GPU, speed), and a note a
// surface may add (the Project panel's "good at editing code"). The <select id="chat-model"> stays the ONE source of
// truth (ui/model-picker.mjs and its §3.10 rules): it is hidden, and a pick in the menu sets its value and fires the
// 'change' a person's pick fires, so nothing downstream knows the difference. The farm's line is ui/strip.mjs's own
// fields (app.strip.fields()); the strip under the title now shows only a warning (css/strip.css).

import { EV } from '../core/events.mjs';
import { t } from '../core/i18n.mjs';
import { icon } from './layout.mjs';
import '../strings/etiquette.en.mjs';

const CHEVRON = 'm6 9 6 6 6-6';
const CHECK = 'M5 12.5 10 17l9-10';
/** The strip's fields that say something is wrong: they turn the dot amber or grey. */
const WARN = new Set(['silent', 'key', 'busy']);
/** The farm's state in the menu's head. */
const STATE_WORD = { ready: 'etiquette.chipReady', busy: 'etiquette.chipBusy', off: 'etiquette.chipOff' };

/**
 * PURE. The short name a chip shows: the part before " · " (the quantization, "NVFP4", stays in the menu).
 * @param {string|null|undefined} name @returns {string}
 */
export function shortName(name) {
  const s = String(name || '').trim();
  const cut = s.indexOf(' · ');
  return cut > 0 ? s.slice(0, cut).trim() : s;
}

/**
 * PURE. The model behind an id, from the farm's snapshot (`models[].underlying`), or null.
 * @param {any} caps @param {string|null|undefined} id @returns {string|null}
 */
export function nameOf(caps, id) {
  if (!caps || !id) return null;
  const m = (caps.models || []).find((/** @type {any} */ x) => x && x.id === id);
  const u = m && m.underlying ? String(m.underlying).trim() : '';
  return u && u !== id ? u : null;
}

/**
 * PURE. The dot: 'ready' (green), 'busy' (amber: every seat taken, the farm busy, its password needed) or 'off' (grey:
 * no farm, or a farm gone quiet).
 * @param {any} caps @param {{id: string}[]} fields the strip's fields @returns {'ready'|'busy'|'off'}
 */
export function chipState(caps, fields) {
  if (!caps || !caps.present) return 'off';
  const ids = new Set(fields.map((f) => f.id));
  if (ids.has('silent')) return 'off';
  if (ids.has('key') || ids.has('busy')) return 'busy';
  if (caps.seats && Number(caps.seats.slots) > 0 && Number(caps.seats.used) >= Number(caps.seats.slots)) return 'busy';
  return 'ready';
}

/** @param {any} app */
export function install(app) {
  const select = /** @type {HTMLSelectElement|null} */ (app.els && app.els.model);
  const topline = app.els && app.els.topline;
  if (!select || !topline) return;

  const dot = document.createElement('span');
  dot.className = 'chat-model-dot';
  dot.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.className = 'chat-model-name';
  const chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'chat-model-chip';
  chip.setAttribute('aria-haspopup', 'menu');
  chip.setAttribute('aria-expanded', 'false');
  chip.append(dot, label, icon(CHEVRON, { size: 14 }));

  const menu = document.createElement('div');
  menu.className = 'chat-model-menu';
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', t('etiquette.chipMenu'));
  menu.hidden = true;

  // The select stays in the DOM, out of sight and out of the tab order: the chip is the control.
  select.classList.add('chat-model-native');
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');
  const wrap = document.createElement('div');
  wrap.className = 'chat-model-wrap';
  select.replaceWith(wrap);
  wrap.append(chip, menu, select);

  /** @type {string|null|(() => string|null)} */
  let note = null;

  const caps = () => (app.farm && typeof app.farm.get === 'function' ? app.farm.get() : null);
  const fields = () => {
    try { return app.strip && typeof app.strip.fields === 'function' ? app.strip.fields() : []; } catch { return []; }
  };

  function paint() {
    const c = caps();
    const id = select.value || '';
    const opt = select.selectedOptions && select.selectedOptions[0];
    const full = nameOf(c, id);
    // No id: the picker's placeholder ("no farm", "password refused") is the option's text.
    const shown = id ? shortName(full || id) : (opt ? opt.textContent || '' : '');
    label.textContent = shown;
    const state = id ? chipState(c, fields()) : 'off';
    dot.setAttribute('data-state', state);
    chip.setAttribute('data-state', state);
    chip.title = t('etiquette.chipTip', { name: full || id || shown });
    chip.setAttribute('aria-label', chip.title);
    if (!menu.hidden) fill();
  }

  /** The menu's rows: each model, then the farm's line, then a surface's note. */
  function fill() {
    const c = caps();
    menu.replaceChildren();
    // The models scroll on their own (a farm may serve many); the farm's line stays in sight under them.
    const list = document.createElement('div');
    list.className = 'chat-model-list';
    menu.append(list);
    for (const o of Array.from(select.options)) {
      if (!o.value) continue;
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'chat-model-item';
      row.setAttribute('role', 'menuitemradio');
      const on = o.value === select.value;
      row.setAttribute('aria-checked', on ? 'true' : 'false');
      row.setAttribute('data-model', o.value);
      const mark = on ? icon(CHECK, { size: 14 }) : document.createElement('span');
      if (!on) mark.className = 'chat-model-item-gap';
      const full = nameOf(c, o.value);
      const name = document.createElement('span');
      name.className = 'chat-model-item-name';
      name.textContent = full || o.value;
      row.append(mark, name);
      if (full) {
        const alias = document.createElement('span');
        alias.className = 'chat-model-item-alias';
        alias.textContent = o.value;
        row.append(alias);
      }
      row.addEventListener('click', () => {
        close();
        if (select.value === o.value) return;
        select.value = o.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));   // the path a person's pick takes
      });
      list.append(row);
    }
    const farm = fields().filter((f) => f.id !== 'model');
    if (farm.length) {
      const sep = document.createElement('div');
      sep.className = 'chat-model-sep';
      const block = document.createElement('div');
      block.className = 'chat-model-farm';
      const state = chipState(c, fields());
      const head = document.createElement('div');
      head.className = 'chat-model-farm-head';
      const d = document.createElement('span');
      d.className = 'chat-model-dot';
      d.setAttribute('data-state', state);
      d.setAttribute('aria-hidden', 'true');
      head.append(d, `${t('etiquette.chipFarm')}: ${t(STATE_WORD[state])}`);
      const line = document.createElement('div');
      line.className = 'chat-model-farm-line';
      line.textContent = farm.filter((f) => !WARN.has(f.id)).map((f) => f.text).join(' · ');
      block.append(head, line);
      for (const f of farm.filter((x) => WARN.has(x.id))) {
        const w = document.createElement('div');
        w.className = 'chat-model-farm-warn';
        w.textContent = f.text;
        block.append(w);
      }
      menu.append(sep, block);
    }
    let said = null;
    try { said = typeof note === 'function' ? note() : note; } catch { said = null; }
    if (said) {
      const n = document.createElement('div');
      n.className = 'chat-model-note';
      n.textContent = said;
      menu.append(n);
    }
  }

  function open() {
    fill();
    menu.hidden = false;
    chip.setAttribute('aria-expanded', 'true');
    const first = /** @type {HTMLElement|null} */ (menu.querySelector('[aria-checked="true"]') || menu.querySelector('.chat-model-item'));
    if (first) first.focus();
  }
  function close() {
    if (menu.hidden) return;
    menu.hidden = true;
    chip.setAttribute('aria-expanded', 'false');
  }

  chip.addEventListener('click', () => { if (menu.hidden) open(); else close(); });
  chip.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' && menu.hidden) { e.preventDefault(); open(); } });
  menu.addEventListener('keydown', (e) => {
    const items = /** @type {HTMLElement[]} */ (Array.from(menu.querySelectorAll('.chat-model-item')));
    const at = items.indexOf(/** @type {HTMLElement} */ (document.activeElement));
    if (e.key === 'Escape') { e.preventDefault(); close(); chip.focus(); }
    else if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); items[(at + 1) % items.length].focus(); }
    else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); items[(at - 1 + items.length) % items.length].focus(); }
    else if (e.key === 'Tab') close();
  });
  document.addEventListener('pointerdown', (e) => { if (!wrap.contains(/** @type {Node} */ (e.target))) close(); }, true);

  paint();
  app.bus.on(EV.FARM_TICK, paint);
  app.bus.on(EV.FARM_CHANGE, paint);
  app.bus.on(EV.THREAD_SELECTED, paint);
  select.addEventListener('change', paint);
  select.addEventListener('lolchat:model', paint);

  app.modelChip = {
    open, close, paint,
    /** A surface's sentence under the farm's line (the Project panel's model note), or a function that gives it when the
     *  menu opens, or null. @param {string|null|(() => string|null)} text */
    setNote(text) { note = text || null; if (!menu.hidden) fill(); },
    shown: () => ({ name: label.textContent || '', state: dot.getAttribute('data-state') || '' }),
  };
}
