// @ts-check
// The skills LlmOnLan ships for the coding agent (assets/skills, seeded into DATA_DIR/skills; LOLVIBE_SKILLS_PLAN
// rules 1 and 4, step 5): each is one SKILL.md of at most 10 KB with its name and description, sends the agent to no
// file beside it (the project fence refuses reading DATA_DIR/skills, studio.ts), and one adapted from another project
// carries that project's LICENSE. webxr-quest alone has a page beside it, which the tool `files` copies (agentFiles.ts ▸ broughtBy). Naming LICENSE or NOTICE in an attribution is allowed: the agent has no need to open it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const SKILLS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets', 'skills');

export default (test) => {
  const names = fs.readdirSync(SKILLS).filter((n) => fs.statSync(path.join(SKILLS, n)).isDirectory());

  test('the bundled ones are the fourteen the docs name', () => {
    assert.deepEqual(names.sort(), ['agent-page', 'computer-box', 'computer-page', 'devices', 'graphify', 'motion', 'motion-3d', 'motion-matter', 'ponytail', 'shader-art', 'slides', 'solid', 'threejs', 'webxr-quest']);
  });

  // devices teaches the protocol of docs/examples/arduino/lol_serial (the Talk to a board template), a Code box and the
  // boxes by name: its sketch must keep that protocol, its Code box must run, and each box key must be one the app has.
  // (Both sketches were type-checked with g++ against an Arduino/WiFi/PubSubClient stub, 2026-12-14; no board compile here.)
  test('devices keeps the Computer\'s protocol, and its Code box and box keys work', async () => {
    const md = fs.readFileSync(path.join(SKILLS, 'devices', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
    const ino = (md.match(/```cpp\n([\s\S]*?)```/) || [])[1] || '';
    assert.match(ino, /Serial\.begin\(115200\)/);
    assert.match(ino, /Serial\.print\("\{\\"temp\\":"\)/, 'a reading is one JSON object');
    assert.match(ino, /Serial\.println\("\}"\)/, 'ended by println: one line');
    assert.match(ino, /cmd == "led 1"/);
    assert.doesNotMatch(ino, /\bdelay\s*\(/, 'loop() never blocks');
    // Its ESP32 on the farm's bus (lol_mqtt's patterns; bench round 1 wrote String topics into publish() and answered on
    // the topic it listened to): .c_str() at every call, port 1883 as user lol, no publish on the topic it subscribes to.
    const wifi = [...md.matchAll(/```cpp\n([\s\S]*?)```/g)].map((m) => m[1])[1] || '';
    assert.match(wifi, /#include <PubSubClient\.h>/);
    assert.match(wifi, /setServer\(FARM_HOST, 1883\)/);
    assert.match(wifi, /mqtt\.connect\(id\.c_str\(\), "lol", FARM_PASSWORD\)/);
    for (const m of wifi.matchAll(/mqtt\.(publish|subscribe)\((\w+)\.c_str\(\)/g)) assert.ok(m[1] === 'publish' ? m[2] !== 'ledTopic' : m[2] === 'ledTopic', `${m[0]}: never publish on the topic it listens to`);
    assert.equal([...wifi.matchAll(/mqtt\.(publish|subscribe)\(/g)].length, 2, 'one publish, one subscribe, both with .c_str()');
    assert.equal([...wifi.matchAll(/mqtt\.(publish|subscribe)\(\w+\.c_str\(\)/g)].length, 2);
    const body = (md.match(/```js\n([\s\S]*?)```/) || [])[1] || '';
    const run = (inputs) => new vm.Script(`(function (inputs) {\n${body}\n})`).runInNewContext({})(inputs);
    assert.equal(run({ in: [{ temp: 27.25 }] }), '## 27.3 °C\nToo warm: open a window.');
    assert.equal(run({ in: [{ temp: 20 }] }), '## 20.0 °C\nFine.');
    assert.equal(run({ in: [] }), 'Waiting for the board…');
    const { EXAMPLES } = await import('../../../renderer/chat/computer/examples/index.mjs');
    const keys = new Set(EXAMPLES.map((e) => e.key));
    const mcp = md.slice(md.indexOf('`add_box`'), md.indexOf('`connect_boxes`'));
    const named = [...mcp.matchAll(/`([a-z][\w-]*)`/g)].map((m) => m[1]).filter((k) => k !== 'add_box');
    assert.deepEqual(named, ['receive', 'code', 'markdown', 'send']);
    for (const k of named) assert.ok(keys.has(k), `${k} is not a box type list_box_types gives`);
  });

  // computer-box teaches the Computer's MCP tools and box keys by name: each must be one the app has, or the agent
  // calls a tool that is not there (the drawing itself is the harness's k43).
  test('computer-box names only the MCP tools and box types the Computer has', async () => {
    const md = fs.readFileSync(path.join(SKILLS, 'computer-box', 'SKILL.md'), 'utf8');
    const mcp = fs.readFileSync(path.join(SKILLS, '..', '..', 'src', 'main', 'mcp.ts'), 'utf8');
    const tools = new Set([...mcp.slice(mcp.indexOf('export const TOOLS')).matchAll(/\{ name: '(\w+)'/g)].map((m) => m[1]));
    const named = [...md.matchAll(/`(\w+_\w+)`/g)].map((m) => m[1]).filter((n) => /^(list|open|new|read|add|connect|set|run)_/.test(n));
    assert.ok(named.length >= 8, `the tools it names: ${named}`);
    for (const n of named) assert.ok(tools.has(n), `${n} is not one of the Computer's MCP tools (${[...tools]})`);
    const { EXAMPLES } = await import('../../../renderer/chat/computer/examples/index.mjs');
    const keys = new Set(EXAMPLES.map((e) => e.key));
    const step = md.slice(md.indexOf('`add_box`'), md.indexOf('`connect_boxes`'));
    const types = [...step.matchAll(/`([a-z][\w-]*)`/g)].map((m) => m[1]).filter((k) => !['add_box', 'type', 'list_box_types'].includes(k));
    assert.ok(types.length >= 8, `the types it names: ${types}`);
    for (const k of types) assert.ok(keys.has(k), `${k} is not a box type list_box_types gives`);
  });

  // webxr-quest's pages, the one of its SKILL.md and the two beside it (hands.html, the finished scene; hands-start.html, a small one on the same
  // hands), are copied as they are into a person's project: each three.js name and addon they use must be in the bundle, their code must compile, and the button must ask in the click itself. (They run on a stand-in
  // for the headset: docs/spike/ide/pictures/xr-check.js, and xr-look.js for the hands.)
  test('webxr-quest: its code compiles, on what our three.js r187 really has, and asks for the session first in the click', () => {
    const md = fs.readFileSync(path.join(SKILLS, 'webxr-quest', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
    const lib = path.join(SKILLS, '..', 'three-r187');
    const module = fs.readFileSync(path.join(lib, 'three.module.js'), 'utf8'); const core = fs.readFileSync(path.join(lib, 'three.core.js'), 'utf8');
    const has = new Set([...(module + core).matchAll(/^export \{([^}]*)\}/gm)].flatMap((m) => m[1].split(',').map((n) => n.trim().split(' as ').pop())));
    const [html, start] = ['hands.html', 'hands-start.html'].map((f) => fs.readFileSync(path.join(SKILLS, 'webxr-quest', f), 'utf8').replace(/\r\n/g, '\n'));
    const codeOf = (/** @type {string} */ text) => (text.match(/<script type="module">\n([\s\S]*?)<\/script>/) || [])[1];
    const page = codeOf(md); const withHands = codeOf(html); const small = codeOf(start); const pieces = [...md.matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1]);
    assert.equal(pieces.length, 1, 'the hit test');
    for (const code of [page, withHands, small, ...pieces]) {
      new vm.Script(`(async () => {${code.replace(/^import .*$/gm, '')}})`);
      for (const [, n] of code.matchAll(/\bTHREE\.([A-Z]\w+)/g)) assert.ok(has.has(n), `THREE.${n} is not in r187`);
      for (const [, n] of code.matchAll(/renderer\.xr\.(\w+)/g)) assert.match(module + core, new RegExp(`this\\.${n} = |\\b${n}\\(`), `renderer.xr.${n} is not in r187`);
    }
    for (const [, f] of (md + html).matchAll(/three\/addons\/([\w/]+\.js)/g)) assert.ok(fs.existsSync(path.join(lib, f)), `${f} is not in the bundle`);
    for (const code of [page, withHands]) {
      const click = code.slice(code.indexOf('.onclick = '));
      assert.ok(click.indexOf('await') === click.indexOf('await navigator.xr.requestSession('), 'nothing is awaited before the session is asked for: the click would be over');
      assert.match(code, /depthSensing: \{ usagePreference: \["gpu-optimized"\], dataFormatPreference: \[\] \}/, 'what three.js r187 needs to hide things by itself');
      assert.doesNotMatch(code, /requiredFeatures/, 'a refused required feature opens nothing');
      assert.match(code, /await navigator\.xr\?\.isSessionSupported\(/, 'a browser without WebXR (Safari, Firefox): guarded inside the function, or a page with one button stops there and draws nothing');
      assert.match(code, /real = renderer\.xr\.getDepthSensingMesh\(\);[^\n]*\n\s*if \(real\) \{[^}]*real\.material\.colorWrite = false/, 'the line that makes the depth drawn');
    }
    // r187's own shader for the room's depth writes no colour: WebGL 2 then refuses the drawing unless colour is masked, and nothing is hidden.
    const depthShader = module.slice(module.indexOf('const _occlusion_fragment'), module.indexOf('class WebXRDepthSensing'));
    assert.ok(depthShader.includes('gl_FragDepth') && !depthShader.includes('gl_FragColor'), 'three.js has changed its depth shader: is the line below still needed?');
    // What the skill says of the page with the hands: the way to it, how many lines it reads (parts 1 and 2), and the names part 1 gives a scene.
    for (const f of ['hands.html', 'hands-start.html']) assert.ok(md.includes(`\`skill:webxr-quest/${f}\``));
    for (const h of [html, start]) assert.doesNotMatch(h, /https?:\/\/|@import|\burl\(/, 'nothing from the internet');
    // The two pages differ by their scene, their title and the lines that present them: a correction made in one is made in the other.
    const but = (/** @type {string} */ h) => h.replace(/<title>.*?<\/title>/, '').replace(/(<script type="module">\n)(?:\/\/.*\n)+/, '$1').replace(/(= 2\. THE SCENE =+\n)[\s\S]*?(?=\/\/ =+ 3\. )/, '$1');
    // A sprite in a scene (a planet's name, in a page a model wrote, 2027-01-01): three.js throws at the first ray that has no camera, and the drawing stops for good.
    assert.match(but(html), /^ray\.camera = camera;/m);
    assert.ok(but(html).length > 20000); assert.equal(but(start), but(html), 'hands-start.html is hands.html with another scene');
    const at = (/** @type {string} */ title) => { const i = start.split('\n').findIndex((l) => l.includes(`= ${title} =`)); assert.ok(i > 0, title); return i; };
    const [one, two, three] = ['1. WHAT A SCENE IS MADE WITH', '2. THE SCENE', '3. THE HANDS'].map(at); const limit = Number((md.match(/`limit: (\d+)`/) || [])[1]);
    assert.ok(limit > three && limit - three < 20, `part 3 starts at line ${three + 1}, and the skill reads ${limit}`);
    const made = start.split('\n').slice(one, two).join('\n'); const given = md.slice(md.indexOf('Set `TABLE`'), md.indexOf('Metres, within reach'));
    for (const n of ['take', 'touch', 'near', 'addButton', 'light', 'piece', 'paint', 'lathe', 'cut', 'label', 'solids', 'handle', 'everyFrame']) {
      assert.match(given, new RegExp(`\\b${n}\\b`), `the skill does not name ${n}`);
      assert.match(made, new RegExp(`^(?:const|let|function) ${n}\\b`, 'm'), `part 1 does not make ${n}`);
    }
    // Another scene in place of ours needs no name of ours: parts 1, 3, 4 and 5 compile and use nothing that only part 2 made.
    const rest = but(html);
    for (const h of [html, start]) {
      const scene = h.slice(h.indexOf('// ============================== 2.'), h.indexOf('// ============================== 3.'));
      assert.match(scene, /^const TABLE = true;[^\n]*\nconst RADIUS = [\d.]+;[^\n]*\n\{[^\n]*\n[\s\S]*\n\}\n\n?$/m, 'TABLE and RADIUS, then a block of its own');
      for (const [, n] of scene.matchAll(/^(?:const|let|function) (\w+)/gm)) if (!['TABLE', 'RADIUS'].includes(n)) assert.doesNotMatch(rest.replace(/\/\/.*$/gm, ''), new RegExp(`(?<![\\w.])${n}\\(`), `another part calls ${n}, which the scene makes`);
    }
  });

  // computer-page teaches the page's library: its page must import what the library exports, and each step it names must be
  // what the Computer says (the run itself is the harness's k46).
  test('computer-page: its page is a module that compiles, on the library\'s own exports and the tool\'s own words', async () => {
    const md = fs.readFileSync(path.join(SKILLS, 'computer-page', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
    const lib = fs.readFileSync(path.join(SKILLS, '..', 'agent-page', 'lol-computer.mjs'), 'utf8');
    const has = new Set([...lib.matchAll(/^export async function (\w+)/gm)].map((m) => m[1]));
    for (const m of md.matchAll(/import \{ ([^}]+) \} from '\/lol-computer\.mjs'/g)) for (const n of m[1].split(', ')) assert.ok(has.has(n), `${n} is not in the library`);
    const page = (md.match(/<script type="module">\n([\s\S]*?)<\/script>/) || [])[1];
    new vm.Script(`(async () => {${page.replace(/^import .*$/m, '')}})`);
    const tools = fs.readFileSync(path.join(SKILLS, '..', '..', 'renderer', 'chat', 'computer', 'mcp-tools.mjs'), 'utf8');
    for (const k of ['run:', 'what:', 'inputs:', 'outputs:']) assert.ok(tools.slice(tools.indexOf('const names = (')).split('\n')[0].includes(k), `list_graphs gives ${k}`);
  });

  for (const name of names) {
    test(`${name} is one SKILL.md of at most 10 KB, named, described, self-contained, licensed`, () => {
      const file = path.join(SKILLS, name, 'SKILL.md');
      const md = fs.readFileSync(file, 'utf8');
      assert.ok(fs.statSync(file).size <= 10240, `${name}: ${fs.statSync(file).size} bytes`);
      const head = md.match(/^---\r?\n([\s\S]*?)\r?\n---/);
      assert.ok(head, `${name}: no front matter`);
      assert.match(head[1], new RegExp(`^name: ${name}$`, 'm'), `${name}: its name is its folder's`);
      assert.match(head[1], /^description: \S/m, `${name}: no description`);
      // A path into the skill's own folder, or a relative link: the agent would try to read it, and the fence refuses.
      const beside = md.match(/\b(references|scripts|templates|examples|assets)\/[\w.-]+|\]\((?!https?:|#|\/)[^)\s]+\)/);
      assert.equal(beside, null, `${name}: names a file beside it: ${beside && beside[0]}`);
      if (/adapted from/i.test(md)) assert.ok(fs.existsSync(path.join(SKILLS, name, 'LICENSE')), `${name}: adapted, without its LICENSE`);
    });
  }
};
