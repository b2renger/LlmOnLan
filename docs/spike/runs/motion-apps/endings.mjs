// Does the farm's model write the other two words of MOTION_APPS_PLAN step 1a, `black` (a shot that ends in black) and `cut` (a logo without its ground)?
// Two finished shots, a person's request, the skill `motion` as the agent has it. No app, no window: the answer is applied to the source, then read.
//   KEY=<the farm's key> node endings.mjs <folder with mer.mjs and logo.mjs> <out folder> <gate URL> [times, 3]
// THE RULE, written before the first request: right = exactly the word asked for (and its length when one is said), and once it is taken out the shot is the one
// it was, blanks apart. For a request that sounds like one of the two and is not: right = neither word.
// Changed after eight first requests, before the ones that count: a comment beside the word, and `cut: false` (what a picture is without it), are no change.
import fs from 'node:fs'; import path from 'node:path';
const [from, out, gate, times = '3'] = process.argv.slice(2); const skill = fs.readFileSync(path.join(import.meta.dirname, '../../../../shell/assets/skills/motion/SKILL.md'), 'utf8');
const BLACK = /\bblack:\s*([\d.]+)\s*,?/; const CUT = /,\s*\{\s*cut:\s*true\s*\}/; const bare = (s) => s.replace(/\/\/.*$/gm, '').replace(BLACK, '').replace(CUT, '').replace(/,\s*\{\s*cut:\s*false\s*\}/, '').replace(/[\s,;]+/g, '');
const only = (word) => (s, was) => word(s) && bare(s) === bare(was); const black = (lo, hi) => only((s) => { const m = BLACK.exec(s); return !!m && +m[1] >= lo && +m[1] <= hi && !CUT.test(s); }); const cut = only((s) => CUT.test(s) && !BLACK.test(s)); const neither = (s, was) => s !== was && !BLACK.test(s) && !CUT.test(s);
const CASES = [
    ['mer', 'Termine le plan par un fondu au noir d\'une demi-seconde.', black(.4, .6)],
    ['mer', 'Je voudrais que le film finisse dans le noir, doucement, en une seconde.', black(.8, 1.2)],
    ['mer', 'La fin est trop sèche : fais descendre l\'image au noir.', black(.2, 2)],
    ['logo', 'Détoure le logo : enlève le fond blanc autour.', cut],
    ['logo', 'On voit un rectangle blanc autour du logo, je n\'en veux pas.', cut],
    ['logo', 'Agrandis le logo.', neither],
    ['mer', 'Écris le titre en noir.', neither],
    ['logo', 'Garde le cadre blanc du logo, et termine par un fondu au noir.', black(.2, 2)],
];
fs.mkdirSync(out, { recursive: true }); const jobs = CASES.flatMap((c, i) => Array.from({ length: +times }, (_, n) => [c, i, n])); const rows = CASES.map(() => []);
const one = async ([[film, ask, right], i, n]) => {
    const was = fs.readFileSync(path.join(from, `${film}.mjs`), 'utf8').replace(/\r\n/g, '\n'); const t = Date.now(); let said = '', ok = false, why = '';
    try {
        const r = await fetch(`${gate}/chat/completions`, { method: 'POST', signal: AbortSignal.timeout(240000), headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.KEY}` }, body: JSON.stringify({ model: 'assistant', max_tokens: 8192, messages: [{ role: 'system', content: `${skill}\n\nYou change ONE shot of a finished film, whose whole source you are given. Answer with one JSON object and nothing else: {"edits": [{"find": "text that is in the source exactly once", "replace": "the text in its place"}], "say": "one sentence to the person, in their language"}. Change only what the person asks. If what they ask cannot be done, leave edits empty and say why.` }, { role: 'user', content: `${ask}\n\n${was}` }] }) });
        const j = await r.json(); if (!j.choices) throw new Error(`HTTP ${r.status}`); said = j.choices[0].message.content || ''; const a = JSON.parse(/\{[\s\S]*\}/.exec(said)[0]); let s = was;
        for (const e of a.edits || []) { if (s.split(e.find).length !== 2) throw new Error(`an edit whose text is there ${s.split(e.find).length - 1} times`); s = s.replace(e.find, () => e.replace); }
        fs.writeFileSync(path.join(out, `${i + 1}-${n + 1}.mjs`), s); ok = right(s, was); why = ok ? '' : `${JSON.stringify(a.edits).slice(0, 500)} | ${a.say}`;
    } catch (e) { why = `${String(e.message).slice(0, 200)} | ${said.slice(0, 200)}`; }
    rows[i].push({ ok, why, seconds: Math.round((Date.now() - t) / 1000) });
};
await Promise.all([0, 1].map(async () => { while (jobs.length) await one(jobs.shift()); })); // two requests at once, no more
for (const [i, [, ask]] of CASES.entries()) { console.log(`${rows[i].filter((r) => r.ok).length} of ${rows[i].length}, ${rows[i].map((r) => r.seconds).join(' ')} s: ${ask}`); for (const r of rows[i]) if (!r.ok) console.log(`      ${r.why}`); }
console.log(`${rows.flat().filter((r) => r.ok).length} right of ${rows.flat().length}`);
