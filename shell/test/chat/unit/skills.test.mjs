// @ts-check
// The skills LlmOnLan ships for the coding agent (assets/skills, seeded into DATA_DIR/skills; LOLVIBE_SKILLS_PLAN
// rules 1 and 4, step 5): each is one SKILL.md of at most 10 KB with its name and description, sends the agent to no
// file beside it (the project fence refuses reading DATA_DIR/skills, studio.ts), and one adapted from another project
// carries that project's LICENSE. Naming LICENSE or NOTICE in an attribution is allowed: the agent has no need to open it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SKILLS = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'assets', 'skills');

export default (test) => {
  const names = fs.readdirSync(SKILLS).filter((n) => fs.statSync(path.join(SKILLS, n)).isDirectory());

  test('the bundled ones are the six the docs name', () => {
    assert.deepEqual(names.sort(), ['agent-page', 'graphify', 'ponytail', 'shader-art', 'slides', 'threejs']);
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
