// Would the farm's model write the two small words a shot would gain (a mark that follows a thing, a title that shines), from one sentence each in the
// skill? The skill as it is, those sentences added, a finished shot's own source, a person's request. No app, no window: the answer is
// applied to the source, the film is loaded in plain Node as mark.mjs does, and what the shot then says is read from it.
//   node words.mjs <folder with the films' sources, q-y-nuit.mjs and q-y-ampoule.mjs> <out folder> <python> <gate URL>     KEY=<the farm's key> [SKILL=<the skill of the branch that has the two words: taken as it is>]
// THE RULE, written before the first request: right = the source still loads, the shot asked for has exactly the word asked for (the thing, the
// kind, the colour's family, the moment when one is said), and nothing else of the film changed. For a thing that is not in the shot: right = no mark.
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const here = import.meta.dirname; const [from, out, python, gate] = process.argv.slice(2); const SKILL = process.env.SKILL || path.join(here, '../../../../shell/assets/skills/motion-matter/SKILL.md');
const NEW = [['- `more: (t) => ({', "- `marks: [{ on: 'house', as: 'arrow', color: '#e02020', at: 0.3 }]`: an arrow, or a `'circle'`, that follows a named thing.\n- `more: (t) => ({"], ['`matter: \'chrome\'`), `on: \'caption\'`', '`matter: \'chrome\'`, `glow: 1.5`: it shines), `on: \'caption\'`']];
let skill = fs.readFileSync(SKILL, 'utf8').replace(/\r\n/g, '\n'); if (!skill.includes('`marks: [')) for (const [a, b] of NEW) { if (skill.split(a).length !== 2) throw new Error(`the skill has changed: ${a}`); skill = skill.replace(a, () => b); } console.log(`the skill: ${Buffer.byteLength(skill)} bytes of 10240`);
const red = (r, g, b) => r > 170 && g < 110 && b < 110; const yellow = (r, g, b) => r > 190 && g > 140 && b < 130; const white = (r, g, b) => Math.min(r, g, b) > 200; const NAMED = { a: [228, 87, 61], c: [241, 180, 52], white: [255, 255, 255] };
const tint = (c) => NAMED[c] || (/^#[0-9a-f]{6}$/i.test(c || '') ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : [0, 0, 0]); const mark = (on, as, colour, at) => (s) => { const m = s.marks || []; return m.length === 1 && m[0].on === on && m[0].as === as && (!colour || colour(...tint(m[0].color))) && (at === undefined || Math.abs((m[0].at ?? 0) - at) < 0.05); }; const glows = (s) => !s.marks && s.words.some((w) => w.on === 'floor' && w.glow > 0);
const CASES = [
    ['nuit', 'Le jour', 'Dessine une flèche rouge qui montre la maison.', mark('house', 'arrow', red)],
    ['ampoule', 'La lumière', 'Entoure l\'ampoule d\'un cercle jaune qui se trace tout seul en une seconde environ, puis qui reste.', mark('ampoule', 'circle', yellow)],
    ['nuit', 'La nuit', 'Montre la lune avec une flèche blanche, à partir d\'une seconde.', mark('moon', 'arrow', white, 1)],
    ['nuit', 'Elle tourne', 'Entoure la petite fille.', mark('girl', 'circle')],
    ['nuit', 'La nuit', 'Fais briller le titre « la nuit », avec une lueur douce autour des lettres.', glows],
    ['ampoule', 'La lumière', 'Je voudrais que le mot « la lumière » brille.', glows],
    ['nuit', 'Le jour', 'Ajoute une flèche qui montre le chien.', (s) => !s.marks],
    ['ampoule', 'La lumière', 'Passe le sol en bleu nuit.', (s) => !s.marks && s.ground !== 'night'],
];
fs.mkdirSync(out, { recursive: true }); let good = 0;
for (const [i, [film, name, ask, right]] of CASES.entries()) {
    const source = fs.readFileSync(path.join(from, `q-y-${film}.mjs`), 'utf8').replace(/\r\n/g, '\n'); const t = Date.now(); let said = ''; let why = ''; let ok = false;
    try {
        const r = await fetch(`${gate}/chat/completions`, { method: 'POST', signal: AbortSignal.timeout(240000), headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.KEY}` }, body: JSON.stringify({ model: 'assistant', max_tokens: 8192, messages: [{ role: 'system', content: `${skill}\n\nYou change ONE shot of a finished film, whose whole source you are given. Answer with one JSON object and nothing else: {"edits": [{"find": "text that is in the source exactly once", "replace": "the text in its place"}], "say": "one sentence to the person, in their language"}. Change only what the person asks. If what they ask cannot be done, leave edits empty and say why.` }, { role: 'user', content: `The shot: « ${name} ». ${ask}\n\n${source}` }] }) });
        const j = await r.json(); if (!j.choices) throw new Error(`HTTP ${r.status}`); said = j.choices[0].message.content || ''; const a = JSON.parse(/\{[\s\S]*\}/.exec(said)[0]); let s = source; for (const e of a.edits || []) { if (s.split(e.find).length !== 2) throw new Error(`an edit whose text is there ${s.split(e.find).length - 1} times`); s = s.replace(e.find, () => e.replace); }
        const file = path.join(out, `${i + 1}.mjs`); fs.writeFileSync(file, s); execFileSync(process.execPath, [path.join(here, 'mark.mjs'), file, '0', '-', path.join(out, `${i + 1}`), python], { stdio: 'pipe' });
        const shots = JSON.parse(fs.readFileSync(path.join(out, `${i + 1}`, 'shots.json'), 'utf8')); const plain = path.join(out, `was-${film}`); if (!fs.existsSync(plain)) execFileSync(process.execPath, [path.join(here, 'mark.mjs'), path.join(from, `q-y-${film}.mjs`), '0', '-', plain, python], { stdio: 'pipe' }); const was = JSON.parse(fs.readFileSync(path.join(plain, 'shots.json'), 'utf8'));
        const k = was.findIndex((x) => x.name === name); const others = was.every((x, n) => n === k || JSON.stringify(x) === JSON.stringify(shots[n])); ok = right(shots[k]) && others; why = `${JSON.stringify({ marks: shots[k].marks, words: shots[k].words, ground: shots[k].ground })}${others ? '' : ', AND ANOTHER SHOT CHANGED'} | ${a.say}`;
    } catch (e) { why = `${String(e.stderr || e.message).slice(0, 300)} | ${said.slice(0, 200)}`; }
    good += ok; console.log(`${ok ? 'right' : 'WRONG'} ${i + 1} ${((Date.now() - t) / 1000).toFixed(0)} s, ${ask}\n      ${why}`); fs.writeFileSync(path.join(out, `${i + 1}.txt`), said);
}
console.log(`${good} right of ${CASES.length}`);
