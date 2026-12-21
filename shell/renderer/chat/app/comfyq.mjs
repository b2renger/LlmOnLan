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
import { getComfyq } from '../net/comfyq.mjs';

/** Kinds in the order a person meets them (ComfyQ's `category`). */
const KINDS = ['t2i', 'image-edit', 'i2i', 'i2v', 'video-edit', 'preprocessor', 'audio', '3d', 'description'];
/** Inputs LOL Vibe can send today: the text of the message, and pictures. */
const CAN_GIVE = new Set(['text', 'textarea', 'image']);
const FILE_TYPES = new Set(['image', 'video', 'audio', 'mask', 'model3d']);
/** A kind's name for a person. */
const KIND_KEY = {
  t2i: 'comfyq.kind_t2i', 'image-edit': 'comfyq.kind_image_edit', i2i: 'comfyq.kind_i2i', i2v: 'comfyq.kind_i2v',
  'video-edit': 'comfyq.kind_video_edit', preprocessor: 'comfyq.kind_preprocessor', audio: 'comfyq.kind_audio',
  '3d': 'comfyq.kind_3d', description: 'comfyq.kind_description', other: 'comfyq.kind_other',
};
const kindName = (/** @type {string} */ k) => t(KIND_KEY[/** @type {keyof typeof KIND_KEY} */ (KINDS.includes(k) ? k : 'other')]);
/** What an input is, for a person. */
const TYPE_KEY = {
  image: 'comfyq.type_image', video: 'comfyq.type_video', audio: 'comfyq.type_audio', mask: 'comfyq.type_mask',
  model3d: 'comfyq.type_model3d', text: 'comfyq.type_text', textarea: 'comfyq.type_textarea',
};
const typeName = (/** @type {string} */ ty) => t(TYPE_KEY[/** @type {keyof typeof TYPE_KEY} */ (ty in TYPE_KEY ? ty : 'text')]);

/** PURE: a text of another machine, safe as markdown (no link, no emphasis, no heading, no HTML). */
export function escapeMd(s) {
  // A bare web address would become a link on its own (the renderer's autolink): another machine's text names none.
  return String(s == null ? '' : s).replace(/[\r\n]+/g, ' ').replace(/\bhttps?:\/\/\S*/gi, '(a link)')
    .replace(/[\\`*_{}[\]()#+\-.!|<>~]/g, (c) => `\\${c}`).trim();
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
  const give = inputs.filter((i) => i && (i.required || FILE_TYPES.has(i.type)));
  if (give.length) {
    lines.push('', t('comfyq.give'));
    give.forEach((i, k) => lines.push(`${k + 1}. ${escapeMd(i.label)}: ${typeName(i.type)}, ${i.required ? t('comfyq.required') : t('comfyq.optional')}`));
    const missing = [...new Set(give.filter((i) => i.required && !CAN_GIVE.has(i.type)).map((i) => typeName(i.type)))];
    lines.push('', missing.length ? t('comfyq.cannotGive', { what: missing.join(', ') }) : t('comfyq.canGive'));
  }
  const settings = inputs.filter((i) => i && !give.includes(i) && i.default != null);
  if (settings.length) {
    lines.push('', t('comfyq.settings'));
    lines.push(settings.map((i) => `${escapeMd(i.label)}: ${escapeMd(String(i.default).slice(0, 60))}`).join(' · '));
  }
  lines.push('', `_${t('comfyq.notYet')}_`);
  return lines.join('\n');
}

export function install(/** @type {any} */ app) {
  let on = false;
  /** Per chat: the list it was last shown, for a number. In memory, as the project switches are. @type {Map<string, any[]>} */
  const shown = new Map();

  /** The reply to a message while Generate is on. Never throws: a failure is a sentence. */
  async function answer(/** @type {string} */ threadId, /** @type {string} */ text, /** @type {any} */ caps) {
    const self = selfUrlOf(caps);
    if (!self) return t('comfyq.off');
    try {
      const pick = pickOf(text, shown.get(threadId));
      if (pick) {
        const g = await getComfyq(`${self}/lol/comfyq/guide?machine=${encodeURIComponent(pick.machine)}&model=${encodeURIComponent(pick.model)}`);
        if (g.status === 200 && g.json && !g.json.error) return guideMarkdown(g.json);
        if (g.status !== 404 || !g.json || !g.json.error) return t('comfyq.unreachable', { why: g.error || `HTTP ${g.status}` });
        // The machine or the model left meanwhile: the list again, as it is now.
      }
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

  app.comfyq = { active: () => on, answer };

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
