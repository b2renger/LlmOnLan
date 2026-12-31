// @ts-check
// K5-U1 (addendum KE-2, KE-3): the CREATIVE PRESETS — "p5.js sketch", "three.js scene", "SVG",
// "HTML page", "Markdown view" and the four "Write a …" Instructions. PURE: data, `t()` and a few
// small functions, so the tutorial's checkpoints (computer/tutorial/check.mjs, PURE) can ask
// "is this part a p5.js sketch?" in Node.
//
// FROZEN at the kickoff: the nine preset ids, which part type each one places, which group it lives
// in, its `match` keys, and the signatures of `creativePresets`, `presetOf`, `presetTitle`. U1 owns
// the starter code, the sizes, the glyphs and the keywords.
//
// WHY PRESETS AND NOT NEW PART TYPES. A p5.js sketch IS a Preview in `mode:'p5'` with code in it —
// the same run path, the same one sandbox guest, the same Save. A new type would be a second door
// to the same guest, a migration the day someone wants to switch a box from SVG to HTML, and a
// part type the engine knows by name. A preset is a row of DATA: a type plus the settings that
// make it that box. Every graph ever saved with a `preview` or a `render` keeps opening, because
// nothing about either type changed. (Addendum KE-2 records the decision.)
//
// THE STARTERS ARE ORDINARY CODE. Each one is what a tutorial or a model would write — p5 global
// mode with `setup()`/`draw()`, the three.js manual's first scene with `document.body.appendChild`
// — not code bent to fit our guest. What makes them draw in the guest is `shapeForGuest`
// (graph/unfence.mjs), so a starter that draws proves a model's sketch of the same shape will too.
//
// NOTHING HERE MAY CONTAIN a lint-forbidden token even inside a string: no `fetch(`, no
// `setInterval(`, no `innerHTML =`, no `eval(`, no `new Function(`, no `document.write`, no
// `blob:` (chat-lint rules 1, 2, 11, 13 scan string literals too).

import { t } from '../../core/i18n.mjs';
import '../../strings/parts-creative.en.mjs';
import { FOUND_SCHEMA } from '../found.mjs';

/** @typedef {import('../../core/types.mjs').PartPreset} PartPreset */

/** The preset ids, frozen. Lessons (`preset:'svg'`), the ＋ menu (`data-entry="svg"`) and the
 * harness all spell them this way. None may equal a part type. */
export const CREATIVE_PRESET_IDS = Object.freeze([
  'p5', 'three', 'svg', 'html', 'markdown', 'graph',
  'write-p5', 'write-three', 'write-svg', 'write-html',
  'describe-image', 'write-code', 'write-laya',
  // docs/plans/COMPUTER_SENSES_PLAN.md step 1.
  'where-is-it',
  // docs/archive/plans/COMPUTER_VOICE_PLAN.md (2026-10-12): a p5 face for a Converse box (§4's sketch, grown).
  'voice-face',
  // docs/plans/COMPUTER_SENSES_PLAN.md step 2: a p5 sketch that listens to a Watch box.
  'follow-hand',
]);

/** The answer shape of "Write a Laya question": what a Classify box's `question` port reads. */
export const LAYA_QUESTION_SCHEMA = JSON.stringify({
  type: 'object',
  properties: {
    question: { type: 'string' },
    options: { type: 'array', items: { type: 'string' } },
  },
  required: ['question', 'options'],
}, null, 2);

/** What each creative box holds before anyone touches it. It must DRAW on the first ▶ with no
 * farm at all — that is the acceptance (KE-3). */
