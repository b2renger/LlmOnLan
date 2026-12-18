// A llama.cpp bump's check for Document search (night n° 23, 2026-12-01; run for b12377 -> b12774 and b12774 -> b13368, DEVLOG of those dates):
// do two builds give the same vectors? A laptop's index keeps the old ones, and embed.js checkContract counts only the
// 768 numbers, so this is what says the index stays valid. Ports 18994/18995 (free them first).
// The farm's own flags (embed.argsFor), the model read in place, two scratch ports. Prints per text the cosine
// between the two builds' vectors and the largest difference of one number; then stops both servers.
//   node docs/spike/runs/embed_compare.mjs <repo farm dir> <old build's bin dir> <new build's bin dir>
// The model is read where embed.js keeps it (the farm dir's models folder); nothing is written.
import { spawn } from 'node:child_process';
import path from 'node:path';
import { createRequire } from 'node:module';

const [farmDir, oldBin, newBin] = process.argv.slice(2);
const require = createRequire(path.join(farmDir, 'x.js'));
const embed = require('./src/embed');
const P = embed.MODEL.queryPrefix, D = 'title: none | text: ';
const texts = [
  P + 'ok',
  P + 'how do plants make their food?',
  P + 'quelle est la capitale de la France ?',
  P + 'rate limits on the school farm',
  D + 'Photosynthesis is the process by which green plants use sunlight to make sugar from carbon dioxide and water.',
  D + 'La Révolution française commence en 1789 avec la prise de la Bastille.',
  D + 'The farm stores nothing: chats, documents and their vectors stay on each laptop.',
  D + 'def add(a, b):\n    return a + b\n',
  D + 'Lorem'.repeat(1) + ' ' + 'x '.repeat(900),
  D + '日本語のテキストも同じベクトルになるか。',
];

const start = (bin, port) => {
  const args = embed.argsFor({ proxy: { host: '127.0.0.1' }, embed: { port }, llamacpp: {} });
  const child = spawn(path.join(bin, 'llama-server.exe'), args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  let err = ''; child.stderr.on('data', (d) => { err = (err + d).slice(-4000); });
  return { child, port, tail: () => err };
};
const ready = async (s) => {
  for (let i = 0; i < 240; i++) {
    try { const r = await fetch(`http://127.0.0.1:${s.port}/health`); if (r.status === 200) return true; } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
};
const vecs = async (s) => {
  const r = await fetch(`http://127.0.0.1:${s.port}/v1/embeddings`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: embed.MODEL.id, input: texts }) });
  const j = await r.json();
  return j.data.map((d) => d.embedding);
};
const cos = (a, b) => { let d = 0, na = 0, nb = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return d / Math.sqrt(na * nb); };

const a = start(oldBin, 18994), b = start(newBin, 18995);
try {
  const [ra, rb] = await Promise.all([ready(a), ready(b)]);
  if (!ra || !rb) { console.log('not ready', ra, rb, '\n--- old\n' + a.tail(), '\n--- new\n' + b.tail()); process.exitCode = 1; }
  else {
    const t0 = Date.now(); const va = await vecs(a); const t1 = Date.now(); const vb = await vecs(b); const t2 = Date.now();
    console.log(`dims ${va[0].length} / ${vb[0].length}; ${texts.length} texts in ${t1 - t0} ms (old), ${t2 - t1} ms (new)`);
    let worst = 1;
    va.forEach((x, i) => {
      const c = cos(x, vb[i]); worst = Math.min(worst, c);
      let m = 0; for (let k = 0; k < x.length; k++) m = Math.max(m, Math.abs(x[k] - vb[i][k]));
      console.log(`${String(i).padStart(2)} cos ${c.toFixed(7)}  max|diff| ${m.toExponential(2)}  ${JSON.stringify(texts[i].slice(0, 50))}`);
    });
    // Does the ranking of documents for each query stay the same?
    const q = [0, 1, 2, 3], d = [4, 5, 6, 7, 8, 9];
    const rank = (v) => q.map((qi) => d.slice().sort((x, y) => cos(v[qi], v[y]) - cos(v[qi], v[x])).join(','));
    console.log('rankings old', rank(va).join(' | '));
    console.log('rankings new', rank(vb).join(' | '));
    console.log('worst cosine', worst.toFixed(7));
  }
} finally {
  a.child.kill(); b.child.kill();
}
