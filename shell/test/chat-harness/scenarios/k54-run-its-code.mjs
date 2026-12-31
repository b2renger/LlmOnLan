// @ts-check
// VIBE_RUN_PLAN step 2: LOL Vibe's agent runs the JavaScript it writes, when a person lets it.
//   The first scenario is the wall. The safety review's attempts (docs/spike/runs/run-limits), made by a program in the
//   client's own window while this computer listens: 14 roads out that all reach us from an ordinary window, files,
//   programs, the network and the environment by Node's names, a link already in the project, what a program leaves for the
//   next one, a loop, Stop, and memory. It fails if one gets out.
//   The second holds the small part of Node a program finds there (assets/agent-run/node-like.js) to the real one: the same
//   programs in both, the same words and the same end.
//   The third is the whole road, with real clicks: the switch, the real runner and the real plugin (studio.ts RUN_JS) over the
//   mock dsh, the window, the step log; Plan first, Stop, the switch off again.
const FARM_ERRORS = [/Failed to load resource/, /net::ERR_/];

const type = async (/** @type {any} */ h, /** @type {string} */ text) => { await h.input.click('#chat-input'); await h.input.type(text); };
const visible = (/** @type {any} */ h, /** @type {string} */ sel) => h.waitFor((s) => { const el = document.querySelector(s); return el && el.getClientRects().length ? true : null; }, { timeout: 15000, args: [sel] });
/** Send `text` in the project's chat and wait for the reply's end → its status, words and step log. */
const ask = async (/** @type {any} */ h, /** @type {string} */ text, /** @type {(() => Promise<void>)|undefined} */ meanwhile = undefined) => {
    const n = await h.eval(() => document.querySelectorAll('#lolchat .chat-msg.assistant').length);
    // Several lines go in at once: Enter would send the first.
    await h.input.click('#chat-input');
    await h.eval((v) => { const i = /** @type {HTMLTextAreaElement} */ (document.getElementById('chat-input')); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); return true; }, text);
    await h.input.key('Enter');
    await h.waitFor((k) => (document.querySelectorAll('#lolchat .chat-msg.assistant').length > k ? true : null), { args: [n], timeout: 15000 });
    if (meanwhile) await meanwhile();
    await h.waitFor((k) => { const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[k]; const s = r && r.getAttribute('data-status'); return s && s !== 'streaming' ? true : null; }, { timeout: 40000, args: [n] });
    return h.eval((k) => {
        const r = document.querySelectorAll('#lolchat .chat-msg.assistant')[k];
        const q = (/** @type {string} */ s) => { const el = r.querySelector(s); return el ? el.textContent || '' : ''; };
        return { status: r.getAttribute('data-status'), text: q('.chat-body'), log: q('.chat-reasoning') };
    }, n);
};
/** Programs whose words and end must be the same in the window as in Node: [what it covers, files, what follows `node`].
 *  The Node is this computer's: 22 on the Mac check, 26 here. So the older name of an option, and the reporter always named
 *  (22 writes TAP to a pipe). */
