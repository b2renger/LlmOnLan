// args: <film folder> <folder of the files of shell/src/main/senses.ts> <first picture> <last>: LibreYOLO26 on each picture, through sandbox/eye.js, on the processor.
const fs = require('fs');
export default async ([dir, senses, from, to]) => {
  const eye = fs.readFileSync(require('url').fileURLToPath(new URL('../../../../shell/renderer/chat/sandbox/eye.js', import.meta.url)), 'utf8');
  const w = new Worker(URL.createObjectURL(new Blob([eye, '\neyeDoor();\neyeWorker();\n'], { type: 'text/javascript' })));
  const ask = (m, t = []) => new Promise((ok, no) => { w.onmessage = (e) => ok(e.data); w.onerror = (e) => no(new Error(e.message)); w.postMessage(m, t); });
  const b = (n) => new Uint8Array(fs.readFileSync(`${senses}/${n}`));
  const o = await ask({ job: 'objects', cpu: true, engine: b('onnxruntime-web-1.31.1.mjs'), wasm: b('onnxruntime-web-1.31.1.wasm'), model: b('LibreYOLO26n.onnx') });
  if (o.error) throw new Error(o.error);
  const file = `${dir}/seen.json`; const seen = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const list = fs.readdirSync(dir).filter((f) => /\.jpg$/.test(f)).sort().slice(Number(from), Number(to)); let ms = 0;
  for (const [i, f] of list.entries()) { const bmp = await createImageBitmap(new Blob([fs.readFileSync(`${dir}/${f}`)])); const r = await ask({ frame: bmp, at: i + 2 }, [bmp]); if (r.error) throw new Error(r.error); seen[f] = r.seen; ms += r.ms; }
  fs.writeFileSync(file, JSON.stringify(seen)); console.log(`${list.length} pictures, ${(ms / list.length).toFixed(0)} ms each, asked ${o.asked.length}`);
};
