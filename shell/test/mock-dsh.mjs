#!/usr/bin/env node
// A stand-in for DeepSeek Harness's SDK runtime (`dsh --profile sdk`), for the IDE's unit tests and the harness: the
// same wire (JSON-RPC 2.0, one message per line on stdio) and the same event shapes as the recorded sessions in
// test/chat/fixtures/dsh/, with a scripted "model" that reads the prompt:
//   "write <file>: <text>"             → a `write` tool call that really creates the file (in cwd); "also write <file>: <text>", further on: one more
//   "replace <old> with <new> in <file>" → an `edit` tool call that really edits it, with meta.diffs
//   "read <file>"                      → a `read` call (a missing file is an isError result)
//   "slow"                             → the turn waits 60 s before it answers (for Stop)
//   "linger"                           → the turn goes on 2 s after its files are written (what a view shows meanwhile)
//   "crash"                            → the process dies mid-turn (for the runtime-died path)
//   "farm-full"                        → the turn ends on the seat gate's 429, as dsh reports it (RATE_LIMIT, not retried)
//   "think-only"                       → one step that only thinks, then `stop`: no text, no tool call
//   "too-long <file>"                  → the reply is cut at its token limit (dsh drops the call: nothing written); told so
//                                        (studio.ts CUT_PROMPT), it writes the file; "too-long always" is cut every time
// With the "keep going" sentence (studio.ts GOAL_PROMPT) it acts out dsh's goal loop, with the real event shapes
// (goal/change; each round a user/message whose source is {kind:"goal", round}):
//   "rounds N"                         → create_goal, then N rounds, each writing round-<n>.txt; the last completes it
//   "goal-maxtokens"                   → create_goal, then the turn ends on max-tokens (dsh disarms the goal)
//   "goal-stall"                       → create_goal, a normal end, and no round ever comes (a disarmed goal)
//   "run file <f> [with <args>]", "run the tests", "run code: <a line>" → the tool `run` of LlmOnLan's plugin (DSH_HOME/lol-run.mjs,
//                                        loaded as dsh does when the profile patch names it), its real answer the result
//   "files <action> <path> [to <path>]" → the tool `files` of LlmOnLan's plugin (DSH_HOME/lol-files.mjs), the same way; several
//                                        in one prompt, one step each; "files list" is the whole project
//   "command: <a line>"               → the tool `command` of LlmOnLan's plugin (DSH_HOME/lol-command.mjs), the same way (\n in the line is a new line);
//                                        "two commands: <a> ;; <b>" asks for both at once, "dropped command: <a>" is given up by dsh after 0.4 s
//   "steps N"                          → N steps that read nothing much, 0.4 s each (for "Tell it")
// Like dsh, it loads LlmOnLan's plugin (DSH_HOME/lol-tell.mjs) and asks it before each step: a sentence said meanwhile is a
// user/message, and what it asks (write, replace) is done there. A plugin of its own cannot be asked after the last step.
// Its final answer quotes the whole prompt it received, so a test can see a recap arrive.
// Like dsh, it runs LlmOnLan's fence before each file tool (DSH_HOME/lol-fence.mjs, written by studio.ts at every start:
// the call as JSON on stdin, exit 2 = refused, its stderr the tool's error), so "Plan first" and the project fence act
// here as they do on the real runtime. "Carry out the plan above." (a plan's Go ahead) acts out the session's last
// request, as a model would from the plan it wrote.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

