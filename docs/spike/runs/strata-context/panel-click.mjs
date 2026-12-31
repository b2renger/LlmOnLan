// node panel-click.mjs <out folder> <new Chrome profile>: the panel of a stand-in farm (34880, token proof-token: closed-farm/strata.mjs starts one) in a hidden Chrome: a context and a number of people chosen, the lines read, Apply pressed with the mouse, its question accepted, the size the clients are told read back. 2026-12-31 20:39: 128K for 1, then 1M for 2, both ok.
import fs from 'node:fs'; import { spawn } from 'node:child_process';
const [,, out, prof] = process.argv; const sleep = (n) => new Promise((r) => setTimeout(r, n)); const PORT = 20000 + process.pid % 9000; const U = 'http://127.0.0.1:34880';
const c = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--user-data-dir=${prof}`, '--remote-debugging-port=' + PORT, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
let t; for (let i = 0; i < 40 && !t; i++) { await sleep(250); try { t = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((x) => x.type === 'page'); } catch {} }
const s = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => s.onopen = r); let id = 0; const w = new Map(); const asked = [];
const send = (method, params = {}) => new Promise((r) => { const n = ++id; w.set(n, r); s.send(JSON.stringify({ id: n, method, params })); });
s.onmessage = (e) => { const d = JSON.parse(e.data); if (d.method === 'Page.javascriptDialogOpening') { asked.push(d.params.message); send('Page.handleJavaScriptDialog', { accept: true }); } w.get(d.id)?.(d.result); };
const ev = async (x) => { const r = await send('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: x }); return r.exceptionDetails ? `ERR ${JSON.stringify(r.exceptionDetails).slice(0, 300)}` : r.result.value; };
const shot = async (n) => fs.writeFileSync(`${out}/${n}.png`, Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
const state = async () => (await (await fetch(`${U}/lol/admin/state`, { headers: { authorization: 'Bearer proof-token' } })).json()).strata;
await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 900, deviceScaleFactor: 1, mobile: false }); await send('Page.navigate', { url: `${U}/lol/admin` }); await sleep(800);
await ev(`localStorage.setItem('lolAdminToken','proof-token')`); await send('Page.reload'); await sleep(2500);
const before = await state(); console.log('before', before.contextLength, before.parallel);
const open = `(() => { const a = document.querySelector('#stctx'); if (!a) return 'no menu'; for (let e = a; e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; a.scrollIntoView({ block: 'center' }); return [...a.options].map((o) => o.textContent).join(' | '); })()`;
console.log(await ev(open)); let bad = 0;
for (const [ctx, seats] of [[131072, 1], [1048576, 2]]) {
  await ev(`(() => { const p = (q, v) => { const a = document.querySelector(q); a.value = String(v); a.dispatchEvent(new Event('change', { bubbles: true })); }; p('#stctx', ${ctx}); p('#stseats', ${seats}); })()`); await sleep(500); await ev(open); await shot(`before-apply-${ctx}`);
  console.log(await ev(`document.querySelector('#stctx').closest('details,section,.card').innerText.split('\\n').filter((l) => /GB|minute|document|card/.test(l)).join(' // ').slice(0, 900)`));
  for (let i = 0; i < 40 && (await ev(`document.querySelector('[data-strata="settings"]').disabled`)); i++) await sleep(500);      // the job before ends first
  const b = JSON.parse(await ev(`(() => { const x = document.querySelector('[data-strata="settings"]'); x.scrollIntoView({ block: 'center' }); const r = x.getBoundingClientRect(); return JSON.stringify({ x: r.x + r.width / 2, y: r.y + r.height / 2, off: x.disabled, hit: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === x }); })()`)); console.log('Apply', JSON.stringify(b));
  for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x: b.x, y: b.y, button: 'left', clickCount: 1 });
  let a; for (let i = 0; i < 60; i++) { await sleep(1000); try { a = await state(); } catch { continue; } if (a.contextLength === ctx && a.parallel === seats) break; }
  await sleep(4000); await ev(open); await shot(`after-apply-${ctx}`); const self = await (await fetch(`${U}/lol/self`)).json(); const ok = a && a.contextLength === ctx && a.parallel === seats && self.backend.engine && [ctx].includes(self.backend.contextPerSlot || self.backend.contextLength); if (!ok) bad += 1;
  console.log(ok ? 'ok' : 'NOT', 'after', a && a.contextLength, a && a.parallel, 'the clients read', self.backend.contextPerSlot || self.backend.contextLength, 'the menu says', await ev(`document.querySelector('#stctx').value`));
}
console.log('asked:', JSON.stringify(asked)); s.close(); c.kill(); process.exit(bad);