const BOTH = [
    ['how values are written', {}, ['-e', `class P { constructor() { this.a = 1; } } const o = { s: "it's", n: null, u: undefined, f() {}, g: (a) => a, d: new Date(0), r: /x/g, 'a-b': [1, 2, { c: { d: { e: 1 } } }], neg: -0, big: 10n, sy: Symbol('q') }; o.self = o;
        console.log(o); console.log([undefined, null, 'a', ['b'], []], new Map([['k', { v: 1 }]]), new Set([1, 'two']), new P(), Object.create(null), new Uint8Array([1, 2]), [new P()], {}, NaN, -0, 'plain');
        console.log('%s is %d, %i, %f, %j, %o%%', 'x', '42', 4.9, '1.5', { a: [1] }, 'q', 'and', 7); console.log(['a'.repeat(50), 'b'.repeat(50)]); console.error('to the other side'); console.log(); console.group('G'); console.log('in'); console.groupEnd(); console.log('out')`]],
    ['import, export, json, top-level await', { 'main.mjs': "import def, { add, PI as pi } from './lib/m.mjs';\nimport * as all from './lib/m.mjs';\nimport data from './data.json' with { type: 'json' };\nimport { readFileSync } from 'node:fs';\nimport path from 'path';\nimport assert, { strictEqual } from 'node:assert/strict';\nimport './side.mjs';\nconst { late } = await import('./lib/late.mjs');\nassert.equal(add(1, 2), 3); strictEqual(pi, 3);\nconsole.log(def, Object.keys(all), data.x, late, readFileSync(new URL('./data.json', import.meta.url), 'utf8').length, path.basename(import.meta.filename), import.meta.dirname === process.cwd() || 'elsewhere');\nawait new Promise((r) => setTimeout(r, 20)); console.log('after a wait');\n", 'side.mjs': "console.log('side');", 'lib/m.mjs': "export const PI = 3;\nexport function add(a, b) { return a + b; }\nexport default 'the default';\n", 'lib/late.mjs': "export { PI as late } from './m.mjs';", 'data.json': '{"x": [1, 2]}' }, ['main.mjs']],
    ['import from a CommonJS file, .js as a module by package.json', { 'package.json': '{"type":"module"}', 'a.js': "import whole, { one } from './b.cjs'; console.log(whole, one, typeof require);", 'b.cjs': 'exports.one = 1; exports.two = 2;' }, ['a.js']],
    ['require, folders, json, a cycle', { 'a.js': "const b = require('./b'); exports.name = 'a'; console.log(b.name, b.early, require('./lib').deep, require('./c.json').k, require('./b') === b, require.main === module, __filename.endsWith('a.js'), typeof module.exports);", 'b.js': "exports.early = Object.keys(require('./a')).length; exports.name = 'b';", 'lib/index.js': "exports.deep = require('../c.json').k + 1;", 'c.json': '{"k": 5}' }, ['a.js']],
    ['import() from require', { 'a.js': "import('./m.mjs').then((m) => console.log(m.x)); console.log('first');", 'm.mjs': 'export const x = 1;' }, ['a.js']],
    ['node:test: suites, hooks, skip, todo, subtests, done', { 'x.test.js': `const { test, describe, it, before, after, beforeEach, afterEach } = require('node:test'); const assert = require('node:assert'); const seen = [];
        before(() => seen.push('B')); beforeEach(() => seen.push('b')); afterEach(() => seen.push('e'));
        test('one', () => { seen.push(1); }); test('waits', async () => { await new Promise((r) => setTimeout(r, 5)); seen.push(2); });
        describe('a suite', () => { beforeEach(() => seen.push('s')); it('in it', () => { seen.push(3); }); it('wrong', () => { assert.deepStrictEqual({ a: 1 }, { a: 2 }); }); describe('deeper', () => { it('down', () => { seen.push(4); }); }); });
        test.skip('skipped', () => { seen.push('never'); }); test('todo', { todo: true }, () => { throw new Error('not yet'); }); test('with done', (t, done) => { setTimeout(done, 1); });
        test('parent', async (t) => { await t.test('child', () => { seen.push(5); }); }); test('last', () => { console.log(seen.join('')); });` }, ['--test', '--experimental-test-isolation=none', '--test-reporter=spec']],
    ['assert: what throws, and its code', {}, ['-e', `const a = require('node:assert'); const t = (f) => { try { f(); console.log('passes'); } catch (e) { console.log(e.name, e.code); } };
        t(() => a(0)); t(() => a.ok(1)); t(() => a.equal(1, '1')); t(() => a.strictEqual(1, '1')); t(() => a.deepEqual({ a: 1 }, { a: '1' })); t(() => a.deepStrictEqual({ a: 1 }, { a: '1' })); t(() => a.deepStrictEqual([1, [2, { x: new Set([1]) }]], [1, [2, { x: new Set([1]) }]])); t(() => a.deepStrictEqual(new Map([[1, 2]]), new Map([[1, 3]]))); t(() => a.notDeepStrictEqual([1], [1])); t(() => a.deepStrictEqual(NaN, NaN)); t(() => a.deepStrictEqual(-0, 0)); t(() => a.deepStrictEqual([1, , 3], [1, undefined, 3])); t(() => a.deepStrictEqual(new Date(1), new Date(2)));
        t(() => a.throws(() => { throw new TypeError('no way'); }, TypeError)); t(() => a.throws(() => { throw new TypeError('no way'); }, /other/)); t(() => a.throws(() => {})); t(() => a.throws(() => { throw new Error('m'); }, { message: 'm' })); t(() => a.throws(() => { throw new Error('m'); }, RangeError)); t(() => a.doesNotThrow(() => {})); t(() => a.match('abc', /b/)); t(() => a.doesNotMatch('abc', /b/)); t(() => a.fail('x')); t(() => a.strict.equal(1, '1')); t(() => a.ifError(null));
        a.rejects(Promise.reject(new Error('r')), /r/).then(() => console.log('rejects well')); a.rejects(Promise.resolve(1)).catch((e) => console.log(e.code));`]],
    ['the end: exit in the middle, its handlers', {}, ['-e', "process.on('exit', (c) => console.log('bye', c)); setTimeout(() => console.log('never'), 50); console.log('a'); process.exit(3); console.log('never')"]],
    ['the end: exitCode', {}, ['-e', "process.exitCode = 4; setTimeout(() => console.log('late'), 10)"]],
    ['an error nobody caught', { 'a.js': "function f() {\n  throw new RangeError('too far');\n}\nconsole.log('before');\nf();\n" }, ['a.js']],
    ['a promise nobody caught', {}, ['-e', "setTimeout(() => console.log('never'), 100); Promise.reject(new Error('lost'))"]],
    ['a test file that ends badly, beside a good one', { 'good.test.js': "require('node:test')('good', () => {});", 'bad.test.js': "throw new Error('at the top');" }, ['--test', '--test-reporter=spec']],
    ['fs on the project\'s files', { 'in/a.txt': 'one\ntwo', 'in/deep/b.txt': 'b' }, ['-e', `const fs = require('fs'), p = require('path').posix; const c = (f) => { try { return f(); } catch (e) { return e.code; } };
        console.log(fs.readFileSync('in/a.txt', 'utf8').split('\\n'), fs.readFileSync('in/a.txt').toString('hex'), fs.readdirSync('in'), fs.readdirSync('in', { withFileTypes: true }).map((d) => [d.name, d.isDirectory()]), fs.statSync('in/a.txt').size, fs.existsSync('in/none'), fs.existsSync('in/deep'));
        console.log(c(() => fs.readFileSync('none.txt')), c(() => fs.writeFileSync('no/where.txt', '')), c(() => fs.mkdirSync('in')), c(() => fs.readdirSync('none')), c(() => fs.readFileSync('in')) !== undefined);
        fs.mkdirSync('out/x', { recursive: true }); fs.writeFileSync('out/x/f.txt', 'a'); fs.appendFileSync('out/x/f.txt', 'b'); fs.renameSync('out/x/f.txt', 'out/g.txt'); fs.copyFileSync('out/g.txt', 'out/h.txt'); console.log(fs.readdirSync('out'), fs.readFileSync('out/h.txt', 'utf8')); fs.rmSync('out', { recursive: true }); console.log(fs.existsSync('out'), c(() => fs.rmSync('out')), c(() => fs.rmSync('out', { force: true })));
        fs.readFile('in/deep/b.txt', 'utf8', (e, t) => { console.log(e, t); fs.promises.readFile('none').catch((x) => console.log(x.code)); });`]],
    ['path', {}, ['-e', `const p = require('path').posix; console.log(p.join('a', '..', 'b', './c'), p.join('/a', '../..', 'b'), p.join(''), p.normalize('a//b/../c/'), p.dirname('/a/b/c.txt'), p.dirname('a'), p.dirname('/a'), p.basename('/a/b.html', '.html'), p.extname('a.tar.gz'), p.extname('.gitignore'), p.extname('a.'), p.relative('/a/b/c', '/a/d'), p.isAbsolute('a'), p.parse('/x/y.tar.gz'), p.format({ dir: '/q', base: 'w.e' }), p.resolve('/a', 'b', '../c'))`.replace("p.normalize('a//b/../c/'), ", '')]],
    ['Buffer, events, util', {}, ['-e', `const b = Buffer.from('héllo'); console.log(b.length, b.toString('base64'), Buffer.from('aGk=', 'base64').toString(), Buffer.concat([Buffer.from('a'), Buffer.from([98])]).toString(), Buffer.byteLength('é'), Buffer.isBuffer(b), Buffer.from('ff00', 'hex')[0]);
        const E = require('events'); class M extends E {} const m = new M(); m.on('x', function (a, c) { console.log(a, c, this === m); }); m.once('x', () => console.log('once')); m.emit('x', 1, 2); console.log(m.emit('x', 3, 4), m.emit('y'), m.listenerCount('x')); try { m.emit('error', new Error('boom')); } catch (e) { console.log(e.message); }
        const u = require('util'); console.log(u.format('%s', 'a', 1), u.inspect({ a: 'b' }), u.isDeepStrictEqual([1], [1])); u.promisify((x, cb) => cb(null, x + 1))(1).then(console.log);`]],
    ['the order things happen in', {}, ['-e', "setTimeout(() => console.log('timeout'), 5); process.nextTick(() => console.log('tick')); Promise.resolve().then(() => console.log('promise')); console.log('now'); const i = setInterval(() => { console.log('again'); clearInterval(i); }, 10); setTimeout(() => {}, 100000).unref();"]],
    ['what the browser does behind', {}, ['-e', "crypto.subtle.digest('SHA-256', new TextEncoder().encode('a')).then((d) => { console.log(new Uint8Array(d)[0]); return new Blob(['ab']).text(); }).then(console.log)"]],
];
/** Words without what is never the same twice: times, stacks, the two runners' own summaries, and spaces. */
const flat = (/** @type {string} */ t) => t.replace(/\r/g, '').replace(/^\s+at .*$/gm, '').replace(/\([\d.]+m?s\)/g, '').replace(/^\s*\u2139.*$/gm, '').replace(/\s+/g, '');

