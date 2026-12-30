// The small pictures LOL Motion's look is given (LOL_MOTION_PLAN, question 5), without the client: a film's folder is served as
// the Preview serves it, its page checks itself, then draws the same sheets, chosen by the client's own rule (film.mjs
// momentsOf). No graphics card. One JSON line a film: {dir, name, faults, shots, cells}, and <out>/<name>-<n>.jpg.
//   env -u ELECTRON_RUN_AS_NODE shell/node_modules/electron/dist/electron.exe docs/spike/ide/pictures/film-sheet.js <out> <film dir>[=<name>][#<shot id>,<shot id>] ...
const { app, BrowserWindow } = require('electron');
const fs = require('fs'); const http = require('http'); const path = require('path');
app.disableHardwareAcceleration(); app.commandLine.appendSwitch('enable-unsafe-swiftshader');      // 3D shots drawn by the processor
const SHELL = path.join(__dirname, '..', '..', '..', '..', 'shell'); const LIBS = path.join(SHELL, 'assets', 'agent-page');
const TYPES = { '.html': 'text/html; charset=utf-8', '.mjs': 'text/javascript', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const [out, ...films] = process.argv.slice(process.argv.findIndex((a) => /film-sheet\.js$/.test(a)) + 1);
fs.mkdirSync(out, { recursive: true }); app.setPath('userData', path.join(out, `profile-${process.pid}`));
app.whenReady().then(async () => {
    const { momentsOf } = await import(require('url').pathToFileURL(path.join(SHELL, 'renderer', 'chat', 'projects', 'film.mjs')).href);
    for (const arg of films) {
        const [, dir, as, only] = /^([^=#]+)(?:=([^#]+))?(?:#(.*))?$/.exec(arg); const name = as || path.basename(dir);
        const srv = http.createServer((q, r) => {
            const rel = decodeURIComponent(new URL(q.url, 'http://x').pathname).slice(1) || 'index.html'; const f = /^vendor\/three\//.test(rel) ? path.join(SHELL, 'assets', 'three-r187', rel.slice(13)) : path.join(/^lol-[a-z]+\.mjs$/.test(rel) ? LIBS : dir, rel);
            if (!fs.existsSync(f)) { r.writeHead(404).end(); return; }
            r.writeHead(200, { 'content-type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream' }).end(q.method === 'HEAD' ? undefined : fs.readFileSync(f));
        });
        await new Promise((r) => srv.listen(0, '127.0.0.1', r));
        const w = new BrowserWindow({ show: false, width: 1280, height: 900, webPreferences: { backgroundThrottling: false, offscreen: true } });
        const js = (code) => w.webContents.executeJavaScript(code);
        await w.loadURL(`http://127.0.0.1:${srv.address().port}/index.html`);
        const said = await js('(async () => { for (let i = 0; i < 100 && !window.lolFilm; i++) await new Promise((r) => setTimeout(r, 100)); const f = window.lolFilm; if (!f) return null; await f.checked; return { shots: f.shots.map((s) => ({ ...s, grounds: [...s.grounds] })), faults: f.faults }; })()');
        if (!said) console.log(JSON.stringify({ dir, name, none: true }));
        else {
            // The page's own list has names and times; the ids and what is broken are film.json's and the files'.
            const list = JSON.parse(fs.readFileSync(path.join(dir, 'film.json'), 'utf8')).shots;
            const shots = said.shots.map((s, i) => ({ ...s, id: list[i] ? list[i].id : '', state: 'made' }));
            const cells = momentsOf(shots, only ? only.split(',') : []);
            for (const [i, c] of cells.entries()) fs.writeFileSync(path.join(out, `${name}-${i + 1}.jpg`), Buffer.from((await js(`lolFilm.tiles(${JSON.stringify(c.map((x) => x.at))}, ${c[0].n}).then((s) => s.toDataURL('image/jpeg', 0.85))`)).split(',')[1], 'base64'));
            const row = { dir, name, faults: said.faults, shots, cells }; fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify(row)); console.log(JSON.stringify(row));
        }
        w.destroy(); srv.close();
    }
    app.quit();
}).catch((e) => { console.error(e); app.exit(1); });
app.on('window-all-closed', () => { /* one window a film; quit is ours */ });
