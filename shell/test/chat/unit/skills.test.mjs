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

  test('the bundled ones are the seven the docs name', () => {
    assert.deepEqual(names.sort(), ['agent-page', 'computer-box', 'graphify', 'ponytail', 'shader-art', 'slides', 'threejs']);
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
