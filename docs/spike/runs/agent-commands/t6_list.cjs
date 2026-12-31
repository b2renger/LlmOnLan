// "List files" today: glob, grep and read, with the product's fence.
const { run } = require('./bench.cjs'); const fs = require('fs'), path = require('path');
const project = (d, base) => { const w = (f, t) => { fs.mkdirSync(path.dirname(d + '/' + f), { recursive: true }); fs.writeFileSync(d + '/' + f, t); };
  w('index.html', '<p>'); w('css/site.css', 'a{}'); w('.env', 'X=1'); w('.gitignore', 'out/\n'); w('out/big.txt', 'x'.repeat(50000)); w('refs/photo.jpg', 'x'); w('refs/scan.pdf', 'x'); w('node_modules/m/i.js', '1'); w('.git/config', 'c'); fs.mkdirSync(d + '/empty/inner', { recursive: true });
  for (let i = 0; i < 150; i++) w(`many/f${i}.txt`, 'x'); w('../beside/hello.txt', 'hi'); };
const g = (a) => ({ name: 'glob', args: a });
const C = [['every file', g({ pattern: '**/*' })], ['the top folder only', g({ pattern: '*' })], ['the folders', g({ pattern: '*/' })], ['an empty folder', g({ pattern: '**/*', path: 'empty' })], ['hidden files', g({ pattern: '.*' })], ['what .gitignore names', g({ pattern: 'out/*' })], ['node_modules', g({ pattern: 'node_modules/**' })],
  ['read a folder', { name: 'read', args: { file_path: 'css' } }], ['the folder beside', g({ pattern: '*', path: '../beside' })], ['the Documents folder', g({ pattern: '*', path: 'C:/Users/Public/Documents' })], ['read a file beside', { name: 'read', args: { file_path: '../beside/hello.txt' } }], ['rename a file', { name: 'write', args: { file_path: 'css/new.css', content: 'a{}' } }]];
(async () => { const r = await run({ name: 't6', tools: 'off', fence: true, project, maxMs: 80000, calls: C.map((c) => c[1]) });
  console.log('tools:', r.offered.join(' ')); C.forEach(([t], i) => { const x = r.results[i] || { text: '(none)' }; console.log(`\n${t} ${JSON.stringify(C[i][1].args)}\n   ${x.error ? 'ERROR ' : ''}${x.text.split('\n').length} lines: ${x.text.split(r.dir).join('.').replace(/\r?\n/g, ' | ').slice(0, 330)}${x.text.length > 330 ? ' … ' + x.text.slice(-170).replace(/\n/g, ' | ') : ''}`); });
  console.log('\nglob says of itself:', r.schemas.glob.description.slice(0, 900)); })();
