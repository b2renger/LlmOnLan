// @ts-check
// DROP_TO_MESSAGE_PLAN (approved by the owner 2026-12-08 16:59: "1 yes 2 message only, build it"). A picture a person
// drops or pastes in a LOL Vibe chat goes WITH THE MESSAGE to the model, in a plain chat and in a project chat alike;
// Shift + drop, the "Add to project's code" button, or the chip's own menu, saves it in the project's refs/ folder
// instead (projects/handover.mjs, PICTURE_TO_PAGE), which is how a picture becomes part of the page.
//
// Feature module: install(app) registers, and publishes `app.pictures` for the controller (keep, forAgent), which
// reaches it lazily, so a broken picture module costs pictures alone.
//   - the drop on the chat and the paste in the message box (the page-wide drop guard still swallows the rest);
//   - the two buttons beside the message box, and "Add to project's code instead" on a picture's chip;
//   - a picture in a sent message (PART_RENDERERS 'image');
//   - the request (REQUEST_TRANSFORMS 'pictures'): each kept picture's bytes, at most PICTURES_MAX a request, newest
//     first; older ones, and every one for a model that does not see pictures, become the words "[a picture]".
//
// Step 0's probe (DEVLOG 2026-12-08 17:00): Chromium starts an external drag at dropEffect "copy", Shift or not, so a
// Shift-drag from Explorer never moves the file; `dragover` still sets "copy" here, as a guard on that default.
import { t } from '../core/i18n.mjs';
import { icon } from '../ui/layout.mjs';
import '../strings/pictures.en.mjs';
import '../strings/project.en.mjs';
import { readImage } from '../computer/intake.mjs';
import { chatModel, filesIn, handOver, isSvg, pasteParts, sentenceFor } from '../projects/handover.mjs';

/** Pictures with one message, and in one request (vLLM's own limit for the farm's Gemma 4 and Qwen3-Omni). */
export const PICTURES_MAX = 4;
/** What the agent's picture block takes (dsh 0.1.7-rc.2, studio.ts checkPictures). */
const AGENT_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);

/**
 * PURE: what the farm says about this model and pictures, for the name the chat uses and the model behind it, as
 * projects/agent.mjs seesPictures reads it: a 'no' for either is 'no', a 'yes' with no 'no' is 'yes', else 'unknown'.
 * @param {any} farm app.farm @param {string} model @returns {'yes'|'no'|'unknown'}
 */
export function pictureVerdict(farm, model) {
  if (!farm || typeof farm.cap !== 'function' || !model) return 'unknown';
  const info = typeof farm.modelInfo === 'function' ? farm.modelInfo(model) : null;
  const verdicts = [model, info && info.underlying].filter(Boolean).map((id) => farm.cap(id, 'vision'));
  return verdicts.includes('no') ? 'no' : verdicts.includes('yes') ? 'yes' : 'unknown';
}

/**
 * PURE: the model as a person can tell it: the chat's name and, for a farm alias, the model behind it ("assistant:
 * Qwen3.6 35B-A3B · NVFP4"). The owner, 2026-12-08: "we just have the information 'assistant' and not the model".
 * @param {any} farm @param {string} model @returns {string}
 */
export function modelLabel(farm, model) {
  if (!model) return t('pictures.noModel');
  const info = farm && typeof farm.modelInfo === 'function' ? farm.modelInfo(model) : null;
  const under = info && info.underlying ? String(info.underlying) : '';
  return under && under !== model ? `${model}: ${under}` : model;
}

/**
 * PURE: where a drop's files go. Shift, or the project's own button, asks for the project; otherwise pictures go with
 * the message, and an SVG (text, not a picture a model sees) goes to the project when the chat has one.
 * @param {{shift: boolean, project: boolean}} o @param {any[]} files
 * @returns {{toMessage: any[], toProject: any[], needsProject: boolean, svgPlain: boolean}}
 */
export function routeFiles(o, files) {
  const svgs = files.filter(isSvg);
  const pictures = files.filter((f) => !isSvg(f));
  if (o.shift) return { toMessage: [], toProject: o.project ? files : [], needsProject: !o.project && files.length > 0, svgPlain: false };
  return { toMessage: pictures, toProject: o.project ? svgs : [], needsProject: false, svgPlain: !o.project && svgs.length > 0 };
}