let seq = 0;
let buf = '';
const sessions = new Set();
/** Each session's last request (what "Carry out the plan above." acts out). */
const asked = new Map();
const send = (m) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
const event = (sessionId, type, data) => send({ method: 'session.event', params: { sessionId, event: { type, seq: seq++, time: Date.now(), data } } });
const status = (sessionId, s) => send({ method: 'session.status', params: { sessionId, status: s } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let callN = 0;

/** LlmOnLan's plugin, loaded as dsh does (a ctx with `on`), asked as `agent/pre-step` is → what was said meanwhile. */
let preStep = null;
async function heard(sessionId, step) {
  const file = process.env.DSH_HOME ? path.join(process.env.DSH_HOME, 'lol-tell.mjs') : '';
  if (!preStep && file && fs.existsSync(file)) (await import(pathToFileURL(file).href)).apply({ on: (name, fn) => { if (name === 'agent/pre-step') preStep = fn; } });
  if (!preStep) return;
  const { messages } = await preStep({ agent: { session: { id: sessionId } }, messages: [], turn: 1, step }, async () => ({ kind: 'enter', messages: [] }));
  for (const m of messages) event(sessionId, 'user/message', m);
  for (const m of messages) { said.push(m.content[0].text); await act(sessionId, step, m.content[0].text); }
}
/** LlmOnLan's own tools (`run`, `files`), each registered by its plugin when the patch loads it: as on the real dsh, there is
 *  otherwise no such tool. */
const ourTools = new Map();
async function ourTool(name, args, signal = new AbortController().signal) {
  if (!ourTools.has(name)) {
    const home = process.env.DSH_HOME || '';
    const patch = home ? fs.readFileSync(path.join(home, 'profiles', 'sdk', 'cordis.patch.yml'), 'utf8') : '';
    ourTools.set(name, null);
    if (patch.includes(`id: lol-${name}\n`)) (await import(pathToFileURL(path.join(home, `lol-${name}.mjs`)).href)).apply({ tools: { register: (def) => { ourTools.set(name, def); } } });
  }
  const def = ourTools.get(name);
  if (!def) throw new Error(`Unknown tool: ${name}`);
  return { text: def.output.render(args, await def.execute(args, { signal }))[0].text };
}

/** What was said during this turn, for the final answer; and what each of our tools answered. */
let said = []; let ran = [];

async function tool(sessionId, step, name, args, run) {
  await heard(sessionId, step);
  const callId = `call-${++callN}`;
  event(sessionId, 'assistant/message', {
    turn: 1, step, usage: { inputTokens: 100, outputTokens: 20, totalTokens: 120 },
    message: { role: 'assistant', content: [{ type: 'reasoning', text: `I will ${name} ${args.file_path}.` }, { type: 'tool-call', id: callId, name, arguments: JSON.stringify(args) }], source: { kind: 'model', replayState: { response: { stopReason: 'toolUse' } } } },
  });
  event(sessionId, 'tool/call', { turn: 1, step, callId, name, arguments: JSON.stringify(args) });
  let out;
  const refused = fenced(name, args);
  if (refused) out = { isError: true, text: refused };
  else try { out = await run(); } catch (e) { out = { isError: true, text: `Error: ${e.message}` }; }
  if (name === 'run' || name === 'files' || name === 'command') ran.push(out.text);
  event(sessionId, 'tool/result', {
    turn: 1, step,
    message: { role: 'tool', source: { kind: 'tool', callId }, toolCallId: callId, content: [{ type: 'text', text: out.text }], isError: !!out.isError },
    ...(out.meta ? { meta: out.meta } : {}),
  });
}

/** LlmOnLan's fence on a file tool, as dsh runs a PreToolUse hook → its refusal, or null to go on. */
function fenced(name, args) {
  if (!['read', 'glob', 'grep', 'read_image', 'write', 'edit', 'create_goal'].includes(name)) return null;   // fenceHooks' matcher
  const fence = process.env.DSH_HOME ? path.join(process.env.DSH_HOME, 'lol-fence.mjs') : '';
  if (!fence || !fs.existsSync(fence)) return null;
  const r = spawnSync(process.execPath, [fence], {
    input: JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: name, tool_input: args, cwd: process.cwd() }),
    encoding: 'utf8', env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
  });
  return r.status === 2 ? String(r.stderr || 'refused') : null;
}

