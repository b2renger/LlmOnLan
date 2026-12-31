// @ts-check
// VIBE_ANNOTATE step 2 (the owner, 2026-11-27, from Google AI Studio's idea): draw on the project's Preview — a
// rectangle, an arrow, a circle or a free line, in one strong red — write what to change, and send it to the coding
// agent. Main pictures the Preview with the marks over it (src/main/capture.ts); the picture takes the Computer's intake
// like a pasted one (projects/handover.mjs) and goes into the project's refs/annotations/; the message carries the
// comment and a sentence naming the file, so the agent reads it with read_image. The marks stay until Clear, so a second
// comment can point at the same place.
//
// This module is the marks, their drawing and the words, testable without a window; `createLayer` is the layer the
// Project panel lays over its Preview (ui/project-panel.mjs).
import { t } from '../core/i18n.mjs';
import '../strings/project.en.mjs';

export const MARK_COLOR = '#e11d48';
export const MARK_WIDTH = 3;
/** @typedef {'rect'|'arrow'|'circle'|'free'} Tool */
/** @typedef {{tool: Tool, points: {x: number, y: number}[]}} Mark  points in CSS pixels of the layer; free keeps all */
export const TOOLS = /** @type {Tool[]} */ (['rect', 'arrow', 'circle', 'free']);
/** chat-lint rule 5: a literal map, each tool's label key. */
const TOOL_LABEL = { rect: 'project.annotTool_rect', arrow: 'project.annotTool_arrow', circle: 'project.annotTool_circle', free: 'project.annotTool_free' };

/**
 * PURE: draw the marks on a 2D context (CSS pixels; the caller scales for the screen).
 * @param {any} ctx @param {Mark[]} marks
 */
export function drawMarks(ctx, marks) {
  ctx.strokeStyle = MARK_COLOR;
  ctx.lineWidth = MARK_WIDTH;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const m of marks) {
    const p = m.points;
    if (!p.length) continue;
    const a = p[0];
    const b = p[p.length - 1];
    ctx.beginPath();
    if (m.tool === 'rect') ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    else if (m.tool === 'circle') ctx.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2, 0, 0, Math.PI * 2);
    else if (m.tool === 'arrow') {
      ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const head = 14;
      for (const s of [-1, 1]) { ctx.moveTo(b.x, b.y); ctx.lineTo(b.x - head * Math.cos(ang + s * 0.45), b.y - head * Math.sin(ang + s * 0.45)); }
    } else { ctx.moveTo(a.x, a.y); for (const q of p.slice(1)) ctx.lineTo(q.x, q.y); }
    ctx.stroke();
  }
}