export const STARTER = Object.freeze({
  // COMPUTER_LIVE_PLAN decision 6: the p5 starter reacts to the mouse and a key. The picture of
  // its first frame is unchanged (no button is down when it is taken), so it still draws with no
  // farm and no Live; press Live and the same code answers the pointer.
  p5: [
    '// A ball that bounces off the walls.',
    '// Change a number: the picture redraws as you type.',
    '// Press Live on this box and it moves for real: hold the mouse',
    '// button down and the ball follows the pointer (mouseX, mouseY);',
    '// press any key and it turns back.',
    'let x = 120;',
    'let y = 80;',
    'let dx = 3;',
    'let dy = 2;',
    'const r = 28;',
    '',
    'function setup() {',
    '  createCanvas(400, 300);',
    '  noStroke();',
    '}',
    '',
    'function draw() {',
    '  background(245, 240, 230);',
    '  fill(230, 90, 60);',
    '  circle(x, y, r * 2);',
    '  if (mouseIsPressed) {',
    '    x += (constrain(mouseX, r, width - r) - x) * 0.2;',
    '    y += (constrain(mouseY, r, height - r) - y) * 0.2;',
    '  } else {',
    '    x += dx;',
    '    y += dy;',
    '  }',
    '  if (x < r) dx = Math.abs(dx);',
    '  if (x > width - r) dx = -Math.abs(dx);',
    '  if (y < r) dy = Math.abs(dy);',
    '  if (y > height - r) dy = -Math.abs(dy);',
    '}',
    '',
    'function keyPressed() {',
    '  dx = -dx;',
    '  dy = -dy;',
    '}',
  ].join('\n'),
  // …and the three.js starter can be explored: `lol.orbit(camera)` (K-7, sandbox/runner.html) is
  // the first-party camera control — a harmless no-op in the picture, drag/zoom/pan when Live.
  three: [
    '// A cube that spins. THREE is already loaded: no import needed.',
    '// Press Live on this box, then drag to turn around the cube,',
    '// scroll to zoom and right-drag to pan: lol.orbit(camera) does that.',
    'const scene = new THREE.Scene();',
    'scene.background = new THREE.Color(0x1f1f23);',
    '',
    'const camera = new THREE.PerspectiveCamera(50, 400 / 300, 0.1, 100);',
    'camera.position.z = 4;',
    'lol.orbit(camera);',
    '',
    'const renderer = new THREE.WebGLRenderer({ antialias: true });',
    'renderer.setSize(400, 300);',
    'document.body.appendChild(renderer.domElement);',
    '',
    'const cube = new THREE.Mesh(',
    '  new THREE.BoxGeometry(1.4, 1.4, 1.4),',
    '  new THREE.MeshNormalMaterial()',
    ');',
    'cube.rotation.set(0.5, 0.7, 0);',
    'scene.add(cube);',
    '',
    'function animate() {',
    '  requestAnimationFrame(animate);',
    '  cube.rotation.x += 0.01;',
    '  cube.rotation.y += 0.015;',
    '  renderer.render(scene, camera);',
    '}',
    'animate();',
  ].join('\n'),
  svg: [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">',
    '  <rect width="400" height="300" fill="#f5efe4"/>',
    '  <circle cx="300" cy="80" r="40" fill="#f2b134"/>',
    '  <path d="M0 240 Q100 150 200 225 T400 210 V300 H0 Z" fill="#5b8c5a"/>',
    '  <text x="28" y="52" font-family="sans-serif" font-size="24" fill="#333333">Hello, SVG</text>',
    '</svg>',
  ].join('\n'),
  html: [
    '<style>',
    '  .card { padding: 16px 20px; background: #fbf7ef; color: #222222; border-radius: 10px; }',
    '  .card h1 { color: #b0452f; margin: 0 0 6px; }',
    '</style>',
    '<div class="card">',
    '  <h1>Hello from the Computer</h1>',
    '  <p>This page is drawn in the sandbox: it cannot reach the network or your files.</p>',
    '  <ul>',
    '    <li>Change these words</li>',
    '    <li>Wire an Instruction into this box to let the model write the page</li>',
    '  </ul>',
    '</div>',
  ].join('\n'),
  // docs/archive/plans/COMPUTER_VOICE_PLAN.md §4: a face for a Converse box. It listens with lol.on(...) — the
  // conversation's state, your voice and the bot's — and draws a head that breathes while it
  // listens, closes its eyes while it thinks and moves its mouth with the voice. Without Live (or
  // with no conversation) it draws the head at rest.
  'voice-face': [
    '// A face for a Converse box. Press Live on this box, then Start on Converse.',
    '// lol.on(...) hears the conversation: its state, your voice, the bot\'s voice.',
    "let state = 'idle';",
    'let you = 0;     // your voice, 0..1',
    'let mouth = 0;   // the bot\'s voice, 0..1',
    "let said = '';   // the sentence being said",
    '',
    "lol.on('*', (e) => { state = e.state; });",
    "lol.on('user.level', (e) => { you = e.level; });",
    "lol.on('bot.level', (e) => { mouth = e.level; });",
    "lol.on('bot.sentence', (e) => { said = e.text; });",
    "lol.on('listening', () => { said = ''; mouth = 0; });",
    '',
    'function setup() {',
    '  createCanvas(400, 300);',
    '  noStroke();',
    '  textAlign(CENTER, CENTER);',
    '}',
    '',
    'function draw() {',
    '  background(24, 24, 27);',
    "  const busy = state === 'thinking' || state === 'transcribing';",
    "  const breath = state === 'listening' ? 6 * sin(frameCount / 20) : 0;",
    '  const r = 140 + breath + 120 * you;',
    '  fill(busy ? 113 : 228, busy ? 113 : 228, busy ? 122 : 231);',
    '  circle(width / 2, height / 2 - 10, r);',
    '  fill(24, 24, 27);',
    "  const eye = state === 'thinking' ? 2 : 14;",
    '  ellipse(width / 2 - 28, height / 2 - 30, 12, eye);',
    '  ellipse(width / 2 + 28, height / 2 - 30, 12, eye);',
    '  rect(width / 2 - 24, height / 2 + 10, 48, 3 + 40 * mouth, 6);',
    '  fill(161, 161, 170);',
    '  textSize(12);',
    '  text(state, width / 2, height - 36);',
    '  textSize(11);',
    '  text(said.slice(0, 60), width / 2, height - 16);',
    '}',
  ].join('\n'),
  // docs/plans/COMPUTER_SENSES_PLAN.md step 2: what a Watch box sees, in a sketch. It draws with the tip of the first
  // finger; with any other thing to look for, with the middle of the first thing found.
  'follow-hand': [
    '// Draw with your finger. Press Live on this box, then Start on a Watch box.',
    "// lol.on('watch', ...) hears what the camera sees, picture after picture.",
    '// Every place is a part of the picture, 0 to 1: times width, times height.',
    'let trail = [];',
    'let size = 14;',
    '',
    "lol.on('watch', (e) => {",
    '  const f = e.found[0];             // the first thing found, if there is one',
    '  if (!f) return;',
    '  const p = f.points || {};',
    '  const tip = p.index_finger_tip || { x: f.x + f.w / 2, y: f.y + f.h / 2 };',
    '  trail.push(tip);',
    '  if (trail.length > 60) trail.shift();',
    '  if (p.thumb_tip && p.index_finger_tip) {',
    '    // thumb and finger apart: a thick line; pinched: a thin one',
    '    size = 4 + 120 * dist(p.thumb_tip.x, p.thumb_tip.y, tip.x, tip.y);',
    '  }',
    '});',
    '',
    'function setup() {',
    '  createCanvas(400, 300);',
    '  textAlign(CENTER, CENTER);',
    '}',
    '',
    'function draw() {',
    '  background(24, 24, 27);',
    '  noStroke();',
    '  trail.forEach((p, i) => {',
    '    fill(16, 185, 129, map(i, 0, trail.length, 20, 255));',
    '    circle(p.x * width, p.y * height, size);',
    '  });',
    '  if (!trail.length) {',
    '    fill(161, 161, 170);',
    "    text('Show me your hand', width / 2, height / 2);",
    '  }',
    '}',
  ].join('\n'),
  markdown: [
    '# A markdown view',
    '',
    'Write **markdown** here, or wire an Instruction into this box and its answer shows up formatted.',
    '',
    '- lists',
    '- tables',
    '- `code`',
  ].join('\n'),
  // Owner, 2026-09-28: a graph in graphify's graph.json shape (networkx node-link), small enough to
  // read — what the `graphify` skill makes the IDE's model write. Colour = community; a dashed link
  // is INFERRED, a solid one EXTRACTED.
  graph: JSON.stringify({
    directed: false,
    multigraph: false,
    graph: {},
    nodes: [
      { id: 'preview', label: 'Preview box', file_type: 'code', community: 0, community_name: 'The Computer' },
      { id: 'graph_view', label: 'graph-view.mjs', file_type: 'code', community: 0, community_name: 'The Computer' },
      { id: 'sandbox', label: 'Sandbox guest', file_type: 'code', community: 1, community_name: 'The sandbox' },
      { id: 'd3', label: 'd3 7.9', file_type: 'code', community: 1, community_name: 'The sandbox' },
      { id: 'skill', label: 'graphify skill', file_type: 'document', community: 2, community_name: 'The IDE' },
      { id: 'graph_json', label: 'graph.json', file_type: 'document', community: 2, community_name: 'The IDE' },
    ],
    links: [
      { source: 'preview', target: 'graph_view', relation: 'imports', confidence: 'EXTRACTED', confidence_score: 1.0 },
      { source: 'preview', target: 'sandbox', relation: 'calls', confidence: 'EXTRACTED', confidence_score: 1.0 },
      { source: 'graph_view', target: 'd3', relation: 'references', confidence: 'EXTRACTED', confidence_score: 1.0 },
      { source: 'sandbox', target: 'd3', relation: 'contains', confidence: 'EXTRACTED', confidence_score: 1.0 },
      { source: 'skill', target: 'graph_json', relation: 'references', confidence: 'EXTRACTED', confidence_score: 1.0 },
      { source: 'graph_json', target: 'graph_view', relation: 'shares_data_with', confidence: 'INFERRED', confidence_score: 0.85 },
    ],
    hyperedges: [],
  }, null, 2),
});

