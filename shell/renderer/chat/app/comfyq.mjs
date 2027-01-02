// @ts-check
// Generate with ComfyQ (COMFYQ_PLAN step 2; the owner, 2026-12-21: "When the user activates the tool and ask to generate,
// the model should list the models served by comfyQ. When the user chooses a model, we should answer with a small text
// explaining the basics and the prompt guides; and tell the user what it needs to provide and in which order.").
//
// A pill beside the message box, shown when the farm lists ComfyQ machines open for bookings (its /lol/self `comfyq`).
// With it on, a message in any chat is answered from ComfyQ's own data, not by the chat's model (the controller asks
// `app.comfyq` before it builds a request): the list of models, numbered; then the guide of the one a person names by its
// number (what it does, ComfyQ's prompt guides, what to give and in which order). Nothing is invented, and no model id
// a person did not see can be asked for. The farm relays (GET /lol/comfyq, /lol/comfyq/guide): it asks only machines it
// listed. Generating (step 3) is not built: the guide says so.
//
// What a ComfyQ machine sends is another machine's words: every text of it is escaped before it is markdown, and a link
// is one only when it is https (the farm keeps no other; the renderer's safeHref refuses the rest again).
import { t } from '../core/i18n.mjs';
import '../strings/comfyq.en.mjs';
import { getComfyq, postComfyq, getComfyqAuth, getComfyqBlob } from '../net/comfyq.mjs';
import { dataUrlOf } from './pictures.mjs';
import { EV } from '../core/events.mjs';
import { KV_KEYS } from '../core/types.mjs';

/** Kinds in the order a person meets them (ComfyQ's `category`). */
const KINDS = ['t2i', 'image-edit', 'i2i', 'i2v', 'video-edit', 'motion-graphics', 'preprocessor', 'audio', '3d', 'description'];
/** Inputs LOL Vibe can send today: the text of the message, and pictures. */
const CAN_GIVE = new Set(['text', 'textarea', 'image']);
const FILE_TYPES = new Set(['image', 'video', 'audio', 'mask', 'model3d']);
/** A setting: a choice or a number with ComfyQ's default (shape, size, duration, steps, seed). Nothing a person must
 * give: it is sent with its default, as ComfyQ's own batch planner does (its server/batch/batchPlan.js), and a seed is
 * drawn afresh each time as there (its isSeedParam), or every job would repeat the last. 2026-12-22: the picture-to-video
 * model's required settings read as "needs text, which LOL Vibe cannot send". */
const isSetting = (/** @type {any} */ i) => !!i && i.default != null && !FILE_TYPES.has(i.type) && i.type !== 'text' && i.type !== 'textarea';
const isSeed = (/** @type {any} */ i) => i.type === 'number' && /(^|_)seed(_\d+)*$/i.test(String(i.key || ''));
/** The largest result LOL Vibe keeps with a chat (a data URL is about a third larger in the page). */
const RESULT_MAX = 50 * 1048576;
/** Failed answers about a followed job, in a row, for this long: the follow ends AND the job is cancelled (review
 * 2026-12-24 M2). One failed answer is common (the farm asks the ComfyQ machine with a 4 s timeout; a Wi-Fi blip), and
 * the farm lets one job wait or run per address: a job left behind uncancelled refused the next for up to an hour. */
export const FAIL_MS = 60_000;
/** The farm sends two pictures to ComfyQ at a time, farm-wide, and answers the others a 429 (review 2026-12-24 L13):
 * an upload is tried again this many times, a second or two apart. */
export const UPLOAD_TRIES = 12;
/** A kind's name for a person. */
const KIND_KEY = {
  t2i: 'comfyq.kind_t2i', 'image-edit': 'comfyq.kind_image_edit', i2i: 'comfyq.kind_i2i', i2v: 'comfyq.kind_i2v',
  'video-edit': 'comfyq.kind_video_edit', 'motion-graphics': 'comfyq.kind_motion', preprocessor: 'comfyq.kind_preprocessor', audio: 'comfyq.kind_audio',
  '3d': 'comfyq.kind_3d', description: 'comfyq.kind_description', other: 'comfyq.kind_other',
};
const kindName = (/** @type {string} */ k) => t(KIND_KEY[/** @type {keyof typeof KIND_KEY} */ (KINDS.includes(k) ? k : 'other')]);
/** What an input is, for a person. */
const TYPE_KEY = {
  image: 'comfyq.type_image', video: 'comfyq.type_video', audio: 'comfyq.type_audio', mask: 'comfyq.type_mask',
  model3d: 'comfyq.type_model3d', text: 'comfyq.type_text', textarea: 'comfyq.type_textarea',
  select: 'comfyq.type_select', number: 'comfyq.type_number',
};
const typeName = (/** @type {string} */ ty) => t(TYPE_KEY[/** @type {keyof typeof TYPE_KEY} */ (ty in TYPE_KEY ? ty : 'text')]);

