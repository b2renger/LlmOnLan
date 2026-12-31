// A stand-in farm for trial.sh on GitHub's Mac (.github/workflows/mac-trial.yml): it knows which name each of the ten questions wants, and presses the row that has it.
// It proves the script, not the model: what a real farm answers is the owner's trial. Prints its port, then the names it was sent.
const http = require('http'); let told = false;
const WANT = [[/sound output/, /^(Sound)$/], [/second screen|Night Shift/, /^Displays$/], [/text bigger/, /^Accessibility$/], [/Wi-Fi network/, /^Wi.?Fi$/], [/printer/, /^Printers/], [/web browser/, /^Desktop (&|and) Dock$/], [/storage/, /^General$/], [/language of the keyboard/, /^Keyboard$/], [/pointer/, /^(Trackpad|Mouse)$/]];
http.createServer((q, r) => { let b = ''; q.on('data', (d) => { b += d; }).on('end', () => {
  if (q.headers.authorization !== 'Bearer secret') { r.statusCode = 401; return r.end('{}'); }
  if (q.url === '/v1/models') return r.end('{"data":[{"id":"other"},{"id":"assistant"}]}');
  const t = JSON.parse(b).messages.map((m) => m.content).join('\n'); if (!told) { told = true; console.log(t); }
  const rows = [...t.matchAll(/\[(\d+)\][^"\n]*"([^"\n]*)"/g)]; const asked = t.replace(/\[\d+\][^\n]*/g, ''); const w = WANT.find(([a]) => a.test(asked)); const m = w && rows.find((x) => w[1].test(x[2]));
  r.end(JSON.stringify({ choices: [{ message: m ? { tool_calls: [{ function: { name: 'click', arguments: JSON.stringify({ element: +m[1] }) } }] } : { content: 'I cannot tell.' } }] }));
}); }).listen(0, '127.0.0.1', function () { console.log(this.address().port); });
