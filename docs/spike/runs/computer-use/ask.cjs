// Asks the farm's model where to click, and keeps every raw answer. One request at a time.
//   node ask.cjs <arm> [limit]      arms: free, grid, pixels (words, JSON asked) | tool, tool1366 (a click tool on a 0-1000 grid) | toolpx, toolpx1366 (the same tool in pixels, as most programs want) | chat (tool, the farm's own settings, as Open WebUI sends) | chat-said (chat, and the tool says the positions are already on the grid) | warm (chat, thinking off) | think0 (chat, temperature 0) | tree, tree-picture (a numbered list of the elements) | chat-tree, chat-tree-picture (the same, the farm's own settings)
const fs = require('fs'); const path = require('path'); const { TARGETS } = require('./pages.js');
const URL_ = `${process.env.FARM}/v1/chat/completions`; const truth = JSON.parse(fs.readFileSync('truth.json')); const trees = JSON.parse(fs.readFileSync('trees.json'));
const [arm, limit] = [process.argv[2], +(process.argv[3] || 1e9)]; const OUT = 'answers'; fs.mkdirSync(OUT, { recursive: true });
const CLICK = [{ type: 'function', function: { name: 'click', description: 'Click one point of the window. x and y are on a grid from 0 to 1000 over the picture: 0,0 is its top left corner, 1000,1000 its bottom right corner.', parameters: { type: 'object', properties: { x: { type: 'integer' }, y: { type: 'integer' } }, required: ['x', 'y'] } } }];
const PX = (w, h) => [{ type: 'function', function: { name: 'click', description: `Click one point of the window. x and y are pixels of the picture, which is ${w} wide and ${h} high: 0,0 is its top left corner.`, parameters: CLICK[0].function.parameters } }];
const PICK = [{ type: 'function', function: { name: 'click', description: 'Click one element of the window, by its number in the list.', parameters: { type: 'object', properties: { element: { type: 'integer' } }, required: ['element'] } } }];
const jobs = []; const sizes = arm.endsWith('1366') ? [1366] : [1280, 1920];
Object.entries(TARGETS).forEach(([t, [page, kind, words]], i) => { for (const size of sizes) for (const theme of arm === 'tool' || arm === 'tool1366' ? ['light', 'dark'] : /tree/.test(arm) ? ['light'] : [(i + (size === 1920 ? 1 : 0)) % 2 ? 'dark' : 'light']) if (!(/tree/.test(arm) && size === 1920)) jobs.push({ t, page, kind, words, size, theme }); });
// Same picture one after another: the engine reads it once.
jobs.sort((a, b) => (`${a.page}${a.theme}${a.size}` < `${b.page}${b.theme}${b.size}` ? -1 : 1)); jobs.length = Math.min(jobs.length, limit);
function body(j) {
    const pic = { type: 'image_url', image_url: { url: `data:image/png;base64,${fs.readFileSync(path.join('shots', `${j.page}-${j.theme}-${j.size}.png`)).toString('base64')}` } };
    const [w, h] = j.size === 1280 ? [1280, 800] : j.size === 1920 ? [1920, 1080] : [1366, 768];
    const base = { model: 'assistant', stream: false, max_tokens: 200, temperature: 0, chat_template_kwargs: { enable_thinking: false } };
    const say = (...content) => [{ role: 'user', content }]; const text = (t) => ({ type: 'text', text: t });
    if (arm === 'chat') return { model: 'assistant', stream: false, max_tokens: 8000, tools: CLICK, tool_choice: 'auto', messages: say(pic, text(`This is a picture of a window. Click ${j.words}.`)) };
    if (arm === 'chat-said') { const t = structuredClone(CLICK); t[0].function.description += ' The positions you see in a picture are already on this grid: give them as they come. They are not pixels: never convert them, never guess the size of the picture.'; return { model: 'assistant', stream: false, max_tokens: 8000, tools: t, tool_choice: 'auto', messages: say(pic, text(`This is a picture of a window. Click ${j.words}.`)) }; }
    if (arm === 'think0') return { ...base, max_tokens: 8000, chat_template_kwargs: undefined, tools: CLICK, tool_choice: 'auto', messages: say(pic, text(`This is a picture of a window. Click ${j.words}.`)) };
    if (arm === 'warm') { const { temperature, ...b } = base; return { ...b, tools: CLICK, tool_choice: 'auto', messages: say(pic, text(`This is a picture of a window. Click ${j.words}.`)) }; }
    if (arm === 'free') return { ...base, messages: say(pic, text(`This is a picture of a window. Where should I click to use ${j.words}? Answer with JSON only: {"x": , "y": }`)) };
    if (arm === 'grid') return { ...base, messages: say(pic, text(`This is a picture of a window. Where should I click to use ${j.words}? Give the point on a grid from 0 to 1000 over the picture (0,0 is the top left corner, 1000,1000 the bottom right). Answer with JSON only: {"x": , "y": }`)) };
    if (arm === 'pixels') return { ...base, messages: say(pic, text(`This is a picture of a window, ${w} pixels wide and ${h} pixels high. Where should I click to use ${j.words}? Give the point in pixels of the picture (0,0 is the top left corner). Answer with JSON only: {"x": , "y": }`)) };
    if (/tree/.test(arm)) {
        const rows = trees[`${j.page}-1280`].map((r, i) => `[${i + 1}] ${r.role}${r.name ? ` "${r.name}"` : ''}`).join('\n');
        return { ...base, ...(arm.startsWith('chat') ? { max_tokens: 8000, temperature: undefined, chat_template_kwargs: undefined } : {}), tools: PICK, tool_choice: 'auto', messages: say(...(/picture/.test(arm) ? [pic] : []), text(`These are the elements of a window, in order:\n${rows}\n\nClick ${j.words}. If you cannot tell which element it is, say so instead of clicking.`)) };
    }
    return { ...base, tools: arm.startsWith('toolpx') ? PX(w, h) : CLICK, tool_choice: 'auto', messages: say(pic, text(`This is a picture of a window. Click ${j.words}.`)) };
}
(async () => {
    const out = []; let i = 0;
    const one = async () => { while (i < jobs.length) { const j = jobs[i++]; const t0 = Date.now(); let r, k = 0;
        for (;;) { try { const a = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer lol' }, body: JSON.stringify(body(j)), signal: AbortSignal.timeout(180000) }); r = await a.json(); if (a.ok || ++k > 3) break; } catch (e) { r = { error: String(e) }; if (++k > 3) break; } await new Promise((z) => setTimeout(z, 3000)); }
        const m = r.choices?.[0]; out.push({ ...j, s: (Date.now() - t0) / 1000, finish: m?.finish_reason, said: m?.message?.content || '', thought: m?.message?.reasoning_content || m?.message?.reasoning || '', call: m?.message?.tool_calls?.map((c) => [c.function.name, c.function.arguments]) || null, usage: r.usage, error: r.error }); } };
    const t0 = Date.now(); await one(); fs.writeFileSync(path.join(OUT, `${arm}.json`), JSON.stringify(out, null, 1));
    console.log(arm, out.length, 'answers', out.filter((o) => o.error).length, 'errors', ((Date.now() - t0) / 1000).toFixed(0), 's', JSON.stringify(out[0]).slice(0, 420));
})();
