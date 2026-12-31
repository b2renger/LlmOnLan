// VIBE_PAGE_ERRORS_PLAN: the bench's "draws" check, with the client's own collector (shell/build/main/pageCheck.js:
// the code that ships, not a copy). Serves a project folder on loopback, runs its page once hidden, prints one JSON
// line per folder: {dir, page, errors, outside, reached, stalled}. A page that draws has no error and did not stall.
//   npm --prefix shell run build    # once
//   env -u ELECTRON_RUN_AS_NODE shell/node_modules/electron/dist/electron.exe docs/spike/ide/pictures/page-check.js <dir> [<dir> ...]
// A folder holding no index.html is skipped. LOL_CHECK_LISTEN=<port> also counts what reaches 127.0.0.1:<port> (an
// http "farm" that must stay at zero): the last line says how many requests it got.
const { app, BrowserWindow, session } = require('electron');
const fs = require('fs');
const http = require('http');
const path = require('path');
if (process.env.IDE_NO_GPU === '1') { app.disableHardwareAcceleration(); app.commandLine.appendSwitch('enable-unsafe-swiftshader'); }      // 3D on the processor: nothing on the card
const { checkPage } = require(path.join(__dirname, '..', '..', '..', '..', 'shell', 'build', 'main', 'pageCheck.js'));

// What the Preview's server adds to a project (studio.ts agentPageExtras): the film's page and its library.
const PAGE_LIBS = path.join(__dirname, '..', '..', '..', '..', 'shell', 'assets', 'agent-page');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.wasm': 'application/wasm' };
function serve(dir) {
    return new Promise((resolve) => {
        const server = http.createServer((req, res) => {
            const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
            const file = path.resolve(/^lol-[a-z]+\.mjs$/.test(rel) ? PAGE_LIBS : dir, rel);
            if (!(file.startsWith(path.resolve(dir)) || file.startsWith(path.resolve(PAGE_LIBS))) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
            res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' }).end(fs.readFileSync(file));
        });
        server.listen(0, '127.0.0.1', () => resolve(server));
    });
}

app.whenReady().then(async () => {
    let heard = 0;
    let listener = null;
    if (process.env.LOL_CHECK_LISTEN) {
        listener = http.createServer((_q, r) => { heard++; r.end('{}'); });
        listener.on('upgrade', (_q, sock) => { heard++; sock.destroy(); });
        await new Promise((r) => listener.listen(Number(process.env.LOL_CHECK_LISTEN), '127.0.0.1', r));
    }
    for (const dir of process.argv.slice(2).filter((a) => !a.startsWith('--') && !/page-check\.js$/.test(a) && a !== '.')) {
        if (!fs.existsSync(path.join(dir, 'index.html'))) continue;
        const server = await serve(dir);
        const t0 = Date.now();
        const r = await checkPage(`http://127.0.0.1:${server.address().port}/index.html`, { electron: { BrowserWindow, session } });
        server.close();
        console.log(JSON.stringify({ dir: path.basename(dir), ms: Date.now() - t0, ...r }));
    }
    if (listener) { console.log(JSON.stringify({ listenerHeard: heard })); listener.close(); }
    app.quit();
});
app.on('window-all-closed', () => { /* the check's windows come and go; quit is ours */ });
