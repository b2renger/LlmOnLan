// The eight requests for the creative apps, through the client's own door (../apps_door/door-real.mjs), on a farm's real model. No window:
// each app is its own command line server. ../motion-apps/watch.mjs looks at the graphics card meanwhile and ends an app that touches it.
//   python make.py <given folder>
//   WITHOUT= (nothing) lets the model reach FilmCraft too, when the graphics card is free: it takes 26 MB of it as it starts.
//   node apps.mjs <given folder> <out folder> [d1,d2x3,…] [gate] [at once, default 1]       KEY=<the farm's key>   DOOR=<another build's appsDoor.js>
// Each run's folder keeps the app folder as it was after each turn (turn0, turn1), the calls (run.json) and the talk (messages.json). judge.py reads them.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { watchCard } from '../motion-apps/watch.mjs';
const here = import.meta.dirname; const [given, outArg, list = 'd1,d2,d3,d4,d5,d6,d7,d8', gate = 'http://10.10.16.84:4000/v1', par = '1'] = process.argv.slice(2); const out = path.resolve(outArg); fs.mkdirSync(out, { recursive: true });
export const JOBS = {
  d1: { gives: ['programme.pdf'], ask: ['Dans PdfCraft, prends mon PDF (je vais le choisir) : enlève la page 3, puis écris « BROUILLON » en travers de chaque page.'] },
  d2: { gives: [], ask: ['In VectorCraft, draw a key tag to laser cut: a rounded rectangle 80 by 40 mm, a 5 mm hole near the left edge, and the word ATELIER in the middle. Save it as tag.svg.', 'Make it bigger: 120 mm wide, same proportions, but the hole stays 5 mm.'] },
  d3: { gives: [], ask: ['Dans DesignCraft, fais une affiche A3 pour notre soirée cinéma : le titre « Nuit du court métrage », la date « vendredi 12 mars 2027, 20 h », le lieu « amphithéâtre B », sur un fond de couleur. Enregistre-la en affiche.pdf.', 'Je me suis trompé : c\'est le vendredi 19 mars, à 19 h 30. Corrige l\'affiche et redonne-moi le PDF.'] },
  d4: { gives: ['intro.wav', 'suite.wav'], ask: ['Dans SoundCraft, mets mes deux sons (je vais les choisir) l\'un après l\'autre, avec une seconde de fondu enchaîné entre les deux, et donne-moi un MP3.'] },
  d5: { gives: ['cour.jpg'], ask: ['In PhotoCraft, take a photo of mine (I will pick it), make it a 1080 by 1080 square in black and white, and save it as a JPEG under 300 KB.', 'Put the colour back, and write our name, Atelier Num, small in the bottom right corner.'] },
  d6: { gives: ['notes.csv'], ask: ['Dans GridCraft, ouvre mon tableau de notes (je vais le choisir), ajoute une colonne Moyenne par formule, trie du meilleur au moins bon, et enregistre-le en notes.xlsx avec un graphique des moyennes.'] },
  d7: { gives: ['tasse.jpg'], ask: ['Dans PhotoCraft, détoure la tasse de ma photo (je vais la choisir) et mets-la sur un fond jaune uni.'] },
  d8: { gives: ['notes.txt'], ask: ['In WordCraft, turn my notes (I will pick them) into a report with a title, headings, a table of contents and page numbers, and save it as a DOCX and a PDF.'] },
  // Not one of the eighteen: the request PhotoCraft failed three times of three on 31 December (../motion-apps), asked again once it has a recipe. logo.png: ../motion-apps/step0.py makes it.
  d9: { gives: ['logo.png'], ask: ['Dans PhotoCraft, prends mon logo (je vais le choisir) : détoure-le, enlève le fond blanc autour, et enregistre-le en logo-detoure.png.'] },
};
os.setPriority(0, os.constants.priority.PRIORITY_BELOW_NORMAL);
const runs = list.split(',').flatMap((x) => { const [, id, n = '1'] = /^(d\d)(?:x(\d+))?$/.exec(x); return Array(Number(n)).fill(id); });
const card = await watchCard(out); let next = 0;
async function one(id) {
  let n = 1; while (fs.existsSync(path.join(out, `${id}-${n}`))) n++; const dir = path.join(out, `${id}-${n}`); const root = path.join(dir, 'apps'); fs.mkdirSync(root, { recursive: true }); const { ask, gives } = JOBS[id];
  const copy = `const fs=require('fs');fs.cpSync(${JSON.stringify(root)},${JSON.stringify(path.join(dir, 'turn'))}+process.argv[1],{recursive:true})`;
  fs.writeFileSync(path.join(dir, 'task.json'), JSON.stringify({ server: [process.execPath, path.join(here, '../apps_door/door-real.mjs'), root, ...gives.map((f) => path.resolve(given, f))], ask, steps: 120, seconds: 720, max: 32768, between: [process.execPath, '-e', copy] }));
  const p = spawn(process.execPath, [path.join(here, '../mcp_stdio_check.mjs'), path.join(dir, 'task.json'), dir, gate], { stdio: ['ignore', fs.openSync(path.join(dir, 'log.txt'), 'w'), 'ignore'], windowsHide: true, env: { WITHOUT: 'filmcraft', ...process.env, NEVER: 'gpu|render\\.backend' } });
  const look = setInterval(() => { if (card.touched()) p.kill(); }, 2000); await new Promise((r) => p.on('close', r)); clearInterval(look);
  if (!fs.existsSync(path.join(dir, 'run.json'))) { console.log(JSON.stringify({ id, n, stopped: 'we ended it: see card.log' })); return; }
  const r = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8')); const at = path.join(dir, `turn${ask.length - 1}`); const files = fs.existsSync(at) ? fs.readdirSync(at, { recursive: true }).map(String).filter((f) => /\.\w+$/.test(f)).map((f) => path.basename(f)) : [];
  const row = { id, n, seconds: r.seconds, calls: r.calls.length, refused: r.calls.filter((c) => c.bad).length, windows: r.calls.filter((c) => JSON.stringify([c.tool, c.args]).includes('ask_for_file')).length, out: r.tokens.out, largest: r.tokens.largest, answered: r.answer != null, error: r.error || '', files };
  fs.appendFileSync(path.join(out, 'rows.jsonl'), `${JSON.stringify(row)}\n`); console.log(JSON.stringify(row));
}
await Promise.all(Array.from({ length: Number(par) }, async () => { while (next < runs.length && !card.touched() && !fs.existsSync(path.join(out, 'STOP'))) await one(runs[next++]); }));
const seen = await card.end(); console.log(seen.split('\n').filter((l) => / (PROBE sees|CARD|STOPPED|LOW|END) /.test(l)).join('\n')); process.exit(0);
