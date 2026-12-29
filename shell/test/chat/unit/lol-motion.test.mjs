// assets/agent-page/lol-motion.mjs, the film library of a project's page (LOL_MOTION_PLAN step 1): what needs no browser. The
// film itself, its check and its .mp4 are the harness's k47. And the skill that teaches it: its page compiles, on names the
// library exports; the bundled Mediabunny is the published file, untouched.
import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ASSETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets');

export default async (/** @type {any} */ test) => {
  const M = await import('../../../assets/agent-page/lol-motion.mjs');

  test('lol-motion: prog runs from 0 to 1 between its two moments and stays there; rand is the same every time', () => {
    for (const ease of ['linear', 'in', 'out', 'inOut', 'back', 'unknown']) {
      // Exactly: 'back' gave -1e-14 before its start, and a circle refuses a negative radius (2026-12-29, the skill's own example).
      assert.deepEqual([-1, 0, 2, 9].map((t) => M.prog(t, 0, 2, ease)), [0, 0, 1, 1], ease);
    }
    assert.ok(M.prog(1.6, 0, 2, 'back') > 1, 'back goes past its place');
    assert.equal(M.prog(1, 1, 1), 0, 'two equal moments are no division by zero');
    assert.equal(M.mix(10, 20, 0.25), 12.5);
    const all = Array.from({ length: 500 }, (_, i) => M.rand(i));
    assert.deepEqual(all, Array.from({ length: 500 }, (_, i) => M.rand(i)));
    assert.ok(all.every((x) => x >= 0 && x < 1) && new Set(all).size === 500);
  });

  /** A context that measures a letter as half the size, and keeps what was drawn. */
  const fake = (W = 1920, H = 1080) => {
    /** @type {any[]} */ const drawn = [];
    return { drawn, canvas: { width: W, height: H }, globalAlpha: 1, font: '', save() {}, restore() {},
      size() { return parseFloat(this.font.split(' ')[1]); },
      measureText(/** @type {string} */ s) { return { width: s.length * this.size() * 0.5 }; },
      fillText(/** @type {string} */ s, /** @type {number} */ x, /** @type {number} */ y) { drawn.push({ s, x, y, w: s.length * this.size() * 0.5, size: this.size(), alpha: this.globalAlpha }); } };
  };

  test('lol-motion: write wraps, shrinks until it fits, never leaves the picture, and says where it ends', () => {
    const long = 'Une phrase beaucoup trop longue pour la taille demandée par la personne qui a écrit ce film sans jamais le voir';
    for (const o of [{ size: 300 }, { size: 300, align: 'left', x: 1500 }, { size: 300, align: 'right', x: 500 }, { size: 200, y: 900 }, { size: 400, width: 300 }]) {
      const g = fake();
      const a = M.write(g, long, o);
      assert.equal(g.drawn.map((d) => d.s).join(' '), long, 'every word, in order');
      for (const d of g.drawn) assert.ok(d.x >= -1 && d.x + d.w <= 1921 && d.y <= 1080 && d.y - d.size >= -1, `${JSON.stringify(o)}: ${JSON.stringify(d)}`);
      assert.ok(a.bottom <= 1080 && a.bottom > a.top && a.size < o.size, JSON.stringify(a));
    }
    const one = fake(); const b = M.write(one, 'Court', { y: 100, size: 100 });
    assert.deepEqual([b.size, b.top, b.bottom], [100, 100, 218], 'a text that fits keeps its size');
    // 100 px a letter in 1,700: "La température à / Paris" before (2026-12-29, the first films LOL Vibe made).
    const two = fake(); M.write(two, 'La température à Paris', { size: 200, width: 1700 });
    assert.deepEqual(two.drawn.map((d) => d.y > two.drawn[0].y), [false, false, true, true], 'two lines of about the same length, no word left alone');
    const fr = fake(); M.write(fr, 'Samedi 6 février de 10 h à 18 h : « entrez » !', { show: 1 });
    assert.deepEqual(fr.drawn.map((d) => d.s), ['Samedi', '6', 'février', 'de', '10\u00a0h', 'à', '18\u00a0h\u00a0:', '«\u00a0entrez\u00a0»\u00a0!'], 'a line never ends between a number and its unit, nor before French punctuation');
  });

  test('lol-motion: show brings the words in one after the other, all of them whole at 1', () => {
    const at = (/** @type {number} */ show) => { const g = fake(); M.write(g, 'un deux trois quatre cinq', { show }); return g.drawn.map((d) => d.alpha); };
    assert.deepEqual(at(0), []);
    const half = at(0.5);
    assert.ok(half.length >= 2 && half.length < 5 && half.every((x, i) => i === 0 || x <= half[i - 1]), JSON.stringify(half));
    assert.deepEqual(at(1), [1, 1, 1, 1, 1]);
  });

  test('motion, the skill: its pages compile, on what the library exports', () => {
    const md = fs.readFileSync(path.join(ASSETS, 'skills', 'motion', 'SKILL.md'), 'utf8').replace(/\r\n/g, '\n');
    const imports = [...md.matchAll(/import \{ ([^}]+) \} from '\/lol-motion\.mjs'/g)];
    assert.equal(imports.length, 2);
    for (const m of imports) for (const n of m[1].split(', ')) assert.equal(typeof (/** @type {any} */ (M)[n]), 'function', `${n} is not in the library`);
    for (const n of ['prog', 'mix', 'write', 'cover', 'rand', 'picture', 'clip', 'film']) assert.ok(md.includes(`${n}(`), `the skill never shows ${n}`);
    const page = (md.match(/<script type="module">\n([\s\S]*?)<\/script>/) || [])[1];
    new vm.Script(`(async () => {${page.replace(/^import .*$/m, '')}})`);
    // The buttons it tells a person to press are the page's own words.
    const lib = fs.readFileSync(path.join(ASSETS, 'agent-page', 'lol-motion.mjs'), 'utf8');
    for (const w of ['Planche', 'Contact sheet', 'Fabriquer le film', 'Enregistrer']) assert.ok(md.includes(w) && lib.includes(w), w);
  });

  test('lol-mediabunny.mjs is Mediabunny 1.66.8 as published (MPL-2.0), its licence beside it', () => {
    const file = fs.readFileSync(path.join(ASSETS, 'agent-page', 'lol-mediabunny.mjs'));
    assert.equal(crypto.createHash('sha256').update(file).digest('hex'), 'e3792bdb58f6ea8de3d74a30b380057661a7621447a54df21090a0b3c8da8d8b', 'npm mediabunny@1.66.8, dist/bundles/mediabunny.min.mjs');
    assert.match(fs.readFileSync(path.join(ASSETS, 'agent-page', 'lol-mediabunny.LICENSE.txt'), 'utf8'), /^Mozilla Public License Version 2\.0/);
  });
};