/** The presets, with their strings resolved NOW (a function, so a locale registered later is
 * honoured). Order within a group is `order`; groups are ordered by the catalogue.
 * @returns {PartPreset[]} */
export function creativePresets() {
  /** @param {string} mode @param {number} w @param {number} h */
  const show = (mode, w, h) => ({ mode, source: /** @type {any} */ (STARTER)[mode], w, h, locked: false });
  return [
    {
      id: 'p5', type: 'preview', group: 'show', order: 810, glyph: 'p5',
      label: t('parts.creativeP5Label'), title: t('parts.creativeP5Label'), desc: t('parts.creativeP5Desc'),
      keywords: ['processing', 'sketch', 'animation', 'draw', 'canvas', 'javascript', 'creative coding', 'render'],
      settings: show('p5', 400, 300), match: { mode: 'p5' }, size: { w: 380, h: 520 },
    },
    {
      id: 'three', type: 'preview', group: 'show', order: 820, glyph: '3D',
      label: t('parts.creativeThreeLabel'), title: t('parts.creativeThreeLabel'), desc: t('parts.creativeThreeDesc'),
      keywords: ['3d', 'webgl', 'cube', 'scene', 'javascript', 'threejs', 'render'],
      settings: show('three', 400, 300), match: { mode: 'three' }, size: { w: 380, h: 520 },
    },
    {
      id: 'svg', type: 'preview', group: 'show', order: 830, glyph: 'SVG',
      label: t('parts.creativeSvgLabel'), title: t('parts.creativeSvgLabel'), desc: t('parts.creativeSvgDesc'),
      keywords: ['vector', 'picture', 'drawing', 'illustration', 'image', 'graphic', 'render', 'renderer'],
      settings: show('svg', 400, 300), match: { mode: 'svg' }, size: { w: 380, h: 460 },
    },
    {
      id: 'html', type: 'preview', group: 'show', order: 840, glyph: '<>',
      label: t('parts.creativeHtmlLabel'), title: t('parts.creativeHtmlLabel'), desc: t('parts.creativeHtmlDesc'),
      keywords: ['web', 'page', 'webpage', 'website', 'site', 'browser', 'css', 'render', 'renderer'],
      settings: show('html', 400, 300), match: { mode: 'html' }, size: { w: 380, h: 520 },
    },
    {
      id: 'markdown', type: 'preview', group: 'show', order: 850, glyph: 'MD',
      label: t('parts.creativeMarkdownLabel'), title: t('parts.creativeMarkdownLabel'), desc: t('parts.creativeMarkdownDesc'),
      keywords: ['text', 'report', 'format', 'document'],
      settings: show('markdown', 320, 240), match: { mode: 'markdown' }, size: { w: 340, h: 400 },
    },
    {
      // Owner, 2026-09-28: node-link JSON (graphify's graph.json) as a d3-force graph. ▶ Live drags it.
      id: 'graph', type: 'preview', group: 'show', order: 860, glyph: '◎',
      label: t('parts.creativeGraphLabel'), title: t('parts.creativeGraphLabel'), desc: t('parts.creativeGraphDesc'),
      keywords: ['network', 'knowledge graph', 'graphify', 'nodes', 'links', 'edges', 'd3', 'force', 'json', 'map', 'render'],
      settings: show('graph', 400, 300), match: { mode: 'graph' }, size: { w: 380, h: 520 },
    },
    {
      id: 'write-p5', type: 'ask', group: 'think', order: 210, glyph: '✦',
      label: t('parts.writeP5Label'), title: t('parts.writeP5Label'), desc: t('parts.writeP5Desc'),
      keywords: ['code', 'generate', 'processing', 'sketch', 'animation', 'p5js'],
      settings: { instruction: t('parts.writeAskP5'), shape: 'text', code: 'p5' }, match: { code: 'p5' },
    },
    {
      id: 'write-three', type: 'ask', group: 'think', order: 220, glyph: '✦',
      label: t('parts.writeThreeLabel'), title: t('parts.writeThreeLabel'), desc: t('parts.writeThreeDesc'),
      keywords: ['code', 'generate', '3d', 'webgl', 'threejs'],
      settings: { instruction: t('parts.writeAskThree'), shape: 'text', code: 'three' }, match: { code: 'three' },
    },
    {
      id: 'write-svg', type: 'ask', group: 'think', order: 230, glyph: '✦',
      label: t('parts.writeSvgLabel'), title: t('parts.writeSvgLabel'), desc: t('parts.writeSvgDesc'),
      keywords: ['code', 'generate', 'vector', 'picture', 'drawing', 'image'],
      settings: { instruction: t('parts.writeAskSvg'), shape: 'text', code: 'svg' }, match: { code: 'svg' },
    },
    {
      id: 'write-html', type: 'ask', group: 'think', order: 240, glyph: '✦',
      label: t('parts.writeHtmlLabel'), title: t('parts.writeHtmlLabel'), desc: t('parts.writeHtmlDesc'),
      keywords: ['code', 'generate', 'web', 'page', 'webpage', 'website'],
      settings: { instruction: t('parts.writeAskHtml'), shape: 'text', code: 'html' }, match: { code: 'html' },
    },
    {
      // Owner, 2026-09-27: a Preview now hands on a PNG of what it drew, so a model can LOOK at its own
      // picture. This places an Instruction that asks for exactly that. It matches on its own question:
      // rewrite the question and it becomes a plain Instruction, titled as one.
      id: 'describe-image', type: 'ask', group: 'think', order: 245, glyph: '◉',
      label: t('parts.describeLabel'), title: t('parts.describeLabel'), desc: t('parts.describeDesc'),
      keywords: ['describe', 'look', 'see', 'vision', 'picture', 'image', 'critique', 'feedback', 'check'],
      settings: { instruction: t('parts.describeAsk'), shape: 'text' }, match: { instruction: t('parts.describeAsk') },
    },
    {
      // Owner, 2026-09-27: the code boxes are intimidating, so a model writes one from plain words.
      // The answer is a Code box's program (`code:'js'`), wired into that box's `code` port.
      id: 'write-code', type: 'ask', group: 'think', order: 246, glyph: '{}',
      label: t('parts.writeCodeLabel'), title: t('parts.writeCodeLabel'), desc: t('parts.writeCodeDesc'),
      keywords: ['code', 'generate', 'program', 'javascript', 'compute', 'count', 'calculate', 'transform'],
      settings: { instruction: t('parts.writeAskCode'), shape: 'text', code: 'js' }, match: { code: 'js' },
    },
    {
      // Owner, 2026-09-27: "the website and the keywords into a model that writes the Laya prompt".
      // Matches on its answer shape, so rewording the question keeps the title.
      id: 'write-laya', type: 'ask', group: 'think', order: 248, glyph: '?',
      label: t('parts.writeLayaLabel'), title: t('parts.writeLayaLabel'), desc: t('parts.writeLayaDesc'),
      keywords: ['laya', 'classify', 'question', 'options', 'categories', 'topics', 'prompt'],
      settings: { instruction: t('parts.writeLayaAsk'), shape: 'json', schema: LAYA_QUESTION_SCHEMA }, match: { schema: LAYA_QUESTION_SCHEMA },
    },
    {
      // COMPUTER_SENSES_PLAN step 1: a picture and a few words in, boxes out. It matches on its answer shape, so any
      // words keep the title; the rules about the boxes ride the system message (graph/bind.mjs planFor).
      id: 'where-is-it', type: 'ask', group: 'think', order: 247, glyph: '⌖',
      label: t('parts.whereLabel'), title: t('parts.whereLabel'), desc: t('parts.whereDesc'),
      keywords: ['find', 'locate', 'detect', 'object', 'box', 'bounding box', 'count', 'how many', 'vision', 'picture', 'image', 'photo'],
      settings: { instruction: t('parts.whereAsk'), shape: 'json', schema: FOUND_SCHEMA }, match: { schema: FOUND_SCHEMA }, size: { w: 380, h: 480 },
    },
    {
      // docs/archive/plans/COMPUTER_VOICE_PLAN.md: a p5 sketch that is a Converse box's face. It matches on its own code
      // (edit it and it is a plain p5.js sketch, as describe-image does with its question); a box
      // matching two presets takes the one with more keys (presetOf).
      id: 'voice-face', type: 'preview', group: 'show', order: 815, glyph: '◖',
      label: t('parts.creativeVoiceFaceLabel'), title: t('parts.creativeVoiceFaceLabel'), desc: t('parts.creativeVoiceFaceDesc'),
      keywords: ['voice', 'face', 'conversation', 'converse', 'avatar', 'bot', 'character', 'p5js', 'lol.on'],
      settings: { mode: 'p5', source: /** @type {any} */ (STARTER)['voice-face'], w: 400, h: 300, locked: false },
      match: { mode: 'p5', source: /** @type {any} */ (STARTER)['voice-face'] }, size: { w: 380, h: 520 },
    },
    {
      id: 'follow-hand', type: 'preview', group: 'show', order: 816, glyph: '◉',
      label: t('parts.creativeFollowLabel'), title: t('parts.creativeFollowLabel'), desc: t('parts.creativeFollowDesc'),
      keywords: ['hand', 'finger', 'body', 'follow', 'watch', 'camera', 'gesture', 'p5js', 'lol.on'],
      settings: { mode: 'p5', source: /** @type {any} */ (STARTER)['follow-hand'], w: 400, h: 300, locked: false },
      match: { mode: 'p5', source: /** @type {any} */ (STARTER)['follow-hand'] }, size: { w: 380, h: 520 },
    },
  ].map((p) => /** @type {PartPreset} */ (/** @type {any} */ (p)));
}

