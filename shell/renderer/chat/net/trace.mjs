// @ts-check
// The farm's SVG tracer — the ONE network door for it (docs/plans/SVG_TRACE_PLAN.md; chat-lint rule 11 allow-lists
// this file by name, like net/stt.mjs).
//
// The contract (farm/src/svg.js, the gate):
//   POST {svg.url}/trace?kind=drawing|photo
//     Authorization  Bearer {svg.key}
//     Content-Type   the picture's type (png, jpeg, webp, gif, bmp); body: its bytes (at most 20 MB)
//   → 200 NDJSON, one object a line: {"waiting": n} while queued, {"tokens": n} about once a second, then
//     {"svg", "tokens", "seconds", "kind"} or {"error", "code": "loop"|"long"|"incomplete"|"engine"}
//     401 wrong key · 413 too big · 415 not a picture · 429 busy · 503 not ready
// The URL and key come from the beacon snapshot's `svg`, published to the Computer as `app.farm.get().trace`. The
// picture goes to the trusted-LAN farm to be REDRAWN only: the farm keeps no picture and no SVG (privacy.md).
//
// Error codes (the Trace box has a sentence per code):
//   no-trace · unauthorized · busy · too-big · not-picture · warming · loop · long · incomplete · farm · aborted ·
//   timeout · network

/** A photo took up to ~110 s on the RTX PRO 6000, two at once (docs/spike/RESULTS.md); with a queue ahead, more. */
export const TRACE_TIMEOUT_MS = 10 * 60 * 1000;
export const TRACE_MAX_BYTES = 20 * 1024 * 1024;

/**
 * Redraw one picture as an SVG on the farm.
 * @param {{url: string, key: string|null, bytes: ArrayBuffer|Uint8Array, mime: string, kind?: 'drawing'|'photo',
 *   signal?: AbortSignal, timeoutMs?: number, onProgress?: (p: {tokens?: number, waiting?: number}) => void}} o
 * @returns {Promise<{svg: string, tokens: number, seconds: number}
 *   | {error: string, code: 'no-trace'|'unauthorized'|'busy'|'too-big'|'not-picture'|'warming'|'loop'|'long'|'incomplete'|'farm'|'aborted'|'timeout'|'network', status?: number}>}
 */
export async function tracePicture(o) {
  if (!o || !o.url) return { error: 'no SVG tracer', code: 'no-trace' };
  const size = o.bytes ? (/** @type {any} */ (o.bytes).byteLength || 0) : 0;
  if (size > TRACE_MAX_BYTES) return { error: 'too big', code: 'too-big' };
  const ac = new AbortController();
  const outer = o.signal || null;
  const onAbort = () => { try { ac.abort(); } catch { /* already */ } };
  if (outer) { if (outer.aborted) return { error: 'aborted', code: 'aborted' }; outer.addEventListener('abort', onAbort, { once: true }); }
  let timedOut = false;
  const timer = setTimeout(() => { timedOut = true; onAbort(); }, Number(o.timeoutMs) || TRACE_TIMEOUT_MS);
  try {
    /** @type {Record<string, string>} */ const headers = { 'Content-Type': o.mime || 'application/octet-stream' };
    if (o.key) headers.Authorization = `Bearer ${o.key}`;
    const kind = o.kind === 'photo' ? 'photo' : 'drawing';
    const res = await fetch(`${String(o.url).replace(/\/+$/, '')}/trace?kind=${kind}`, {
      method: 'POST', headers, body: /** @type {any} */ (o.bytes), signal: ac.signal,
    });
    if (res.status === 401) return { error: 'unauthorized', code: 'unauthorized', status: 401 };
    if (res.status === 429) return { error: 'busy', code: 'busy', status: 429 };
    if (res.status === 413) return { error: 'too big', code: 'too-big', status: 413 };
    if (res.status === 415) return { error: 'not a picture', code: 'not-picture', status: 415 };
    if (res.status === 503) return { error: 'loading', code: 'warming', status: 503 };
    if (!res.ok || !res.body) return { error: `farm answered ${res.status}`, code: 'farm', status: res.status };
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    /** @type {any} */ let last = null;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line) continue;
        let m = null;
        try { m = JSON.parse(line); } catch { continue; }
        if (m && (typeof m.tokens === 'number' || typeof m.waiting === 'number') && !('svg' in m) && !('error' in m)) {
          if (o.onProgress) { try { o.onProgress({ tokens: m.tokens, waiting: m.waiting }); } catch { /* a face's problem */ } }
        } else last = m;
      }
    }
    if (last && typeof last.svg === 'string') return { svg: last.svg, tokens: Number(last.tokens) || 0, seconds: Number(last.seconds) || 0 };
    const code = last && ['loop', 'long', 'incomplete'].includes(last.code) ? last.code : 'farm';
    return { error: String((last && last.error) || 'the farm sent no SVG'), code: /** @type {any} */ (code) };
  } catch (e) {
    if (outer && outer.aborted) return { error: 'aborted', code: 'aborted' };
    if (timedOut) return { error: 'timeout', code: 'timeout' };
    return { error: String(/** @type {any} */ (e) && /** @type {any} */ (e).message || e), code: 'network' };
  } finally {
    clearTimeout(timer);
    if (outer) outer.removeEventListener('abort', onAbort);
  }
}

/** An SVG the model left a group open in (step 0 saw one), closed: `</g>` for each `<g` not closed, before the last
 * `</svg>`. Anything else wrong stays wrong; the box then says so. PURE. @param {string} svg @returns {string} */
export function closeGroups(svg) {
  const s = String(svg || '');
  const opened = (s.match(/<g[\s>]/g) || []).length - (s.match(/<g[^>]*\/>/g) || []).length;
  const missing = opened - (s.match(/<\/g>/g) || []).length;
  const end = s.lastIndexOf('</svg>');
  return missing > 0 && end >= 0 ? s.slice(0, end) + '</g>'.repeat(missing) + s.slice(end) : s;
}
