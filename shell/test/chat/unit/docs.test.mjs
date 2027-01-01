// @ts-check
// The Docs tab (renderer/docs, DOCUMENTATION_PLAN): every tutorial is whole, names only buttons that exist, points only at tutorials
// that are there, and has its picture; the search finds; "Show me" points at buttons that are in the code; the window obeys only the two windows it knows.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { GROUPS, AIMS, TUTORIALS } from '../../../renderer/docs/tutorials.mjs';
import { find, TABS, TUTORIALS as SHOWN } from '../../../renderer/docs/docs.mjs';
import { offered } from '../../../renderer/chat/projects/offered.mjs';
import { RINGS } from '../../../renderer/docs/show.mjs';
import { SCHEMA, prompt, read } from '../../../renderer/docs/ask.mjs';

const SHELL = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const textOf = (/** @type {any} */ t) => [t.what, ...t.steps.map((/** @type {any} */ s) => (Array.isArray(s) ? s[0] : s)), ...(t.fail || []).flat(), t.leaves || ''].join('\n');

export default (/** @type {any} */ test) => {
  test('docs: the tutorials, numbered in order, each with what it is for and at most six steps', () => {
    assert.deepEqual(TUTORIALS.map((t) => t.n), TUTORIALS.map((_, i) => i + 1), 'a number is what the owner validates: never two, never a gap');
    assert.equal(new Set(TUTORIALS.map((t) => t.id)).size, TUTORIALS.length);
    for (const t of TUTORIALS) {
      assert.ok(GROUPS.some((g) => g.id === t.group) && (t.tab === '' || t.tab in TABS), t.id);
      assert.ok(t.what.length > 20 && t.what.length < 260, `${t.id}: what it is for, ${t.what.length} letters`);
      assert.ok(t.steps.length >= 2 && t.steps.length <= 6, `${t.id}: ${t.steps.length} steps`);
      for (const s of t.steps) { const [words, say] = Array.isArray(s) ? s : [s, null]; assert.ok(words.length < 330, `${t.id}: a long step`); if (say) assert.ok(say.fr && say.en, `${t.id}: both languages`); }
      assert.doesNotMatch(textOf(t), /—|10\.10\.|spark-|192\.168/, `${t.id}: no address, no machine of ours`);
    }
  });

  test('docs: every **button** named is written in the app', () => {
    const walk = (/** @type {string} */ d) => /** @type {string[]} */ (fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (['docs', 'vendor'].includes(e.name) ? [] : walk(path.join(d, e.name))) : /\.(mjs|js|html|ts)$/.test(e.name) ? [path.join(d, e.name)] : [])));
    const same = (/** @type {string} */ s) => s.replace(/&amp;/g, '&').replace(/[’]/g, '\'').replace(/\\'/g, '\'');
    const code = same([...walk(path.join(SHELL, 'renderer')), ...walk(path.join(SHELL, 'src')), path.join(SHELL, 'renderer', 'docs', 'docs.mjs')].map((f) => fs.readFileSync(f, 'utf8')).join('\n'));
    const missing = TUTORIALS.flatMap((t) => [...textOf(t).matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1]).filter((b) => !code.includes(same(b))).map((b) => `${t.n} ${t.id}: ${b}`));
    assert.deepEqual(missing, []);
  });

  test('preferences: the servers first, a page for each button of the list, one page for the version, the updates and the start', () => {
    const html = fs.readFileSync(path.join(SHELL, 'renderer', 'index.html'), 'utf8');
    const ids = (/** @type {string} */ tag) => [...html.matchAll(new RegExp(`<${tag}[^>]*data-page="([^"]+)"`, 'g'))].map((m) => m[1]);
    const list = ids('button');
    assert.equal(list[0], 'servers');
    assert.deepEqual([...ids('section')].sort(), [...list].sort(), 'every button has its page, every page its button');
    const about = html.slice(html.indexOf('<section class="pref-sec" data-page="about">')).split('</section>')[0];
    for (const id of ['ver-shell', 'ver-owui', 'check-app-update', 'check-owui-update', 'pref-autoupdate', 'pref-launch', 'owui-link']) assert.ok(about.includes(`id="${id}"`), id);
    assert.match(fs.readFileSync(path.join(SHELL, 'renderer', 'app.js'), 'utf8'), /showPrefPage\('servers'\)/, 'Preferences open on it');
  });

  test('docs: “tutorial N” and the first page point at tutorials that are there', () => {
    for (const t of TUTORIALS) for (const [, n] of textOf(t).matchAll(/tutorial (\d+)/g)) assert.ok(Number(n) !== t.n && TUTORIALS[Number(n) - 1], `${t.id} → ${n}`);
    for (const a of AIMS) for (const id of a.ids) assert.ok(TUTORIALS.some((t) => t.id === id), id);
  });

  test('docs: each tutorial has its picture, and no picture is left without one', () => {
    const dir = path.join(SHELL, 'renderer', 'docs', 'img');
    assert.deepEqual(fs.readdirSync(dir).sort(), TUTORIALS.map((t) => `${t.id}.webp`).sort());
    for (const f of fs.readdirSync(dir)) assert.ok(fs.statSync(path.join(dir, f)).size < 160 * 1024, `${f}: ${fs.statSync(path.join(dir, f)).size} bytes`);
  });

  test('docs: a search takes any word, in French or English, without its accents; a title comes first', () => {
    assert.equal(find('').length, SHOWN.length); assert.deepEqual(TUTORIALS.filter((t) => !SHOWN.includes(t)).map((t) => t.needs), TUTORIALS.map((t) => t.needs || '').filter((n) => n && !offered[n]), 'only what waits for the owner’s word is left out'); assert.equal(find('zzzz').length, 0);
    assert.equal(find('serigraphie')[0].id, 'ask'); assert.equal(find('github')[0].id, 'github'); assert.equal(find('17')[0].n, 17);
    assert.ok(find('stl imprimer').some((t) => t.id === 'solid'));
  });

  test('docs: “Show me” is on steps that are there, and each thing it puts a ring around is in the code', () => {
    const html = fs.readFileSync(path.join(SHELL, 'renderer', 'index.html'), 'utf8');
    const walk = (/** @type {string} */ d) => /** @type {string[]} */ (fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'vendor' ? [] : walk(path.join(d, e.name))) : /\.mjs$/.test(e.name) ? [path.join(d, e.name)] : [])));
    const code = [...walk(path.join(SHELL, 'renderer', 'chat')), path.join(SHELL, 'renderer', 'app.js')].map((f) => fs.readFileSync(f, 'utf8')).join('\n') + html;
    const parts = walk(path.join(SHELL, 'renderer', 'chat', 'graph', 'parts')).map((f) => fs.readFileSync(f, 'utf8')).join('\n').replace(/\r/g, '');
    const bad = [];
    for (const [at, ring] of Object.entries(RINGS)) {
      const [id, n] = at.split('.'); const t = TUTORIALS.find((x) => x.id === id); if (!t || !t.steps[Number(n) - 1]) { bad.push(`${at}: no such step`); continue; }
      const sel = Array.isArray(ring) ? ring[0] : ring;
      if (!sel && !(t.tab === 'owui' && fs.existsSync(path.join(SHELL, 'renderer', 'docs', 'img', `${id}.webp`)))) bad.push(`${at}: no ring and no picture`);
      for (const [, name] of sel.matchAll(/data-type="([\w-]+)"/g)) if (!parts.includes(`\n  type: '${name}',`)) bad.push(`${at}: no box of type ${name}`);      // the Text box is a `note`
      for (const [, name] of sel.matchAll(/#([\w-]+)/g)) if (!html.includes(`id="${name}"`) && !code.includes(`'${name}'`)) bad.push(`${at}: #${name}`);
      for (const [, name] of sel.matchAll(/\.([a-z][\w-]+)/g)) if (!new RegExp(`['"\\s]${name}['"\\s]`).test(code) && !(code.includes(`${name.slice(0, name.lastIndexOf('-') + 1)}\${`) && code.includes(`'${name.slice(name.lastIndexOf('-') + 1)}'`))) bad.push(`${at}: .${name}`);
      for (const [, name] of sel.matchAll(/data-[a-z]+="([\w-]+)"/g)) if (!code.includes(`'${name}'`)) bad.push(`${at}: ${name}`);
      if (Array.isArray(ring)) for (const [, name] of ring[1].matchAll(/\*\*(.+?)\*\*/g)) if (!code.includes(name)) bad.push(`${at}: “${name}”`);
    }
    assert.deepEqual(bad, []);
  });

  test('docs: a question goes with every tutorial people have and the question alone; an answer that is not one of their steps is none', () => {
    const q = 'où est\n le mode sombre ?'; const whole = prompt(q); const short = prompt(q, false);
    for (const t of SHOWN) { assert.ok(whole.includes(`[${t.n}] ${t.title}.`) && short.includes(`[${t.n}] ${t.title}.`), t.id); t.steps.forEach((s, i) => assert.ok(whole.includes(`(${i + 1}) ${Array.isArray(s) ? s[0] : s}`), `${t.id} ${i + 1}`)); }
    assert.ok(whole.includes('"où est le mode sombre ?"')); assert.ok(short.length < whole.length / 2); assert.ok(prompt('x'.repeat(5000)).length < whole.length + 500, 'a long question is cut');
    assert.deepEqual(read({ tutorial: 3, step: 4 }), { id: 'settings', step: 4 }); assert.deepEqual(read({ tutorial: 3, step: 6 }), { id: 'settings', step: 0 }, 'no such step: its top');
    for (const v of [null, {}, { tutorial: 0, step: 0 }, { tutorial: 999, step: 1 }, { tutorial: '3', step: 1 }]) assert.equal(read(v), null);
    assert.equal(SCHEMA.properties.tutorial.maximum, Math.max(...SHOWN.map((t) => t.n)));
  });

  test('docs: the docs window moves aside when it covers the ring, and only then', () => {
    const { aside } = createRequire(import.meta.url)(path.join(SHELL, 'build', 'main', 'docsWindow.js'));
    const area = { x: 0, y: 0, width: 1920, height: 1040 }; const docs = { x: 1424, y: 20, width: 480, height: 820 }; const ring = (/** @type {number} */ x, /** @type {number} */ y, width = 40) => ({ x, y, width, height: 30 });
    assert.equal(aside(docs, ring(200, 60), area), null, 'it covers nothing'); assert.equal(aside(docs, ring(1700, 900), area), null, 'under it');
    assert.equal(aside(docs, ring(1860, 30), area), 16, 'the gear: to the left'); assert.equal(aside({ ...docs, x: 16 }, ring(100, 60), area), 1424, 'and back');
    assert.equal(aside(docs, ring(100, 60, 1700), area), null, 'a ring as wide as the screen: it stays');
    assert.equal(aside({ ...docs, x: 3344 }, { ...ring(3700, 30) }, { ...area, x: 1920 }), 1936, 'on a second screen');
  });

  test('docs: the window opens for the main window only, and the docs window may only show a tab or a step, stay in front or go back', () => {
    const { installDocsWindow } = createRequire(import.meta.url)(path.join(SHELL, 'build', 'main', 'docsWindow.js'));
    /** @type {any[]} */ const told = []; /** @type {any} */ let handler; /** @type {any} */ let closed; let made = 0;
    const win = (/** @type {any} */ more) => { const w = { webContents: { send: (/** @type {string} */ _c, /** @type {any} */ ev) => told.push(ev) }, isDestroyed: () => false, isMinimized: () => false, show() {}, focus() {}, ...more }; return w; };
    const main = win({}); const docs = win({ on: (/** @type {string} */ _n, /** @type {any} */ f) => { closed = f; }, close: () => closed(), setAlwaysOnTop: (/** @type {boolean} */ on) => told.push({ pin: on }) });
    Object.assign(main.webContents, { getZoomFactor: () => 1 }); main.getContentBounds = () => ({ x: 100, y: 50, width: 1700, height: 900 }); docs.getBounds = () => ({ x: 1424, y: 20, width: 480, height: 820 }); docs.setPosition = (/** @type {number} */ x, /** @type {number} */ y) => told.push({ x, y });
    installDocsWindow({ workArea: () => ({ x: 0, y: 0, width: 1920, height: 1040 }), ipc: { handle: (/** @type {string} */ _c, /** @type {any} */ f) => { handler = f; } }, mainWindow: () => main, createWindow: () => { made += 1; return docs; } });
    const from = (/** @type {any} */ w, /** @type {any} */ what) => handler({ sender: w.webContents }, what);
    assert.equal(from(win({}), { do: 'open' }), false); assert.equal(from(docs, { do: 'go', view: 'chat' }), false, 'not open yet'); assert.equal(made, 0);
    assert.equal(from(main, { do: 'open' }), true); assert.equal(from(main, { do: 'open' }), true); assert.equal(made, 1, 'one window');
    assert.equal(from(docs, { do: 'go', view: 'https://example.org' }), false); assert.equal(from(docs, { do: 'open' }), false); assert.equal(from(docs, null), false);
    for (const at of ['settings', 'settings.9', '#status', 'a.1"]', null, { toString: () => 'x.1;' }]) assert.equal(from(docs, { do: 'show', at }), false, String(at));
    assert.equal(from(docs, { do: 'ring', rect: [1600, 0, 30, 30] }), false, 'only the main window says where the ring is'); assert.equal(from(main, { do: 'show', at: 'settings.1' }), false);
    for (const rect of [null, [1, 2, 3], [1, 2, 3, NaN], ['1', 2, 3, 4]]) assert.equal(from(main, { do: 'ring', rect }), false);
    assert.equal(from(main, { do: 'ring', rect: [10, 10, 30, 30] }), false, 'it covers nothing');
    assert.equal(from(docs, { do: 'show', at: 'settings.1' }), true); assert.equal(from(main, { do: 'ring', rect: [1600, 0, 30, 30] }), true);
    for (const bad of [{ q: '', n: 1 }, { q: 'x'.repeat(401), n: 1 }, { q: 'où ?', n: 'a' }, { q: ['où ?'], n: 1 }]) assert.equal(from(docs, { do: 'ask', ...bad }), false);
    assert.equal(from(main, { do: 'ask', q: 'où ?', n: 1 }), false); assert.equal(from(docs, { do: 'answer', n: 1, answer: {} }), false, 'only the main window answers'); assert.equal(from(main, { do: 'answer', n: null, answer: {} }), false);
    assert.equal(from(docs, { do: 'ask', q: 'où ?', n: 7 }), true); assert.equal(from(main, { do: 'answer', n: 7, answer: { at: null } }), true);
    assert.equal(from(docs, { do: 'go', view: 'motion' }), true); assert.equal(from(docs, { do: 'pin', on: false }), true); assert.equal(from(docs, { do: 'back' }), true);
    assert.deepEqual(told, [{ type: 'open' }, { type: 'show', at: 'settings.1' }, { x: 16, y: 20 }, { type: 'ask', q: 'où ?', n: 7 }, { type: 'answer', n: 7, answer: { at: null } }, { type: 'go', view: 'motion' }, { pin: false }, { type: 'go', view: 'docs' }, { type: 'closed' }]);
  });
};