/**
 * PURE: a request's pictures, newest first, at most `max`; older ones, and every one when the model does not see
 * pictures, become the words "[a picture]". Changes `messages` in place; returns the picture blocks kept.
 * @param {any[]} messages RequestDraft.messages @param {boolean} sees @param {number} [max]
 * @returns {any[]}
 */
export function fitPictures(messages, sees, max = PICTURES_MAX) {
  /** @type {any[]} */ const kept = [];
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (!m || !Array.isArray(m.blocks) || !m.blocks.some((/** @type {any} */ b) => b && b.type === 'image')) continue;
    const blocks = m.blocks.slice();
    for (let j = blocks.length - 1; j >= 0; j--) {
      const b = blocks[j];
      if (!b || b.type !== 'image') continue;
      if (sees && kept.length < max) kept.push(b);
      else blocks[j] = { type: 'text', text: t('pictures.placeholder'), tag: 'user' };
    }
    m.blocks = blocks;
  }
  return kept;
}

/** @param {string} dataUrl @returns {{mime: string, b64: string}|null} */
function splitDataUrl(dataUrl) {
  const m = /^data:([^;,]+);base64,([\s\S]*)$/.exec(String(dataUrl || ''));
  return m ? { mime: m[1].toLowerCase(), b64: m[2] } : null;
}

/** @param {string} b64 @returns {Uint8Array} */
function bytesOf(b64) {
  const bin = atob(b64);
  return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
}

/** @param {Blob} b @returns {Promise<string>} */
export function dataUrlOf(b) {
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result || ''));
    r.onerror = () => resolve('');
    r.readAsDataURL(b);
  });
}

/** @param {Uint8Array} bytes @returns {Promise<string>} */
async function sha256Hex(bytes) {
  const d = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(d), (x) => x.toString(16).padStart(2, '0')).join('');
}

