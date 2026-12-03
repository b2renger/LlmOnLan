// @ts-check
// PICTURE_TO_PAGE step 2 (the owner, 2026-11-20: "upload images of interfaces to be able to reproduce them … and even
// figma files, or images of scenes"; approved 2026-11-27). A picture or an SVG pasted or dropped in a chat bound to a
// project is saved into the project's `refs/` folder, and the message gets a sentence naming it, so the coding agent
// reads it: `read_image` for a picture, `read` for an SVG (it is text: positions, sizes, colours and words the model
// reads exactly). ONE path for a screenshot, a Figma export and a picture of a scene.
//
// A picture goes through the Computer's intake (computer/intake.mjs `readImage`): the same size cap, downscale (long
// side 1536), white matte and EXIF strip as a picture the Computer sends the farm, so the agent's request carries what
// the farm already takes. The sentence is plain text in the message box: the person sees it, may edit it, and the
// thread keeps it; the file is the project's, in its Files list and its history.
//
// Only for a model the farm says sees pictures (`seesPictures`): the agent's `read_image` refuses a model declared
// text-only, and studio.ts declares `input: [text, image]` from the same verdict, so the box never promises a read the
// agent will refuse. An SVG is text, so any model can read it.
import { t } from '../core/i18n.mjs';
import '../strings/project.en.mjs';
import { readImage, isImageType, typeOf } from '../computer/intake.mjs';
import { seesPictures } from './agent.mjs';

export { seesPictures };

export const REFS = 'refs';
/** main's TEXT_MAX (src/main/projects.ts): a bigger SVG would be refused there; refused here with a sentence. */
export const SVG_MAX = 2 * 1024 * 1024;

/**
 * PURE: the model a Send in this chat uses, as the controller picks it (app/controller.mjs).
 * @param {any} thread @param {any} caps app.farm.get() @returns {string}
 */
export function chatModel(thread, caps) {
  return String((thread && thread.modelSource === 'user' && thread.model) || (caps && caps.defaultModel) || '');
}

/** @param {any} file @returns {boolean} */
export const isSvg = (file) => /\.svg$/i.test(String((file && file.name) || '')) || String((file && file.type) || '').toLowerCase() === 'image/svg+xml';

/**
 * PURE: a free name under refs/ — the file's own name made safe (a pasted screenshot is `image.png`), with the
 * extension it is saved as; `-2`, `-3` … when taken. Never overwrites.
 * @param {string} name @param {string} ext ('.jpg' | '.svg') @param {string[]} taken the project's paths
 * @returns {string}
 */
export function refName(name, ext, taken) {
  const base = String(name || '').replace(/\.[^./\\]*$/, '').normalize('NFKD').replace(/\p{M}+/gu, '')
    .replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase().slice(0, 40) || 'picture';
  const has = new Set((taken || []).map((p) => String(p).toLowerCase()));
  for (let i = 1; i < 1000; i++) {
    const rel = `${REFS}/${base}${i === 1 ? '' : `-${i}`}${ext}`;
    if (!has.has(rel.toLowerCase())) return rel;
  }
  return `${REFS}/${base}-${Date.now().toString(36)}${ext}`;
}

/** PURE: the sentence the message gets for one saved file. @param {string} rel @returns {string} */
export function sentenceFor(rel) {
  return rel.endsWith('.svg') ? t('project.refSvg', { path: rel }) : t('project.refPicture', { path: rel });
}

/** @param {any} file @returns {boolean} */
export const handled = (file) => !!file && (isSvg(file) || isImageType(typeOf(file)));

/** How many pictures one paste may carry inside its HTML, and their decoded bytes together (a Google Sheets cell is
 * one data URL of about 1.7 MB; a copied range can carry tens of MB). The intake downscales each one it takes. */
export const HTML_PICTURES_MAX = 8;
export const HTML_BYTES_MAX = 40 * 1024 * 1024;

/**
 * PURE: the pictures a paste carries inside its HTML, as files. Chrome copies a picture from a web page's cells this
 * way (a Google Sheet, the owner's A37 run of 2026-12-03): `<img src="data:image/png;base64,…">` in the HTML, no image
 * file on the clipboard. Only data URLs: a picture that is a web address is counted in `remote`, never fetched (that
 * would be a request to any host). Capped by HTML_PICTURES_MAX and HTML_BYTES_MAX.
 * @param {string} html @returns {{ files: File[], remote: number }}
 */
