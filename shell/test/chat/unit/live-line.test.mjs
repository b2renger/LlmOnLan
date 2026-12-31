// @ts-check
// VIBE_REDESIGN_PLAN B, the pure half: render/live-line.mjs turns a moment of a reply into its line. The view that draws
// it, the controller and the seat wait that set it, and the page check's moment: the harness's k39.
import assert from 'node:assert/strict';
import { clock, toolWords, liveLine } from '../../../renderer/chat/render/live-line.mjs';

export default (/** @type {any} */ test) => {
  test('live-line: the clock reads m:ss', () => {
    assert.equal(clock(0), '0:00');
    assert.equal(clock(7400), '0:07');
    assert.equal(clock(83000), '1:23');
    assert.equal(clock(-5), '0:00');
  });

  test('live-line: a tool in words, with its file when the verb takes one', () => {
    assert.deepEqual(toolWords('write', 'index.html'), { text: 'Writing', file: 'index.html' });
    assert.deepEqual(toolWords('edit', 'script.js'), { text: 'Editing', file: 'script.js' });
    assert.deepEqual(toolWords('read', 'style.css'), { text: 'Reading', file: 'style.css' });
    assert.deepEqual(toolWords('read_image', 'refs/sketch.png'), { text: 'Looking at', file: 'refs/sketch.png' });
    assert.deepEqual(toolWords('grep', 'canvas'), { text: 'Searching the project', file: null }, 'a pattern is not a file');
    assert.deepEqual(toolWords('glob', '**/*.js'), { text: 'Searching the project', file: null });
    assert.deepEqual(toolWords('create_goal', ''), { text: 'Setting its goal', file: null });
    assert.deepEqual(toolWords('Computer: run_graph', 'Quiz'), { text: 'Using the Computer', file: null });
    assert.deepEqual(toolWords('command', 'npm test'), { text: 'Running a command', file: null });
    assert.deepEqual(toolWords('run', 'tests'), { text: 'Running its code', file: null });
    for (const n of ['move', 'copy', 'delete', 'make folder']) assert.deepEqual(toolWords(n, 'a.jpg → photos/a.jpg'), { text: 'Arranging the files', file: null });
    assert.deepEqual(toolWords('list', 'the project'), { text: 'Searching the project', file: null });
    assert.deepEqual(toolWords('something_new', 'x'), { text: 'Using something_new', file: null });
    assert.deepEqual(toolWords('write', ''), { text: 'Writing', file: null });
  });

  test('live-line: each moment of a reply, with its details', () => {
    const t0 = 1_000_000;
    assert.deepEqual(liveLine({ phase: 'reading', since: t0 }, t0 + 3200), { text: 'Reading your message', file: null, sub: ['0:03'], tone: 'green' });
    // The coding agent says nothing before its first step is whole: three minutes of thoughts read "Reading your message" (2026-12-31).
    assert.equal(liveLine({ phase: 'reading', agent: true, since: t0 }, t0 + 3200).text, 'Reading your message');
    assert.deepEqual(liveLine({ phase: 'reading', agent: true, since: t0 }, t0 + 175_000), { text: 'Thinking', file: null, sub: ['2:55'], tone: 'green' });
    assert.equal(liveLine({ phase: 'reading', since: t0 }, t0 + 175_000).text, 'Reading your message');
    assert.deepEqual(liveLine({ phase: 'thinking', since: t0 }, t0 + 8000), { text: 'Thinking', file: null, sub: ['0:08'], tone: 'green' });
    assert.deepEqual(liveLine({ phase: 'waiting', since: t0, seats: { used: 2, slots: 2 } }, t0 + 12000),
      { text: 'Waiting for a seat', file: null, sub: ['2 of 2 in use', '0:12', 'it sends by itself'], tone: 'amber' });
    assert.deepEqual(liveLine({ phase: 'waiting', since: t0, seats: null }, t0).sub, ['0:00', 'it sends by itself'], 'no seat count when the farm gives none');
    assert.deepEqual(liveLine({ phase: 'tool', since: t0, tool: { name: 'edit', target: 'script.js' }, round: { n: 2, max: 8 } }, t0 + 14000),
      { text: 'Editing', file: 'script.js', sub: ['round 2 of 8', '0:14'], tone: 'green' });
    assert.deepEqual(liveLine({ phase: 'asking', since: t0, round: null }, t0 + 9000), { text: 'Waiting for your answer: may it run this command?', file: null, sub: [], tone: 'amber' }, 'no clock: nobody is late');
    assert.deepEqual(liveLine({ phase: 'checking', since: t0 }, t0 + 1000).text, 'Checking the page');
  });

  test('live-line: writing counts the pieces, and gives a speed only after a second of answer', () => {
    const t0 = 2_000_000;
    assert.deepEqual(liveLine({ phase: 'writing', since: t0, pieces: 12, writingSince: t0 + 3000 }, t0 + 3500).sub, ['about 12 tokens'], 'half a second in: no speed yet');
    assert.deepEqual(liveLine({ phase: 'writing', since: t0, pieces: 82, writingSince: t0 + 3000 }, t0 + 5000).sub, ['about 82 tokens', 'about 41 a second']);
    assert.deepEqual(liveLine({ phase: 'writing', since: t0, pieces: 1, writingSince: t0 }, t0 + 5000).sub, ['about 1 token'], 'one piece is no speed, and one token');
  });
};