/** PURE: a text of another machine, safe as markdown (no link, no emphasis, no heading, no HTML). */
export function escapeMd(s) {
  // A bare web address would become a link on its own (the renderer's autolink): another machine's text names none.
  return String(s == null ? '' : s).replace(/[\r\n]+/g, ' ').replace(/\bhttps?:\/\/\S*/gi, '(a link)')
    .replace(/[\\`*_{}[\]()#+\-.!|<>~]/g, (c) => `\\${c}`).trim();
}

/** PURE: where a person opens a ComfyQ machine's own page, said as text after "ComfyQ's own page" (review 2026-12-24 L3:
 * six sentences sent a person there without saying where): its address, escaped, never a link (a machine's words never
 * become one), or nothing when the key is not an address and a port. The key's own port (3000) is its service: a browser gets a 404
 * there, the page for people is on 5173, as the client's own tool says (comfyqTools.ts pageOf; found 2026-12-30). */
export function pageOf(key) {
  return typeof key === 'string' && /^[\w.-]+:\d{1,5}$/.test(key) ? ` (${escapeMd(key.replace(/:\d+$/, ':5173'))}, in a browser)` : '';
}

/** PURE: the farm's own server (its /lol/self port) for these caps, or null. */
export function selfUrlOf(caps) {
  const c = /** @type {any} */ (caps) || {};
  return typeof c.selfUrl === 'string' && /^http:\/\/[^/]+$/.test(c.selfUrl) ? c.selfUrl : null;
}

/**
 * PURE: the numbered list a person picks from, and the markdown that shows it. `machines` = GET /lol/comfyq's.
 * @param {any[]} machines @returns {{text: string, shown: {n: number, machine: string, model: string}[]}}
 */
export function listMarkdown(machines) {
  const ms = Array.isArray(machines) ? machines : [];
  /** @type {{kind: string, machine: string, key: string, m: any}[]} */
  const all = [];
  for (const mc of ms) for (const w of (mc && Array.isArray(mc.models) ? mc.models : [])) {
    if (w && typeof w.id === 'string' && mc && typeof mc.key === 'string') all.push({ kind: KINDS.includes(w.kind) ? w.kind : 'other', machine: String(mc.name || ''), key: mc.key, m: w });
  }
  if (!all.length) return { text: t('comfyq.noneOpen'), shown: [] };
  const order = [...KINDS, 'other'];
  all.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  const lines = [t('comfyq.listHead', { machines: ms.length, models: all.length })];
  /** @type {{n: number, machine: string, model: string}[]} */
  const shown = [];
  let kind = '';
  all.forEach((x, i) => {
    if (x.kind !== kind) { kind = x.kind; lines.push('', `**${kindName(kind)}**`); }
    const n = i + 1;
    shown.push({ n, machine: x.key, model: x.m.id });
    const bits = [t('comfyq.machine', { machine: escapeMd(x.machine) })];
    if (Number.isFinite(x.m.seconds)) bits.push(t('comfyq.about', { seconds: x.m.seconds }));
    if (x.m.busy) bits.push(t('comfyq.busy'));
    lines.push(`${n}. **${escapeMd(x.m.title || x.m.id)}**${x.m.summary ? ` — ${escapeMd(x.m.summary)}` : ''} (${bits.join(', ')})`);
  });
  return { text: lines.join('\n'), shown };
}

/** PURE: the number a person wrote ("3", "#3", "3.", "number 3"), within the list shown, or null. */
export function pickOf(text, shown) {
  const m = /^\s*(?:n(?:o|umber|°)?\.?\s*)?#?\s*(\d{1,3})\s*[.)]?\s*$/i.exec(String(text || ''));
  if (!m || !Array.isArray(shown)) return null;
  return shown.find((x) => x.n === Number(m[1])) || null;
}

/** PURE: one model's guide (GET /lol/comfyq/guide's answer) as the reply a person reads. */
export function guideMarkdown(g) {
  const lines = [t('comfyq.guideHead', {
    title: escapeMd(g.title || g.model), on: t('comfyq.machine', { machine: escapeMd(g.machine) }), kind: kindName(g.kind),
    about: Number.isFinite(g.seconds) ? ` · ${t('comfyq.about', { seconds: g.seconds })}` : '',
  })];
  if (g.summary) lines.push('', escapeMd(g.summary));
  if (g.description) lines.push('', escapeMd(String(g.description).slice(0, 600)) + (String(g.description).length > 600 ? '…' : ''));
  const guides = (Array.isArray(g.guides) ? g.guides : []).filter((x) => x && (x.tip || x.url));
  if (guides.length) {
    lines.push('', t('comfyq.howToWrite'));
    for (const x of guides) {
      const link = typeof x.url === 'string' && /^https:\/\/[^\s()<>]+$/.test(x.url) ? ` ([${escapeMd(x.label || x.url)}](${x.url}))` : (x.label ? ` (${escapeMd(x.label)})` : '');
      lines.push(`- ${x.tip ? escapeMd(x.tip) : ''}${link}`.replace(/^- \s*\(/, '- ('));
    }
  }
  const inputs = Array.isArray(g.inputs) ? g.inputs : [];
  const give = inputs.filter((i) => i && !isSetting(i) && (i.required || FILE_TYPES.has(i.type)));
  if (give.length) {
    lines.push('', t('comfyq.give'));
    give.forEach((i, k) => lines.push(`${k + 1}. ${escapeMd(i.label)}: ${typeName(i.type)}, ${i.required ? t('comfyq.required') : t('comfyq.optional')}`));
    const missing = [...new Set(give.filter((i) => i.required && !CAN_GIVE.has(i.type)).map((i) => typeName(i.type)))];
    lines.push('', missing.length ? t('comfyq.cannotGive', { what: missing.join(', '), page: pageOf(g.key) }) : t('comfyq.canGive'));
  }
  const settings = inputs.filter((i) => i && !give.includes(i) && i.default != null);
  if (settings.length) {
    lines.push('', t('comfyq.settings', { page: pageOf(g.key) }));
    lines.push(settings.map((i) => `${escapeMd(i.label)}: ${escapeMd(String(i.default).slice(0, 60))}`).join(' · '));
  }
  lines.push('', `_${t('comfyq.nextStep', { machine: escapeMd(g.machine) })}_`);
  return lines.join('\n');
}

/**
 * PURE: what a message gives a chosen model: its prompt into the model's first text input (a required one first), its
 * pictures into its picture inputs in ComfyQ's order (the required ones first), its required settings their defaults (a
 * seed drawn afresh). → {prompt: {key, text}|null, pictures: [{key, index}], settings: {key: value}, error: string|null}.
 * An input LOL Vibe cannot send that the model requires, with no default, is an error.
 * @param {any} g the guide @param {string} text @param {number} pictures how many pictures the message carries
 * @param {() => number} [random] for the seed (tests)
 */
export function planFor(g, text, pictures, random = Math.random) {
  const inputs = Array.isArray(g.inputs) ? g.inputs : [];
  const missing = [...new Set(inputs.filter((i) => i.required && !isSetting(i) && !CAN_GIVE.has(i.type)).map((i) => typeName(i.type)))];
  if (missing.length) return { prompt: null, pictures: [], settings: {}, error: t('comfyq.cannotGive', { what: missing.join(', '), page: pageOf(g.key) }) };
  /** @type {Record<string, any>} */ const settings = {};
  for (const i of inputs.filter((x) => x.required && isSetting(x))) settings[i.key] = isSeed(i) ? Math.floor(random() * 4294967295) : i.default;
  const texts = inputs.filter((i) => i.type === 'textarea' || i.type === 'text');
  const p = texts.find((i) => i.required) || texts.find((i) => i.type === 'textarea') || null;
  const title = escapeMd(g.title || g.model);
  if (p && p.required && !String(text || '').trim()) return { prompt: null, pictures: [], settings: {}, error: t('comfyq.needText', { title }) };
  const imgs = inputs.filter((i) => i.type === 'image');
  const ordered = [...imgs.filter((i) => i.required), ...imgs.filter((i) => !i.required)];
  const need = imgs.filter((i) => i.required).length;
  if (pictures < need) return { prompt: null, pictures: [], settings: {}, error: t('comfyq.needPictures', { title, n: need }) };
  return { prompt: p ? { key: p.key, text: String(text || '').trim() } : null, pictures: ordered.slice(0, pictures).map((i, k) => ({ key: i.key, index: k })), settings, error: null };
}

/** PURE: the state of a followed job, as the reply's text. `head` names the job; `page`, pageOf its machine. */
export function stateText(head, s, now = Date.now(), page = '') {
  if (!s || (s.error && !s.status)) return `${head}\n\n${t('comfyq.lostTrack', { why: escapeMd((s && s.error) || 'no answer'), page })}`;
  if (s.status === 'scheduled') {
    const at = Number.isFinite(s.startsAt) && s.startsAt > now ? new Date(s.startsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;
    // Jobs ahead are said whether or not ComfyQ's start time is still to come (review 2026-12-24 M5: a passed or unknown
    // one read "next in line" with three ahead).
    return `${head}\n\n${s.ahead > 0 ? (at ? t('comfyq.waiting', { ahead: s.ahead, at }) : t('comfyq.waitingAhead', { ahead: s.ahead })) : t('comfyq.waitingSoon')}`;
  }
  if (s.status === 'processing') {
    const pr = s.progress && s.progress.total ? ` (${Math.round((100 * s.progress.done) / s.progress.total)} %)` : '';
    return `${head}\n\n${t('comfyq.running', { progress: pr })}`;
  }
  if (s.status === 'cancelled') return `${head}\n\n${t('comfyq.cancelled')}`;
  if (s.status === 'failed') return `${head}\n\n${t('comfyq.failedShort', { why: escapeMd(s.error || '') })}`;
  return head;
}

/** PURE: the bytes of a data: URL and its type, or null. */
function bytesOfDataUrl(/** @type {string} */ u) {
  const m = /^data:([\w.+-]+\/[\w.+-]+);base64,(.*)$/s.exec(String(u || ''));
  if (!m) return null;
  const bin = atob(m[2]);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return { mime: m[1].toLowerCase(), bytes: out };
}

export function install(/** @type {any} */ app, { followMs = 3000, now = Date.now, retryMs = 1000 } = {}) {
  let on = false;
  /** Per chat: the list it was last shown, for a number. In memory, as the project switches are. @type {Map<string, any[]>} */
  const shown = new Map();
  /** Per chat: the model chosen (its guide, with the machine's key). @type {Map<string, any>} */
  const chosen = new Map();
  /** Per chat: the job followed now. @type {Map<string, {machine: string, job: string, name: string}>} */
  const following = new Map();
  const sleep = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));

  /** The jobs followed, kept in LOL Vibe's store so that a restart of the app finds them (COMFYQ_FOLLOW_PLAN; the owner,
   * 2026-12-29): which farm booked it, the reply it rewrites, the machine and the time. Not on the message: the farm lets
   * one job wait or run per computer, so there is nothing to search at start, and a chat's export never carries it.
   * @type {Map<string, {job: string, farmId: string|null, threadId: string, messageId: string, key: string, machine: string, head: string, bookedAt: number}>} */
  const kept = new Map();
  const saveKept = async () => { try { if (app.repo && typeof app.repo.kvSet === 'function') await app.repo.kvSet(KV_KEYS.comfyqJobs, [...kept.values()]); } catch { /* followed in memory all the same */ } };
  /** The jobs a loop of this window follows now. */
  const live = new Set();

  /** Rewrites a reply as its job waits, runs and ends (its results as the reply's parts). */
  const writer = (/** @type {any} */ row) => async (/** @type {string} */ content, /** @type {any[]|null} */ parts) => {
    // The chat deleted while its job waited (review 2026-12-24 L1): nothing is written back into it.
    if (!(await app.repo.getThread(row.threadId))) return;
    row.content = content;
    if (Array.isArray(parts)) row.parts = parts;
    row.updatedAt = app.now();
    await app.repo.finalize(row);
    if (app.view && row.threadId === app.state.threadId) app.view.upsert(row);
  };

  /** Follow one job until it ends (an hour after its booking at most), the reply rewritten as it changes; its results
   * kept with the chat. `since`: a job booked before this start of the app, whose first look counts whatever its age. */
  async function follow(/** @type {string} */ threadId, /** @type {any} */ caps, /** @type {any} */ g, /** @type {string} */ job, /** @type {string} */ head, /** @type {any} */ update, /** @type {number|null} */ since = null) {
    const self = selfUrlOf(caps); const key = caps.apiKey || null;
    const q = `machine=${encodeURIComponent(g.key)}&job=${encodeURIComponent(job)}`;
    let last = ''; const started = since == null ? now() : since; let looks = 0; /** @type {number|null} */ let failedSince = null; const page = pageOf(g.key);
    // The chat may be deleted while its job waits (review 2026-12-24 L1): its result is then not kept.
    const chatThere = async () => !app.repo || typeof app.repo.getThread !== 'function' || !!(await app.repo.getThread(threadId));
    try {
      do {
        const r = await getComfyqAuth(`${self}/lol/comfyq/job?${q}`, key);
        if (r.status !== 200 || !r.json || !r.json.status) {
          if (failedSince == null) failedSince = now();
          if (now() - failedSince >= FAIL_MS) {
            const c = await postComfyq(`${self}/lol/comfyq/cancel`, { machine: g.key, job }, key);
            const why = String((r.json && r.json.error) || r.error || `HTTP ${r.status}`).slice(0, 120);
            const taken = c.status === 200 && !!(c.json && c.json.ok);
            const vars = { why: escapeMd(why), machine: escapeMd(g.machine), page };
            await update(`${head}\n\n${taken ? t('comfyq.lostTrackCancelled', vars) : t('comfyq.lostTrackStill', vars)}`, null);
            return;
          }
          await sleep(followMs);
          continue;
        }
        failedSince = null; looks++;
        const s = r.json;
        if (!(await chatThere())) {
          if (s.status === 'scheduled' || s.status === 'processing') await postComfyq(`${self}/lol/comfyq/cancel`, { machine: g.key, job }, key);
          return;
        }
        if (s && s.status === 'completed') {
          /** @type {any[]} */ const parts = []; /** @type {string[]} */ const notes = [];
          for (const o of (Array.isArray(s.outputs) ? s.outputs : []).slice(0, 4)) {
            if (!['image', 'video', 'audio'].includes(o.kind)) { notes.push(t('comfyq.resultOther', { kind: escapeMd(o.kind), page })); continue; }
            // LOL Vibe keeps a result with the chat, in its data folder, and shows it from there: one over 50 MB stays on ComfyQ.
            if (Number.isFinite(o.bytes) && o.bytes > RESULT_MAX) { notes.push(t('comfyq.resultBig', { mb: RESULT_MAX / 1048576, machine: escapeMd(g.machine), page })); continue; }
            const blob = await getComfyqBlob(`${self}/lol/comfyq/output?${q}&file=${encodeURIComponent(o.file)}`, key);
            if (blob && blob.size > RESULT_MAX) { notes.push(t('comfyq.resultBig', { mb: RESULT_MAX / 1048576, machine: escapeMd(g.machine), page })); continue; }
            if (!blob || !app.repo || typeof app.repo.putAttachment !== 'function') { notes.push(t('comfyq.resultLost', { machine: escapeMd(g.machine), page })); continue; }
            const name = String(o.file).split('/').pop() || 'result';
            const id = await app.repo.putAttachment({ threadId, name, mime: blob.type || o.mime, size: blob.size, sha256: null, status: 'ready', blob });
            if (id) parts.push(o.kind === 'image' ? { type: 'image', attId: String(id) } : { type: 'comfyq-media', attId: String(id), kind: o.kind, mime: blob.type || o.mime });
          }
          await update([head, '', since != null && looks === 1 ? t('comfyq.doneMeanwhile') : t('comfyq.done', { seconds: Math.round((now() - started) / 1000) }), ...notes].join('\n'), parts);
          return;
        }
        const txt = stateText(head, s, now(), page);
        if (txt !== last) { last = txt; await update(txt, null); }
        if (!s || !s.status || s.status === 'failed' || s.status === 'cancelled' || s.status === 'unknown') return;
        await sleep(followMs);
      } while (failedSince != null || now() - started < 3600e3);
      // The hour is up (review 2026-12-24 L4: the reply stayed on its last state with no word).
      await update(`${head}\n\n${t('comfyq.followEnded', { machine: escapeMd(g.machine), page })}`, null);
    } catch (e) {
      await update(`${head}\n\n${t('comfyq.lostTrack', { why: escapeMd(String((e && /** @type {any} */ (e).message) || e).slice(0, 120)), page })}`, null);
    } finally {
      if ((following.get(threadId) || {}).job === job) following.delete(threadId);
      live.delete(job);
      if (kept.delete(job)) await saveKept();
    }
  }

  /** At a start of the app: the jobs it was following, followed again, once the farm that booked them is the active one
   * (its relay answers only the address that booked). Read once from the store on disk; asked again at each farm tick,
   * for a farm chosen later. */
  let read = false;
  async function resume(/** @type {any} */ caps) {
    if (!caps || !selfUrlOf(caps) || !app.repo || typeof app.repo.kvGet !== 'function') return;
    if (!read) {
      await app.repo.ready;
      if (read || app.repo.mode !== 'idb') return;
      read = true;
      for (const x of (await app.repo.kvGet(KV_KEYS.comfyqJobs, null)) || []) if (x && x.job && !kept.has(x.job)) kept.set(x.job, x);
    }
    for (const x of kept.values()) {
      if (live.has(x.job) || x.farmId !== (caps.id || null)) continue;
      live.add(x.job);
      const row = (await app.repo.getMessages(x.threadId)).find((/** @type {any} */ m) => m.id === x.messageId);
      if (!row) { live.delete(x.job); kept.delete(x.job); await saveKept(); continue; }   // its reply was deleted
      // The app may have died before the reply was written whole.
      row.status = 'local'; row.error = null; row.markdown = true;
      following.set(x.threadId, { machine: x.key, job: x.job, name: x.machine });
      void follow(x.threadId, caps, { key: x.key, machine: x.machine }, x.job, x.head, writer(row), x.bookedAt);
    }
  }
  if (app.bus && typeof app.bus.on === 'function') app.bus.on(EV.FARM_TICK, (/** @type {any} */ p) => { void resume(p && p.caps).catch((err) => console.warn('[lolchat] comfyq resume failed', err)); });

  /** Generate with the chosen model: the pictures up, the job booked, its first state; then follow() it. */
  async function generate(/** @type {string} */ threadId, /** @type {string} */ text, /** @type {any} */ caps, /** @type {any} */ ctx) {
    const g = chosen.get(threadId); const self = selfUrlOf(caps); const key = caps.apiKey || null;
    const pics = ((ctx && ctx.draft && Array.isArray(ctx.draft.parts)) ? ctx.draft.parts : []).filter((/** @type {any} */ p) => p && p.type === 'image' && p.dataUrl);
    const plan = planFor(g, text, pics.length);
    if (plan.error) return plan.error;
    /** @type {Record<string, any>} */ const params = { ...plan.settings };
    if (plan.prompt) params[plan.prompt.key] = plan.prompt.text;
    for (const p of plan.pictures) {
      const d = bytesOfDataUrl(pics[p.index].dataUrl);
      if (!d) return t('comfyq.refused', { why: 'a picture LOL Vibe could not read' });
      let up = await postComfyq(`${self}/lol/comfyq/upload?machine=${encodeURIComponent(g.key)}`, d.bytes, key, d.mime);
      for (let k = 1; up.status === 429 && k < UPLOAD_TRIES; k++) {
        await sleep(retryMs + Math.floor(Math.random() * retryMs));
        up = await postComfyq(`${self}/lol/comfyq/upload?machine=${encodeURIComponent(g.key)}`, d.bytes, key, d.mime);
      }
      if (up.status !== 200 || !up.json || !up.json.ok) return t('comfyq.refused', { why: escapeMd((up.json && up.json.error) || up.error || `HTTP ${up.status}`) });
      params[p.key] = up.json.file;
    }
    const b = await postComfyq(`${self}/lol/comfyq/book`, { machine: g.key, model: g.model, prompt: plan.prompt ? plan.prompt.text : '', params }, key);
    if (b.status !== 200 || !b.json || !b.json.ok) return t('comfyq.refused', { why: escapeMd((b.json && b.json.error) || b.error || `HTTP ${b.status}`) });
    const head = t('comfyq.booked', { title: escapeMd(g.title || g.model), machine: escapeMd(g.machine) });
    following.set(threadId, { machine: g.key, job: b.json.job, name: g.machine });
    live.add(b.json.job);
    if (ctx && ctx.row) {
      kept.set(b.json.job, { job: b.json.job, farmId: caps.id || null, threadId, messageId: ctx.row.id, key: g.key, machine: g.machine, head, bookedAt: now() });
      await saveKept();
    }
    const first = await getComfyqAuth(`${self}/lol/comfyq/job?machine=${encodeURIComponent(g.key)}&job=${encodeURIComponent(b.json.job)}`, key);
    const said = stateText(head, first.status === 200 ? first.json : { status: 'scheduled', ahead: 0 });
    if (ctx && typeof ctx.update === 'function') setTimeout(() => { void follow(threadId, caps, g, b.json.job, head, ctx.update); }, followMs);
    return said;
  }

  /** The reply to a message while Generate is on. Never throws: a failure is a sentence. */
  async function answer(/** @type {string} */ threadId, /** @type {string} */ text, /** @type {any} */ caps, /** @type {any} */ ctx = null) {
    const self = selfUrlOf(caps);
    if (!self) return t('comfyq.off');
    try {
      // "cancel" while a job of this chat waits or runs.
      if (/^\s*(cancel|stop|annuler)\s*$/i.test(String(text || ''))) {
        const f = following.get(threadId);
        // The farm lets one job wait or run per computer: one of another chat is said (review 2026-12-24 L10).
        if (!f) return following.size ? t('comfyq.cancelElsewhere') : t('comfyq.nothingToCancel');
        const r = await postComfyq(`${self}/lol/comfyq/cancel`, { machine: f.machine, job: f.job }, caps.apiKey || null);
        return r.status === 200 ? t('comfyq.cancelAsked', { machine: escapeMd(f.name) }) : t('comfyq.refused', { why: escapeMd((r.json && r.json.error) || r.error || `HTTP ${r.status}`) });
      }
      // "list": back to the models (a chosen model is set aside).
      if (/^\s*(list|liste|models?)\s*$/i.test(String(text || ''))) chosen.delete(threadId);
      const pick = pickOf(text, shown.get(threadId));
      if (pick) {
        const g = await getComfyq(`${self}/lol/comfyq/guide?machine=${encodeURIComponent(pick.machine)}&model=${encodeURIComponent(pick.model)}`);
        if (g.status === 200 && g.json && !g.json.error) { const c = { ...g.json, key: pick.machine }; chosen.set(threadId, c); return guideMarkdown(c); }
        if (g.status !== 404 || !g.json || !g.json.error) return t('comfyq.unreachable', { why: g.error || `HTTP ${g.status}` });
        // The machine or the model left meanwhile: the list again, as it is now.
      }
      // A model chosen in this chat: this message (its text, its pictures) generates with it.
      if (chosen.has(threadId)) return await generate(threadId, text, caps, ctx);
      const l = await getComfyq(`${self}/lol/comfyq`);
      if (l.status === 404) return t('comfyq.off');
      if (l.status !== 200 || !l.json || !Array.isArray(l.json.machines)) return t('comfyq.unreachable', { why: l.error || `HTTP ${l.status}` });
      const out = listMarkdown(l.json.machines);
      shown.set(threadId, out.shown);
      return out.text;
    } catch (e) {
      return t('comfyq.unreachable', { why: String((e && /** @type {any} */ (e).message) || e).slice(0, 120) });
    }
  }

  app.comfyq = { active: () => on, answer, writer };

  // A generated video or sound in the reply (a picture uses the 'image' part's renderer).
  app.registry.add(app.SLOTS.PART_RENDERERS, {
    type: 'comfyq-media',
    render: (/** @type {any} */ part) => {
      const el = document.createElement(part && part.kind === 'audio' ? 'audio' : 'video');
      el.className = 'chat-part-media';
      el.controls = true;
      if (part && part.attId && app.repo) void app.repo.getAttachment(String(part.attId)).then((/** @type {any} */ att) => (att && att.blob ? dataUrlOf(att.blob) : '')).then((/** @type {string} */ url) => { if (url) el.src = url; });
      return el;
    },
  });

  app.registry.add(app.SLOTS.COMPOSER_ACTIONS, {
    id: 'comfyq-generate', order: 8,
    visible: (/** @type {any} */ caps) => !!(caps && caps.comfyq && caps.comfyq.models > 0 && selfUrlOf(caps)) || on,
    render: () => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chat-pill chat-comfyq';
      b.textContent = t('comfyq.pill');
      const paint = () => { b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.title = on ? t('comfyq.tipOn') : t('comfyq.tipOff'); };
      paint();
      b.addEventListener('click', () => { on = !on; paint(); });
      return b;
    },
  });
}
