// Runs one of the scripts beside it in a hidden window that has a page, Node and no graphics card (2026-12-30, COMPUTER_SENSES_PLAN):
//   shell/node_modules/electron/dist/electron docs/spike/runs/drawn/el.cjs <script.mjs> [its arguments]      (unset ELECTRON_RUN_AS_NODE first)
// scene3d.mjs draws a table and what is on it with three.js and says where each thing really is; pictures.mjs makes ten of the twenty pictures
// of results/where-is-it-2026-12-30; cups-film.mjs makes the films of results/watch-cups-2026-12-30, and cups-seen.mjs what the model sees on them.
const { app, BrowserWindow } = require('electron');
app.setPath('userData', require('path').join(require('os').tmpdir(), `lol-drawn-${process.pid}`));
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('disable-gpu');
const [script, ...rest] = process.argv.slice(2);
app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, width: 1400, height: 1000, webPreferences: { nodeIntegration: true, contextIsolation: false, webSecurity: false, offscreen: true } });
  w.webContents.on('console-message', (e) => { if (!/Security Warning/.test(e.message)) console.log(e.message); });
  await w.loadFile(require('path').join(__dirname, '../../../../shell/test/chat-harness/blank.html'));
  try {
    const url = require('url').pathToFileURL(require('path').resolve(script)).href;
    await w.webContents.executeJavaScript(`import(${JSON.stringify(url)}).then((m) => m.default(${JSON.stringify(rest)}))`);
  } catch (e) { console.log('FAILED', e && (e.stack || e.message || e)); app.exit(1); }
  app.exit(0);
});