/** PURE: where the marks are, in words, for whoever does not see them: 'top left', 'middle', 'right'…, three places at most; '' without a mark. An arrow is where it points. @param {Mark[]} marks @param {number} width @param {number} height */
export function placesOf(marks, width, height) {
  const third = (/** @type {number} */ v, /** @type {number} */ of) => Math.max(0, Math.min(2, Math.floor((v / of) * 3)));
  const names = marks.filter((m) => m.points.length).map((m) => {
    const xs = m.points.map((p) => p.x); const ys = m.points.map((p) => p.y); const tip = m.points[m.points.length - 1];
    const [x, y] = m.tool === 'arrow' ? [tip.x, tip.y] : [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    return [['top', '', 'bottom'][third(y, height)], ['left', '', 'right'][third(x, width)]].filter(Boolean).join(' ') || 'middle';
  });
  return [...new Set(names)].slice(0, 3).join(' and ');
}

/** PURE: a mark worth keeping (a click with no drag draws nothing). @param {Mark} m @returns {boolean} */
export function isMark(m) {
  const p = m.points;
  if (p.length < 2) return false;
  const a = p[0]; const b = p[p.length - 1];
  return m.tool === 'free' ? p.length > 2 || Math.hypot(b.x - a.x, b.y - a.y) >= 4 : Math.hypot(b.x - a.x, b.y - a.y) >= 4;
}

/**
 * PURE: a free name for the picture, refs/annotations/<date>-<time>.jpg (local time), never one already there.
 * @param {Date} now @param {string[]} taken @returns {string}
 */
export function annotationName(now, taken) {
  const z = (/** @type {number} */ n) => String(n).padStart(2, '0');
  const base = `refs/annotations/${now.getFullYear()}${z(now.getMonth() + 1)}${z(now.getDate())}-${z(now.getHours())}${z(now.getMinutes())}${z(now.getSeconds())}`;
  const has = new Set((taken || []).map((p) => String(p).toLowerCase()));
  for (let i = 1; i < 100; i++) {
    const rel = `${base}${i === 1 ? '' : `-${i}`}.jpg`;
    if (!has.has(rel)) return rel;
  }
  return `${base}-${now.getTime().toString(36)}.jpg`;
}

/** PURE: the message: the person's comment, then the sentence naming the picture and the page, and the screen size it
 * was seen at when the Preview was at one (PREVIEW_SIZES_PLAN: "the menu overlaps on a phone" says on which screen). */
export function annotationMessage(/** @type {string} */ comment, /** @type {string} */ rel, /** @type {string} */ page,
  /** @type {{w: number, h: number, name: string}|null} */ seen = null) {
  const said = String(comment || '').trim();
  const at = seen ? ` ${t('project.annotSeen', { w: seen.w, h: seen.h, name: seen.name })}` : '';
  return `${said ? said + '\n\n' : ''}${t('project.annotSentence', { path: rel, page })}${at}`;
}

/**
 * The layer over the Preview: a canvas the size of `wrap` that draws the marks, and a bar of tools.
 * @param {Document} doc @param {HTMLElement} wrap the frame's box (position: relative) @param {HTMLElement} barHost where the bar goes (outside the frame's box: it is not in the picture)
 * @param {{marks: Mark[], onSend: (comment: string) => void, onClose: () => void, words?: {comment: string, send: string}}} o  marks: the project's, kept by the caller; words: another panel's (ui/film-panel.mjs)
 */
export function createLayer(doc, wrap, barHost, o) {
  const marks = o.marks;
  /** @type {Tool} */ let tool = 'rect';
  /** @type {Mark|null} */ let live = null;
  const canvas = doc.createElement('canvas');
  canvas.className = 'chat-proj-annot-layer';
  const bar = doc.createElement('div');
  bar.className = 'chat-proj-annot-bar';
  /** @param {string} label @param {string} cls @param {() => void} fn @param {string} [tip] */
  const btn = (label, cls, fn, tip) => {
    const b = doc.createElement('button');
    b.type = 'button'; b.className = `chat-proj-btn ${cls}`; b.textContent = label;
    if (tip) b.title = tip;
    b.addEventListener('click', fn);
    return b;
  };
  /** @type {Record<string, HTMLButtonElement>} */ const toolBtn = {};
  for (const k of TOOLS) {
    toolBtn[k] = btn(t(TOOL_LABEL[k]), `chat-proj-annot-tool chat-proj-annot-${k}`, () => { tool = k; paintTools(); });
  }
  const undo = btn(t('project.annotUndo'), 'chat-proj-annot-undo', () => { marks.pop(); redraw(); });
  const clear = btn(t('project.annotClear'), 'chat-proj-annot-clear', () => { marks.length = 0; redraw(); });
  const comment = /** @type {HTMLTextAreaElement} */ (doc.createElement('textarea'));
  comment.className = 'chat-proj-annot-comment';
  comment.rows = 2;
  comment.placeholder = o.words ? o.words.comment : t('project.annotPlaceholder');
  comment.setAttribute('aria-label', comment.placeholder);
  const send = btn(o.words ? o.words.send : t('project.annotSend'), 'chat-proj-annot-send', () => o.onSend(comment.value));
  const cancel = btn(t('project.annotCancel'), 'chat-proj-annot-cancel', () => o.onClose());
  const tools = doc.createElement('div'); tools.className = 'chat-proj-annot-tools';
  tools.append(...TOOLS.map((k) => toolBtn[k]), undo, clear);
  const words = doc.createElement('div'); words.className = 'chat-proj-annot-words';
  words.append(comment, send, cancel);
  bar.append(tools, words);

  function paintTools() {
    for (const k of TOOLS) { toolBtn[k].setAttribute('aria-pressed', k === tool ? 'true' : 'false'); toolBtn[k].classList.toggle('is-on', k === tool); }
    undo.disabled = clear.disabled = !marks.length;
  }
  function redraw() {
    const ratio = (doc.defaultView && doc.defaultView.devicePixelRatio) || 1;
    const w = wrap.clientWidth; const h = wrap.clientHeight;
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
      canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    drawMarks(ctx, live ? [...marks, live] : marks);
    paintTools();
  }
  const at = (/** @type {PointerEvent} */ e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  canvas.addEventListener('pointerdown', (e) => {
    live = { tool, points: [at(e)] };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic event */ }
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!live) return;
    if (live.tool === 'free') live.points.push(at(e)); else live.points[1] = at(e);
    redraw();
  });
  const end = () => {
    if (live && isMark(live)) marks.push(live);
    live = null;
    redraw();
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => redraw()) : null;
  if (ro) ro.observe(wrap);
  wrap.append(canvas);
  barHost.append(bar);
  redraw();
  comment.focus();
  return {
    comment, send,
    /** Ready for its picture: the marks painted (two frames, so the compositor has them). @returns {Promise<void>} */
    painted: () => new Promise((res) => { redraw(); const raf = doc.defaultView && doc.defaultView.requestAnimationFrame; if (!raf) { res(); return; } raf(() => raf(() => res())); }),
    busy(/** @type {boolean} */ on) { send.disabled = on; cancel.disabled = on; },
    destroy() { if (ro) ro.disconnect(); canvas.remove(); bar.remove(); },
  };
}
