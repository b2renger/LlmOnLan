// @ts-check
// The Computer without the Computer (docs/plans/EXPORT_PROJECT_PLAN.md): what runs a published graph in the page of an
// exported app. Copied there as it is, with every module it imports (src/main/exportApp.ts follows the imports), so a graph
// runs by the same code as in LlmOnLan; only what is around it is made here: no store, no window, no farm to look for.
// Nothing in LlmOnLan loads this file. assets/export-app/page.mjs does, in the exported app, at the page's first question.
//
// /lol-ai is the exported app's own server (assets/export-app/server.mjs): it knows the AI's address, its model and its key.

import { createApp } from '../core/app.mjs';
import { registerStrings, t } from '../core/i18n.mjs';
import { KV_KEYS } from '../core/types.mjs';
import { createFarmModel } from '../net/farm.mjs';
import { createGovernor } from '../net/governor.mjs';
import { install as installAsk } from '../app/ask.mjs';
import { install as installIntake } from '../computer/intake.mjs';
import { givenBy, RUN_MS, runCopy } from '../computer/run-copy.mjs';
import { normaliseDoc } from '../graph/model.mjs';
import { OUTSIDE } from '../graph/outside.mjs';
import { openCamera } from '../graph/parts/capture.mjs';
import { specMap } from '../graph/parts/index.mjs';
import { boxName, byName, toolOf } from '../graph/publish.mjs';
import { createSandbox } from '../sandbox/host.mjs';

// The same sentences, without the farm and the windows that are not here.
registerStrings('ask', {
  farmError: 'The AI could not answer: {message}',
  noVision: 'The AI’s model does not read pictures. Write the name of one that does in settings.json.',
});
registerStrings('publish', {
  stepStart: 'Starting…',
  pageNoGraph: 'This app holds no graph named “{name}”.',
  pageExtra: 'The graph “{name}” does not take: {list}.',
});
registerStrings('outside', {
  notHere: '“{box}” does not work outside LlmOnLan.',
  busy: 'One thing at a time: wait for the answer before this one.',
  stopped: 'It was stopped.',
  take: 'Take the picture',
  cancel: 'Cancel',
  noCamera: 'No camera could be opened here. Plug one in, or open this page on the computer that runs it.',
  cameraRefused: 'The browser was not allowed to use the camera. Allow it beside the address, then try again.',
});

