// The coding lab's tables in Markdown, from the result files themselves (docs/spike/results/s0219-*):
//   node docs/spike/runs/coding_lab_tables.js
// Its output is the block of docs/spike/RESULTS.md between "coding-lab tables: generated from the result files" and
// "end of the generated tables" (the coding lab, 2026-12-19/20). A row the bench harness ended itself is void: it is
// left out of the counts and named (+N void).
const fs = require('fs'); const path = require('path');
const R = path.join(__dirname, '..', 'results');
const P = 's0219-';
const med = (a) => { a = [...a].sort((x, y) => x - y); return a.length ? (a.length % 2 ? a[(a.length - 1) / 2] : (a[a.length / 2 - 1] + a[a.length / 2]) / 2) : NaN; };
const by = {};
const slot = (label) => (by[label] = by[label] || { q: {}, bench: [], sets: {}, other: {} });
for (const f of fs.readdirSync(R).filter((x) => x.startsWith(P))) {
    const m = /^(.*?)__(.*)$/.exec(f);
    if (!m) { const lt = /^(.*)-longtext-55000\.json$/.exec(f); if (lt) { const j = JSON.parse(fs.readFileSync(path.join(R, f), 'utf8')); slot(lt[1].slice(P.length)).other.longtext = `${j.ok}/${j.samples}`; } continue; }
    let label = m[1].slice(P.length); const rest = m[2];
    const read = () => JSON.parse(fs.readFileSync(path.join(R, f), 'utf8'));
    if (rest.startsWith('quality')) { const e = /-effort-(low|high)$/.exec(label); if (!e) continue; label = label.replace(/-effort-(low|high)$/, ''); const j = read(); slot(label).q[e[1]] = { total: j.summary.total, s: Math.round(j.wall_s) }; }
    else if (rest.startsWith('bench')) slot(label).bench.push(read());
    else if (rest.startsWith('fr_probe')) { const j = read(); slot(label).other.french = `${j.answers.filter((a) => a.language.french_share > 0.1 && a.language.english_share < 0.05 && !a.language.other_script).length}/${j.answers.length}`; slot(label).other.tool = j.tool_call && j.tool_call.finish === 'tool_calls' ? 'yes' : 'no'; }
    else if (rest.endsWith('.jsonl')) slot(label).sets[rest.replace('.jsonl', '')] = fs.readFileSync(path.join(R, f), 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
}
const pass = (r) => (r.check ? r.check.pass : r.pass) === true;
const wall = (r) => (r.wallS != null ? r.wallS : r.wall_s);
// A run the harness ended itself (run.js before 2026-12-20 05:48: `stopped` with no step, right after a task cut at the
// limit) is void: left out of the count and named.
const isVoid = (r) => !!(r.end && r.end.reason === 'stopped' && r.steps === 0);
const cell = (all, graded) => {
    if (!all || !all.length) return '';
    const lines = all.filter((r) => !isVoid(r)); const nv = all.length - lines.length;
    if (!lines.length) return `${nv} void`;
    let s = `${lines.filter(pass).length}/${lines.length}, ${med(lines.map(wall)).toFixed(wall(lines[0]) < 20 ? 1 : 0)} s${nv ? ` (+${nv} void)` : ''}`;
    if (graded) { const t = {}; for (const r of lines) if (r.check && typeof r.check.score === 'number') (t[r.task] = t[r.task] || []).push(r.check.score); const sc = Object.keys(t).sort().map((k) => Math.round(100 * t[k].reduce((a, b) => a + b, 0) / t[k].length) + ' %'); if (sc.length) s += ` (${sc.join(', ')})`; }
    return s;
};
const cost = (lines) => (lines && lines.some((r) => r.costUsd != null && !r.local) ? ' · ' + lines.reduce((a, r) => a + (r.costUsd || 0), 0).toFixed(2) + ' $' : '');
const GROUPS = [
    ['Qwen4-35B-A3B, PRO 6000', ['qwen4-mxfp8-basalt0100-pro6000']],
    ['Mistral 5 Nano, PRO 6000', ['mistral5-nano-basalt0100-pro6000', 'mistral5-nano-basalt0100-pro6000-64slots', 'mistral5-nano-basalt0100-pro6000-32slots']],
    ['Muse Glimmer 1.5, PRO 6000', ['muse-glimmer15-nvfp4-basalt0100-pro6000']],
    ['DeepSeek-V4.1-Flash, PRO 6000', ['deepseek41-flash-iq1m-basalt0100-pro6000']],
    ['Qwen4-35B-A3B, spark-2cb5', ['qwen4-nvfp4-basalt0100-spark']],
    ['Qwen4-35B-A3B, spark-59f9 (4 slots, beside the farm\'s own)', ['qwen4-nvfp4-basalt0100-spark59f9-4slots']],
    ['Mistral 5 Nano, spark-2cb5', ['mistral5-nano-basalt0100-spark']],
    ['Muse Glimmer 1.5, spark-59f9', ['muse-glimmer15-nvfp4-basalt0100-spark', 'muse-glimmer15-nvfp4-basalt0100-spark-4slots']],
    ['Qwen4 through spark-59f9\'s farm', ['qwen4-nvfp4-farm0067-gate-spark']],
    ['Nano, llama.cpp, PRO 6000', ['mistral5-nano-lcpp13507-ud-q4kxl-pro6000-nomtp']],
    ['Glimmer, llama.cpp, PRO 6000', ['muse-glimmer15-lcpp13507-ud-q4kxl-pro6000-plain']],
    ['Claude Sonnet', ['claude-code-sonnet']],
    ['Claude Opus', ['claude-code-opus']],
];
const merged = (labels) => { const o = { q: {}, sets: {}, other: {} }; for (const l of labels) if (by[l]) { Object.assign(o.q, by[l].q); Object.assign(o.other, by[l].other); for (const [k, v] of Object.entries(by[l].sets)) o.sets[k] = (o.sets[k] || []).concat(v); } return o; };
const out = [];
// 1. Speed.
const LV = [1, 2, 4, 8, 16, 32, 48, 64];
out.push('**Speed** (`bench --profile chat`, ~4k-token prompts, effort low; each cell: tokens a second for each person · first word p95 in s, every round (later rounds)):', '');
out.push(`| Run | ${LV.join(' | ')} | All at once, most | By the rule: every round / later rounds |`, `|---|${LV.map(() => '---').join('|')}|---|---|`);
for (const label of Object.keys(by).sort()) for (const j of by[label].bench) {
    const lv = Object.fromEntries(j.levels.map((l) => [l.concurrency, l]));
    const extra = j.levels.filter((l) => !LV.includes(l.concurrency)).map((l) => `${l.concurrency}: ${Math.round(l.decode_tps_median)} · ${l.ttft_p95.toFixed(1)} (${l.ttft_p95_steady != null ? l.ttft_p95_steady.toFixed(1) : '-'})`).join('; ');
    const best = j.levels.reduce((a, l) => (l.agg_tps > a.agg_tps ? l : a), j.levels[0]);
    out.push(`| \`${label}\`${extra ? ' — ' + extra : ''} | ${LV.map((n) => (lv[n] ? `${Math.round(lv[n].decode_tps_median)} · ${lv[n].ttft_p95.toFixed(1)}${lv[n].ttft_p95_steady != null ? ' (' + lv[n].ttft_p95_steady.toFixed(1) + ')' : ''}` : '')).join(' | ')} | ${Math.round(best.agg_tps)} at ${best.concurrency} | ${j.people_latency_bounded_p10} / ${j.people_latency_bounded_steady} |`);
}
// 2. Answers and the agent.
out.push('', '**What each answers** (the gate\'s 28 at low / high effort with its time; passes of runs and the median time of a task):', '');
out.push('| | Gate\'s 28 | French, tool call | 55k text | Five tasks × 9 | 21 design tasks | Blender, headless | Blender, open |', '|---|---|---|---|---|---|---|---|');
for (const [name, labels] of GROUPS) {
    const g = merged(labels); const q = g.q;
    const row = [q.low || q.high ? `${q.low ? q.low.total + ' (' + q.low.s + ' s)' : '-'} / ${q.high ? q.high.total + ' (' + q.high.s + ' s)' : '-'}` : '', g.other.french ? `${g.other.french}, ${g.other.tool}` : '', g.other.longtext || '',
        cell(g.sets['ide-45']), cell(g.sets['ide-wide'] || g.sets['cc-wide']) + (g.sets['ide-pictures'] ? `; pictures again ${cell(g.sets['ide-pictures'])}` : ''), cell(g.sets.blender), cell(g.sets['blender-live'])];
    if (row.some(Boolean)) out.push(`| ${name} | ${row.join(' | ')} |`);
}
// 3. The harder tiers, by tool.
out.push('', '**The harder tiers** (passes of runs, median time of a task; the project tier with the mean share of hidden cases, turtle then sheet):', '');
out.push('| Model, tool | Lab tier | Project tier | Repo tier, 3 bugs | Repo tier, a feature to a contract |', '|---|---|---|---|---|');
for (const [name, labels] of GROUPS) {
    const g = merged(labels); const claude = /^Claude/.test(name);
    for (const [tool, pre] of claude ? [['Claude Code', 'cc']] : [['LOL Vibe\'s agent', 'ide'], ['Claude Code on it', 'cc']]) {
        const row = ['lab', 'project', 'repo', 'hard'].map((t) => cell(g.sets[`${pre}-${t}`], t === 'project') + cost(g.sets[`${pre}-${t}`]));
        if (row.some(Boolean)) out.push(`| ${name}, ${tool} | ${row.join(' | ')} |`);
    }
}
// 4. A class chatting while people code. A label ends -with<N>coding, or -with<N>coding-<tag> (long: the class
// keeps writing; two: the coders on a second engine); the coding rows are the set cc-with<P>chatting[-<tag>].
const mixRe = /-with\d+coding(-[a-z]+)?$/;
const mixed = Object.keys(by).filter((l) => mixRe.test(l));
if (mixed.length) {
    out.push('', '**A class chatting while people code, on one card** (the chat sessions\' numbers, then the coding runs\'; the pass is the first round\'s first word under 5 s and the slowest tenth at 15 tok/s, or the same from the second round on):', '', '| Run | Chatting | Requests, time | Each, tok/s (p10) | First word p95: first round / later | Passes the rule | The coding runs |', '|---|---|---|---|---|---|---|');
    for (const l of mixed.sort()) for (const j of by[l].bench) for (const lv of j.levels) {
        const tag = (l.match(mixRe)[1] || ''); const base = l.replace(mixRe, '');
        const cc = Object.entries((by[base] || { sets: {} }).sets).find(([k]) => new RegExp('^cc-with\\d+chatting' + tag + '$').test(k));
        const first = lv.ttft_p95_round0 != null ? lv.ttft_p95_round0 : lv.ttft_p95;
        const cold = first < 5 && lv.decode_tps_p10 >= 15;
        out.push(`| \`${l}\` | ${lv.concurrency} | ${lv.requests}, ${Math.round(lv.wall_s)} s | ${Math.round(lv.decode_tps_median)} (${Math.round(lv.decode_tps_p10)}) | ${first.toFixed(1)} / ${lv.ttft_p95_steady != null ? lv.ttft_p95_steady.toFixed(1) : '-'} | ${cold ? 'yes' : lv.pass_steady ? 'later rounds' : 'no'} | ${cc ? cell(cc[1], true) : ''} |`);
    }
}
console.log(out.join('\n'));