/** dsh's goal loop, as the recorded sessions show it: the model creates the goal; after each idle dsh starts a round. */
async function goalTurn(sessionId, text) {
  const goal = { id: 'goal-mock', revision: 1, objective: text.split('\n\n').pop().slice(0, 200), phase: 'active', maxGoalRounds: 10 };
  const change = (operation, rounds) => event(sessionId, 'goal/change', { kind: 'goal/change', version: 1, operation, goal: { ...goal }, roundsStarted: rounds });
  const say = (turnN, words) => event(sessionId, 'assistant/message', {
    turn: turnN, step: 9, usage: { inputTokens: 100, outputTokens: 10, totalTokens: 110 },
    message: { role: 'assistant', content: [{ type: 'text', text: words }], source: { kind: 'model', replayState: { response: { stopReason: 'stop' } } } },
  });
  status(sessionId, 'running');
  event(sessionId, 'turn/start', { turn: 1 });
  await tool(sessionId, 1, 'create_goal', { objective: goal.objective }, () => { change('create', 0); return { text: JSON.stringify({ goal }) }; });
  if (/goal-maxtokens/.test(text)) {
    event(sessionId, 'turn/end', { turn: 1, reason: { kind: 'max-tokens' } });
    status(sessionId, 'idle');
    return;
  }
  say(1, 'Goal set: working on it round by round.');
  event(sessionId, 'turn/end', { turn: 1, reason: { kind: 'completed' } });
  status(sessionId, 'idle');
  if (/goal-stall/.test(text)) return;
  const n = Number((/rounds (\d+)/.exec(text) || [])[1] || 2);
  for (let r = 1; r <= n; r++) {
    await sleep(200);   // a real round takes seconds; this is still far quicker
    status(sessionId, 'running');
    event(sessionId, 'user/message', { content: [{ type: 'text', text: `<goal_round>\nRound: ${r}/${goal.maxGoalRounds}` }], source: { kind: 'goal', goalId: goal.id, revision: goal.revision, round: r }, role: 'user', id: `round-${r}` });
    event(sessionId, 'turn/start', { turn: r + 1 });
    await tool(sessionId, 1, 'write', { file_path: `round-${r}.txt`, content: `round ${r}` }, () => {
      fs.writeFileSync(path.resolve(`round-${r}.txt`), `round ${r}`);
      return { text: 'Created file', meta: { operation: 'create', diffs: [] } };
    });
    if (r === n) {
      await tool(sessionId, 2, 'update_goal', { goal_id: goal.id, revision: goal.revision, action: 'complete' }, () => {
        goal.phase = 'complete'; goal.revision += 1; change('complete', r);
        return { text: JSON.stringify({ goal }) };
      });
    }
    say(r + 1, r === n ? `Goal complete after ${n} rounds.` : `Round ${r} done.`);
    event(sessionId, 'turn/end', { turn: r + 1, reason: { kind: 'completed' } });
    status(sessionId, 'idle');
  }
}

