// @ts-check
// Trace (docs/plans/SVG_TRACE_PLAN.md step 2) — a picture in, the same picture redrawn as an editable SVG out, by the
// farm's SVG tracer (Baidu's Unlimited-SVG; net/trace.mjs, the ONE door). Wire it to a Preview (its SVG preset) to
// see it, or to a File to save it as .svg.
//
// The person says what the picture is: a DRAWING (a chart, a diagram, a plan, a logo, a worksheet: 1–3 s) or a PHOTO
// (a phone photo, a picture with light and texture: up to two minutes). The farm picks the sampling from it: the real
// pictures of step 0 looped on photos at the drawing's setting.
//
// What comes back is checked before it leaves the box: a group the model left open is closed (step 0 saw one), then
// design/svg-sanitize.mjs rewrites it from a tree it understood (no script, no outside link), as the Preview does — so
// a File box never saves the model's raw bytes. Anything that does not parse is an error, never a broken file.

import { valueOf } from '../values.mjs';
import { partFail } from './common.mjs';
import { tracePicture, closeGroups } from '../../net/trace.mjs';
import { sanitizeSvg } from '../../design/svg-sanitize.mjs';
import { t } from '../../core/i18n.mjs';
import '../../strings/parts-trace.en.mjs';

/** @typedef {import('../../core/types.mjs').PartSpec} PartSpec */

export const TRACE_KINDS = Object.freeze(['drawing', 'photo']);
/** Literal maps, so lint rule 5 can see every key a person may read. */
const KIND_KEY = { drawing: 'parts.traceKindDrawing', photo: 'parts.traceKindPhoto' };
const TRACE_ERR = {
  unauthorized: 'parts.traceErrKey', busy: 'parts.traceErrBusy', 'too-big': 'parts.traceErrTooBig',
  'not-picture': 'parts.traceErrType', warming: 'parts.traceErrWarming', loop: 'parts.traceErrLoop',
  long: 'parts.traceErrLong', incomplete: 'parts.traceErrIncomplete', timeout: 'parts.traceErrTimeout',
  network: 'parts.traceErrFarm', farm: 'parts.traceErrFarm',
};

/** partId -> the face's live line. Never persisted (a render hint, like the Agent's). */
const notes = new Map();
/** partId -> repaint its face now: a run changes no document while the farm draws. */
const painters = new Map();
/** @param {string} id @param {string|null} text */
function say(id, text) {
  if (text) notes.set(id, text); else notes.delete(id);
  const paint = painters.get(id);
  if (paint) paint();
}

/** A data URL's type and bytes, or null. PURE. @param {string} url @returns {{mime: string, bytes: Uint8Array}|null} */
export function bytesOf(url) {
  const m = /^data:([\w.+-]+\/[\w.+-]+)(;[^,]*)?,(.*)$/s.exec(String(url || ''));
  if (!m) return null;
  try {
    const raw = /;base64/i.test(m[2] || '') ? atob(m[3]) : decodeURIComponent(m[3]);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i) & 0xff;
    return { mime: m[1].toLowerCase(), bytes };
  } catch { return null; }
}

/** What came back, made safe: groups closed, then sanitised. PURE. @param {string} svg
 * @returns {{ok: true, svg: string}|{ok: false, error: string}} */
export function cleanTrace(svg) {
  let clean = sanitizeSvg(svg);
  if (!clean.ok) clean = sanitizeSvg(closeGroups(svg));
  return clean.ok ? { ok: true, svg: clean.svg } : { ok: false, error: String(clean.error || 'not an SVG') };
}