/**
 * Which preset a placed part IS, by its `match` keys, or null. Frozen signature — the tutorial's
 * checkpoints and the box titles both ask it.
 * @param {{type: string, settings?: any}|null|undefined} part
 * @param {PartPreset[]} [presets]
 * @returns {string|null}
 */
export function presetOf(part, presets) {
  if (!part || typeof part !== 'object') return null;
  const s = part.settings && typeof part.settings === 'object' ? part.settings : {};
  // The most specific match wins (2026-10-12): a Voice face is a p5 box whose code is the face's, so
  // it matches `{mode}` and `{mode, source}`, and it is the face. Ties keep the list's order.
  /** @type {string|null} */ let best = null;
  let most = 0;
  for (const p of presets || creativePresets()) {
    if (p.type !== part.type) continue;
    const keys = Object.keys(p.match || {});
    if (keys.length > most && keys.every((k) => /** @type {any} */ (s)[k] === /** @type {any} */ (p.match)[k])) { best = p.id; most = keys.length; }
  }
  return best;
}

/** The box title for a part placed as a preset, or null (PartSpec.titleOf, KE-2).
 * @param {{type: string, settings?: any}} part @returns {string|null} */
export function presetTitle(part) {
  const id = presetOf(part);
  if (!id) return null;
  const p = creativePresets().find((x) => x.id === id);
  return p ? p.title : null;
}

/** What a box drawing in `mode` can be saved as, in button order: the code first, then the
 * picture when the mode makes one. Pure, so the unit test and the box read the same table.
 * @param {string} mode @returns {string[]} file extensions */
export function saveFormats(mode) {
  switch (mode) {
    case 'p5': case 'three': return ['js', 'png'];
    case 'html': return ['html', 'png'];
    case 'svg': return ['svg'];
    case 'markdown': return ['md'];
    case 'graph': return ['json', 'png'];
    default: return [];
  }
}
