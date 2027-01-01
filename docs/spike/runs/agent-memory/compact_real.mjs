// The agent's memory from end to end: studio.ts (built), the real dsh and a farm's model. An empty chat, two "Compact now", a question on what
// was said before, a change, then the page read again and again until the agent makes room by itself.
// node compact_real.mjs <farm /v1> <window> <max tokens> <an empty folder> [<dsh runtime>]
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const { createStudio } = createRequire(import.meta.url)('../../../../shell/build/main/studio.js');
const DSH = process.argv[6] || path.resolve('shell/dsh/build/dsh-runtime');
const [endpoint, win, maxTokens] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4])];
const root = path.resolve(process.argv[5]);
fs.mkdirSync(`${root}/projects/lighthouses-a1b2c3d4`, { recursive: true });
fs.writeFileSync(`${root}/projects/lighthouses-a1b2c3d4/project.json`, JSON.stringify({ name: 'demo' }));
const t0 = Date.now(); const at = () => `${((Date.now() - t0) / 1000).toFixed(1)}s`;
let wake = () => {}; let text = ''; let compacted = false;
const log = (...a) => console.log(at(), ...a);
const studio = createStudio({
  dataDir: () => root, projectsRoot: () => `${root}/projects`,
  farm: () => ({ endpoint, key: process.env.LOL_FARM_KEY || 'lol', ctxPerSlot: win }),
  runtime: () => ({ node: `${DSH}/node/node.exe`, bin: `${DSH}/node_modules/@deepseek-ai/dsh/lib/bin.js` }),
  emit: (m) => {
    if (m.memory) log('MEMORY', JSON.stringify(m.memory.now));
    else if (m.rec) { const r = m.rec; if (r.kind === 'step') { text += r.text; log('step', 'out', r.outTokens, r.stopReason, JSON.stringify(r.text.slice(0, 160))); } else if (r.kind === 'call' || r.kind === 'end') log(JSON.stringify(r).slice(0, 200)); else if (r.kind !== 'result') { if (r.kind === 'compacted' && !r.why) compacted = true; log('REC', JSON.stringify(r)); } }
    else if (m.done) { log('done', JSON.stringify(m.done)); wake(); }
  },
});
const say = async (words, more) => { text = ''; compacted = false; log('>>>', words); const w = new Promise((r) => { wake = r; }); const r = await studio.prompt({ projectId: 'lighthouses-a1b2c3d4', threadId: 'th1', model: 'assistant', text: words, maxTokens }); log('prompt', JSON.stringify(r)); if (r.ok) await w; return more ? { text, compacted } : text; };
const condense = async () => { log('>>> CONDENSE'); const r = await studio.compact('th1'); log('COMPACTED', JSON.stringify(r)); return r; };
const TWO = 'what are our two colours, and who drew the logo?';
const job = async ({ say, condense, log }) => {
  log('empty', JSON.stringify(await condense()));
  await say('A small web page about lighthouses. We decide this now: the main colour is teal #0F766E, the second is sand #E7D8B1, and the person who drew the logo is called Maëlle. Write index.html with a title, three sections of two paragraphs, and the styles inside.');
  await say('Read the whole page again, then add a section on how a Fresnel lens works, with a small SVG drawing.');
  await condense();
  await condense();
  log('ANSWER 1', await say(`Without opening any file: ${TWO}`));
  await say('The second colour changes: it is now apricot #F2B880, in place of sand. Correct the page.');
  let auto = false;
  for (const words of ['Read the whole page again, then add a section on three famous lighthouses, two paragraphs each.', 'Read the whole page again, then add a section on the life of a lighthouse keeper, four paragraphs.', 'Read the whole page again, then add a section on lighthouses today, four paragraphs.', 'Read the whole page again and list its sections.', 'Read it once more and correct the spelling.']) { if (auto) break; auto = (await say(words, true)).compacted; }
  log('ANSWER 2', await say(`Without opening any file: now, ${TWO}`));
};
try { await job({ say, condense, log }); } finally { await studio.dispose(); log('end'); }