export function picturesInHtml(html) {
  /** @type {File[]} */ const files = [];
  let remote = 0;
  let total = 0;
  const s = String(html || '');
  const re = /<img\b[^>]*?\bsrc\s*=\s*(["'])([\s\S]*?)\1/gi;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    const src = m[2].replace(/&amp;/g, '&').trim();
    const d = /^data:(image\/(?:png|jpeg|gif|webp|svg\+xml))(;base64)?,([\s\S]*)$/i.exec(src);
    if (!d) { if (/^https?:/i.test(src)) remote++; continue; }
    if (files.length >= HTML_PICTURES_MAX) break;
    /** @type {Uint8Array} */ let bytes;
    try {
      if (d[2]) { const bin = atob(d[3].replace(/\s+/g, '')); bytes = Uint8Array.from(bin, (ch) => ch.charCodeAt(0)); }
      else bytes = new TextEncoder().encode(decodeURIComponent(d[3]));
    } catch { continue; }
    if (!bytes.length || total + bytes.length > HTML_BYTES_MAX) break;
    total += bytes.length;
    const type = d[1].toLowerCase();
    const ext = type === 'image/svg+xml' ? 'svg' : type === 'image/jpeg' ? 'jpg' : type.slice(6);
    files.push(new File([bytes], `pasted-${files.length + 1}.${ext}`, { type }));
  }
  return { files, remote };
}

/**
 * PURE: what a paste in a project chat brings: its text, the pictures to save, and how many pictures were only web
 * addresses. A picture inside the HTML is taken (data URLs only). A bare picture file beside text, when the HTML holds
 * no picture, is the copied text drawn as an image (Office puts one beside the text), not a picture of its own: the
 * text alone is kept. A screenshot (a file, no text) and Chrome's Copy image (a file, its HTML an <img>) are pictures.
 * @param {any} dt a DataTransfer @returns {{ text: string, files: any[], remote: number }}
 */
export function pasteParts(dt) {
  if (!dt) return { text: '', files: [], remote: 0 };
  const get = (/** @type {string} */ type) => { try { return typeof dt.getData === 'function' ? String(dt.getData(type) || '') : ''; } catch { return ''; } };
  const text = get('text/plain');
  const html = get('text/html');
  const inHtml = html ? picturesInHtml(html) : { files: [], remote: 0 };
  if (inHtml.files.length) return { text, files: inHtml.files, remote: inHtml.remote };
  const files = filesIn(dt);
  const drawnText = files.length > 0 && !!text.trim() && !!html && !/<img\b/i.test(html);
  return { text, files: drawnText ? [] : files, remote: inHtml.remote };
}

/** The files a paste or a drop carries that the hand-over takes (pictures and SVGs), in order, once each. The
 * intake's own `filesOf` keeps only what it decodes, which an SVG is not. @param {any} dt @returns {any[]} */
export function filesIn(dt) {
  if (!dt) return [];
  /** @type {any[]} */ const out = [];
  const add = (/** @type {any} */ f) => { if (handled(f) && out.indexOf(f) < 0) out.push(f); };
  for (const item of /** @type {any[]} */ (dt.items ? Array.from(dt.items) : [])) {
    if (item && item.kind === 'file' && typeof item.getAsFile === 'function') add(item.getAsFile());
  }
  if (!out.length) for (const f of /** @type {any[]} */ (dt.files ? Array.from(dt.files) : [])) add(f);
  return out;
}

/**
 * Save the files into the project. Pictures need a model that sees them (`sees`); an SVG does not.
 * @param {any} projects app.projects (bridge.mjs) @param {string} projectId @param {any[]} files
 * @param {{sees: boolean, env?: any}} o  env: the intake's injectable platform (tests)
 * @returns {Promise<{rels: string[], errors: string[]}>}
 */
export async function handOver(projects, projectId, files, o) {
  /** @type {string[]} */ const rels = [];
  /** @type {string[]} */ const errors = [];
  const listed = await projects.listFiles(projectId);
  if (!listed || listed.ok !== true) return { rels, errors: [t('project.refFailed', { why: (listed && listed.message) || 'the project could not be read' })] };
  const taken = listed.files.map((/** @type {any} */ f) => f.path);
  for (const file of files) {
    if (!handled(file)) continue;
    if (isSvg(file)) {
      if (Number(file.size) > SVG_MAX) { errors.push(t('project.refTooBig', { name: String(file.name || 'SVG') })); continue; }
      const rel = refName(file.name, '.svg', taken);
      const r = await projects.write(projectId, rel, await file.text());
      if (r && r.ok) { rels.push(rel); taken.push(rel); } else errors.push(t('project.refFailed', { why: (r && r.message) || 'not saved' }));
      continue;
    }
    if (!o.sees) { errors.push(t('project.refBlind')); continue; }
    const img = await readImage(file, o.env);
    if ('error' in img) { errors.push(String(img.error)); continue; }
    const rel = refName(file.name, '.jpg', taken);
    const r = await projects.writeBinary(projectId, rel, String(img.dataUrl).replace(/^data:[^,]*,/, ''));
    if (r && r.ok) { rels.push(rel); taken.push(rel); } else errors.push(t('project.refFailed', { why: (r && r.message) || 'not saved' }));
  }
  return { rels, errors };
}
