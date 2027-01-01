// The ready scene of the skill webxr-quest (assets/skills/webxr-quest/hands.html), looked at through the two eyes of the stand-in, while two
// hands use it: each gesture is made by the stand-in's hands, its effect is READ in the scene (one JSON line a gesture), and a picture is taken.
// In mixed reality the room behind (a table, a wall, the two hands) is a drawing of the stand-in, and its depth is given to the page: what is in front of
// the scene there is in front of it in the picture because three.js hid the scene, not because it was painted over.
//   env -u ELECTRON_RUN_AS_NODE [IDE_NO_GPU=1] shell/node_modules/electron/dist/electron.exe docs/spike/ide/pictures/xr-look.js <a folder with index.html and vendor/three> <pictures> [ar|vr] [WORD,...]
process.on('uncaughtException', (e) => { console.log('STOPPED', (e && e.stack) || e); process.exit(1); });
const { app } = require('electron');
const fs = require('fs'); const path = require('path');
const { serve, open, press, wait } = require('./xr-check.js'); const { INJECT } = require('./xr-hands.js');
const args = process.argv.slice(process.argv.findIndex((a) => /xr-look\.js$/.test(a)) + 1); const [dir, out] = args; const modes = args[2] ? args[2].split(',') : ['ar', 'vr']; const only = args[3] ? args[3].split(',') : null;

/** In the page: the real room as the eyes see it, drawn behind the page's own picture. */
function behind() {
    const c = document.createElement('canvas'); const w = innerWidth; const h = innerHeight; c.width = w; c.height = h; c.style = 'position:fixed;inset:0;z-index:-1'; document.documentElement.style.background = 'none'; document.body.style.background = 'none'; document.body.append(c);
    const N = h; const g = c.getContext('2d'); const COLOUR = { table: [176, 150, 122], floor: [120, 116, 112], wall: [205, 206, 204], far: [190, 192, 192], hand: [222, 170, 138] };
    window.__room = () => ['left', 'right'].forEach((eye, k) => { const { far, what, light } = __xr.look(eye, N); const img = g.createImageData(N, N); for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) { const at = (N - 1 - j) * N + i; const o = (j * N + i) * 4; const col = COLOUR[what[at]]; const f = light[at] * (what[at] === 'hand' ? 1 : .8 + .2 / Math.max(1, far[at])); for (let r = 0; r < 3; r += 1) img.data[o + r] = col[r] * f; img.data[o + 3] = 255; } g.putImageData(img, k * N, 0); });
}
/** In the page: what a gesture changed, read from the scene itself. */
function reader() {
    const X = window.__xr; const at = (o) => { const m = o.matrixWorld.elements; return [m[12], m[13], m[14]].map((v) => +v.toFixed(3)); };
    window.__read = { scene: () => X.drawn.scene, meshes: () => { const l = []; X.drawn.scene.traverse((o) => o.isMesh && !o.isInstancedMesh && o.material.vertexColors && o.parent && l.push(o)); return l; }, at, size: (o) => +Math.hypot(...o.matrixWorld.elements.slice(0, 3)).toFixed(3), heading: (o) => +(Math.atan2(-o.matrixWorld.elements[2], o.matrixWorld.elements[0]) * 180 / Math.PI).toFixed(1) };
}
app.on('window-all-closed', () => { /* quit is ours */ });
app.whenReady().then(async () => {
    fs.mkdirSync(out, { recursive: true }); const server = await serve(path.resolve(dir));
    for (const mode of modes) {
        const p = await open(`http://127.0.0.1:${server.address().port}/index.html`, 'yes', dir); p.win.setContentSize(1600, 800); await wait(500);
        // A person sitting at the table: the head 55 cm over it, looking down at it; the two eyes 64 mm apart.
        await p.run('Object.assign(__xr.head, { x: 0.02, y: 1.25, z: -0.02, pitch: -0.62, apart: 0.064, angle: 62 }); __xr.real = "table"; __xr.noise = 0.008; __xr.fine = 256;');
        await p.run('[__xr.hands[0], __xr.hands[1]].forEach((h, i) => Object.assign(h, { x: i ? .33 : -.33, y: .86, z: -.3 }))');
        if (!(await press(p, mode === 'ar' ? 'immersive-ar' : 'immersive-vr'))) { console.log(JSON.stringify({ mode, none: true })); p.win.destroy(); continue; }
        await p.run(INJECT); await p.run(`(${reader.toString()})()`); await p.run("document.getElementById('bar').style.display = 'none'"); if (mode === 'ar') await p.run(`(${behind.toString()})()`);
        await p.run('__xr.pass(40)');
        const shot = async (name) => { await p.run(`(async () => { await __xr.pass(3); ${mode === 'ar' ? '__room();' : ''} await __xr.pass(1); })()`); await wait(200); fs.writeFileSync(path.join(out, `${mode}-${name}.png`), (await p.win.webContents.capturePage()).toPNG()); };
        const say = (o) => console.log(JSON.stringify({ mode, ...o }));
        for (const [name, code] of Object.entries(GESTURES)) { if (only && !only.includes(name)) continue; const t0 = Date.now(); const r = await p.run(`(${code.toString()})()`); await shot(name); say({ gesture: name, ...r, s: Math.round((Date.now() - t0) / 1000) }); }
        if (mode === 'ar' && (!only || only.includes('hold'))) {   // nobody moves, the headset's depth trembles by 8 mm: how many points of the picture change, and how many would without the page's offset
            await p.run('__xr.to({ 0: { x: -.6, y: .9, z: .2 }, 1: { x: .6, y: .9, z: .2 } }, 6)'); const shake = async () => { const a = []; for (let i = 0; i < 2; i += 1) { await p.run('__xr.pass(2)'); await wait(150); a.push((await p.win.webContents.capturePage()).toBitmap()); } let n = 0; for (let i = 0; i < a[0].length; i += 4) if (Math.abs(a[0][i] - a[1][i]) + Math.abs(a[0][i + 1] - a[1][i + 1]) + Math.abs(a[0][i + 2] - a[1][i + 2]) > 40) n += 1; return n; };
            const changing = await shake(); await p.run('__xr.drawn.scene.traverse((o) => { if (o.material) o.material.polygonOffset = false; })'); say({ gesture: 'hold', changing, without: await shake() });
        }
        say({ errors: [...p.errors, ...await p.run('__xr.errors.slice(0, 3)')], cost: await p.run('__probe.cost()'), asked: await p.run('__xr.asked') }); p.win.destroy();
    }
    server.close(); app.exit(0);
});

