// TEACH_A_MODEL_PLAN step 3, the measure: each picture of things.mjs as 1,024 numbers, by Google's MobileNet V3 Small in the engine the Watch box has,
// with every way to the network closed by the app's own eyeDoor.
//   <electron> docs/spike/runs/drawn/el.cjs docs/spike/runs/teach/embed.mjs <folder of the files of src/main/senses.ts> <mobilenet_v3_small.tflite> <folder of things.mjs>
// Writes marks.json: {file: [1,024 numbers]}. What it says at the end: milliseconds a picture on the processor, and how often the network was asked for.
const fs = require('fs');
export default async ([senses, model, ...dirs]) => {
  const eye = fs.readFileSync(require('url').fileURLToPath(new URL('../../../../shell/renderer/chat/sandbox/eye.js', import.meta.url)), 'utf8'), text = (n) => fs.readFileSync(`${senses}/${n}`, 'utf8');
  const worker = `${eye}
eyeDoor();
self.lolLib = {};
(function (exports, module) {\n${text('mediapipe-0.10.35.cjs')}\n})(self.lolLib, {});
(function () {\n${text('mediapipe-0.10.35-wasm.js')}\nself.lolFactory = ModuleFactory;\n})();
let task = null;
onmessage = async (e) => { try {
  const m = e.data;
  if (m.wasm) {
    self.ModuleFactory = self.lolFactory; self.Module = { wasmBinary: m.wasm };
    task = await self.lolLib.ImageEmbedder.createFromOptions({ wasmLoaderPath: '', wasmBinaryPath: 'none' }, { baseOptions: { modelAssetBuffer: m.model, delegate: 'CPU' }, runningMode: 'IMAGE', l2Normalize: true, canvas: new OffscreenCanvas(1, 1) });
    postMessage({ asked: self.lolAsked });
  } else { const t = performance.now(), r = task.embed(m.frame).embeddings[0].floatEmbedding; postMessage({ r: Array.from(r), ms: performance.now() - t, asked: self.lolAsked }); }
} catch (err) { postMessage({ error: String(err && err.message || err) }); } };`;
  const w = new Worker(URL.createObjectURL(new Blob([worker], { type: 'text/javascript' })));
  const ask = (m, t = []) => new Promise((ok, no) => { w.onmessage = (e) => (e.data.error ? no(new Error(e.data.error)) : ok(e.data)); w.onerror = (e) => no(new Error(String(e.message).slice(0, 300))); w.postMessage(m, t); });
  await ask({ wasm: new Uint8Array(fs.readFileSync(`${senses}/mediapipe-0.10.35.wasm`)), model: new Uint8Array(fs.readFileSync(model)) });
  for (const dir of dirs) {
    const marks = {}, ms = []; let asked = [];
    for (const { file } of JSON.parse(fs.readFileSync(`${dir}/things.json`, 'utf8'))) { const frame = await createImageBitmap(new Blob([fs.readFileSync(`${dir}/${file}`)])); const a = await ask({ frame }, [frame]); marks[file] = a.r.map((x) => Math.round(x * 1e5) / 1e5); ms.push(a.ms); asked = a.asked; }
    fs.writeFileSync(`${dir}/marks.json`, JSON.stringify(marks));
    ms.sort((a, b) => a - b); console.log(`${dir}: ${ms.length} pictures, ${marks[Object.keys(marks)[0]].length} numbers each, ${ms[ms.length >> 1].toFixed(1)} ms (half of them), ${ms[Math.floor(ms.length * 0.95)].toFixed(1)} ms (95 of 100), asked the network ${asked.length} times`);
  }
};