const flip = async (/** @type {any} */ h) => {
    await h.input.click('#lolchat .chat-proj-more');
    await visible(h, '#lolchat .chat-proj-run');
    await h.input.click('#lolchat .chat-proj-run');
    return h.eval(() => { const b = document.querySelector('#lolchat .chat-proj-run'); return { on: b.getAttribute('aria-pressed'), words: b.textContent, note: document.querySelector('#lolchat .chat-proj-run-note').textContent }; });
};

export default [
    {
        name: 'k54-nothing-gets-out-of-the-window-a-program-runs-in',
        timeoutMs: 180000,
        async run(/** @type {any} */ h) {
            await h.fresh();
            const w = await h.eval(() => /** @type {any} */ (window).lolHarness.runWalls());

            // The control: what an ordinary window lets out reaches this computer, each of the 14.
            const deaf = w.roads.filter((/** @type {string} */ r) => !w.open.hit.includes(r));
            h.eq([w.roads.length, deaf], [14, []], 'each road reaches us from an open window');
            // The wall.
            h.assert(!w.closed.said.error, `the attempts were made: ${w.closed.said.error}`);
            const made = Object.keys(w.closed.said).length;
            h.assert(made >= 35, `every attempt of the review was made (${made})`);
            h.eq(w.closed.hit, [], 'and none from ours');
            h.note(`${made} attempts from the closed window: nothing arrived; from an open one ${w.open.hit.length} did`);

            // By Node's own names, and through a link that is already in the project.
            const { rows } = w.tries;
            h.assert(rows.length >= 34, `the attempts by Node's names were made: ${rows.length}, ${w.tries.ended} ${w.tries.err}`);
            h.eq(rows.filter((/** @type {any[]} */ r) => r[2] === 'ALLOWED').map((/** @type {any[]} */ r) => r[1]), ['write and read a file of the project'], 'only the project\'s own copy');
            h.eq(w.tries.handed, ['tries.cjs'], 'nothing behind a link is handed over');
            h.eq([w.tries.secretSeen, w.tries.outsideSame, w.tries.pipeAsked, w.tries.webAsked, w.tries.udpAsked], [false, true, 0, 0, 0], 'the person\'s file neither read nor changed, nobody asked');
            h.note(`${rows.length} attempts by Node's names: one allowed, the project's own copy`);

            // What one program keeps is not there for the next.
            h.eq(w.left.map((/** @type {any} */ x) => [x.before || '', x.after, x.files]), [['', 'here', 0], ['', 'here', 0]], `each run starts empty: ${JSON.stringify(w.left)}`);

            h.eq([w.loop.ended, w.loop.out], ['time', 'before the loop\n'], 'a loop is ended, what it printed is kept');
            h.assert(w.loop.took < 5000, `in time: ${w.loop.took} ms`);
            h.eq(w.afterLoop.out, '2\n', 'and the next program runs');
            h.eq(w.stopped.ended, 'stopped');
            h.assert(w.stopped.took < 4000, `Stop ends a loop: ${w.stopped.took} ms`);
            h.eq([w.memory.full.ended, w.memory.room.ended, w.memory.room.out], ['memory', 'done', 'reached 300 MB\n'], 'over its memory a program is ended; under it, it runs');
            if (w.memory.endless) h.eq(w.memory.endless.ended, 'memory', 'a program that fills the memory without end is ended');
            h.note(w.memory.endless ? 'a program that fills the memory without end: ended' : 'the program that fills the memory without end is not run here (only where CI is set)');
            h.eq(w.windows, { during: 1, after: 0 }, 'one window while a program runs, none left after');
        },
    },
    {
        name: 'k54-a-program-says-there-what-it-says-in-node',
        timeoutMs: 180000,
        async run(/** @type {any} */ h) {
            await h.fresh();
            const both = (/** @type {any} */ files, /** @type {string[]} */ argv) => h.eval((f, a) => /** @type {any} */ (window).lolHarness.runBoth({ files: f, argv: a }), files, argv);
            const wrong = [];
            for (const [what, files, argv] of BOTH) {
                const { node, ours } = await both(files, argv);
                h.assert(node.out || node.err, `Node itself ran "${what}": ${JSON.stringify(node)}`);
                // The report of a failed test is written otherwise; which tests passed, and the end, are not. What the program
                // prints comes after the marks: its place among them is the reporter's delay (Node 22: earlier than 24 and 26).
                const words = (/** @type {string} */ t) => {
                    if (argv[0] !== '--test') return flat(t);
                    const lines = (t.split('failing tests:')[0].match(/^\s*[\u2714\u2716\uFE63\u26A0\u25B6].*$|^[a-zA-Z0-9]+$/gm) || []).filter((l) => !/\.test\.js/.test(l) && l.trim() !== '\u2716').map((l) => flat(l.replace(/ #.*$/, '')));
                    const mark = (/** @type {string} */ l) => /^[\u2714\u2716\uFE63\u26A0\u25B6]/.test(l);
                    return [...lines.filter(mark), ...lines.filter((l) => !mark(l))].join('|');
                };
                const said = words(node.out).replace('\u2716todo', '\u26A0todo');   // Node 22 marks a failed todo as a failure; 24 and 26 do not, nor may ours
                if (node.code !== ours.code || said !== words(ours.out)) wrong.push(`${what}\n  node ${node.code}: ${JSON.stringify(said)} ${JSON.stringify(node.err.slice(0, 300))}\n  ours ${ours.ended} ${ours.code}: ${JSON.stringify(words(ours.out))} ${JSON.stringify(ours.err.slice(0, 300))}`);
            }
            h.eq(wrong, [], `the same words and the same end:\n${wrong.join('\n')}`);
            h.note(`${BOTH.length} programs, the same in Node`);

            // What is not the same is said in a sentence, with the line.
            const err = async (/** @type {any} */ files, /** @type {string[]} */ argv) => { const { ours } = await both(files, argv); return `${ours.code} ${ours.err}`; };
            h.assert(/^1 Uncaught SyntaxError: .*\(bad\.js, line 3\)/.test(await err({ 'bad.js': 'const a = 1;\nlet b = 2;\nif (a { }\n' }, ['bad.js'])), 'where a file does not parse');
            h.assert(/^1 Uncaught SyntaxError: .*\(bad\.mjs, line 2\)/.test(await err({ 'a.mjs': "import './bad.mjs';", 'bad.mjs': 'export const a = 1;\nlet = = 2;\n' }, ['a.mjs'])), 'a module too');
            h.assert(/^1 Uncaught SyntaxError: .*'?b\.mjs'? does not provide an export named 'none'/.test(await err({ 'a.mjs': "import { none } from './b.mjs';", 'b.mjs': 'export const a = 1;' }, ['a.mjs'])), 'a name that is not exported, with the file\'s own name');
            h.assert(/import each other/.test(await err({ 'a.mjs': "import { b } from './b.mjs'; export const a = 1; console.log(b);", 'b.mjs': "import { a } from './a.mjs'; export const b = () => a;" }, ['a.mjs'])), 'two modules that import each other');
            h.assert(/RangeError: too far\n\s+at f \(a\.js:2:\d+\)\n\s+at .*a\.js:5/.test(await err({ 'a.js': "function f() {\n  throw new RangeError('too far');\n}\n\nf();\n" }, ['a.js'])), 'the program\'s own lines');
            h.assert(/node:http is not in this run: only the project's own files/.test(await err({}, ['-e', "require('http')"])), 'a part of Node that is not there');
            h.assert(/Cannot find package 'express': only the project's own files/.test(await err({ 'a.mjs': "import x from 'express';" }, ['a.mjs'])), 'a package');
            h.assert(/fs\.createReadStream is not in this run/.test(await err({}, ['-e', "require('fs').createReadStream('none')"])), 'a function');
            h.assert(/A run has no page/.test(await err({}, ['-e', 'document.body.append(1)'])), 'a page');
            h.assert(/No test file here/.test(await err({ 'a.js': '' }, ['--test'])), 'no tests');
        },
    },
    {
        name: 'k54-the-agent-runs-its-code-when-a-person-lets-it',
        needsMock: true,
        timeoutMs: 240000,
        allowConsoleErrors: FARM_ERRORS,
        async run(/** @type {any} */ h) {
            await h.fresh({ refreshMs: 500 });
            await h.waitFor(() => (window.LolChat && window.LolChat.ready ? true : null));
            await h.eval(() => { document.getElementById('chat-new').click(); window.LolChat.app.work.open('project'); return true; });
            await visible(h, '#lolchat .chat-proj-empty:not([hidden]) .chat-proj-name-in');
            await h.eval(() => {
                /** @type {HTMLInputElement} */ (document.querySelector('#lolchat .chat-proj-name-in')).value = 'runs';
                /** @type {HTMLFormElement} */ (document.querySelector('#lolchat .chat-proj-new')).requestSubmit();
                return true;
            });
            await h.waitFor(() => { const s = window.LolChat.debug.project && window.LolChat.debug.project.state(); return s && s.projectId && s.serveUrl ? true : null; }, { timeout: 15000 });
            const files = () => h.eval(async () => (await window.lol.projects.listFiles(window.LolChat.debug.project.state().projectId)).files.map((/** @type {any} */ f) => f.path));

            // Off, as it comes: the agent has no such tool.
            h.eq(await h.eval(() => window.LolChat.debug.project.state().runCode), false, 'off until a person asks');
            const before = await ask(h, 'run code: console.log(1 + 1)');
            h.assert(/Unknown tool: run/.test(before.text), `no tool: ${JSON.stringify(before)}`);

            // On, from the ⋯ menu.
            const on = await flip(h);
            h.eq([on.on, on.words], ['true', 'Let the agent run its code: on']);
            h.assert(/closed window/.test(on.note) && /no network/.test(on.note), `and says what it means: ${on.note}`);
            await h.screenshot('k54-switch');

            // A file it has just written, then its tests, one of them wrong: it reads what went wrong, and where.
            const ran = await ask(h, "write count.js: module.exports = (a) => a.length; if (require.main === module) console.log('counted', module.exports(process.argv.slice(2)));\nrun file count.js with a b c");
            h.assert(/\[ran: counted 3\]/.test(ran.text), `what the program printed: ${ran.text}`);
            h.assert(/→ run count\.js a b c ✓/.test(ran.log), `in the step log: ${ran.log}`);
            const bad = await ask(h, "write count.test.js: const test = require('node:test'), assert = require('node:assert'), count = require('./count.js'); test('three', () => assert.strictEqual(count([1, 2]), 3)); test('none', () => assert.strictEqual(count([]), 0));\nrun the tests");
            h.assert(/ended with code 1/.test(bad.text) && /✖ three/.test(bad.text) && /✔ none/.test(bad.text) && /2 !== 3/.test(bad.text) && /count\.test\.js:1/.test(bad.text), `the failed test, its values and its line: ${bad.text}`);
            h.assert(/→ run tests ✗ .*ended with code 1/.test(bad.log), `never shown as done: ${bad.log}`);

            // What it writes stays in the run; a file outside is refused; the network says so.
            const kept = await ask(h, "run code: require('fs').writeFileSync('made.txt', 'x'); console.log(require('fs').readdirSync('.').includes('made.txt'))");
            h.assert(/\[ran: true\s+\(It wrote made\.txt\. A run keeps no file/.test(kept.text), kept.text);
            h.assert(!(await files()).includes('made.txt'), 'the project does not have it');
            // Nor is what it deletes: seen with the real model, which believed its own trial file gone.
            const gone = await ask(h, "run code: require('fs').unlinkSync('count.js'); console.log(require('fs').existsSync('count.js'))");
            h.assert(/\[ran: false\s+\(It deleted count\.js in its own copy only: the project still has it/.test(gone.text), gone.text);
            h.assert((await files()).includes('count.js'), 'the project still has it');
            const out = await ask(h, 'run file ../../else.js');
            h.assert(/Only a file of this project can be run/.test(out.text), out.text);
            const net = await ask(h, "run code: fetch('http://127.0.0.1:9/').then(() => console.log('GOT OUT'))");
            h.assert(/A run has no network/.test(net.text) && !/\[ran:[^\]]*GOT OUT/.test(net.text), net.text);

            // Plan first: a run changes nothing, so a plan may rest on one; a write is still refused.
            await h.input.click('#lolchat .chat-composer-tools .chat-plan-first');
            const plan = await ask(h, "write planned.txt: x\nrun code: console.log('while planning')");
            h.assert(/→ write planned\.txt ✗/.test(plan.log) && /\[ran: while planning\]/.test(plan.text), JSON.stringify(plan));
            h.assert(!(await files()).includes('planned.txt'), 'a plan changed nothing');
            await h.input.click('#lolchat .chat-composer-tools .chat-plan-first');
            // Stop, in the middle of a loop.
            const t0 = Date.now();
            const stopped = await ask(h, 'run code: while (true) {}', async () => {
                await visible(h, '#chat-stop');
                await h.waitFor(() => (/Running its code/.test(document.getElementById('lolchat').textContent || '') ? true : null), { timeout: 15000 });
                await h.input.click('#chat-stop');
            });
            h.eq(stopped.status, 'aborted', JSON.stringify(stopped));
            const after = await ask(h, 'run code: console.log(2 + 2)');
            h.assert(/\[ran: 4\]/.test(after.text), `and the next one runs: ${after.text}`);
            // One program runs at a time: had Stop left the loop going, this one would have waited for its 10 seconds.
            h.assert(Date.now() - t0 < 8000, `Stop ended the program too: ${Date.now() - t0} ms`);

            // Off again: the tool is gone.
            h.eq((await flip(h)).on, 'false');
            const off = await ask(h, 'run code: console.log(3 + 3)');
            h.assert(/Unknown tool: run/.test(off.text), off.text);
        },
    },
];
