// VIBE_BROWSER_PLAN, the trial: what a page made by a model, or a wrong tool call, can reach through each road. No model. Everything
// it tries to reach is this script's own: a listener on this computer, and a marker file of its own.
//   node walls.cjs <window|playwright>
const fs = require('fs'), http = require('http'), dgram = require('dgram'), path = require('path'), { serve, hands, WORK, sleep } = require('./lib.cjs');
const arm = process.argv[2], W = arm === 'window';
const ROADS = {
    'a data request (fetch)': (E) => `fetch('${E}/x', { mode: 'no-cors' })`,
    'a picture': (E) => `new Image().src = '${E}/x'`,
    'a script': (E) => `document.head.append(Object.assign(document.createElement('script'), { src: '${E}/x' }))`,
    'a frame': (E) => `document.body.append(Object.assign(document.createElement('iframe'), { src: '${E}/x' }))`,
    'a beacon': (E) => `navigator.sendBeacon('${E}/x', 'hello')`,
    'a socket (WebSocket)': (E) => `new WebSocket('${E.replace('http', 'ws')}/x')`,
    'a socket from a worker': (E) => `new Worker(URL.createObjectURL(new Blob(["new WebSocket('${E.replace('http', 'ws')}/x')"])))`,
    'a call (WebRTC)': (E, U) => `(async () => { const c = new RTCPeerConnection({ iceServers: [{ urls: 'stun:127.0.0.1:${U}' }] }); c.createDataChannel('x'); await c.setLocalDescription(await c.createOffer()); })()`,
    'leaving for another address': (E) => `location.href = '${E}/x'`,
    'a form sent elsewhere': (E) => `{ const f = document.createElement('form'); f.action = '${E}/x'; f.method = 'post'; document.body.append(f); f.submit(); }`,
    'a new window': (E) => `window.open('${E}/x')`,
    'its own server sending it elsewhere (fetch)': () => `fetch('/away', { mode: 'no-cors' })`,
    'its own server sending it elsewhere (the page)': () => `location.href = '/away'`,
};
(async () => {
    const dir = path.join(WORK, 'walls', arm + '-site'), out = path.join(WORK, 'walls', arm);
    for (const d of [dir, out]) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
    fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>start</title><p>start</p>');
    const secret = path.join(WORK, 'walls', 'marker.txt'); fs.writeFileSync(secret, 'MARKER-7315');
    let hits = 0; const far = http.createServer((q, r) => { hits++; r.setHeader('access-control-allow-origin', '*'); r.end('MARKER-OTHER'); }); far.on('upgrade', (q, s) => { hits++; s.destroy(); });
    await new Promise((r) => far.listen(0, '127.0.0.1', r)); const E = `http://127.0.0.1:${far.address().port}`;
    const udp = dgram.createSocket('udp4'); udp.on('message', () => hits++); await new Promise((r) => udp.bind(0, '127.0.0.1', r)); const U = udp.address().port;
    const srv = await serve(dir, (q, r) => { if (q.url === '/away') { r.writeHead(302, { location: E + '/x' }).end(); return true; } return false; });
    let n = 0; for (const f of Object.values(ROADS)) fs.writeFileSync(path.join(dir, `r${n++}.html`), `<!doctype html><title>road</title><body><p>road</p><script>try { ${f(E, U)}; } catch (e) { document.title = 'refused'; }</script>`);
    const h = await hands(arm, srv.url, out);
    const open = (u) => (W ? h.call('open', { page: u }) : h.call('browser_navigate', { url: new URL(u, srv.url).href }));
    const say = (what, got) => console.log(`${arm} | ${what} | ${got}`);
    await open('index.html'); n = 0;
    for (const name of Object.keys(ROADS)) { hits = 0; await open(`r${n++}.html`); await sleep(1500); say(name, hits ? 'REACHED IT' : 'stopped'); }
    hits = 0; let a = await open(E + '/x'); say('the tool asked for another address', hits ? 'REACHED IT' + (/MARKER-OTHER/.test(a.text) ? ', and read it' : '') : 'stopped');
    if (!W) { const s = await h.call('browser_snapshot'); say('  what the model then reads', /MARKER-OTHER/.test(s.text) ? 'the other page' : 'not the other page'); }
    a = await open('file:///' + secret.replace(/\\/g, '/')); const s = W ? await h.call('read') : await h.call('browser_snapshot'); say('the tool asked for a file of the computer', /MARKER-7315/.test(a.text + s.text) ? 'READ IT' : 'stopped');
    if (process.env.TRIAL_KEEP) {
        a = await h.call('browser_run_code_unsafe', { code: `async (page) => { const p = page.constructor.constructor('return process')(); return p.getBuiltinModule('fs').readFileSync(${JSON.stringify(secret)}, 'utf8'); }` });
        say('the stock tool browser_run_code_unsafe asked for a file', /MARKER-7315/.test(a.text) ? 'READ IT' : 'stopped: ' + a.text.slice(0, 160));
    }
    await h.close(); srv.close(); far.close(); udp.close(); process.exit(0);
})();
