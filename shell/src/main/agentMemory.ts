// The memory of the coding agent (docs/plans/VIBE_CONTEXT_PLAN.md): how full it is, "Compact now", and a word when dsh compacts it by
// itself. dsh does all of it already (dsh-token-meter, dsh-compaction-basic) and tells nobody: MEMORY_JS, a small plugin of ours, says
// what its meter reads and asks its compaction on a person's click. The summary is written by the farm's model, from the same conversation.

/** dsh keeps this many tokens free beyond the reply's room (buildPatch; the P5-L spike: its 65536 default never compacted a 32k window). */
export const COMPACT_HEADROOM = 4096;
/** How long "Compact now" may take: the farm's model reads the whole conversation again, then writes the summary. */
export const COMPACT_MS = 5 * 60_000;

/** PURE. The room dsh gives the model to write the summary, its thinking counted. Qwen4 took 1,450 to 4,490 tokens for one, and
 *  Glimmer's was cut at 4096 (2026-12-31): dsh then compacts nothing. Three quarters of a reply's room, so that a
 *  conversation that is over its trigger still leaves place for it; 8192 at most, about three minutes on the slowest farm we have. */
export const summaryRoom = (maxTokens: number): number => Math.min(8192, Math.max(4096, Math.floor(maxTokens * 3 / 4)));

/** What the page is told. `exact`: the farm counted it (the last step's own usage); otherwise dsh estimates, and so it is said. The three
 *  parts are always dsh's estimate, brought to the same total. `null`: no session holds this chat now. */
export interface AgentMemory { used: number; exact: boolean; window: number; compactAt: number | null; rules: number; talk: number; read: number }
export interface Compacted { before: number; after: number; summary: string; trimmed: boolean }

/** PURE. Where dsh compacts by itself (dsh-compaction-basic resolveCompactSpec, its 0.8 and 0.16), or null: never, on a window this small. */
export function compactsAt(window: number, maxTokens: number): number | null {
    const room = window - maxTokens;
    const at = Math.floor(Math.min(window * 0.8, room - COMPACT_HEADROOM));
    return at > 0 && Math.floor(room * 0.16) < at ? at : null;
}

const count = (v: unknown): number => (Number.isFinite(v) && Number(v) > 0 ? Math.round(Number(v)) : 0);

/** PURE. The plugin's figures → the page's: the three parts brought to the total. */
export function readMemory(m: any, window: number, compactAt: number | null): AgentMemory {
    const used = count(m.used);
    const parts = [count(m.rules), count(m.talk), count(m.read)];
    const sum = parts[0] + parts[1] + parts[2];
    const [rules, talk] = parts.map((p) => (sum ? Math.round((p * used) / sum) : 0));
    return { used, exact: m.exact === true, window, compactAt, rules, talk, read: Math.max(0, used - rules - talk) };
}

/** PURE. One compaction, as the plugin says it. The summary is the model's own words: text, capped. */
export function readCompacted(m: any): Compacted {
    return { before: count(m.before), after: count(m.after), summary: String(m.summary || '').slice(0, 40_000), trimmed: m.trimmed === true };
}

/** PURE. Why "Compact now" did nothing, for the person. dsh puts four different things under one code (`summary`): its cause says which. */
export function notCompacted(code: string, why: string): string {
    if (code === 'none') return 'There is nothing to compact yet.';
    if (code === 'again') return 'There is nothing to gain: the farm, the model or one of the agent’s switches was changed, so your next message starts it again, with a short reminder of this chat.';
    if (code === 'stopped' || code === 'cancelled') return 'Stopped: its memory is as it was.';
    if (code === 'busy') return 'The agent is working: compact its memory when its reply is done.';
    if (/not smaller/i.test(why)) return 'There is nothing more to gain: its memory is already short.';
    if (/seats? .*in use|RATE_LIMIT|\b429\b/i.test(why)) return 'Every seat of the farm is taken: try again in a moment. Its memory is as it was.';
    if (/token cap|MAX_TOKENS/i.test(why)) return 'The model wrote too long a summary, so its memory was left as it was. Try again, or start a new chat in this project.';
    if (/timeout|timed out/i.test(why)) return 'It took too long, so it was stopped: its memory is as it was.';
    return `The farm did not write the summary, so its memory was left as it was${why ? ` (${why.slice(0, 200)})` : ''}.`;
}