/** @param {{name: string, maxItems?: number, think?: boolean, doc: any}[]} graphs what the export wrote, one file each */
export function createEngine(graphs) {
  const specs = specMap();
  for (const [type, spec] of specs) {
    if (!OUTSIDE.has(type) && !/** @type {any} */ (spec).inert) specs.set(type, /** @type {any} */ ({ ...spec, run: async (/** @type {any} */ { part }) => { throw new Error(t('outside.notHere', { box: boxName(part, specs) })); } }));
  }
  const app = /** @type {any} */ (createApp({ root: document.body, els: /** @type {any} */ ({}) }));
  app.state.visible = true; app.state.pageVisible = true;   // in LlmOnLan a hidden window leaves its place on the farm; here the page is the app
  /** @type {Record<string, any>} */ let prefs = {};
  app.repo = { kvGet: async (/** @type {string} */ key, /** @type {any} */ dflt) => (prefs[key] === undefined ? dflt : prefs[key]) };
  app.farm = createFarmModel(app);
  app.farm.update(/** @type {any} */ ({ name: 'ai', openaiBaseUrl: `${location.origin}/lol-ai`, defaultModel: 'ai' }));   // the server writes the model's real name
  app.gov = createGovernor(app);
  installAsk(app);
  installIntake(app);

  /** @type {any} */ let sandbox = null;
  /** @type {Promise<HTMLElement>|null} */ let place = null;
  /** Where the closed frame is, out of sight. Its own sheet, as in LlmOnLan: without it a browser makes a frame 300 x 150, and a Render
   * box gives another picture. In a shadow root: the page's own rules (every div, every iframe) would change it too (k69). */
  const placeOf = () => new Promise((/** @type {(el: HTMLElement) => void} */ ok) => {
    const host = document.createElement('div'); host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'all: initial !important; position: absolute !important; left: 0 !important; top: 0 !important';
    const at = document.createElement('div'); at.className = 'sandbox-mount';
    const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('../css/sandbox.css', import.meta.url).href, onload: () => ok(at), onerror: () => ok(at) });
    host.attachShadow({ mode: 'open' }).append(css, at);
    document.documentElement.appendChild(host);   // beside <body>: a page that writes its body again between two questions would take the frame with it
  });
  async function openSandbox() {
    place = place || placeOf();
    const at = await place;
    if (!sandbox) {
      sandbox = createSandbox({ app });
      sandbox.mount(at);
    }
    return (await sandbox.ready()) ? sandbox : null;
  }

  const held = graphs.map((g) => ({ ...g, doc: normaliseDoc(g.doc, { specs }).doc }));
  const tools = held.map((g) => ({ .../** @type {any} */ (toolOf(g.doc, specs)), name: g.name }));   // the name it had there, among all the published ones
  let busy = false;
  /** One thing at a time, as in LlmOnLan. @template T @param {() => Promise<T>} what @returns {Promise<T>} */
  const alone = async (what) => {
    if (busy) throw new Error(t('outside.busy'));
    busy = true;
    try { return await what(); } finally { busy = false; }
  };

  return {
    /** @param {string} graph @param {Record<string, any>} inputs @param {{onStep?: (s: any) => void, signal?: AbortSignal}} [o] */
    run: (graph, inputs, o = {}) => alone(async () => {
      if (o.onStep) o.onStep({ text: t('publish.stepStart') });
      const tool = byName(tools, graph);
      const from = tool && held.find((g) => g.name === tool.name);
      if (!from) throw new Error(t('publish.pageNoGraph', { name: graph }));
      prefs = { [KV_KEYS.prefComputeMaxItems]: from.maxItems, [KV_KEYS.prefComputeThink]: from.think };
      const given = await givenBy(tool, Object.fromEntries(Object.entries(inputs).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v ?? '')])), app.intake);   // as src/main/pageGraphs.ts carries them
      const gone = o.signal;
      /** @type {any} */ let live = null;
      const stop = () => { if (live) live.runner.stop(); };
      if (gone) gone.addEventListener('abort', stop, { once: true });
      try {
        const out = await runCopy(from.doc, given, {
          app, specs, until: Date.now() + RUN_MS, pictures: true, onStep: o.onStep, sandbox: openSandbox, sandboxNow: () => sandbox,
          onLive: (/** @type {any} */ r) => { live = r; }, stopped: () => (gone && gone.aborted ? t('outside.stopped') : ''),
        });
        if (gone && gone.aborted) throw gone.reason || new DOMException('aborted', 'AbortError');   // as a fetch that is given up
        if (out.isError) throw new Error(out.text);
        return out.values;
      } finally { if (gone) gone.removeEventListener('abort', stop); }
    }),

    /** The camera, in a window over the page. @returns {Promise<string|null>} */
    takePicture: () => alone(async () => {
      const video = document.createElement('video');
      const box = document.createElement('dialog');
      const row = document.createElement('div');
      const button = (/** @type {string} */ words, /** @type {string} */ value) => { const b = document.createElement('button'); b.textContent = words; b.style.font = '16px system-ui'; b.style.padding = '8px 16px'; b.addEventListener('click', () => box.close(value)); return b; };
      Object.assign(video.style, { display: 'block', width: 'min(640px, 80vw)', background: '#000' });
      Object.assign(row.style, { display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '12px' });
      row.append(button(t('outside.cancel'), ''), button(t('outside.take'), 'yes'));
      box.append(video, row);
      /** @type {any} */ let cam = null;
      try { cam = await openCamera(video); } catch (e) { throw new Error(/** @type {any} */ (e).code === 'refused' ? t('outside.cameraRefused') : t('outside.noCamera')); }
      try {
        document.body.appendChild(box);
        const closed = new Promise((ok) => box.addEventListener('close', ok, { once: true }));
        box.showModal();
        await closed;
        const file = box.returnValue === 'yes' ? await cam.snap() : null;
        const pic = file ? await app.intake.fromFile(file) : null;
        if (pic && pic.error) throw new Error(pic.error);
        return pic ? pic.dataUrl : null;
      } finally { cam.close(); box.remove(); }
    }),
  };
}
