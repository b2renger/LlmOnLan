// An eye that does not know which is which: the farm's model sees the four stills of a model drawn in two ways (draws.cjs), in both orders, and says which presents it better.
//   node docs/spike/runs/turntable/judge.cjs <farm /v1 URL> <model id> <pairs> <way> [times] [name,…]     (the farm's key, when it has one: LOL_FARM_KEY)
const fs = require('fs'); const path = require('path'); const [base, model, pairs, way, times = '4', names = 'chair.blend,vase.glb,bare.obj,lamp.glb'] = process.argv.slice(2);
const ASK = 'Two short films show the same object, to present it to people who do not know it: pictures 1 to 4 come from film A, pictures 5 to 8 from film B, a quarter of a turn apart. Which film presents the object better: light, ground, how the object stands in the picture, how well it is seen? Answer with one line of JSON: {"better": "A" or "B" or "same", "why": "at most fifteen words"}';
(async () => {
    const score = { turntable: 0, before: 0, same: 0 };
    for (const name of names.split(',')) for (let i = 0; i < Number(times); i += 1) {
        const order = i % 2 ? ['turntable', 'before'] : ['before', 'turntable']; const content = [{ type: 'text', text: ASK }, ...order.flatMap((w) => [0, 1, 2, 3].map((k) => ({ type: 'image_url', image_url: { url: `data:image/png;base64,${fs.readFileSync(path.join(pairs, `${name}-${w}-${way}`, `f${k}.png`)).toString('base64')}` } })))];
        const r = await fetch(`${base}/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.LOL_FARM_KEY || 'none'}` }, body: JSON.stringify({ model, messages: [{ role: 'user', content }], max_tokens: 6000, temperature: 0.7 }) });
        const text = (await r.json()).choices?.[0]?.message?.content || ''; let v = {}; try { v = JSON.parse(/\{[^{}]*\}/.exec(text)[0]); } catch { /* said below */ } const won = v.better === 'A' ? order[0] : v.better === 'B' ? order[1] : v.better === 'same' ? 'same' : '?'; score[won] = (score[won] || 0) + 1; console.log(`${name} | ${order.join(' then ')} | ${won} | ${v.why || text.slice(0, 200)}`);
    }
    console.log(JSON.stringify(score));
})();
