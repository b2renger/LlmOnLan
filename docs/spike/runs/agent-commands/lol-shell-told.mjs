// PROTOTYPE (not product code). The tool "shell": it asks LlmOnLan (the person) by the channel between the two processes, and only
// after a yes runs the command through dsh's own sandboxed shell. No tool without the question: they are the same function.
const waiting = new Map(); let n = 0;
process.on('message', (m) => { if (m && m.lol === 'answer' && waiting.has(m.id)) { const f = waiting.get(m.id); waiting.delete(m.id); f(m); } });
process.on('disconnect', () => { for (const f of waiting.values()) f({ ok: false, text: 'LlmOnLan is gone: the command was not run.' }); waiting.clear(); });
if (process.channel) process.channel.unref();
const ask = (q, signal) => new Promise((ok) => {
  if (!process.connected) return ok({ ok: false, text: 'Nobody can be asked: the command was not run.' });
  const id = 'sh-' + (++n); waiting.set(id, ok);
  signal?.addEventListener('abort', () => { if (waiting.delete(id)) ok({ ok: false, text: 'Stopped.' }); }, { once: true });
  process.send({ lol: 'shell', id, ...q });
});
export const name = 'lol-shell';
export const inject = ['tools', 'shell', 'sandboxPolicy', 'shellEnv'];
export function apply(ctx) {
  if (process.env.BENCH_BREAK === 'apply') throw new Error('bench: broken on purpose');
  ctx.tools.register({
    name: 'shell',
    description: "Run one command in the project folder and read what it prints. The shell is Windows PowerShell 5.1: no && or ||, use ; between commands. A person reads and allows each command, so ask once for the whole job when you can. Use the other tools to read and write files.",
    parameters: { type: 'object', additionalProperties: false, required: ['command', 'why'], properties: { command: { type: 'string' }, why: { type: 'string' } } },
    output: { schema: { type: 'string' }, render: (_a, t) => [{ type: 'text', text: t }] },
    timeoutMs: Number(process.env.BENCH_TOOL_MS || 0) || undefined,
    async execute(args, exec) {
      const policy = ctx.sandboxPolicy.resolve({ session: exec.agent.session });
      const a = await ask({ command: args.command, why: args.why, dir: policy.workspaceRoot }, exec.signal);
      if (!a.ok) throw new Error(a.text);
      const t0 = Date.now();
      const p = await ctx.shell.execute(ctx.shell.resolve({ command: args.command, workdir: policy.workspaceRoot, timeoutMs: a.timeoutMs || 60000, signal: exec.signal, sandboxPolicy: policy, dshEnv: ctx.shellEnv.collect(exec) }));
      const r = await p.result();
      return `${r.stdout.text}${r.stderr.text ? `\n[stderr] ${r.stderr.text}` : ''}\n[exit ${r.exitCode}${r.timedOut ? ', timed out' : ''}${r.sandbox ? `, sandbox ${r.sandbox.mode} ${r.sandbox.enforcement || ''}${r.sandbox.denied ? ' DENIED' : ''}${r.sandbox.runnerFailed ? ' RUNNER FAILED' : ''}` : ', no sandbox'}, ${Date.now() - t0} ms]`;
    },
  });
}