async function turn(sessionId, text) {
  if (/Take this on as a goal/.test(text)) return goalTurn(sessionId, text);
  status(sessionId, 'running');
  event(sessionId, 'turn/start', { turn: 1 });
  if (/crash/.test(text)) { await sleep(50); process.exit(3); }
  if (/slow/.test(asksNow(text))) await sleep(60000);
  if (/farm-full/.test(text)) {
    // pi-ai's text for an openai-SDK error: "<status>: <the parsed error object>" (utils/error-body.js formatProviderError).
    const said = { message: 'All 2 seats on this server are in use. Try again in a moment.', type: 'rate_limit_error', code: 'lol_seats_full' };
    event(sessionId, 'turn/end', { turn: 1, reason: { kind: 'error', error: { code: 'RATE_LIMIT', status: 429, message: `429: ${JSON.stringify(said)}` } } });
    status(sessionId, 'idle');
    return;
  }
  const long = /too-long (\S+)/.exec(text) || (/Your last reply was cut/.test(text) && /too-long (\S+)/.exec(asked.get(sessionId) || ''));
  if (long && (long[1] === 'always' || !/Your last reply was cut/.test(text))) {
    event(sessionId, 'assistant/message', {
      turn: 1, step: 1, usage: { inputTokens: 120, outputTokens: 4096, totalTokens: 4216 },
      message: { role: 'assistant', content: [{ type: 'reasoning', text: 'I will write the whole file at once.' }], source: { kind: 'model', replayState: { response: { stopReason: 'length' } } } },
    });
    event(sessionId, 'turn/end', { turn: 1, reason: { kind: 'max-tokens' } });
    status(sessionId, 'idle');
    return;
  }
  if (long) text = `write ${long[1]}: the first part`;
  if (/think-only/.test(text)) {
    // Gemma 4 26B on Ollama, as dsh recorded it (night n° 13, 3 tasks of 90): a first step that is a thought and nothing
    // else, `stop`, and dsh ends the turn.
    event(sessionId, 'assistant/message', {
      turn: 1, step: 1, usage: { inputTokens: 120, outputTokens: 257, totalTokens: 377 },
      message: { role: 'assistant', content: [{ type: 'reasoning', text: 'First, I\'ll explore the codebase to locate the files.' }], source: { kind: 'model', replayState: { response: { stopReason: 'stop' } } } },
    });
    event(sessionId, 'turn/end', { turn: 1, reason: { kind: 'completed' } });
    status(sessionId, 'idle');
    return;
  }
  const now = asksNow(text);
  let step = await act(sessionId, 1, now);
  for (let i = Number((/steps (\d+)/.exec(now) || [])[1] || 0); i > 0; i--) {
    await sleep(400);
    await tool(sessionId, step++, 'glob', { pattern: `step-${i}` }, () => ({ text: 'No files found' }));
  }
  await heard(sessionId, step);
  const told = said.length ? ` [told: ${said.join(' | ')}]` : '';
  said = [];
  const runs = ran.length ? ` [ran: ${ran.join(' | ')}]` : ''; ran = [];
  event(sessionId, 'assistant/message', {
    turn: 1, step, usage: { inputTokens: 120, outputTokens: 30, totalTokens: 150 },
    message: { role: 'assistant', content: [{ type: 'reasoning', text: 'Done.' }, { type: 'text', text: `Done. I saw: ${text}${told}${runs}${/mcp\?/.test(text) ? ` [the Computer's token: ${process.env.LOL_MCP_TOKEN ? 'set' : 'unset'}]` : ''}` }], source: { kind: 'model', replayState: { response: { stopReason: 'stop' } } } },
  });
  // The moment between the last step and the end, long enough for a test to say something in it.
  if (/late-end/.test(now)) await sleep(1500);
  event(sessionId, 'turn/end', { turn: 1, reason: { kind: 'completed' } });
  status(sessionId, 'idle');
}

/** A fresh session's prompt opens with the recap (agent.mjs buildRecap): what it says was done is not asked again. */
const asksNow = (text) => text.split(/\nNow:\n+/).pop();

/** The file tools a request asks for, one step each → the next step's number. */
async function act(sessionId, step, text) {
  const first = /write (\S+): ([^\n]+)/.exec(text);
  for (const w of first ? [first, ...text.matchAll(/also write (\S+): ([^\n]+)/g)] : []) {
    await tool(sessionId, step++, 'write', { file_path: w[1], content: w[2] }, () => {
      fs.mkdirSync(path.dirname(path.resolve(w[1])), { recursive: true });   // dsh's write makes the folders too
      fs.writeFileSync(path.resolve(w[1]), w[2]);
      return { text: `<path>${path.resolve(w[1])}</path>\nCreated file`, meta: { operation: 'create', diffs: [] } };
    });
  }
  const r = /replace (\S+) with (\S+) in (\S+)/.exec(text);
  if (r) {
    await tool(sessionId, step++, 'edit', { file_path: path.resolve(r[3]), old_string: r[1], new_string: r[2] }, () => {
      const abs = path.resolve(r[3]);
      const before = fs.readFileSync(abs, 'utf8');
      if (!before.includes(r[1])) return { isError: true, text: `Error: old_string not found in ${abs}` };
      fs.writeFileSync(abs, before.replace(r[1], r[2]));
      return { text: `The file ${abs} has been updated successfully.`, meta: { diffs: [{ path: abs, oldText: r[1], newText: r[2] }] } };
    });
  }
  const rf = /run file (\S+)(?: with ([^\n]+))?/.exec(text); const rc = /run code: ([^\n]+)/.exec(text);
  if (rf || rc || /run the tests/.test(text)) {
    const args = rc ? { code: rc[1] } : rf ? { file: rf[1], ...(rf[2] ? { args: rf[2].split(' ') } : {}) } : { tests: true };
    await tool(sessionId, step++, 'run', args, () => ourTool('run', args));
  }
  for (const f of text.matchAll(/\bfiles (list|folder|move|copy|delete)(?: ([^\s;]+)(?: to ([^\s;]+))?)?/g)) {
    const args = { action: f[1], ...(f[2] ? { path: f[2] } : {}), ...(f[3] ? { to: f[3] } : {}) };
    await tool(sessionId, step++, 'files', args, () => ourTool('files', args));
  }
  const cmd = (/** @type {string} */ c) => ({ command: c.trim().replace(/\\n/g, '\n'), why: 'to see' });
  for (const c of text.matchAll(/(two commands|dropped command|command): ([^\n]+)/g)) {
    if (c[1] === 'two commands') { const [a, b] = c[2].split(';;').map(cmd); await Promise.all([a, b].map(async (args, i) => { await sleep(i * 300); await tool(sessionId, step++, 'command', args, () => ourTool('command', args)); })); continue; }
    const args = cmd(c[2]);
    await tool(sessionId, step++, 'command', args, () => ourTool('command', args, c[1] === 'dropped command' ? AbortSignal.timeout(400) : undefined));
  }
  const rd = /read (\S+)/.exec(text);
  if (rd) {
    await tool(sessionId, step++, 'read', { file_path: rd[1] }, () => {
      const abs = path.resolve(rd[1]);
      if (!fs.existsSync(abs)) return { isError: true, text: `Error: cannot read "${abs}": not found` };
      return { text: fs.readFileSync(abs, 'utf8') };
    });
  }
  if (/linger/.test(text)) await sleep(2000);
  return step;
}

process.stdin.setEncoding('utf8');
process.stdin.on('data', (d) => {
  buf += d;
  let at;
  while ((at = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, at).trim();
    buf = buf.slice(at + 1);
    let m;
    try { m = JSON.parse(line); } catch { continue; }
    if (m.method === 'initialize') send({ id: m.id, result: { serverInfo: { name: 'deepseek-harness-sdk-runtime', version: '0.0.1' } } });
    else if (m.method === 'session/prompt') {
      const p = m.params || {};
      sessions.add(p.sessionId);
      send({ id: m.id, result: { messageId: `msg-${seq}` } });
      let text = (p.contentBlocks || []).map((b) => b.text || '').join('');
      // DROP_TO_MESSAGE_PLAN: the pictures sent with the message, said back so a scenario can see they arrived.
      const pics = (p.contentBlocks || []).filter((b) => b && b.type === 'image');
      if (pics.length) text += ` [pictures: ${pics.length} ${pics.map((b) => `${b.mimeType}:${String(b.data || '').length > 100 ? 'data' : 'empty'}`).join(',')}]`;
      // A plan's Go ahead: the session's last request, without the planning sentence (it ends in a blank line).
      if (/Carry out the plan above\./.test(text) && asked.has(p.sessionId)) text = `${text}\n${asked.get(p.sessionId).replace(/Plan first:[^\n]*\n\n/, '')}`;
      else if (!/Your last reply was cut/.test(text)) asked.set(p.sessionId, text);
      void turn(p.sessionId, text);
    } else if (m.id != null) send({ id: m.id, error: { code: -32601, message: 'method not found' } });
  }
});
process.stdin.on('end', () => process.exit(0));
