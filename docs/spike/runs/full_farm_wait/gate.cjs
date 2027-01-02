// A full farm on loopback: the farm's own seat gate (the seats.js given), in front of a stand-in model. No farm, no card.
//   node gate.cjs <seats.js> <port> <state> <log> [name]
// state: 900 (one idle seat, 15 minutes to go) | generating (its holder writes for ever) | free:<s> (the seat frees after <s> seconds)
//        | open (a free seat) | down (the model is starting, Retry-After 120) | up:<s> (starting for <s> seconds, then open)
const http = require('http'), fs = require('fs'), path = require('path');
const [,, file, port, state, log, name = state] = process.argv; const S = require(path.resolve(file)); const t0 = Date.now(); const WINDOW = 900;
const put = (o) => fs.appendFileSync(log, JSON.stringify({ t: +((Date.now() - t0) / 1000).toFixed(1), gate: name, ...o }) + '\n');
const up = http.createServer((q, r) => { let b = ''; q.on('data', (c) => { b += c; }); q.on('end', () => {
  put({ answered: q.url }); let m = {}; try { m = JSON.parse(b); } catch { /* the list */ }
  if (q.method === 'GET') { r.writeHead(200, { 'content-type': 'application/json' }); return r.end('{"object":"list","data":[{"id":"assistant","object":"model"}]}'); }
  if (/\/messages/.test(q.url)) {        // Anthropic's words, for Claude Code
    const text = `hello from ${name}`; if (!m.stream) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'assistant', content: [{ type: 'text', text }], stop_reason: 'end_turn', usage: { input_tokens: 1, output_tokens: 1 } })); }
    r.writeHead(200, { 'content-type': 'text/event-stream' }); const e = (type, o) => r.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...o })}\n\n`);
    e('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'assistant', content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 1 } } }); e('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
    e('content_block_delta', { index: 0, delta: { type: 'text_delta', text } }); e('content_block_stop', { index: 0 }); e('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 1 } }); e('message_stop', {}); return r.end();
  }
  if (!m.stream) { r.writeHead(200, { 'content-type': 'application/json' }); return r.end(JSON.stringify({ id: 'c', object: 'chat.completion', created: 1, model: 'assistant', choices: [{ index: 0, message: { role: 'assistant', content: `hello from ${name}` }, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } })); }
  r.writeHead(200, { 'content-type': 'text/event-stream' }); const c = (delta, f = null) => r.write(`data: ${JSON.stringify({ id: 'c', object: 'chat.completion.chunk', created: 1, model: 'assistant', choices: [{ index: 0, delta, finish_reason: f }] })}\n\n`);
  c({ role: 'assistant', content: `hello from ${name}` }); c({}, 'stop'); r.end('data: [DONE]\n\n');
}); });
up.listen(0, '127.0.0.1', async () => {
  let back = 0; const seats = S.createSeats({ capacity: () => 1, idleReleaseSec: () => WINDOW, now: () => Date.now() - back }); const free = /^free:(\d+)/.exec(state);
  if (state === '900' || state === 'generating' || free) { back = free ? (WINDOW - +free[1]) * 1000 : 0; seats.admit('10.9.9.9'); if (state !== 'generating') seats.release('10.9.9.9'); back = 0; }
  const start = /^up:(\d+)/.exec(state); const down = () => ((state === 'down' || (start && Date.now() - t0 < +start[1] * 1000)) ? { message: 'This farm\'s model is starting: about 2 minutes. Try again then.', code: 'lol_engine_starting', retryAfter: 120 } : null);
  const g = await S.startSeatGate({ host: '127.0.0.1', port: +port, upstreamPort: up.address().port, seats, idleReleaseSec: () => WINDOW, unavailable: down });
  g.on('request', (q, r) => { const at = Date.now(); r.on('finish', () => put({ asked: `${q.method} ${q.url}`, status: r.statusCode, ms: Date.now() - at, agent: q.headers['user-agent'] })); });
  console.log('gate', port, state);
});
