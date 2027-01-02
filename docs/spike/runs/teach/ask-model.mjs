// TEACH_A_MODEL_PLAN step 3, the measure: the same things shown to the farm's model, as examples in the question. Plain Node, two requests at once.
//   node docs/spike/runs/teach/ask-model.mjs <http://farm/v1> <key> <model> <folder of things.mjs> <pictures a name: 1, 3, 5> [how many new pictures, 75]
// The model is given each name's first pictures, then one new picture, and answers a name and whether it is sure, or "I don't know". Writes model-<n>.json.
import fs from 'node:fs';
const [base, key, model, dir, count, most = '75'] = process.argv.slice(2), n = Number(count), list = JSON.parse(fs.readFileSync(`${dir}/things.json`, 'utf8'));
const picture = (f) => ({ type: 'image_url', image_url: { url: `data:image/jpeg;base64,${fs.readFileSync(`${dir}/${f}`).toString('base64')}` } });
const names = [...new Set(list.filter((t) => t.taught).map((t) => t.name))], examples = names.flatMap((k, i) => [{ type: 'text', text: `Object ${i + 1}:` }, ...list.filter((t) => t.kind === 'teach' && t.name === k).slice(0, n).map((t) => picture(t.file))]);
// Every thing as often as another, known and never taught, the two places in turn.
const fresh = list.filter((t) => t.kind !== 'teach'), by = [...new Set(fresh.map((t) => t.name))].map((k) => fresh.filter((t) => t.name === k).sort((a, b) => a.file.slice(-6).localeCompare(b.file.slice(-6)) || a.kind.localeCompare(b.kind))), todo = [];
for (let i = 0; todo.length < Number(most); i++) for (const l of by) if (l[i] && todo.length < Number(most)) todo.push(l[i]);
const schema = { type: 'object', properties: { object: { type: 'integer', minimum: 0, maximum: names.length }, sure: { type: 'boolean' } }, required: ['object', 'sure'], additionalProperties: false };
const out = []; let at = 0;
async function lane() {
  while (at < todo.length) {
    const t = todo[at++], t0 = Date.now();
    const body = { model, temperature: 0, max_tokens: 200, chat_template_kwargs: { enable_thinking: false }, response_format: { type: 'json_schema', json_schema: { name: 'answer', schema } },
      messages: [{ role: 'user', content: [{ type: 'text', text: `Here are ${names.length} objects, numbered 1 to ${names.length}. Some look alike: look at every detail.` }, ...examples, { type: 'text', text: 'Now a new picture, perhaps in another place and another light. Is one of these objects in it?' }, picture(t.file), { type: 'text', text: 'Answer with its number, or 0 if none of them is in the picture. "sure" is true only when you would bet on it.' }] }] };
    const r = await fetch(`${base}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify(body) }), j = await r.json().catch(() => ({}));
    if (!r.ok) { console.log(`HTTP ${r.status} ${JSON.stringify(j).slice(0, 300)}`); at = todo.length; return; }
    let a = null; try { a = JSON.parse(j.choices[0].message.content); } catch { a = null; }
    out.push({ file: t.file, name: t.taught ? t.name : null, kind: t.kind, said: a && a.object ? names[a.object - 1] : null, sure: !!(a && a.sure), broken: !a, ms: Date.now() - t0, tokens: j.usage && j.usage.prompt_tokens });
  }
}
await Promise.all([lane(), lane()]);
fs.writeFileSync(`${dir}/model-${n}.json`, JSON.stringify(out));
const known = out.filter((x) => x.name), never = out.filter((x) => !x.name), sure = out.filter((x) => x.said && x.sure), p = (a, b) => `${a} of ${b}`, ms = out.map((x) => x.ms).sort((a, b) => a - b);
console.log(`${n} a name: right ${p(known.filter((x) => x.said === x.name).length, known.length)}; says it is sure of a name ${p(known.filter((x) => x.said && x.sure).length, known.length)}; of the sure, wrong ${p(sure.filter((x) => x.said !== x.name).length, sure.length)}; a thing never taught: "none" ${p(never.filter((x) => !x.said).length, never.length)}, sure of a name ${p(never.filter((x) => x.said && x.sure).length, never.length)}; not an answer ${out.filter((x) => x.broken).length}; ${ms[ms.length >> 1]} ms (half of them), ${out[0] && out[0].tokens} tokens in`);
