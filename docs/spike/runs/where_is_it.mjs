// "Where is it?" on twenty pictures (docs/plans/COMPUTER_SENSES_PLAN.md step 1), through the client's own code: the preset, its
// system message, its answer shape and the ask ladder. Pictures: ten tables drawn with three.js, ten from this repository.
//   node docs/spike/runs/where_is_it.mjs <pictures folder> <answers.json> <farm, http://host:4000/v1>
import fs from 'node:fs';
import path from 'node:path';
import { createAsk } from '../../../shell/renderer/chat/app/ask.mjs';
import { createGovernor } from '../../../shell/renderer/chat/net/governor.mjs';
import { createBus } from '../../../shell/renderer/chat/core/events.mjs';
import { creativePresets } from '../../../shell/renderer/chat/graph/parts/creative.mjs';
import { instruction } from '../../../shell/renderer/chat/graph/parts/instruction.mjs';
import { valueOf } from '../../../shell/renderer/chat/graph/values.mjs';

const ASKS = {
  'o01-three-cups': ['the cups', 3], 'o02-breakfast': ['les oranges', 2], 'o03-crowd-of-cups': ['the cups', 9], 'o04-hidden-cup': ['the cups', 2],
  'o05-desk': ['the scissors', 1], 'o06-two-red-things': ['everything red', 3], 'o07-far': ['les tasses', 2], 'o08-close': ['the book', 1],
  'o09-dark': ['the bottle', 1], 'o10-no-cup': ['the cups', 0], 'r11-beach': ['the parasol', 1], 'r12-pier': ['the pier', 1], 'r13-desk': ['the mug', 1],
  'r14-rings': ['the cylinders', 5], 'r15-scene': ['the cone', 1], 'r16-shapes': ['the blue square', 1], 'r17-paper-people': ['the people', 4],
  'r18-paper-school': ['the clock', 1], 'r19-paper-robot': ['le robot', 1], 'r20-ten-objects': ['the teapot', 1],
};
const [dir, out, base] = process.argv.slice(2);
const caps = { present: true, id: 'f', baseUrl: base, proxyRoot: base.replace(/\/v1$/, ''), requiresKey: false, keyMissing: false, defaultModel: 'assistant', models: [{ id: 'assistant', underlying: 'assistant', default: true }], seats: null };
const app = { bus: createBus(), now: () => Date.now(), state: { threadId: null, visible: true, pageVisible: true, storeMode: 'idb' }, repo: { kvGet: async (k, d) => d, kvSet: async () => {} }, farm: { get: () => caps, headers: () => ({}), modelInfo: () => caps.models[0], cap: () => 'yes' } };
app.gov = createGovernor(app);
const { api } = createAsk(app);
const preset = creativePresets().find((p) => p.id === 'where-is-it');
const rows = [];
for (const [name, [words, expected]] of Object.entries(ASKS)) {
  const image = valueOf('image', { dataUrl: `data:image/jpeg;base64,${fs.readFileSync(path.join(dir, `${name}.jpg`)).toString('base64')}`, name });
  const t0 = Date.now();
  let row;
  try {
    const v = await instruction.run({ part: { id: 'w', type: 'ask', settings: { ...instruction.defaults(), ...preset.settings, instruction: words } }, inputs: { in: [image] }, labels: { in: [''] }, app, ask: api, seed: 7 });
    row = { name, words, expected, ms: Date.now() - t0, ...v.data };
  } catch (e) { row = { name, words, expected, ms: Date.now() - t0, error: e.message }; }
  rows.push(row);
  console.log(row.name, '|', words, '| expected', expected, '| found', row.count ?? row.error, '|', row.ms, 'ms');
}
fs.writeFileSync(out, JSON.stringify(rows, null, 1));
