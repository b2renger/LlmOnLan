const { run } = require('./bench.cjs'); const fs = require('fs');
(async () => { const r = await run({ name: 't6b', tools: 'off', fence: true, project: (d) => { for (let i = 0; i < 150; i++) fs.writeFileSync(`${d}/f${i}.txt`, 'x'); }, calls: [{ name: 'glob', args: { pattern: '**/*' } }, (res) => ({ name: 'read', args: { file_path: (/saved to:? ?([A-Z]:\S+\.txt)/i.exec(res[0].text) || /([A-Z]:\\\S+glob-results\.txt)/.exec(res[0].text))[1] } })] });
  console.log(r.results[0].text.slice(-330)); console.log('---'); console.log(r.results[1].error, r.results[1].text.slice(0, 400)); })();
