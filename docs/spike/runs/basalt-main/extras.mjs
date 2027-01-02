// A picture (left half red, right half blue, made here), a tool call and its follow-up, alone and 16 at once.
import zlib from 'node:zlib';
const [URL_, MODEL] = [process.argv[2], process.argv[3]];
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const h = Buffer.alloc(4); h.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([h, td, c]); };
const W = 448, H = 448; const raw = Buffer.alloc((W * 3 + 1) * H);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * (W * 3 + 1) + 1 + x * 3; if (x < W / 2) raw[o] = 220; else raw[o + 2] = 220; }
const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2;
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]).toString('base64');
const post = async (b) => { const r = await fetch(URL_, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: MODEL, temperature: 0, max_tokens: 500, chat_template_kwargs: { enable_thinking: false }, ...b }), signal: AbortSignal.timeout(120000) }); return { status: r.status, j: await r.json() }; };
const pic = () => post({ messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: `data:image/png;base64,${png}` } }, { type: 'text', text: 'Which colour is on the left and which on the right? Answer: left=…, right=…' }] }] });
const tools = [{ type: 'function', function: { name: 'room_temperature', description: 'Read a room\'s temperature in °C', parameters: { type: 'object', properties: { room: { type: 'string' } }, required: ['room'] } } }];
const tool = async () => { const m = [{ role: 'user', content: 'How warm is the workshop? Use the tool.' }]; const a = await post({ messages: m, tools }); const c = a.j.choices?.[0]?.message; const t = c?.tool_calls?.[0]; if (!t) return 'no tool call: ' + JSON.stringify(a.j).slice(0, 200);
  const b = await post({ tools, messages: [...m, c, { role: 'tool', tool_call_id: t.id, content: '23.4' }] }); return `${t.function.name}(${t.function.arguments}) then "${b.j.choices?.[0]?.message?.content}"`; };
// Basalt answers in sentences first, then left=red, right=blue: the answer's own line counts (until 2027-01-01 this check read 0 of 16 on every release).
const right = (s) => /left\W*(?:=|is|:)?\W*red/i.test(s) && /right\W*(?:=|is|:)?\W*blue/i.test(s);
const t0 = Date.now(); const one = await pic(); console.log('picture alone:', one.status, one.j.choices?.[0]?.message?.content || JSON.stringify(one.j).slice(0, 300), `${((Date.now() - t0) / 1000).toFixed(1)} s`);
const many = await Promise.all(Array.from({ length: 16 }, pic)); console.log('16 pictures at once right:', many.filter((x) => right(x.j.choices?.[0]?.message?.content || '')).length);
console.log('tool alone:', await tool()); const tm = await Promise.all(Array.from({ length: 16 }, tool)); console.log('16 tools at once right:', tm.filter((x) => /workshop/i.test(x) && /23[.,]4/.test(x)).length, tm.find((x) => !/23[.,]4/.test(x)) || '');