/** @param {any} app */
export function install(app) {
  const els = app.els || {};
  /** @param {string} text @param {string} [kind] */
  const say = (text, kind = 'info') => { if (app.dialogs && typeof app.dialogs.toast === 'function') app.dialogs.toast(text, { kind }); };
  const openId = () => String((app.state && app.state.threadId) || '');

  /** The open chat: its thread, its project, its model and what the farm says about that model and pictures. */
  async function chatOf() {
    const id = openId();
    const thread = id && app.repo ? await app.repo.getThread(id) : null;
    const caps = app.farm && typeof app.farm.get === 'function' ? app.farm.get() : null;
    // The model a Send will use (composer.getDraft().model): the picker's, which a chat with no thread yet also has.
    const picked = app.picker && typeof app.picker.value === 'function' ? String(app.picker.value() || '') : '';
    const model = picked || chatModel(thread, caps);
    const projectId = thread && thread.studio && thread.studio.projectId ? String(thread.studio.projectId) : '';
    return { id, projectId, model, verdict: pictureVerdict(app.farm, model), label: modelLabel(app.farm, model) };
  }

  /** @param {{verdict: string, label: string}} c */
  const sayBlind = (c) => say(c.verdict === 'no' ? t('pictures.blind', { model: c.label }) : t('pictures.unknown', { model: c.label }), 'error');

  /** Pictures as chips above the message box: they go with the next Send. @param {any[]} files @param {any} c */
  async function toMessage(files, c) {
    if (!files.length || !app.composer) return;
    // With Generate on (app/comfyq.mjs) the picture is for a ComfyQ model, not for the chat's: it goes in whatever the chat's
    // model sees. Sent to a blind model later (Generate off), a plain chat's request carries a placeholder (fitPictures)
    // and a project chat's agent gets no picture (forAgent's own check).
    const forComfyq = !!(app.comfyq && typeof app.comfyq.active === 'function' && app.comfyq.active());
    if (c.verdict !== 'yes' && !forComfyq) { sayBlind(c); return; }
    const held = (app.composer.getDraft().parts || []).filter((/** @type {any} */ p) => p && p.type === 'image').length;
    const room = Math.max(0, PICTURES_MAX - held);
    if (files.length > room) say(t('pictures.tooMany', { max: PICTURES_MAX }));
    for (const file of files.slice(0, room)) {
      const img = await readImage(file);
      // Another chat opened while the picture was read: it is not that chat's draft.
      if (openId() !== c.id) return;
      if ('error' in img) { say(String(img.error), 'error'); continue; }
      app.composer.addPart({ type: 'image', dataUrl: img.dataUrl, name: img.name, w: img.w, h: img.h }, { label: img.name, thumbDataUrl: img.dataUrl });
    }
    if (typeof app.composer.focus === 'function') app.composer.focus();
  }

  /** Into the project's refs/, with the sentence naming each file in the message box (PICTURE_TO_PAGE).
   * @param {any[]} files @param {any} c @returns {Promise<number>} how many were saved */
  async function toProject(files, c) {
    if (!files.length) return 0;
    if (!c.projectId || !app.projects) { say(t('pictures.needsProject')); return 0; }
    const pictures = files.filter((f) => !isSvg(f));
    if (pictures.length && c.verdict !== 'yes') sayBlind(c);
    const out = await handOver(app.projects, c.projectId, c.verdict === 'yes' ? files : files.filter(isSvg), { sees: c.verdict === 'yes' });
    if (out.rels.length && typeof document !== 'undefined') document.dispatchEvent(new CustomEvent('lolchat:project-files', { detail: { projectId: c.projectId } }));
    for (const e of out.errors) say(e, 'error');
    // Another chat opened during the save: the files are in the project, but the sentence is not this chat's draft.
    if (openId() !== c.id || !out.rels.length || !app.composer) return out.rels.length;
    const input = els.input;
    const lead = input && input.value && !/\s$/.test(input.value) ? ' ' : '';
    app.composer.insertText(lead + out.rels.map(sentenceFor).join(' ') + ' ');
    if (typeof app.composer.focus === 'function') app.composer.focus();
    return out.rels.length;
  }

  /** @param {any[]} files @param {{shift: boolean}} o */
  async function route(files, o) {
    const c = await chatOf();
    const r = routeFiles({ shift: o.shift, project: !!c.projectId }, files);
    if (r.needsProject) say(t('pictures.needsProject'));
    if (r.svgPlain) say(t('pictures.svgPlain'));
    if (r.toProject.length) await toProject(r.toProject, c);
    if (r.toMessage.length) await toMessage(r.toMessage, c);
  }

  // ---- the paste: pictures go with the message (Office's picture of copied text is left out: pasteParts) ----------
  if (els.input) {
    els.input.addEventListener('paste', (/** @type {any} */ e) => {
      if (!e || !e.clipboardData) return;
      const p = pasteParts(e.clipboardData);
      if (p.files.length) {
        e.preventDefault();
        // The text comes too: nothing a person copied is lost (the owner's A37 run, 2026-12-03).
        if (p.text.trim() && app.composer) app.composer.insertText(p.text);
        void route(p.files, { shift: false });
        return;
      }
      // A picture that is only a web address, and no text: say what works, rather than nothing at all.
      if (p.remote && !p.text.trim()) { e.preventDefault(); say(t('project.refRemote')); }
    });
  }

  // ---- the drop, and the line that says where it goes while a file is dragged over the chat ------------------------
  const hint = document.createElement('div');
  hint.className = 'chat-drop-hint hidden';
  hint.textContent = t('pictures.dropHint');
  if (els.form) els.form.insertBefore(hint, els.form.firstChild);
  /** @type {any} */ let hintTimer = null;
  const hideHint = () => { hint.classList.add('hidden'); if (hintTimer) { clearTimeout(hintTimer); hintTimer = null; } };
  if (els.main) {
    els.main.addEventListener('dragover', (/** @type {any} */ e) => {
      const dt = e && e.dataTransfer;
      if (!dt || !Array.from(dt.types || []).includes('Files')) return;
      // Never a move: a Shift-drag from Explorer asks for one, and a page that took it could see the original deleted.
      dt.dropEffect = 'copy';
      hint.classList.remove('hidden');
      if (hintTimer) clearTimeout(hintTimer);
      hintTimer = setTimeout(hideHint, 700);   // dragover repeats while the file is over the chat
    });
    els.main.addEventListener('drop', (/** @type {any} */ e) => {
      hideHint();
      if (!e || !e.dataTransfer) return;
      const files = filesIn(e.dataTransfer);
      const table = app.filmTables && app.filmTables.took(Array.from(e.dataTransfer.files || []));      // tables, for a film (ui/film-tables.mjs), with pictures or without
      if (files.length) { e.preventDefault(); void route(files, { shift: !!e.shiftKey }); return; }
      if (table) return;
      // A file it does not take (a PDF, a Word or Excel file): the page's drop guard swallows it; say so.
      if (e.dataTransfer.files && e.dataTransfer.files.length) say(t('pictures.other'));
    });
  }

  // ---- the two buttons beside the message box (the owner, 16:59: "add to message, and add to project's code") ------
  /** @param {string} label @param {string} tip @param {string} accept @param {(files: any[]) => void} take */
  const pickButton = (label, tip, accept, take) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chat-picture-pick';
    b.textContent = label;
    b.title = tip;
    b.addEventListener('click', () => {
      const input = document.createElement('input');
      input.type = 'file';
      input.multiple = true;
      input.accept = accept;
      input.addEventListener('change', () => { const files = Array.from(input.files || []); if (files.length) take(files); });
      input.click();
    });
    return b;
  };
  const PICTURES = 'image/png,image/jpeg,image/gif,image/webp,image/bmp,image/avif';
  const toMsg = pickButton(t('pictures.menuToMessage'), t('pictures.tipAddToMessage'), PICTURES,
    (files) => { void chatOf().then((c) => toMessage(files.filter((f) => !isSvg(f)), c)); });
  const toProj = pickButton(t('pictures.menuToProject'), t('pictures.tipAddToProject'), `${PICTURES},.svg,image/svg+xml`,
    (files) => { void route(files, { shift: true }); });
  // VIBE_REDESIGN_PLAN C1 (owner, 2026-12-09): one + beside the message box; its menu holds the two (DROP_TO_MESSAGE's
  // "add to message, and add to project's code"), each still opening its own file picker from the click.
  app.registry.add(app.SLOTS.COMPOSER_ACTIONS, {
    id: 'add-picture', order: 5,
    render: () => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chat-picture-add';
      b.title = t('pictures.addPicture');
      b.setAttribute('aria-label', t('pictures.addPicture'));
      b.setAttribute('aria-haspopup', 'menu');
      b.append(icon('M12 5v14M5 12h14'));
      b.addEventListener('click', () => {
        if (!app.dialogs) return;
        const pop = app.dialogs.popover(b, (/** @type {HTMLElement} */ root, /** @type {any} */ closeArg) => {
          const menu = document.createElement('div');
          menu.className = 'chat-menu';
          menu.setAttribute('role', 'menu');
          menu.setAttribute('aria-label', t('pictures.addPicture'));
          for (const src of [toMsg, toProj]) {
            const item = document.createElement('button');
            item.type = 'button';
            item.className = `chat-menu-item ${src === toMsg ? 'chat-picture-to-message' : 'chat-picture-to-project'}`;
            item.setAttribute('role', 'menuitem');
            item.textContent = src.textContent;
            item.title = src.title;
            item.addEventListener('click', () => {
              const close = typeof closeArg === 'function' ? closeArg : (pop && pop.close);
              if (typeof close === 'function') close();
              src.click();
            });
            menu.append(item);
          }
          root.append(menu);
        });
      });
      return b;
    },
  });

  // ---- a picture already in the tray (a paste, say) goes to the project instead -------------------------------------
  app.registry.add(app.SLOTS.CHIP_ACTIONS, {
    id: 'picture-to-project', order: 10,
    label: t('pictures.chipToProject'),
    visible: (/** @type {any} */ part) => !!part && part.type === 'image' && !!part.dataUrl,
    run: (/** @type {any} */ part, /** @type {string} */ key) => {
      const d = splitDataUrl(part.dataUrl);
      if (!d) return;
      const file = new File([bytesOf(d.b64)], String(part.name || 'picture.jpg'), { type: d.mime });
      void chatOf().then((c) => toProject([file], c)).then((n) => { if (n && app.composer) app.composer.removePart(key); });
    },
  });

  // ---- a picture in a sent message -------------------------------------------------------------------------------
  /** @type {Map<string, Promise<string>>} */ const shown = new Map();
  app.registry.add(app.SLOTS.PART_RENDERERS, {
    type: 'image',
    render: (/** @type {any} */ part) => {
      const img = document.createElement('img');
      img.className = 'chat-part-image';
      img.alt = t('pictures.alt');
      if (part && part.dataUrl) img.src = part.dataUrl;
      else if (part && part.attId && app.repo) {
        const id = String(part.attId);
        if (!shown.has(id)) shown.set(id, app.repo.getAttachment(id).then((/** @type {any} */ att) => (att && att.blob ? dataUrlOf(att.blob) : '')));
        void /** @type {Promise<string>} */ (shown.get(id)).then((url) => { if (url) img.src = url; });
      }
      return img;
    },
  });

  // ---- the request: the pictures' bytes, at most PICTURES_MAX, none for a model that does not see them -----------
  app.registry.add(app.SLOTS.REQUEST_TRANSFORMS, {
    id: 'pictures', order: 300,
    async apply(/** @type {any} */ req, /** @type {any} */ ctx) {
      const kept = fitPictures(req.messages || [], pictureVerdict(app.farm, String(req.model || '')) === 'yes');
      if (ctx && ctx.preview) return;   // the meter counts a picture's tokens; it needs no bytes
      for (const b of kept) {
        if (b.dataUrl) continue;
        const att = b.attId && ctx && typeof ctx.attachments === 'function' ? await ctx.attachments(String(b.attId)) : null;
        const url = att && att.blob ? await dataUrlOf(att.blob) : '';
        if (url) b.dataUrl = url;
        else { b.type = 'text'; b.text = t('pictures.placeholder'); b.tag = 'user'; delete b.attId; }
      }
    },
  });

  app.pictures = {
    /**
     * At Send (controller.send), once the thread exists: each picture a chip holds is kept in the chat's attachments
     * (DATA_DIR/lol-client, with the chat; deleted with it; carried by its export), and the message names it.
     * A store that refuses: the picture still goes with this message, held in the message itself.
     * @param {string} threadId @param {any[]} parts @returns {Promise<any[]>}
     */
    async keep(threadId, parts) {
      /** @type {any[]} */ const out = [];
      for (const p of parts || []) {
        const d = p && p.type === 'image' && !p.attId ? splitDataUrl(p.dataUrl) : null;
        if (!d || !app.repo || typeof app.repo.putAttachment !== 'function') { out.push(p); continue; }
        try {
          const bytes = bytesOf(d.b64);
          /** @type {any} */ const att = { threadId, name: String(p.name || 'picture.jpg'), mime: d.mime, size: bytes.length, sha256: await sha256Hex(bytes), status: 'ready', width: p.w || null, height: p.h || null };
          att.blob = new Blob([bytes], { type: d.mime });
          const id = await app.repo.putAttachment(att);
          out.push(id ? { type: 'image', attId: String(id) } : p);
        } catch (err) {
          console.warn('[lolchat] keeping a picture failed', err);
          out.push(p);
        }
      }
      return out;
    },
    /**
     * The coding agent's pictures for a message (projects/agent.mjs → studio.ts → dsh's own picture blocks), only for
     * a model the farm says sees pictures. @param {any[]} parts @param {string} model
     * @returns {Promise<{data: string, mimeType: string}[]>}
     */
    async forAgent(parts, model) {
      /** @type {{data: string, mimeType: string}[]} */ const out = [];
      if (pictureVerdict(app.farm, model) !== 'yes') return out;
      for (const p of parts || []) {
        if (!p || p.type !== 'image' || out.length >= PICTURES_MAX) continue;
        let url = String(p.dataUrl || '');
        if (!url && p.attId && app.repo) {
          const att = await app.repo.getAttachment(String(p.attId));
          url = att && att.blob ? await dataUrlOf(att.blob) : '';
        }
        const d = splitDataUrl(url);
        if (d && AGENT_TYPES.has(d.mime)) out.push({ data: d.b64, mimeType: d.mime });
      }
      return out;
    },
    /** The words a message of pictures only is sent with (the agent needs some). */
    onlyText: () => t('pictures.onlyPicture'),
  };
}
