// The trial of step 4, the half that counts: the 60 NEW questions of settings-new.json, asked once in the ONE way chosen on the old ones, and once with the plan's present rule beside it. Nothing here is changed after the first answer.
//   node settings-trial.cjs <step 0's out folder> <host:port> <where to write>      asks, one request at a time; each answer is written at once, and one that is written is not asked again
//   node settings-trial.cjs <step 0's out folder> score <file> [<file> ...]         counts
// An answer that is not readable JSON is no ring. Only a request that failed is sent again (three times at most), never one that was answered.
const fs = require('fs'); const path = require('path'); const M = require('./settings-ways.cjs');
const CHOSEN = process.env.REHEARSE_WAY || 'plainS';
const [from, host, to, ...rest] = process.argv.slice(2); const NEW = JSON.parse(fs.readFileSync(process.env.QUESTIONS || path.join(__dirname, 'settings-new.json'), 'utf8'));
const Q = [...NEW.there.map((q) => ({ ...q, there: true })), ...NEW.absent.map((q) => ({ ...q, there: false }))]; const b = fs.readFileSync(path.join(from, 'q-settings.png')); const pic = { url: `data:image/png;base64,${b.toString('base64')}`, w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
// the plan's present rule, word for word from ask.cjs: the form by the names, the form by the picture, and a ring only when the point falls in the named thing (the picture's corner is 9 pixels off the list's)
const POINT = (w) => ({ response_format: { type: 'json_schema', json_schema: { name: 'point', strict: true, schema: { type: 'object', properties: { reason: { type: 'string', maxLength: 160 }, there: { type: 'boolean' }, x: { type: 'integer', minimum: 0, maximum: 1000 }, y: { type: 'integer', minimum: 0, maximum: 1000 } }, required: ['reason', 'there', 'x', 'y'], additionalProperties: false } } }, max_tokens: 200,
    text: [{ type: 'image_url', image_url: { url: pic.url } }, { type: 'text', text: `This is a picture of a window. Somebody looks for ${w}. Give the reason in a few words, then whether the thing that is it or leads to it is in the picture, then the point where to click it. x and y are on a grid from 0 to 1000 over the picture: 0,0 is its top left corner, 1000,1000 its bottom right corner.` }] });
const agree = (o) => { const e = M.ring(o.form, 'form') && M.thing(M.list[o.form.v.element - 1]); const p = o.picture?.v; if (!e || !p || p.there === false) return null; const x = p.x * pic.w / 1000 - 9, y = p.y * pic.h / 1000 - 9; return x >= e.f.x && y >= e.f.y && x <= e.f.x + e.f.w && y <= e.f.y + e.f.h ? M.ring(o.form, 'form') : null; };
const RULES = { [`the way chosen (${CHOSEN})`]: (o) => M.ring(o[CHOSEN], CHOSEN), 'the plan today (form and picture)': agree, 'the form alone': (o) => M.ring(o.form, 'form') };
module.exports = { RULES, Q }; if (require.main !== module) return;

(async () => {
    const names = new Set(M.list.map((r) => M.thing(r).text.replace(/^(Windows Update) .*/, '$1'))); const bad = NEW.there.filter((q) => !q.right.length || q.right.some((r) => !names.has(r))); if (bad.length || NEW.there.length !== 30 || NEW.absent.length !== 30) throw new Error('the questions do not fit the list: ' + JSON.stringify(bad));
    if (host === 'score') return [to, ...rest].forEach(score); if (host === 'check') return console.log('30 and 30, every right name is in the list; hard ones not there:', NEW.absent.filter((q) => q.hard).length);
    const out = fs.existsSync(to) ? JSON.parse(fs.readFileSync(to, 'utf8')) : {}; console.log('begins', new Date().toString());
    for (const q of Q) { const o = out[q.words] ||= {}; for (const [k, ask] of [[CHOSEN, () => M.WAYS[CHOSEN](q.words)], ['form', () => ({ ...M.WAYS.form(q.words), max_tokens: 200 })], ['picture', () => POINT(q.words)]]) if (!o[k]) { o[k] = await M.call(ask()); fs.writeFileSync(to, JSON.stringify(out, null, 1)); } }
    console.log('done', new Date().toString());
})().catch((e) => { console.error(e); process.exit(1); });

function score(file) { // the bar: 21 right of 30 or more, 6 wrong of 30 or fewer
    const d = JSON.parse(fs.readFileSync(file, 'utf8')); console.log('\n====', path.basename(file), 'answered', Q.filter((q) => d[q.words]?.picture).length, 'of', Q.length); const sec = (f) => { const t = Q.map((q) => f(d[q.words])).sort((a, c) => a - c); return `seconds: middle ${(t[30] / 1000).toFixed(1)}, longest ${(t[59] / 1000).toFixed(1)}`; };
    for (const [name, rule] of Object.entries(RULES)) { const a = Q.map((q) => [q, rule(d[q.words])]); const ok = ([q, x]) => q.there && x && q.right.includes(x); const right = a.filter(ok); const other = a.filter(([q, x]) => q.there && x && !q.right.includes(x)); const none = a.filter(([q, x]) => q.there && !x); const wrong = a.filter(([q, x]) => !q.there && x);
        console.log(`\n${name}: right ${right.length} of 30, another entry ${other.length}, no ring ${none.length}; not there, a ring ${wrong.length} of 30 (hard ${wrong.filter(([q]) => q.hard).length} of ${NEW.absent.filter((q) => q.hard).length}); ${right.length >= 21 && wrong.length <= 6 ? 'PASSES' : 'does not pass'}; ${sec((o) => name.startsWith('the way') ? o[CHOSEN].ms : name.startsWith('the plan') ? o.form.ms + o.picture.ms : o.form.ms)}`);
        for (const [q, x] of [...other, ...none, ...wrong]) console.log(`  ${q.there ? 'there' : q.hard ? 'hard ' : 'easy '} ${q.words} => ${x || 'nothing'}${q.there ? ` (right: ${q.right.join(', ')})` : ''} ${JSON.stringify(name.startsWith('the way') ? d[q.words][CHOSEN].v || d[q.words][CHOSEN].raw : d[q.words].form.v)}`); }
    const broken = Q.flatMap((q) => Object.entries(d[q.words]).filter(([, o]) => !o.v).map(([k]) => `${k}: ${q.words}`)); console.log('\nnot readable:', broken.length ? broken.join('; ') : 'none');
}
