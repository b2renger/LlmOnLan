// @ts-check
// The Watch box's eye (docs/plans/COMPUTER_SENSES_PLAN.md): a closed page of its own that is given a picture and gives
// back points or boxes. It is one more guest of sandbox/host.mjs, held as every guest is held: it reaches no network, no
// disk and nothing of this page. What it runs is sandbox/eye.js, in a worker of that page.

import { createSandbox } from '../sandbox/host.mjs';
import { eyeText } from '../sandbox/libs.mjs';

/** Loading: an engine is compiled, and a graphics card prepares its programs, on an old laptop too. */
const LOAD_MS = 120000;
const SEE_MS = 20000;

const OPENCV = ['opencv-4.14.0.js'];
const MEDIAPIPE = ['mediapipe-0.10.35.cjs', 'mediapipe-0.10.35-wasm.js', 'mediapipe-0.10.35.wasm'];
/** The files each job needs, by the names src/main/senses.ts holds sums for: the engine's, then the model. */
export const EYE_FILES = Object.freeze({
  body: [...MEDIAPIPE, 'pose_landmarker_lite.task'],
  hands: [...MEDIAPIPE, 'hand_landmarker.task'],
  face: [...MEDIAPIPE, 'face_landmarker.task'],
  objects: ['onnxruntime-web-1.31.1.mjs', 'onnxruntime-web-1.31.1.wasm', 'LibreYOLO26n.onnx'],
  tags: OPENCV,
  picture: OPENCV,
});

const text = (/** @type {Uint8Array} */ b) => new TextDecoder().decode(b);

/**
 * @param {{doc?: Document, cpu?: boolean, onEnded?: () => void}} [o] `cpu`: never ask for the graphics card (a test beside a
 *   working farm). `onEnded`: the closed page was ended, for a loop beside it as a rule (sandbox/host.mjs endProcess); it is
 *   called in that same task, so that whoever holds the camera closes it at once.
 * @returns {{load(job: string, files: Uint8Array[], picture?: ImageBitmap): Promise<any>, see(frame: ImageBitmap, at: number, view?: number): Promise<any>, close(): void}}
 *   `picture`: what the job 'picture' looks for. `view`: the camera's angle in degrees, for 'tags' and 'picture'. Both answers are `{error?: string, timeout?: boolean, asked?: string[]}` and what eye.js adds (`on` and `why`, and for
 *   a picture its `dots` and `trial`; `seen` and `ms`). Never throws.
 */
export function openEye(o = {}) {
  const doc = o.doc || document;
  const mount = doc.createElement('div');
  mount.className = 'sandbox-mount';
  doc.body.appendChild(mount);
  // More patient than a sketch's own watchdog (1000): a sketch that starts beside it holds their common thread for a second.
  // The other way round, `holds` below: a model that gets ready holds it too.
  const box = createSandbox({ doc, timeouts: { ping: 2000, boot: 20000 } });
  box.mount(mount);
  box.on((/** @type {any} */ ev) => { if (ev.type === 'gone' && (ev.why === 'ping' || ev.why === 'process') && o.onEnded) o.onEnded(); });
  /** @param {string} code @param {object} inputs @param {number} timeoutMs @param {boolean} [holds] */
  const ask = async (code, inputs, timeoutMs, holds) => {
    const r = await box.compute({ code, inputs, timeoutMs, holds });
    if (!r.ok) return { error: (r.error && r.error.message) || 'the closed page did not answer', timeout: !!(/** @type {any} */ (r).timeout) };
    return JSON.parse(r.json || '{}');
  };
  return {
    async load(job, files, picture) {
      const eye = await eyeText();
      const objects = job === 'objects';
      if (job === 'tags' || job === 'picture') {
        // OpenCV fetches its own WebAssembly, which is inside its file, when there is a `fetch`. Without one it reads it there.
        return ask(`${eye}\nreturn eyePage(inputs);`, { text: eye, library: `(function (fetch) {\n${text(files[0])}\n}).call(self);`, open: { job, picture } }, LOAD_MS, true);
      }
      const library = objects ? '' : `self.lolLib = {};\n(function (exports, module) {\n${text(files[0])}\n})(self.lolLib, {});\n(function () {\n${text(files[1])}\nself.lolFactory = ModuleFactory;\n})();`;
      const open = objects
        ? { job, cpu: !!o.cpu, engine: files[0], wasm: files[1], model: files[2] }
        : { job, cpu: !!o.cpu, wasm: files[2], model: files[3] };
      return ask(`${eye}\nreturn eyePage(inputs);`, { text: eye, library, open }, LOAD_MS, true);
    },
    see: (frame, at, view) => ask('return window.lolEye(inputs);', { frame, at, view }, SEE_MS),
    close() { box.destroy(); mount.remove(); },
  };
}
