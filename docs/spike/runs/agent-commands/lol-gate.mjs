// PROTOTYPE (not product code). The other way: dsh's own tool-pwsh / tool-bash stays, and this listener asks before it runs.
const waiting = new Map(); let n = 0;
process.on('message', (m) => { if (m && m.lol === 'answer' && waiting.has(m.id)) { const f = waiting.get(m.id); waiting.delete(m.id); f(m); } });
if (process.channel) process.channel.unref();
const ask = (q, signal) => new Promise((ok) => { const id = 'g-' + (++n); waiting.set(id, ok);
  signal?.addEventListener('abort', () => { if (waiting.delete(id)) ok({ ok: false, text: 'Stopped.' }); }, { once: true });
  process.send({ lol: 'shell', id, ...q }); });
export const name = 'lol-gate';
export function apply(ctx) {
  if (process.env.BENCH_BREAK === 'apply') throw new Error('bench: broken on purpose');
  ctx.on('tools/pre-execute', async (exec, next) => {
    if (exec.name !== 'pwsh' && exec.name !== 'bash') return next();
    if (process.env.BENCH_BREAK === 'listener') throw new Error('bench: the listener broke');
    const a = await ask({ command: exec.arguments.command, args: exec.arguments, via: 'tools/pre-execute' }, exec.signal);
    return a.ok ? next() : { kind: 'deny', reason: a.text };
  });
  // dsh's own question (a request for wider rights): what does it carry?
  ctx.on('approval/request', async (req) => {
    const seen = { toolName: req.toolName, callId: req.callId, reason: req.reason, displayReason: req.displayReason, keys: Object.keys(req) };
    const a = await ask({ command: '(approval/request)', approval: seen, via: 'approval/request' }, req.signal);
    return a.ok ? 'allowed-once' : 'rejected';
  });
}
