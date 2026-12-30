// COMPUTER_SENSES_PLAN step 0: makes the vision test, a folder opened with a double-click on test.html (Edge or Chrome,
// nothing to install, nothing sent). Every model and engine is wrapped as a script, because a page opened from the disk
// may not fetch the files beside it.
//   node build.mjs <downloads folder> <out folder>
// The downloads (2026-12-30): onnxruntime-web 1.31.1 and @mediapipe/tasks-vision 0.10.35 (the last version that reports nothing to Google), unpacked in ../ort and ../old/0.10.35;
// MediaPipe's pose (lite), hand and face tasks; LibreYOLO26 n and s, for
// objects and bodies, exported by libreyolo 1.10.0 (model.export(format="onnx")); three public pictures of MediaPipe's
// and one of COCO's.
import fs from 'node:fs';
import path from 'node:path';
const [dl, out] = process.argv.slice(2).map((p) => path.resolve(p));
const files = {
  'ort.mjs': '../ort/package/dist/ort.webgpu.bundle.min.mjs', 'ort.wasm': '../ort/package/dist/ort-wasm-simd-threaded.asyncify.wasm',
  'mp.cjs': '../old/0.10.35/package/vision_bundle.cjs', 'mp.js': '../old/0.10.35/package/wasm/vision_wasm_internal.js', 'mp.wasm': '../old/0.10.35/package/wasm/vision_wasm_internal.wasm',
  'pose.task': 'pose_landmarker_lite.task', 'hand.task': 'hand_landmarker.task', 'face.task': 'face_landmarker.task',
  'yolo-n': 'LibreYOLO26n.onnx', 'yolo-s': 'LibreYOLO26s.onnx', 'yolo-n-pose': 'LibreYOLO26n-pose.onnx', 'yolo-s-pose': 'LibreYOLO26s-pose.onnx',
  'pose.jpg': 'pose.jpg', 'hands.jpg': 'hands.jpg', 'portrait.jpg': 'portrait.jpg', 'room.jpg': 'room.jpg',
};
// The 80 names are in the exported file itself (ONNX metadata, one JSON text).
const names80 = Object.values(JSON.parse(/\{"0": "person", "1": "bicycle"[^}]*\}/.exec(fs.readFileSync(path.join(dl, 'LibreYOLO26n.onnx'), 'latin1'))[0]));
fs.mkdirSync(path.join(out, 'data'), { recursive: true });
let tags = '', size = 0;
for (const [name, from] of Object.entries(files)) {
  const b = fs.readFileSync(path.resolve(dl, from)); size += b.length;
  fs.writeFileSync(path.join(out, 'data', `${name}.js`), `LOLV[${JSON.stringify(name)}]=${JSON.stringify(b.toString('base64'))};`);
  tags += `<script src="data/${name}.js"></script>\n`;
}
const page = fs.readFileSync(new URL('page.html', import.meta.url), 'utf8').replace('<!--DATA-->', () => tags).replace('LOLV_NAMES80', () => JSON.stringify(names80));
fs.writeFileSync(path.join(out, 'test.html'), page);
console.log(`${out}: ${Math.round(size / 1e6)} MB of engines, models and pictures`);