/** @type {PartSpec} */
export const tracePart = /** @type {any} */ ({
  type: 'trace',
  order: 255,
  label: t('parts.traceLabel'),
  thinks: false,
  size: { w: 300, h: 150 },
  inputs: [{ name: 'in', label: t('parts.traceIn'), accepts: ['image'] }],
  output: 'text',
  defaults: () => ({ kind: 'drawing' }),

  render(host, part, ctx) {
    const id = String(part.id);
    const wrap = document.createElement('div');
    wrap.className = 'graph-trace';
    wrap.title = t('parts.traceHint');
    const select = document.createElement('select');
    select.className = 'graph-trace-kind';
    select.setAttribute('aria-label', t('parts.traceKind'));
    select.title = t('parts.traceKindHint');
    for (const k of TRACE_KINDS) {
      const o = document.createElement('option');
      o.value = k;
      o.textContent = t(/** @type {any} */ (KIND_KEY)[k]);
      select.appendChild(o);
    }
    const kindOf = (/** @type {any} */ p) => (TRACE_KINDS.includes(String(p.settings.kind)) ? String(p.settings.kind) : 'drawing');
    select.value = kindOf(part);
    select.addEventListener('change', () => { ctx.update({ kind: select.value }); ctx.commit(t('parts.traceKind')); });
    const line = document.createElement('p');
    line.className = 'graph-trace-note';
    line.setAttribute('aria-live', 'polite');
    wrap.append(select, line);
    host.replaceChildren(wrap);
    const paint = () => { line.textContent = notes.get(id) || ''; };
    painters.set(id, paint);
    paint();
    return {
      update(next) {
        if (document.activeElement !== select) select.value = kindOf(next);
        paint();
      },
      destroy() { if (painters.get(id) === paint) painters.delete(id); wrap.remove(); },
    };
  },

  async run(input) {
    const id = String(input.part.id);
    const v = /** @type {any} */ (((input.inputs && input.inputs.in) || [])[0]);
    if (!v) throw partFail(t('parts.traceEmpty'), 'empty');
    if (v.kind !== 'image') throw partFail(t('parts.traceNotImage'), 'invalid');
    const pic = bytesOf(String((v.data && v.data.dataUrl) || ''));
    if (!pic) throw partFail(t('parts.traceUnreadable'), 'invalid');
    const farm = input.app && input.app.farm && typeof input.app.farm.get === 'function' ? input.app.farm.get() : null;
    const svc = farm && farm.trace && farm.trace.url ? farm.trace : null;
    if (!svc) throw partFail(!(farm && farm.present) ? t('parts.traceNoFarm') : farm.traceOn ? t('parts.traceNotRunning') : t('parts.traceNoTracer'), 'part');
    const kind = String((input.part.settings && input.part.settings.kind) || 'drawing') === 'photo' ? 'photo' : 'drawing';
    say(id, t('parts.traceSending'));
    const out = await tracePicture({
      url: svc.url, key: svc.key, bytes: pic.bytes, mime: pic.mime, kind, signal: input.signal,
      onProgress: (p) => say(id, p.waiting ? t('parts.traceWaiting', { n: p.waiting }) : t('parts.traceDrawing', { n: p.tokens || 0 })),
    });
    if ('error' in out) {
      say(id, null);
      if (out.code === 'aborted') throw partFail(t('parts.traceStopped'), 'aborted');
      if (out.code === 'no-trace') throw partFail(t('parts.traceNoTracer'), 'part');
      const message = t(/** @type {any} */ (TRACE_ERR)[out.code] || TRACE_ERR.farm, { message: out.error });
      // Busy and still starting: a yield, as the Sound box's: the run pauses here and Run all carries on (graph/runner.mjs;
      // review 2026-12-03: nothing asks again by itself).
      throw partFail(message, out.code === 'busy' || out.code === 'warming' ? 'busy' : 'part');
    }
    const clean = cleanTrace(out.svg);
    if (!clean.ok) { say(id, null); throw partFail(t('parts.traceBroken', { message: clean.error }), 'part'); }
    say(id, t('parts.traceDone', { seconds: Math.round(out.seconds), tokens: out.tokens }));
    return valueOf('text', clean.svg, { format: 'svg' });
  },
});
