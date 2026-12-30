// @ts-check
// The Watch box's eye (docs/plans/COMPUTER_SENSES_PLAN.md): a closed page of its own that is given a picture and gives
// back points or boxes. It is one more guest of sandbox/host.mjs, held as every guest is held: it reaches no network, no
// disk and nothing of this page. What it runs is sandbox/eye.js, in a worker of that page.

import { createSandbox } from '../sandbox/host.mjs';
import { eyeText } from '../sandbox/libs.mjs';

/** Loading: an engine is compiled, and a graphics card prepares its programs, on an old laptop too. */
const LOAD_MS = 120000;
const SEE_MS = 20000;

const MEDIAPIPE = ['mediapipe-0.10.35.cjs', 'mediapipe-0.10.35-wasm.js', 'mediapipe-0.10.35.wasm'];
/** The files each job needs, by the names src/main/senses.ts holds sums for: the engine's, then the model. */
export const EYE_FILES = Object.freeze({
  body: [...MEDIAPIPE, 'pose_landmarker_lite.task'],
  hands: [...MEDIAPIPE, 'hand_landmarker.task'],
  face: [...MEDIAPIPE, 'face_landmarker.task'],
  objects: ['onnxruntime-web-1.31.1.mjs', 'onnxruntime-web-1.31.1.wasm', 'LibreYOLO26n.onnx'],
});

const text = (/** @type {Uint8Array} */ b) => new TextDecoder().decode(b);

/**
 * @param {{doc?: Document, cpu?: boolean}} [o] `cpu`: never ask for the graphics card (a test beside a working farm)
 * @returns {{load(job: string, files: Uint8Array[]): Promise<any>, see(frame: ImageBitmap, at: number): Promise<any>, close(): void}}
 *   Both answers are `{error?: string, asked?: string[]}` and what eye.js adds (`on`; `seen` and `ms`). Never throws.
 */
export function openEye(o = {}) {
  const doc = o.doc || document;
  const mount = doc.createElement('div');
  mount.className = 'sandbox-mount';
  doc.body.appendChild(mount);
  // A ▶ Live sketch that starts beside it holds the guests' common process for a second or two: not a stall.
  const box = createSandbox({ doc, timeouts: { ping: 10000, boot: 20000 } });
  box.mount(mount);
  /** @param {string} code @param {object} inputs @param {number} timeoutMs */
  const ask = async (code, inputs, timeoutMs) => {
    const r = await box.compute({ code, inputs, timeoutMs });
    if (!r.ok) return { error: (r.error && r.error.message) || 'the closed page did not answer', timeout: !!(/** @type {any} */ (r).timeout) };
    return JSON.parse(r.json || '{}');
  };
  return {
    async load(job, files) {
      const eye = await eyeText();
      const objects = job === 'objects';
      const library = objects ? '' : `self.lolLib = {};\n(function (exports, module) {\n${text(files[0])}\n})(self.lolLib, {});\n(function () {\n${text(files[1])}\nself.lolFactory = ModuleFactory;\n})();`;
      const open = objects
        ? { job, cpu: !!o.cpu, engine: files[0], wasm: files[1], model: files[2] }
        : { job, cpu: !!o.cpu, wasm: files[2], model: files[3] };
      return ask(`${eye}\nreturn eyePage(inputs);`, { text: eye, library, open }, LOAD_MS);
    },
    see: (frame, at) => ask('return window.lolEye(inputs);', { frame, at }, SEE_MS),
    close() { box.destroy(); mount.remove(); },
  };
}
