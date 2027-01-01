// @ts-check
// The IDE's agent reply in LOL Vibe (renderer/chat/projects/agent.mjs + models.mjs): main's records fold into the
// answer, a step log and the edits; a turn ends as done, stopped, refused or "ran out of room" — never a silent
// "done" with nothing in it; the recap keeps the newest turns; a model is trusted with edits only when measured.
import assert from 'node:assert/strict';
import { buildRecap, unread, emptyTurn, applyRecord, resultOf, startAgentTurn, keepGoing, setKeepGoing, useComputer, setUseComputer, runCode, setRunCode, runCommands, setRunCommands, planFirst, setPlanFirst, inTheirLanguage, isGoAhead } from '../../../renderer/chat/projects/agent.mjs';
import { profileFor, pickEditor } from '../../../renderer/chat/projects/models.mjs';
import { offered } from '../../../renderer/chat/projects/offered.mjs';

const REC = {
  thought: { kind: 'step', text: '', reasoning: 'I will write the page.', stopReason: 'toolUse', outTokens: 20 },
  write: { kind: 'call', callId: 'c1', name: 'write', target: 'index.html' },
  wrote: { kind: 'result', callId: 'c1', ok: true, created: true, diffs: [], error: null },
  edit: { kind: 'call', callId: 'c2', name: 'edit', target: 'index.html' },
  edited: { kind: 'result', callId: 'c2', ok: true, created: false, diffs: [{ path: 'index.html', oldText: 'a', newText: 'b' }], error: null },
  read: { kind: 'call', callId: 'c3', name: 'read', target: 'missing.txt' },
  failed: { kind: 'result', callId: 'c3', ok: false, created: false, diffs: [], error: 'Error: cannot read "./missing.txt": not found\nmore' },
  answer: { kind: 'step', text: 'Done: a page with a cube.', reasoning: '', stopReason: 'stop', outTokens: 30 },
  end: { kind: 'end', reason: 'completed' },
};

/** A door that records calls and lets the test push events. */
function fakeDoor(answer = { ok: true }) {
  /** @type {any[]} */ const prompts = [];
  let stops = 0;
  return {
    prompts, get stops() { return stops; },
    prompt: async (/** @type {any} */ o) => { prompts.push(o); return answer; },
    stop: async () => { stops += 1; return { ok: true }; },
  };
}

