// lol-computer.mjs — a project page runs a graph of the LlmOnLan Computer (COMPUTER_BACKEND_PLAN step 3; the computer-page
// skill says how to use it). LlmOnLan serves this file at /lol-computer.mjs to a project's page on THIS computer only (the
// Preview, "Open in browser"), never on the LAN share.
//
//   import { run, takePicture } from '/lol-computer.mjs';
//   const out = await run('caption_my_photo', { photo: file }, { onStep: (s) => { status.textContent = s.text; }, signal });
//   caption.textContent = out.caption;
//
// The graph is one a person PUBLISHED in the Computer. The first time a page asks for it, LlmOnLan asks the person.

const URL_RUN = '/lol-computer/run';
/** The long side of a picture sent: what the Computer keeps anyway. */
const EDGE = 1536;
const NOT_HERE = 'The Computer can only be used when this page is opened from LlmOnLan, on the computer that made it.';

/** One request: its lines as they come, until {out} or {error}. @param {any} body @param {{onStep?: Function, signal?: AbortSignal}} o */
async function ask(body, o) {
  const r = await fetch(URL_RUN, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: o.signal })
    .catch((e) => { throw o.signal && o.signal.aborted ? e : new Error(NOT_HERE); });
  if (!r.ok || !r.body) {
    const said = await r.json().catch(() => null);
    throw new Error((said && said.error) || NOT_HERE);
  }
  const lines = r.body.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  for (;;) {
    const { value, done } = await lines.read();
    rest += value || '';
    const cut = rest.split('\n');
    rest = done ? '' : /** @type {string} */ (cut.pop());
    for (const l of cut) {
      if (!l.trim()) continue;
      const m = JSON.parse(l);
      if (m.error) throw new Error(m.error);
      if ('out' in m) return m.out;
      if (o.onStep) o.onStep(m.step);
    }
    if (done) throw new Error('LlmOnLan was closed before the answer came.');
  }
}

/** A picture as a data URL: a File or Blob, an <img>, a <canvas>, a <video>, or a data URL already. @param {any} x */
async function picture(x) {
  if (typeof x === 'string') { const i = new Image(); i.src = x; await i.decode(); x = i; }
  const src = x instanceof Blob ? await createImageBitmap(x) : x;
  const w = src.videoWidth || src.naturalWidth || src.width;
  const h = src.videoHeight || src.naturalHeight || src.height;
  if (!w || !h) throw new Error('That picture is empty: wait until it is loaded.');
  const k = Math.min(1, EDGE / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d'));
  g.fillStyle = '#ffffff';   // a JPEG has no transparency
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.9);
}
/** A data URL as FileReader gives it is the photo's whole weight: over about 1 MB it is made small too. */
const isPicture = (/** @type {any} */ x) => x instanceof Blob || ['IMG', 'CANVAS', 'VIDEO'].includes(x && x.tagName) || (typeof x === 'string' && x.length > 1.4e6 && x.startsWith('data:image/'));
/** What a page gives, its pictures made small. Used by run(), here and in an exported app. @param {Record<string, any>} inputs */
export async function small(inputs) {
  /** @type {Record<string, any>} */ const sent = {};
  for (const [k, v] of Object.entries(inputs || {})) sent[k] = isPicture(v) ? await picture(v) : v;
  return sent;
}

/**
 * Run a published graph. `inputs`: its texts and pictures by name (a File, <img>, <canvas>, <video> or data URL for a
 * picture). Resolves an object with what comes out, by name: a text, or a picture as a data URL (put it in img.src).
 * `onStep({text, done, of})` follows the run; `signal` stops it. Rejects with a sentence the page can show as it is.
 * @param {string} graph @param {Record<string, any>} [inputs] @param {{onStep?: (s: {text: string, done?: number, of?: number}) => void, signal?: AbortSignal}} [o]
 * @returns {Promise<Record<string, string>>}
 */
export async function run(graph, inputs = {}, o = {}) {
  return ask({ graph, inputs: await small(inputs) }, o);
}

/**
 * Ask the person for a picture from the camera: LlmOnLan opens its own camera window (a page in the Preview cannot open
 * the camera itself). Resolves a data URL, or null when they close it.
 * @param {{signal?: AbortSignal}} [o] @returns {Promise<string|null>}
 */
export async function takePicture(o = {}) { return (await ask({ camera: true }, o)).picture || null; }
