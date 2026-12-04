// Photographs the farm's admin panel card by card, as an operator sees it (a review's pass 3), and writes each card's
// text beside its picture. Run with the client's Electron (clear ELECTRON_RUN_AS_NODE first), against a SCRATCH farm:
//
//   shell/node_modules/electron/dist/electron.exe docs/spike/runs/panel_shots.js <host:port> <token file> <out dir> [label]
//     [--click "<button text>"]   click the first button whose text starts with this, then wait
//     [--css "<selector>"]        or the element this CSS selector finds
//     [--wait <seconds>]          after the click (default 20)
//
// Every engine section and the Clients list are opened. A confirm() the panel asks is answered yes and its text kept
// in <label>-confirms.txt. Network addresses and this computer's name are blanked in the pictures and the text: the
// shots go into a public repository.
//
// The panel is named host:port, not http://…: Electron 45 on Windows exits with -1 (Git Bash shows 127, Node's spawnSync
// 4294967295) before running any script when one of its arguments looks like a URL (http://…, and even css:…). Seen
// 2026-12-04 from Git Bash, PowerShell and Node alike; a plain word or a file path in the same place runs.
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const css = flag('--css', null);
const click = flag('--click', null) || css;
const waitS = Number(flag('--wait', '20'));
const [hostPort, tokFile, out, label = 'panel'] = args;
if (!hostPort || !tokFile || !out) { console.error('usage: panel_shots.js <host:port> <token file> <out dir> [label]'); process.exit(2); }
const url = `http://${hostPort}/lol/admin`;
const token = fs.readFileSync(tokFile, 'utf8').trim();
fs.mkdirSync(out, { recursive: true });
// Chromium's own files in <out dir>/.electron-profile (shoot into a scratch folder, then copy the pictures), not
// %APPDATA%\Electron; the page's storage, the token with it, only in memory (a partition without persist:).
app.setPath('userData', path.join(path.resolve(out), '.electron-profile'));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const slug = (s) => s.toLowerCase().replace(/\(.*?\)/g, '').replace(/[^a-z0-9.]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'card';

// Runs in the page: blanks IPv4 addresses and the computer's name in every text node, and lists the job bar and the
// top-level cards.
const MASK = (host) => `(() => {
  const host = ${JSON.stringify(host)};
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    let t = n.nodeValue.replace(/\\b\\d{1,3}(\\.\\d{1,3}){3}\\b/g, '‹address›');
    for (const h of [host, host.toLowerCase(), host.toUpperCase()]) if (h) t = t.split(h).join('‹computer›');
    if (t !== n.nodeValue) n.nodeValue = t;
  }
  for (const i of document.querySelectorAll('input')) if (/\\d{1,3}(\\.\\d{1,3}){3}/.test(i.value)) i.value = '‹address›';
  return [...document.querySelectorAll('.jobbar, .card')].filter((c) => !c.parentElement.closest('.card')).map((c) => {
    const r = c.getBoundingClientRect(); const h = c.querySelector('h2');
    return { name: c.matches('.jobbar') ? 'job' : h ? h.textContent.trim() : 'card', x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height, text: c.innerText };
  });
})()`;

app.whenReady().then(async () => {
  // Offscreen rendering: a hidden window on a locked screen paints no frame, and a capture of it never returns.
  const win = new BrowserWindow({ width: 940, height: 1000, show: false, webPreferences: { offscreen: true, backgroundThrottling: false, partition: 'panel-shots' } });
  const wc = win.webContents;
  wc.setFrameRate(10);
  setTimeout(() => { console.error('gave up after', 120 + waitS, 's'); app.exit(4); }, (120 + waitS) * 1000).unref();
  const dbg = wc.debugger;
  await wc.loadURL('about:blank');   // Page.enable never answers on a window that has loaded nothing yet
  dbg.attach('1.3');
  await dbg.sendCommand('Page.enable');
  await dbg.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: `try {
    localStorage.setItem('lolAdminToken', ${JSON.stringify(token)});
    localStorage.setItem('lolEngineOpen', JSON.stringify({ ollama: true, llamacpp: true, vllm: true, external: true }));
    localStorage.setItem('lolClientsOpen', '1');
  } catch (e) {}
  window.__confirms = [];
  window.confirm = (m) => { window.__confirms.push(String(m)); return true; };` });
  await wc.loadURL(url);
  const ready = async () => wc.executeJavaScript(`!!document.querySelector('#presets') && document.querySelectorAll('.card').length > 4`);
  for (let i = 0; i < 60 && !(await ready()); i++) await sleep(500);
  if (!(await ready())) { console.error('the panel did not render its cards in 30 s'); app.exit(1); return; }
  await sleep(2500);   // the vLLM section's check and the first 5 s rebuild

  if (click) {
    const hit = await wc.executeJavaScript(`(() => { const b = ${css ? `document.querySelector(${JSON.stringify(css)})` : `[...document.querySelectorAll('button')].find((x) => x.textContent.trim().startsWith(${JSON.stringify(click)}) && !x.disabled)`}; if (!b) return false; b.scrollIntoView({ block: 'center' }); b.click(); return b.textContent.trim(); })()`);
    console.log('click:', hit || 'no such button');
    for (let s = 0; s < waitS; s++) {
      await sleep(1000);
      if (s === 1) await shoot('during');   // the job bar while it runs
    }
  }
  await shoot('');
  const confirms = await wc.executeJavaScript('window.__confirms');
  if (confirms.length) fs.writeFileSync(path.join(out, `${label}-confirms.txt`), confirms.join('\n---\n') + '\n');
  app.exit(0);

  async function shoot(tag) {
    // The window as tall as the page, so every card is in the viewport and its rectangle is the page's.
    const tall = await wc.executeJavaScript('document.documentElement.scrollHeight');
    win.setContentSize(940, Math.min(Math.ceil(tall) + 40, 16000));
    await sleep(1200);
    const cards = await wc.executeJavaScript(MASK(os.hostname()));
    const pre = tag ? `${label}-${tag}` : label;
    const texts = [];
    for (const [i, c] of cards.entries()) {
      const img = await wc.capturePage({ x: Math.round(c.x), y: Math.round(c.y), width: Math.round(c.w), height: Math.round(c.h) });
      const name = `${pre}-${String(i + 1).padStart(2, '0')}-${slug(c.name)}.png`;
      fs.writeFileSync(path.join(out, name), img.toPNG());
      texts.push(`### ${name}\n${c.text}\n`);
    }
    fs.writeFileSync(path.join(out, `${pre}-text.md`), texts.join('\n'));
    console.log(`${pre}: ${cards.length} cards`);
  }
});