/** The gestures, in order; each leaves the scene as the next one finds it. */
const GESTURES = {
    start: async () => { const X = __xr; const wood = X.drawn.scene.children.find((o) => o.isGroup && o.children.length > 15); window.__model = wood; return { model: __read.at(wood), table: X.table.y }; },
    take: async () => { const X = __xr; const R = __read; const t = R.meshes().find((o) => o.userData.home && Math.abs(o.userData.home[0] + .15) < .001); window.__tree = t; const c = R.at(t); await X.to({ 1: { x: c[0], y: c[1] + .06, z: c[2], yaw: .3 } }, 10); await X.pinch(1, true); await X.to({ 1: { x: c[0] + .16, y: c[1] + .2, z: c[2] + .14 } }, 14); const held = R.at(t); return { from: c, held, inModel: t.parent === window.__model }; },
    put: async () => { const X = __xr; const R = __read; const h = X.hands[1]; await X.pinch(1, false); await X.to({ 1: { x: h.x + .18, y: h.y + .05, z: h.z + .1, yaw: 0 } }, 8); await X.pass(20); return { put: R.at(window.__tree), stands: R.size(window.__tree), inModel: window.__tree.parent === window.__model }; },
    both: async () => { const X = __xr; const R = __read; const m = window.__model; const c = R.at(m); const was = { size: R.size(m), heading: R.heading(m) }; await X.to({ 0: { x: c[0] - .2, y: c[1] + .12, z: c[2] + .12 }, 1: { x: c[0] + .2, y: c[1] + .12, z: c[2] + .12 } }, 10); await X.pinch(0, true); await X.pinch(1, true); await X.to({ 0: { x: c[0] - .25, z: c[2] + .2 }, 1: { x: c[0] + .25, z: c[2] + .04 } }, 14); return { was, now: { size: R.size(m), heading: R.heading(m) } }; },
    back: async () => { const X = __xr; const R = __read; const m = window.__model; const c = R.at(m); await X.to({ 0: { x: c[0] - .2, z: c[2] + .12 }, 1: { x: c[0] + .2, z: c[2] + .12 } }, 12); await X.pinch(0, false); await X.pinch(1, false); await X.pass(10); return { size: R.size(m), heading: R.heading(m), model: R.at(m) }; },
    touch: async () => { const X = __xr; const R = __read; const caps = []; X.drawn.scene.traverse((o) => { if (o.isMesh && o.userData.rest) caps.push(o); }); const cap = caps[0]; const c = R.at(cap); const sun = []; X.drawn.scene.traverse((o) => o.isDirectionalLight && sun.push(o)); const was = sun[0].color.getHexString(); const go = (up, n) => X.to({ 1: { x: c[0], y: c[1] + up - .013 + .004, z: c[2] + .02 + up * .6, yaw: 0 }, 0: { x: -.33, y: .86, z: -.25, yaw: 0 } }, n); await go(.1, 8); await go(0, 6); const down = +(cap.userData.rest.y - cap.position.y).toFixed(4); return { capDown: down, was }; },
    evening: async () => { const X = __xr; const c = X.hands[1]; const sun = []; X.drawn.scene.traverse((o) => o.isDirectionalLight && sun.push(o)); const again = async () => { await X.to({ 1: { y: c.y + .09, z: c.z + .05 } }, 5); await X.to({ 1: { y: c.y - .09, z: c.z - .05 } }, 5); }; await again(); await again(); await X.to({ 1: { x: c.x + .05, y: c.y + .1, z: c.z + .15 } }, 5); await X.pass(40); return { sun: sun[0].color.getHexString(), strength: +sun[0].intensity.toFixed(2) }; },
    palm: async () => { const X = __xr; const m = __read.at(window.__model); const warm = []; X.drawn.scene.traverse((o) => o.isPointLight && warm.push(o)); const was = +warm[0].intensity.toFixed(3); await X.to({ 0: { x: m[0] - .03, y: m[1] + .07, z: m[2] + .11, yaw: -.5 } }, 12); await X.pass(20); return { warmWas: was, warm: +warm[0].intensity.toFixed(3) }; },
};