export default (test) => {
  test('agent: records fold into the answer, one step line per tool call, and the edits', () => {
    const s = emptyTurn();
    for (const r of [REC.thought, REC.write, REC.wrote, REC.edit, REC.edited, REC.read, REC.failed, REC.answer, REC.end]) applyRecord(s, r);
    assert.equal(s.content, 'Done: a page with a cube.');
    assert.deepEqual(s.reasoning.split('\n'), [
      'I will write the page.',
      '→ write index.html ✓',
      '→ edit index.html ✓ (1 change)',
      '→ read missing.txt ✗ Error: cannot read "./missing.txt": not found',
    ]);
    assert.deepEqual(s.changes, [{ path: 'index.html', oldText: 'a', newText: 'b' }]);
    assert.deepEqual(s.created, ['index.html']);
    assert.equal(s.outTokens, 50);
    assert.equal(s.sawToolCalls, false, 'never the farm-tool-call flag the controller refuses');
    assert.deepEqual(resultOf(s, { reason: 'completed' }), { status: 'done', abortedBy: null, error: null });
  });

  test('agent: a turn is stopped, refused, broken or out of room — each says so, none reads as done', () => {
    assert.equal(resultOf(emptyTurn(), { reason: 'stopped' }).status, 'aborted');
    const refused = resultOf(emptyTurn(), { reason: 'refused', error: 'The coding agent is not installed on this computer yet.' });
    assert.equal(refused.status, 'error');
    assert.equal(refused.error.kind, 'local');
    assert.match(refused.error.farmMessage, /not installed/);
    const broke = resultOf(emptyTurn(), { reason: 'error', error: 'The coding agent stopped.' });
    assert.equal(broke.error.kind, 'stream_error');
    const room = emptyTurn();
    applyRecord(room, { kind: 'step', text: '', reasoning: 'thinking a lot', stopReason: 'length', outTokens: 4096 });
    const out = resultOf(room, { reason: 'completed' });
    assert.equal(out.status, 'error', 'an empty answer that hit the cap is not "done"');
    assert.match(out.error.farmMessage, /ran out of room/);
    const quiet = emptyTurn();
    applyRecord(quiet, { kind: 'call', callId: 'c1', name: 'write', target: 'index.html' });
    applyRecord(quiet, { kind: 'result', callId: 'c1', ok: true, diffs: [{ path: 'index.html', oldText: '', newText: '<p>hi</p>' }], created: true });
    assert.equal(resultOf(quiet, { reason: 'completed' }).status, 'done');
    assert.match(quiet.content, /Changes tab/, 'a turn with only tool calls still says something');
    // Gemma 4 26B on Ollama (night n° 13, 3 runs of 60): a first step that only thinks, then stops. Nothing was done, so
    // the Changes tab would only say this reply changed nothing: the sentence says so itself, and how to go on.
    const idle = emptyTurn();
    applyRecord(idle, { kind: 'step', text: '', reasoning: 'First, I\'ll explore the codebase.', stopReason: 'stop', outTokens: 257 });
    assert.equal(resultOf(idle, { reason: 'completed' }).status, 'done');
    assert.doesNotMatch(idle.content, /Changes tab/, `a turn that did nothing: ${idle.content}`);
    assert.match(idle.content, /before it did anything/);
    // Calls that only read, and no word: nothing changed either; the sentence says so rather than send a student to the tab.
    const reader = emptyTurn();
    applyRecord(reader, { kind: 'call', callId: 'r1', name: 'read', target: 'index.html' });
    applyRecord(reader, { kind: 'result', callId: 'r1', ok: true, diffs: [] });
    assert.equal(resultOf(reader, { reason: 'completed' }).status, 'done');
    assert.doesNotMatch(reader.content, /Changes tab/, `a turn that only read: ${reader.content}`);
    assert.match(reader.content, /changed no file/);
    // The tool `files` moved one, and no word: the Changes tab does not show it, the steps do. Its files are never among those the
    // agent wrote (a film gives Blender only a program of that list).
    const tidy = emptyTurn();
    applyRecord(tidy, { kind: 'call', callId: 'f1', name: 'move', target: 'a.py → photos/a.py' });
    applyRecord(tidy, { kind: 'result', callId: 'f1', ok: true, created: false, diffs: [] });
    assert.equal(resultOf(tidy, { reason: 'completed' }).status, 'done');
    assert.match(tidy.content, /what it did with the files/); assert.deepEqual([tidy.changes, tidy.created], [[], []]);
    assert.equal(tidy.reasoning, '→ move a.py → photos/a.py ✓');
  });

  // Multi-user 1.6: dsh no longer retries a 429 by itself (studio.ts), so the seat gate's refusal must become the SAME
  // seats_full a plain reply gets — the kind app/seat-wait.mjs's error handler takes, holding the reply for a free seat.
  test('agent: a step the seat gate refused is seats_full with the farm\'s own sentence, so the seat-wait takes it', () => {
    const said = 'All 2 seats on this server are in use. Try again in a moment.';
    const json = resultOf(emptyTurn(), { reason: 'seats-full', error: `429: ${JSON.stringify({ message: said, type: 'rate_limit_error', code: 'lol_seats_full' })}` });
    assert.equal(json.status, 'error');
    assert.deepEqual([json.error.kind, json.error.status, json.error.farmMessage, json.error.retryAfter], ['seats_full', 429, said, 30]);
    const plain = resultOf(emptyTurn(), { reason: 'seats-full', error: `429 ${said}` });
    assert.deepEqual([plain.error.kind, plain.error.farmMessage], ['seats_full', said], 'pi-ai\'s other spelling, a bare sentence');
    const bare = resultOf(emptyTurn(), { reason: 'seats-full' });
    assert.equal(bare.error.kind, 'seats_full', 'no text at all is still a full farm');
  });

  test('agent: the recap keeps the newest turns within its budget, and is empty with no history', () => {
    assert.equal(buildRecap([]), '');
    const path = [];
    for (let i = 0; i < 40; i++) path.push({ role: i % 2 ? 'assistant' : 'user', content: `turn ${i} ` + 'x'.repeat(300) });
    const r = buildRecap(path);
    assert.ok(r.length < 6600, `bounded: ${r.length}`);
    assert.match(r, /^Earlier in this conversation/);
    assert.match(r, /turn 39 /, 'the newest turn is kept');
    assert.doesNotMatch(r, /turn 0 /, 'the oldest is dropped');
    assert.match(r, /Now:$/);
    assert.match(buildRecap([{ role: 'user', content: 'make a cube' }, { role: 'assistant', content: 'Done.' }]), /Person: make a cube\nYou: Done\./);
    assert.doesNotMatch(r, /subject\.md/); assert.match(buildRecap(path, true), /^Earlier in this conversation[^\n]*\n\([^\n]*whole in subject\.md[^\n]*\)\n/, 'a film: its subject is a file, whatever the budget kept');
  });

  test('agent: a turn asks main with its own id, paints each record, and ends with a result', async () => {
    const door = fakeDoor();
    /** @type {any[]} */ const tails = [];
    const turn = startAgentTurn({ projectId: 'p-abcd1234', threadId: 't', model: 'qwen3.8:latest', text: 'hi', recap: 'R', maxTokens: 8192, door, onTail: (s) => tails.push(s.reasoning) });
    await Promise.resolve();
    assert.equal(door.prompts.length, 1);
    const ask = door.prompts[0];
    assert.match(ask.turnId, /^t[a-z0-9]+$/);
    assert.deepEqual({ ...ask, turnId: '' }, { turnId: '', projectId: 'p-abcd1234', threadId: 't', model: 'qwen3.8:latest', text: 'hi', recap: 'R', maxTokens: 8192 });
    assert.equal(turn.state.content, '');
    assert.equal(door.stops, 0);
    turn.abort();
    const r = await turn.done;
    assert.equal(r.status, 'aborted');
    assert.equal(door.stops, 1, 'Stop reaches main');
    const refused = startAgentTurn({ projectId: 'p', threadId: 't', model: 'm', text: 'x', door: fakeDoor({ ok: false, code: 'E_RUNTIME', message: 'The coding agent is not installed on this computer yet.' }) });
    const rr = await refused.done;
    assert.equal(rr.status, 'error');
    assert.match(rr.error.message, /not installed/);
  });

  test('agent: "Tell it" — offered once the agent has the message and until it ends; a sentence is under the reply from the moment it is said, read when main says so', async () => {
    const door = { ...fakeDoor(), told: /** @type {any[]} */ ([]), tell: async (/** @type {any} */ o) => { door.told.push(o); return door.answer; }, answer: /** @type {any} */ ({ ok: true }) };
    /** @type {any[]} */ const seen = [];
    let accepted = 0;
    const turn = startAgentTurn({ projectId: 'p', threadId: 't', model: 'm', text: 'x', door, onAccepted: () => { accepted += 1; }, onTail: (s) => seen.push(s.told.map((/** @type {any} */ x) => ({ ...x }))) });
    assert.equal(turn.canTell(), false, 'not before the agent has the message');
    assert.equal((await turn.tell('too soon')).ok, false);
    await Promise.resolve(); await Promise.resolve();
    assert.equal(accepted, 1);
    assert.equal(turn.canTell(), true);
    assert.deepEqual(await turn.tell('make it blue'), { ok: true });
    assert.equal(door.told.length, 1);
    assert.equal(door.told[0].turnId, turn.turnId);
    assert.equal(door.told[0].text, 'make it blue');
    assert.deepEqual(seen.at(-1), [{ id: door.told[0].id, text: 'make it blue', heard: false }], 'shown at once, unread');
    applyRecord(turn.state, { kind: 'heard', id: door.told[0].id });
    applyRecord(turn.state, { kind: 'heard', id: door.told[0].id });
    assert.equal(turn.state.told[0].heard, true);
    assert.equal(turn.state.reasoning, '← It has read what you wrote meanwhile.', 'the step log keeps its place, once');
    door.answer = { ok: false, code: 'E_IDLE' };
    assert.equal((await turn.tell('too late')).code, 'E_IDLE');
    assert.equal(turn.state.told.length, 1, 'refused: it is not under the reply, it stays the composer\'s');
    turn.abort();
    await turn.done;
    assert.equal(turn.canTell(), false);
    const old = startAgentTurn({ projectId: 'p', threadId: 't', model: 'm', text: 'x', door: fakeDoor() });
    await Promise.resolve(); await Promise.resolve();
    assert.equal(old.canTell(), false, 'a shell without the door: no button');
    old.abort();
  });

  test('agent: a command — the question, the answer by its number, what became of it; at the end of the reply none still waits', async () => {
    const door = { ...fakeDoor(), said: /** @type {any[]} */ ([]), answer: async (/** @type {any} */ o) => { door.said.push(o); return { ok: true }; } };
    const turn = startAgentTurn({ projectId: 'p', threadId: 't', model: 'm', text: 'x', commands: true, door });
    const s = turn.state;
    applyRecord(s, { kind: 'command', id: 'a', state: 'asked', command: 'npm test', why: 'to see', project: 'My page' });
    assert.deepEqual(s.commands, [{ id: 'a', state: 'asked', command: 'npm test', why: 'to see', project: 'My page' }]);
    assert.deepEqual(await turn.answer('a', 'yes'), { ok: true });
    assert.deepEqual(door.said, [{ turnId: turn.turnId, id: 'a', say: 'yes' }]);
    assert.equal(s.commands[0].state, 'asked', 'main says what became of it, not the click');
    applyRecord(s, { kind: 'command', id: 'a', state: 'running' });
    applyRecord(s, { kind: 'command', id: 'a', state: 'done', ok: true, how: 'It ran in 2 s.', printed: '3 pass' });
    assert.deepEqual(s.commands, [{ id: 'a', state: 'done', command: 'npm test', why: 'to see', project: 'My page', ok: true, how: 'It ran in 2 s.', printed: '3 pass' }], 'one command, one card');
    applyRecord(s, { kind: 'command', id: 'b', state: 'running', command: 'npm start' });
    applyRecord(s, { kind: 'command', id: 'c', state: 'asked', command: 'npm run x' });
    turn.abort();
    await turn.done;
    assert.deepEqual(s.commands.map((c) => [c.state, c.how]), [['done', 'It ran in 2 s.'], ['done', 'It was stopped.'], ['no', 'Not run: the reply was stopped.']]);
    assert.equal((await turn.answer('c', 'yes')).ok, false, 'after the end nothing is answered'); assert.equal(door.said.length, 1);
    // A reply without a word: a command may have changed files, so it never says that nothing changed.
    const quiet = emptyTurn(); quiet.calls = { 1: { name: 'command', target: 'npm test' } }; quiet.commands = [s.commands[0]];
    resultOf(quiet, { reason: 'completed' }); assert.match(quiet.content, /What its commands did/);
  });

  test('agent: a sentence never read goes with the next message, once; one read is history, in its place', () => {
    const path = [
      { role: 'user', content: 'a page' },
      { role: 'assistant', content: 'Stopped.', told: [{ id: '1', text: 'in blue', heard: true }, { id: '2', text: 'and bigger', heard: false }] },
      { role: 'user', content: 'go on' },
    ];
    assert.match(buildRecap(path.slice(0, -1)), /Person: a page\nPerson: in blue\nYou: Stopped\./);
    assert.doesNotMatch(buildRecap(path.slice(0, -1)), /bigger/, 'not history yet');
    const u = unread(path);
    assert.deepEqual(u.messages, [path[1]]);
    assert.match(u.text, /and bigger/);
    assert.doesNotMatch(u.text, /blue/);
    assert.deepEqual(unread([path[0], path[2]]), { messages: [], text: '' });
    assert.match(buildRecap([{ role: 'assistant', content: '', told: [{ id: '1', text: 'in blue', heard: true }] }]), /Person: in blue/, 'a reply with no words yet');
  });

  test('agent: "keep going" — the goal and each round in the step log, and an early end says why in words', async () => {
    const s = emptyTurn();
    applyRecord(s, { kind: 'goal', phase: 'active', rounds: 0, max: 25, objective: 'Build it', blocked: '' });
    applyRecord(s, { kind: 'step', text: 'Round 1 done.', reasoning: '', stopReason: 'stop', outTokens: 5 });
    applyRecord(s, { kind: 'round', n: 1 });
    applyRecord(s, { kind: 'round', n: 2 });
    applyRecord(s, { kind: 'goal', phase: 'complete', rounds: 2, max: 25, objective: 'Build it', blocked: '' });
    const lines = s.reasoning.split('\n');
    assert.match(lines[0], /Goal set/);
    assert.deepEqual(lines.filter((l) => /Round/.test(l)), ['◎ Round 1 of 10', '◎ Round 2 of 10'], 'the model asked for 25: the page says our cap');
    assert.match(lines[lines.length - 1], /Goal done/);
    assert.equal(resultOf(s, { reason: 'completed' }).status, 'done');

    for (const [reason, words] of [['max-tokens', /longer than the model may write/], ['stalled', /did not start its next round/], ['round-limit', /after 10 rounds/]]) {
      const x = emptyTurn();
      applyRecord(x, { kind: 'goal', phase: 'active', rounds: 0, max: 10, objective: 'o', blocked: '' });
      const r = resultOf(x, { reason: /** @type {string} */ (reason) });
      assert.equal(r.status, 'error', `${reason} is not "done"`);
      assert.match(r.error.message, /** @type {RegExp} */ (words));
      assert.match(r.error.message, /kept/, 'and the work so far is kept');
    }
    // Outside a loop, a reply cut at its limit goes on (main tells the agent): the step log says why nothing came of it.
    const cut = emptyTurn();
    applyRecord(cut, { kind: 'end', reason: 'max-tokens' });
    assert.match(cut.reasoning, /longer than the model may write at once/);
    cut.content = 'Half an answer';
    assert.match(resultOf(cut, { reason: 'max-tokens' }).error.message, /ran out of room/, 'cut each time: a sentence, not a code');
    const b = emptyTurn();
    applyRecord(b, { kind: 'goal', phase: 'blocked', rounds: 3, max: 10, objective: 'o', blocked: 'the API needs a key' });
    assert.match(resultOf(b, { reason: 'blocked' }).error.message, /blocked: the API needs a key/);

    // The switch is per project, off by default; a turn carries it to main.
    assert.equal(keepGoing('p-one'), false);
    setKeepGoing('p-one', true);
    assert.equal(keepGoing('p-one'), true);
    assert.equal(keepGoing('p-two'), false, 'per project');
    const door = fakeDoor();
    const turn = startAgentTurn({ projectId: 'p-one', threadId: 't', model: 'm', text: 'x', goal: keepGoing('p-one'), door });
    await Promise.resolve();
    assert.equal(door.prompts[0].goal, true);
    turn.abort();
    await turn.done;
    setKeepGoing('p-one', false);
    assert.equal(keepGoing('p-one'), false);

    // "Use the Computer": the same kind of switch, carried the same way.
    assert.equal(useComputer('p-one'), false);
    setUseComputer('p-one', true);
    assert.equal(useComputer('p-two'), false, 'per project');
    const door2 = fakeDoor();
    const turn2 = startAgentTurn({ projectId: 'p-one', threadId: 't', model: 'm', text: 'x', computer: useComputer('p-one'), door: door2 });
    await Promise.resolve();
    assert.equal(door2.prompts[0].computer, true);
    assert.equal(door2.prompts[0].goal, undefined, 'the two switches are independent');
    turn2.abort();
    await turn2.done;
    setUseComputer('p-one', false);

    // "Let the agent run its code" (VIBE_RUN_PLAN): off until a person asks, per project, carried the same way.
    assert.equal(runCode('p-one'), false, 'off by default');
    assert.equal(door2.prompts[0].run, undefined);
    setRunCode('p-one', true);
    assert.equal(runCode('p-two'), false, 'per project');
    const doorRun = fakeDoor();
    const turnRun = startAgentTurn({ projectId: 'p-one', threadId: 't', model: 'm', text: 'x', run: runCode('p-one'), door: doorRun });
    await Promise.resolve();
    assert.equal(doorRun.prompts[0].run, true);
    turnRun.abort();
    await turnRun.done;
    setRunCode('p-one', false);

    // "Let the agent run commands" (AGENT_COMMANDS_PLAN step 2): the same.
    assert.equal(runCommands('p-one'), false, 'off by default');
    assert.equal(doorRun.prompts[0].commands, undefined, 'and not a part of the other switch');
    setRunCommands('p-one', true); assert.equal(runCommands('p-one'), offered.commands, 'built, and not offered before the owner’s word'); offered.commands = true;
    assert.equal(runCommands('p-two'), false, 'per project');
    const doorCmd = fakeDoor();
    const turnCmd = startAgentTurn({ projectId: 'p-one', threadId: 't', model: 'm', text: 'x', commands: runCommands('p-one'), door: doorCmd });
    await Promise.resolve();
    assert.equal(doorCmd.prompts[0].commands, true);
    turnCmd.abort();
    await turnCmd.done;
    setRunCommands('p-one', false);

    // "Plan first" (STUDENT_PLAN_MODE_PLAN): a switch per chat, beside the message box (2026-11-21), carried the same way.
    assert.equal(planFirst('t-one'), false, 'off by default');
    setPlanFirst('t-one', true);
    assert.equal(planFirst('t-two'), false, 'per chat: another chat of the same project plans only if its own is on');
    assert.equal(planFirst(''), false, 'no chat: never');
    const door3 = fakeDoor();
    const turn3 = startAgentTurn({ projectId: 'p-one', threadId: 't-one', model: 'm', text: 'x', plan: planFirst('t-one'), door: door3 });
    await Promise.resolve();
    assert.equal(door3.prompts[0].plan, true);
    assert.equal(door3.prompts[0].goal, undefined, 'independent of the others');
    turn3.abort();
    await turn3.done;
    setPlanFirst('t-one', false);
    assert.equal(planFirst('t-one'), false);
    // A plan's Go ahead sends this sentence, and a message saying exactly it is carried out, never planned again.
    assert.equal(isGoAhead('Carry out the plan above.'), true);
    assert.equal(isGoAhead('  Carry out the plan above.\n'), true, 'spaces around do not matter');
    assert.equal(isGoAhead('Carry out the plan above, but in red.'), false, 'a changed message is planned again');
    assert.equal(isGoAhead('Carry out the plan above.\nAnswer in the language of my own words: “Fais-moi une page.”'), true, 'with its line on the language');
    assert.equal(isGoAhead('Carry out the plan above.\nbut in red'), false);
    // Our two messages are in English: after one, the agent answered a person who writes in French in English (Qwen4 and Glimmer, 2027-01-01).
    const u = (/** @type {string} */ content) => ({ role: 'user', content }); const a = { role: 'assistant', content: 'Answer in German.' };
    assert.equal(inTheirLanguage('Fix.', [u('Fais-moi  une page\navec un minuteur.'), a, u('en bleu')]), 'Fix.\nAnswer in the language of my own words: “Fais-moi une page avec un minuteur.”');
    assert.equal(inTheirLanguage('Fix.', [u('é'.repeat(100))]).length, 'Fix.\nAnswer in the language of my own words: “”'.length + 80, 'their first words, not their whole text');
    assert.equal(inTheirLanguage('Fix.', [u('Make this film.\nAnswer in French.'), a, u('The film checked itself.\nAnswer in French.')]), 'Fix.\nAnswer in French.', 'a film of LOL Motion, whose messages are ours, says its language itself');
    assert.equal(inTheirLanguage('Fix.', []), 'Fix.');
  });

  test('agent: outside the app (no door) the turn is refused in words', async () => {
    const r = await startAgentTurn({ projectId: 'p', threadId: 't', model: 'm', text: 'x', door: null }).done;
    // door:null falls back to the real door, which the unit runner does not have.
    assert.equal(r.status, 'error');
    assert.match(r.error.message, /LlmOnLan app/);
  });

  test('models: qwen3.8 and nemotron are trusted with edits, gemma4 is not, a new model is unknown', () => {
    assert.equal(profileFor('qwen3.8:latest').edits, 'good');
    assert.equal(profileFor('Qwen3.8-latest').edits, 'good', 'the live farm\'s alias');
    assert.equal(profileFor('nemotron-3.5-lightning:30b').edits, 'good');
    assert.equal(profileFor('gemma4:12b').edits, 'weak');
    assert.equal(profileFor('gemma4:12b').maxTokens, 4096);
    assert.deepEqual(profileFor('brand-new:7b'), { edits: 'unknown', maxTokens: 8192, measured: '' });
    assert.equal(profileFor(null).edits, 'unknown');
  });

  // Owner 2026-10-27: the farm calls every model "assistant", so the IDE could not tell a heavy thinker and gave it 8192.
  test('models: a model with no profile gets the farm\'s own reply limit; a measured one keeps its own', () => {
    // Gemma 4 26B, the farm's coding model since 2026-11-09, by any of its names; Gemma 4 12B stays weak.
    for (const name of ['Gemma 4 26B-A4B · NVFP4', 'gemma-4-26b', 'gemma4:26b']) assert.deepEqual(profileFor(name, 8192), { edits: 'good', maxTokens: 32768, measured: '12/15 agent tasks, 2026-11-06' }, name);
    assert.equal(profileFor('gemma4:12b').edits, 'weak');
    assert.deepEqual(profileFor('Flint-UD-Q4_K_XL', 32768), { edits: 'unknown', maxTokens: 32768, measured: '' }, 'unknown, on a farm that says 32768');
    assert.equal(profileFor('Gemma 4 12B · NVFP4', 32768).maxTokens, 32768, 'vLLM\'s label for a model with no profile');
    assert.equal(profileFor('brand-new:7b', null).maxTokens, 8192, 'a farm that does not say (farm-v0.0.49 and older)');
    assert.equal(profileFor('brand-new:7b', 4096).maxTokens, 8192, 'never less than the default');
    assert.equal(profileFor('Qwen3.8 27B · NVFP4', 32768).maxTokens, 8192, 'measured: its own');
    assert.equal(profileFor('Qwen3.6 35B-A3B · NVFP4', 32768).maxTokens, 24576, 'the vLLM default: a 32 KB page written in one step needs 15.9k (2026-12-09)');
    assert.equal(profileFor('Qwen3.6 35B-A3B · NVFP4').edits, 'unknown', 'not measured on edits');
    assert.equal(profileFor('Qwen3.6 35B-A3B · NVFP4').tried, '3 of 5 tasks on 15 November (10–11 of 15 before)', 'the panel says it was tried (review M3)');
    assert.equal(pickEditor('Qwen3.6 35B-A3B · NVFP4', [{ id: 'Qwen3.6 35B-A3B · NVFP4' }, { id: 'Gemma 4 26B-A4B · NVFP4' }], false), 'Gemma 4 26B-A4B · NVFP4', 'tried is not good: Gemma 4 26B stays the coding model');
    assert.equal(profileFor('gemma4:12b', 32768).maxTokens, 4096);
    // MODEL_LABELS_PLAN (review 2026-12-21 L5): the farm says which model a name is, and that is believed before the
    // name's first letters. A farm before it says nothing, and every answer above stays.
    const q4 = { catalog: 'qwen4-35b-a3b', plain: true };
    assert.deepEqual(profileFor('hf.co/unsloth/Qwen4-35B-A3B-GGUF:Q4_K_M', 8192, q4), { edits: 'good', maxTokens: 32768, measured: '43/45 agent tasks with the eight skills, 2026-12-15' }, 'the measured model under a publisher\'s name');
    assert.equal(profileFor('hf.co/unsloth/Qwen4-35B-A3B-GGUF:Q4_K_M', 8192).edits, 'unknown', 'which the name alone did not say');
    const fine = { catalog: 'qwen4-35b-a3b', plain: false };
    assert.deepEqual(profileFor('Qwen4-35B-A3B-Uncensored-Q4_K_M', 16384, fine), { edits: 'unknown', maxTokens: 16384, measured: '' }, 'a fine-tune was never measured: the farm\'s own room');
    assert.equal(profileFor('Qwen4-35B-A3B-Uncensored-Q4_K_M', 16384).edits, 'good', 'an older farm says nothing: the name is read as before');
    assert.equal(profileFor('Qwen4-8B-Q4_K_M', null, { catalog: null, plain: false }).edits, 'unknown', 'another size is not the measured model');
    assert.equal(profileFor('qwen3.8-27b-abliterated', null, { catalog: 'qwen3.8-27b', plain: false }).edits, 'unknown');
    // A warning and a "tried" are kept either way, and the weak row stays Ollama's tag only (vLLM's 12B keeps the farm's room).
    assert.equal(profileFor('gemma4:12b', null, { catalog: 'gemma-4-12b', plain: true }).edits, 'weak');
    assert.equal(profileFor('gemma4:12b-abliterated', null, { catalog: 'gemma-4-12b', plain: false }).edits, 'weak', 'a warning is not taken away');
    assert.equal(profileFor('Gemma 4 12B · NVFP4', 32768, { catalog: 'gemma-4-12b', plain: true }).maxTokens, 32768);
    assert.equal(profileFor('assistant-of-the-school', null, { catalog: 'qwen3.6-35b-a3b', plain: true }).tried, '3 of 5 tasks on 15 November (10–11 of 15 before)', 'a name that says nothing, by its catalog id');
    // A project chat no longer starts on a fine-tune, and does start on the measured model under any name.
    assert.equal(pickEditor('gemma4:12b', [{ id: 'gemma4:12b', catalog: 'gemma-4-12b', plain: true }, { id: 'Qwen4-35B-A3B-Uncensored-Q4_K_M', ...fine }], false), 'gemma4:12b');
    assert.equal(pickEditor('gemma4:12b', [{ id: 'gemma4:12b' }, { id: 'tutor', underlying: 'hf.co/unsloth/Qwen4-35B-A3B-GGUF:Q4_K_M', ...q4 }], false), 'tutor');
    // Qwen4 (QWEN4_RECIPES_PLAN step 2's client row): 43/45 with the eight skills; 32768 a step, by Ollama's or Basalt's name.
    for (const name of ['qwen4:35b-a3b', 'Qwen4-35B-A3B-MXFP8 · Basalt', 'Qwen4-35B-A3B-NVFP4 · Basalt']) assert.deepEqual(profileFor(name, 8192), { edits: 'good', maxTokens: 32768, measured: '43/45 agent tasks with the eight skills, 2026-12-15' }, name);
    assert.equal(pickEditor('assistant', [{ id: 'assistant', underlying: 'Qwen4-35B-A3B-MXFP8 · Basalt' }], false), 'assistant', 'good behind Basalt\'s alias');
  });

  test('models: a project chat moves off a weak default to a good model the farm serves — never off a person\'s pick', () => {
    const farm = [{ id: 'gemma4:12b' }, { id: 'Qwen3.8-latest', underlying: 'qwen3.8:latest' }, { id: 'nemotron-3.5-lightning:30b' }];
    assert.equal(pickEditor('gemma4:12b', farm, false), 'Qwen3.8-latest', 'the first good one, judged behind its alias');
    assert.equal(pickEditor('gemma4:12b', farm, true), 'gemma4:12b', 'a person chose it on this thread: it stays');
    assert.equal(pickEditor('nemotron-3.5-lightning:30b', farm, false), 'nemotron-3.5-lightning:30b', 'already good');
    assert.equal(pickEditor('assistant', [{ id: 'assistant', underlying: 'Qwen3.8-27B-UD-IQ2_S' }], false), 'assistant', 'good behind llama.cpp\'s alias');
    assert.equal(pickEditor('gemma4:12b', [{ id: 'gemma4:12b' }], false), 'gemma4:12b', 'nothing better served: unchanged');
    assert.equal(pickEditor('', farm, false), 'Qwen3.8-latest', 'no model yet');
    assert.equal(pickEditor('x', null, false), 'x');
  });
};
