// The arrow and the shining title of the drawn styles (MOTION_IDEAS_PLAN ▸ Seen on the way): the sentence of the walk of 2027-01-01, typed to the real coding agent in three finished films.
//
//   npm --prefix shell run build
//   node docs/spike/runs/motion/marks.cjs <farm /v1 URL> <context per person> <out> <name of this side> <folder of skills> <films> [times, 3] [at once, 2]
//
// <films>: one folder a film (film.json, look.mjs, shots/…). <folder of skills>: shell/assets/skills, or a copy of an older one. LOL_DSH_DIR: the agent's runtime. No window: marks-look.mjs draws what it wrote.
// THE RULE, written before the first request. In the pictures, by eye: 1. the mark is on one thing of shot 3 that matters, at every moment it is seen (its point within a fifth of the picture's height of the thing);
// 2. no face is covered by it, at any moment; 3. the title of shot 1 is seen to shine in a still picture, and 4. every letter of it is read. By the film's own check: nothing said. By the farm's count: what it wrote, and how much of it was thought.
const fs = require('fs'); const path = require('path'); const SHELL = path.resolve(__dirname, '..', '..', '..', '..', 'shell'); const S = require(path.join(SHELL, 'build', 'main', 'studio.js'));
const [endpoint, ctx, out, side, skills, films, times = '3', wide = '2'] = process.argv.slice(2); if (!films) { console.log('usage: see the head of this file'); process.exit(2); }
const ASK = 'Le titre du premier plan brille. Dans le plan 3, une flèche montre ce qui compte, et le suit s\'il bouge.';
const jobs = Array.from({ length: +times }, (_, n) => fs.readdirSync(films).filter((f) => fs.existsSync(path.join(films, f, 'film.json'))).map((f) => [f, n + 1])).flat(); const runtime = S.resolveRuntime(process.env, 'no such folder'); if (!runtime) { console.log('LOL_DSH_DIR: the coding agent\'s runtime'); process.exit(2); }
async function worker(w) {
  let onEmit = () => {}; const data = path.resolve(out, `data-${side}-${w}`); const root = path.join(data, 'films'); fs.mkdirSync(root, { recursive: true });
  const studio = S.createStudio({ dataDir: () => data, projectsRoot: () => root, runtime: () => runtime, emit: (m) => onEmit(m), farm: () => ({ endpoint, key: process.env.LOL_FARM_KEY || null, ctxPerSlot: Number(ctx), model: 'assistant' }), seedSkills: path.resolve(skills) });
  while (jobs.length) {
    const [film, n] = jobs.shift(); const name = `${side}-${film}-${n}`; const id = `${name}-${Math.random().toString(36).slice(2, 10).padEnd(8, '0')}`; const dir = path.join(root, id); fs.cpSync(path.join(films, film), dir, { recursive: true });
    const run = { side, film, n, id, started: new Date().toString().slice(0, 24), seconds: 0, steps: [], tools: [], end: '' }; const turnId = `t${Date.now()}${w}`; const t0 = Date.now();
    const over = new Promise((resolve) => { onEmit = (m) => { if (m.turnId !== turnId) return; if (m.done) resolve(m.done); const r = m.rec; if (r && r.kind === 'step') run.steps.push({ at: Math.round((Date.now() - t0) / 1000), tokens: r.outTokens, thought: r.reasoning, said: r.text }); else if (r && /tool|call/.test(r.kind)) run.tools.push(JSON.stringify(r).slice(0, 6000)); }; });
    const a = await studio.prompt({ projectId: id, threadId: turnId, model: 'assistant', text: ASK, maxTokens: 32768, turnId, vision: true }); let late;
    const end = a.ok ? await Promise.race([over, new Promise((r) => { late = setTimeout(() => r({ reason: 'too long' }), 900000); })]) : { reason: `${a.code}: ${a.message}` }; clearTimeout(late); if (end.reason === 'too long') { await studio.stop(); await new Promise((r) => setTimeout(r, 2000)); }
    run.end = end.reason + (end.error ? ` ${end.error}` : ''); run.seconds = Math.round((Date.now() - t0) / 1000); run.tokens = run.steps.reduce((s, x) => s + (x.tokens || 0), 0); run.thought = run.steps.reduce((s, x) => s + (x.thought || '').length, 0); run.wrote = run.tools.reduce((s, x) => s + x.length, 0);
    const to = path.resolve(out, name); fs.rmSync(to, { recursive: true, force: true }); fs.cpSync(dir, path.join(to, 'film'), { recursive: true, filter: (f) => !/[\\/](\.git|node_modules)([\\/]|$)/.test(f) }); fs.writeFileSync(path.join(to, 'run.json'), JSON.stringify(run, null, 1));
    console.log(`${name}: ${run.end}, ${run.seconds} s, ${run.tokens} tokens in ${run.steps.length} steps, ${run.thought} characters thought`);
  }
  await studio.dispose();
}
Promise.all(Array.from({ length: +wide }, (_, w) => worker(w))).then(() => process.exit(0), (e) => { console.log('STOPPED', e); process.exit(1); });
