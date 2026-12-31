// How many steps of the tutorials have one control of ours that a ring can point at (COMPUTER_USE_PLAN): steps.txt was written by reading
// each step and the code; this checks that no step is missing, and counts. node count.mjs <a checkout that has the 62 tutorials>
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const we = process.argv[2]; const { TUTORIALS } = await import(pathToFileURL(path.join(we, 'shell/renderer/docs/tutorials.mjs')).href);
const rows = fs.readFileSync(new URL('./steps.txt', import.meta.url), 'utf8').split(/\r?\n/).filter((l) => l && !l.startsWith('#')).map((l) => { const [at, k, need, ...s] = l.split(' '); return { at, k, need, sel: s.join(' ') }; });
const want = TUTORIALS.flatMap((t) => t.steps.map((_, i) => `${t.id}.${i + 1}`)); const have = rows.map((r) => r.at); console.log('missing', want.filter((x) => !have.includes(x)), 'extra', have.filter((x) => !want.includes(x)), 'twice', have.filter((x, i) => have.indexOf(x) !== i));
const group = (r) => TUTORIALS.find((t) => t.id === r.at.split('.')[0]).group; const tab = (f) => { const o = {}; for (const r of rows) { const g = group(r); o[g] ??= {}; o[g][f(r)] = (o[g][f(r)] || 0) + 1; } return o; };
console.table(tab((r) => r.k)); console.table(tab((r) => (r.k === 'O' ? r.need : '-')));
const all = (f) => rows.reduce((o, r) => { o[f(r)] = (o[f(r)] || 0) + 1; return o; }, {}); console.log(all((r) => r.k), all((r) => (r.k === 'O' ? r.need : '-')));
const full = TUTORIALS.filter((t) => rows.filter((r) => r.at.startsWith(`${t.id}.`)).every((r) => r.k === 'O' || r.k === 'N') ); const some = TUTORIALS.filter((t) => rows.some((r) => r.at.startsWith(`${t.id}.`) && r.k === 'O')); console.log('tutorials with at least one of ours', some.length, 'with every press ours', full.length, 'none', TUTORIALS.filter((t) => !some.includes(t)).map((t) => t.id).join(' '));
const sels = [...new Set(rows.filter((r) => r.sel).map((r) => r.sel))]; console.log('distinct controls', sels.length);
const code = execFileSync('git', ['-C', we, 'grep', '-h', '', 'HEAD', '--', 'shell/renderer/*.mjs', 'shell/renderer/*.js', 'shell/renderer/*.html'], { maxBuffer: 1 << 30, encoding: 'utf8' });
// three are put together while the app runs: chat-proj-tab-<name>, film-open-<app>, film-told-<what>
console.log('not in the code as written:', sels.filter((s) => !new RegExp(`(^|[^\\w-])${s.replace(/^[.#]/, '')}([^\\w-]|$)`, 'm').test(code)).join(' '));
const scenes = fs.readFileSync(path.join(we, 'shell/test/docs-pictures/scenes.cjs'), 'utf8'); const body = scenes.slice(scenes.indexOf('const scenes = {'), scenes.indexOf('async function computer(c)')); const ring = new Map();
for (const p of body.split(/\n    (?=(?:async )?'?[a-z0-9-]+'?\s*\(c\)|async '?[a-z0-9-]+'?\(c\))/).slice(1)) { const set = new Set(); for (const m of p.matchAll(/c\.shoot\(|rings\(c, /g)) for (const n of p.slice(m.index).split('\n')[0].matchAll(/\[(\d), /g)) set.add(Number(n[1])); if (/map\(async \(v, i\)/.test(p)) [1, 2, 3, 4, 5].forEach((n) => set.add(n)); ring.set(/^(?:async )?'?([a-z0-9-]+)'?\s*\(c\)/.exec(p)[1], set); }
console.log("scenes read", ring.size, "without rings:", TUTORIALS.map((t) => t.id).filter((id) => !(ring.get(id) && ring.get(id).size)).join(" "));
const seen = {}; for (const r of rows) { const [id, n] = r.at.split('.'); seen[r.k] ??= 0; if (ring.get(id)?.has(Number(n))) seen[r.k]++; } console.log('steps whose control the pictures’ script already finds in the real client:', seen);