export const MEMORY_JS = `// LlmOnLan: how full the coding agent's memory is, and "Compact now" (a dsh plugin).
const say = (m) => { if (process.connected) process.send(m, () => { /* gone meanwhile */ }); };
const words = (blocks) => (Array.isArray(blocks) ? blocks : []).filter((b) => b && b.type === 'text').map((b) => b.text).join('\\n\\n').trim();
const chain = (e) => { const out = []; for (let x = e; x && out.length < 6; x = x.cause) out.push([x.code, x.message].filter(Boolean).join(' ')); return out.join(': '); };
const OWN = ['skill-catalog', 'runtime-context'];   // messages that dsh writes in the person's name: its list of skills, the folder and the date
const doing = new Map();   // session -> the compaction under way: what there was before it, its summary, and how many events of dsh's one word of ours answers for (\`of\`: studio.ts counts them on its stdout)
const byHand = new Map();  // the number of a "Compact now" -> what stops it
if (process.channel) process.channel.unref();   // the agent ends when LlmOnLan closes its input, not when this channel does
export const name = 'lol-memory';
export const inject = ['agents', 'tokenMeter', 'compaction'];
export function apply(ctx) {
  const look = (session) => {
    const m = ctx.tokenMeter.measure(session);
    const tools = (session.requestHeader() || {}).tools;
    let rules = tools && tools.length ? Math.ceil(JSON.stringify(tools).length / 4) : 0, talk = 0, read = 0;
    for (const n of m.nodes) {
      const e = session.eventAt(n.seq);
      if (e.type === 'system/message' || (e.type === 'user/message' && OWN.includes((e.data.source || (e.data.message || {}).source || {}).kind))) rules += n.tokens; else if (e.type === 'tool/result') read += n.tokens; else talk += n.tokens;
    }
    return { used: m.totalTokens, exact: m.baseline.kind === 'usage' && m.surfaceDeltaTokens === 0, rules, talk, read };
  };
  const tell = (session) => say({ lol: 'memory', session: String(session.id), ...look(session) });
  ctx.on('session/event', (session, event) => {
    const id = String(session.id);
    try {
      if (event.type === 'assistant/message') tell(session);
      else if (event.type === 'compaction/prune') {
        // Long results of tools are cut first, all at once; that may be enough, and then nothing is summed up.
        const was = doing.get(id);
        if (was) { was.of++; return; }
        const d = { before: look(session).used, open: false, summary: '', of: 1 };
        doing.set(id, d);
        queueMicrotask(() => { if (d.open) return; doing.delete(id); say({ lol: 'compacted', session: id, of: d.of, before: d.before, after: look(session).used, trimmed: true }); tell(session); });
      } else if (event.type === 'compaction/start') {
        const d = doing.get(id) || { before: look(session).used, summary: '', of: 0 };
        d.open = true; d.of++;
        doing.set(id, d);
        if (event.data.turn !== null) say({ lol: 'compacting', session: id });
      } else if (event.type === 'compaction/summary') {
        const d = doing.get(id);
        if (d) d.summary = words(event.data.summary);
      } else if (event.type === 'compaction/end') {
        const d = doing.get(id) || { before: 0, summary: '', of: 1 };
        if (event.data.turn === null) { d.after = look(session).used; return; }   // by hand: the answer below says it
        doing.delete(id);
        if (event.data.error) say({ lol: 'compacted', session: id, of: d.of, why: String(event.data.error).slice(0, 400) });
        else say({ lol: 'compacted', session: id, of: d.of, before: d.before, after: look(session).used, summary: d.summary });
        tell(session);
      }
    } catch (e) { doing.delete(id); process.stderr.write('lol-memory: ' + (e && e.message) + '\\n'); }
  });
  process.on('message', async (m) => {
    if (!m) return;
    if (m.lol === 'compact-stop') { const c = byHand.get(m.id); if (c) c.abort(); return; }
    if (m.lol !== 'compact') return;
    const stop = new AbortController();
    byHand.set(m.id, stop);
    let answer;
    try {
      const agent = ctx.agents.get(m.session);
      const done = agent ? await ctx.compaction.compactNow(agent, AbortSignal.any([stop.signal, AbortSignal.timeout(m.ms)])) : null;
      const d = doing.get(m.session);
      answer = done && d ? { ok: true, before: d.before, after: d.after, summary: d.summary } : { ok: false, code: 'none' };
      if (done) tell(agent.session);
    } catch (e) {
      answer = { ok: false, code: stop.signal.aborted ? 'stopped' : String((e && e.code) || 'failed'), why: chain(e) };
    }
    byHand.delete(m.id); doing.delete(m.session);
    say({ lol: 'compact-done', id: m.id, ...answer });
  });
}
`;
