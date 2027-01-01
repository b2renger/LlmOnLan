// The skill webxr-quest: what the HANDS really do in a page that a model wrote (LOLVIBE_SKILLS_PLAN ▸ hands, 2027-01-01). Each folder's
// index.html in the client's Electron, in a hidden window, with two hands that move (xr-standin.js). No page is changed for it: three.js tells its
// developer tools which scene it draws, and the places of its things are read there before and after each gesture.
//   pick     the fingers close on a thing (near) or at 35 cm from it, aiming at it (far); the hand goes 16 cm away: the thing follows, and not
//            everything with it; the fingers open, the hand leaves: the thing stays;
//   two      both hands close, go apart (scale: something is 1.15 times as big), then turn round one another (turn: 12 degrees);
//   poke     a finger goes through each thing and comes back: something has changed (a colour, a light, a text, a thing shown), and stays so
//            (lasting) or only while it is touched (during). What changes by itself is left out;
//   near     an open palm comes 7 cm above each thing, the fingers open: something moves, opens or grows (move), or changes colour (colour);
//   controllers  the same page with two controllers and no hand: the trigger takes a thing;
//   flat     no headset: the mouse drags a thing (drag), or a click changes something that stays (click).
//   env -u ELECTRON_RUN_AS_NODE [IDE_NO_GPU=1] [XR_PICTURES=<dir>] shell/node_modules/electron/dist/electron.exe docs/spike/ide/pictures/xr-hands.js <dir> [...]
// One JSON line a folder. What it cannot prove is written at the head of xr-standin.js.
process.on('uncaughtException', (e) => { console.log('STOPPED', (e && e.stack) || e); process.exit(1); });
const ASKED = /xr-hands\.js$/.test(process.argv[1] || '');   // started by its name, not required by another script (Electron sets no require.main)
const { app, BrowserWindow } = require('electron');
const fs = require('fs'); const path = require('path');
const { serve, open, press, colours, wait, WORDS } = require('./xr-check.js');

/** In the page. Everything here reads; only the hands act. */
function probe() {
    const X = window.__xr; const P = window.__probe = {}; const MOST = 16;
    const apply = (m, c) => [0, 1, 2].map((r) => m[r] * c[0] + m[4 + r] * c[1] + m[8 + r] * c[2] + m[12 + r]);
    const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) for (let k = 0; k < 4; k += 1) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); const less = (a, b) => a.map((v, i) => v - b[i]);
    /** Where a thing is now: its middle, its size, which way it faces. */
    const where = (t) => { const g = t.o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const m = t.i === undefined ? t.o.matrixWorld.elements : mul(t.o.matrixWorld.elements, t.o.instanceMatrix.array.slice(t.i * 16, t.i * 16 + 16)); const s = Math.max(...[0, 4, 8].map((c) => Math.hypot(m[c], m[c + 1], m[c + 2]))); const b = g.boundingSphere; return { c: apply(m, [b.center.x, b.center.y, b.center.z]), s, r: b.radius * s, yaw: Math.atan2(-m[2], m[0]) }; };
    const all = () => { const out = []; const walk = (o) => { if (!o.visible) return; if (o.isMesh && o.geometry && o.geometry.attributes.position) { if (o.isInstancedMesh) for (let i = 0; i < Math.min(o.count, 40); i += 1) out.push({ o, i }); else out.push({ o }); } o.children.forEach(walk); }; if (X.drawn) X.drawn.scene.children.forEach(walk); return out; };
    const key = (t) => t.o.uuid + (t.i === undefined ? '' : `#${t.i}`);
    const hand = new Set();   // what follows an open hand is the hand itself, or a mark on it
    const head = () => (X.session ? [X.head.x, X.head.y, X.head.z] : X.drawn.camera.matrixWorld.elements.slice(12, 15));
    /** The things a hand could be for, those of a hand's size first. */
    P.things = () => all().filter((t) => !hand.has(key(t))).map((t) => ({ t, w: where(t) })).filter(({ w }) => w.c.every(Number.isFinite) && w.r > .004 && w.r < .6 && dist(w.c, head()) < 3.2).sort((a, b) => Math.abs(Math.log(a.w.r / .06)) - Math.abs(Math.log(b.w.r / .06))).map(({ t }) => t);
    const some = (n = MOST) => { const list = P.things(); const seen = []; return list.filter((t) => { const w = where(t); if (seen.some((c) => dist(c, w.c) < .004)) return false; seen.push(w.c); return true; }).slice(0, n); };
    const away = () => X.to({ 0: { x: -.55, y: .95, z: 0, yaw: 0 }, 1: { x: .55, y: .95, z: 0, yaw: 0 } }, 4);
    P.ready = async () => {
        await away(); await X.pass(4); const list = all(); const a = list.map((t) => where(t).c);
        await X.to({ 0: { x: -.45, y: 1.05 }, 1: { x: .45, y: 1.05 } }, 4); await X.pass(2);
        list.forEach((t, i) => { const d = less(where(t).c, a[i]); if (Math.abs(Math.abs(d[0]) - .1) < .03 && Math.abs(d[1] - .1) < .03) hand.add(key(t)); });
        await away();
        if (P.things().length < 3) { for (const i of [1, 0]) { await X.to({ [i]: { x: i ? .1 : -.1, y: 1.1, z: -.3 } }, 3); await X.pinch(i, true); await X.pinch(i, false); await X.pass(20); } await away(); P.placed = true; }      // "pinch to put it on the table"
        return { things: P.things().length, hands: hand.size, placed: !!P.placed };
    };
    /** Close on a thing, go 16 cm away, open, leave. */
    const MOVE = [.12, .1, .03];
    P.pick = async (ways) => {
        const out = {};
        for (const way of ways) for (const t of some()) {
            const list = P.things(); const w = where(t); const start = { x: w.c[0], y: w.c[1], z: w.c[2] + (way === 'far' ? .35 + w.r : 0), yaw: 0 };
            await away(); await X.to({ 1: { ...start, y: start.y + .12 } }, 1); await X.to({ 1: start }, 4); await X.pass(2);
            const from = where(t); const was = list.map((o) => where(o).c);
            await X.pinch(1, true); await X.to({ 1: { x: start.x + MOVE[0], y: start.y + MOVE[1], z: start.z + MOVE[2] } }, 10); await X.pass(3);
            const at = where(t).c; const want = from.c.map((v, i) => v + MOVE[i]); const follows = dist(at, want) < .07 && dist(at, from.c) > .08;
            const moved = list.filter((o, i) => dist(where(o).c, was[i]) > .08).length;
            await X.pinch(1, false); const left = where(t).c; await X.to({ 1: { x: start.x + .5, z: start.z + .3 } }, 6); await X.pass(8); const end = where(t).c;
            if (follows && moved < list.length * .8) { out[way] = { r: +w.r.toFixed(3), moved, of: list.length, stays: Math.hypot(end[0] - left[0], end[2] - left[2]) < .05 }; out.thing = t; if (out[way].stays) break; }
        }
        P.taken = out.thing; delete out.thing; return out;
    };
    P.two = async () => {
        const list = some(40); if (!list.length) return { none: true }; const big = [...list].sort((a, b) => where(b).r - where(a).r)[0]; const mid = [0, 1, 2].map((i) => list.reduce((n, t) => n + where(t).c[i], 0) / list.length); const out = {};
        const behind = (w, r = w.r, from = .35 + w.r) => ({ ...w, r, c: [w.c[0], w.c[1], w.c[2] + from] });   // as far as `pick` aims from
        const places = [...(P.taken ? [['thing', () => where(P.taken)], ['thing, aimed at', () => behind(where(P.taken))], ['its middle, aimed at', () => behind(where(P.taken), .015)], ['its middle, aimed at from 18 cm', () => behind(where(P.taken), .015, .18)], ['its middle', () => ({ ...where(P.taken), r: .015 })]] : []), ['air', () => ({ c: [mid[0], mid[1] + .05, mid[2] + .1], r: .3 })], ['biggest', () => where(big)]];
        for (const [name, at] of places) {
            await away(); const w = at(); const d = Math.min(.12, Math.max(.01, w.r * .7)); await X.to({ 0: { x: w.c[0] - d, y: w.c[1], z: w.c[2] }, 1: { x: w.c[0] + d, y: w.c[1], z: w.c[2] } }, 5); await X.pass(2);
            const s0 = list.map((t) => where(t)); await X.pinch(0, true); await X.pinch(1, true); const D = d + .1;
            await X.to({ 0: { x: w.c[0] - D }, 1: { x: w.c[0] + D } }, 10); await X.pass(3); const s1 = list.map((t) => where(t)); const grown = s1.filter((v, i) => v.s / s0[i].s > 1.15).length;
            const k = Math.PI * 40 / 180; await X.to({ 0: { x: w.c[0] - D * Math.cos(k), z: w.c[2] + D * Math.sin(k), yaw: k }, 1: { x: w.c[0] + D * Math.cos(k), z: w.c[2] - D * Math.sin(k), yaw: k } }, 12); await X.pass(3);
            const s2 = list.map((t) => where(t)); const turned = s2.filter((v, i) => Math.abs(Math.atan2(Math.sin(v.yaw - s1[i].yaw), Math.cos(v.yaw - s1[i].yaw))) > .2).length;
            await X.to({ 0: { x: w.c[0] - d, z: w.c[2], yaw: 0 }, 1: { x: w.c[0] + d, z: w.c[2], yaw: 0 } }, 6); await X.pinch(0, false); await X.pinch(1, false); await X.pass(4);
            if (grown && !out.scale) out.scale = { name, grown, of: list.length }; if (turned && !out.turn) out.turn = { name, turned, of: list.length };
            if (out.scale && out.turn) break;
        }
        return out;
    };
    /** Everything a person could see change, but the places: colours, lights, texts, what is shown. `places`: and the places, sizes, turns. */
    const look = (places) => {
        const m = new Map(); const s = X.drawn.scene; const n = (v) => (typeof v === 'number' ? v.toFixed(2) : v); const c = (v) => (v && v.isColor ? [v.r, v.g, v.b].map((x) => x.toFixed(2)).join() : v && v.isTexture ? `${v.uuid}/${v.version}` : String(v)); m.set('ground', c(s.background)); if (s.fog) m.set('fog', c(s.fog.color)); m.set('words', document.body.innerText);
        const walk = (o, seen) => { const shown = seen && o.visible; if (hand.has(o.uuid)) return; m.set(`${o.uuid} shown`, String(shown)); if (o.isLight) m.set(`${o.uuid} light`, `${n(o.intensity)} ${c(o.color)} ${shown && places !== 'move' ? o.position.toArray().map(n).join() : ''}`);
            if (shown && o.material) for (const k of [o.material].flat()) { m.set(`${o.uuid} ${k.uuid}`, [c(k.color), c(k.emissive), n(k.emissiveIntensity), n(k.opacity), c(k.map)].join(' ')); if (k.uniforms) for (const [u, v] of Object.entries(k.uniforms)) if (v && (typeof v.value === 'number' || (v.value && v.value.isColor))) m.set(`${o.uuid} ${u}`, typeof v.value === 'number' ? n(v.value) : c(v.value)); }
            if (places && shown && o.isMesh) for (const t of o.isInstancedMesh ? [...Array(Math.min(o.count, 40)).keys()].map((i) => ({ o, i })) : [{ o }]) { const e = t.i === undefined ? o.matrixWorld.elements : mul(o.matrixWorld.elements, o.instanceMatrix.array.slice(t.i * 16, t.i * 16 + 16)); m.set(`${o.uuid}${t.i ?? ''} place`, Array.from(e).map((v) => v.toFixed(3)).join()); } o.children.forEach((k) => walk(k, shown)); };
        s.children.forEach((o) => walk(o, true)); return m;
    };
    const differ = (a, b, not) => [...new Set([...a.keys(), ...b.keys()])].filter((k) => a.get(k) !== b.get(k) && !not.has(k));
    /** What changes with nobody there. */
    const alone = async (places) => { const not = new Set(); let a = look(places); for (let i = 0; i < 3; i += 1) { await X.pass(14); const b = look(places); differ(a, b, not).forEach((k) => not.add(k)); a = b; } return not; };
    P.poke = async () => {
        await away(); await X.pass(20); const not = await alone(); const out = {};
        const tipAt = (c) => ({ x: c[0], y: c[1] - .013, z: c[2] + .02, yaw: 0 });
        for (const t of some(24)) {
            const c = where(t).c; const from = [c[0], c[1] + .084, c[2] + .112]; const a = look(); await X.to({ 1: tipAt(from) }, 2);
            await X.to({ 1: tipAt([c[0], c[1] - .003, c[2] - .004]) }, 8); await X.pass(2); const b = look(); await X.to({ 1: tipAt(from) }, 4); await X.to({ 1: { x: .55, y: .95, z: 0 } }, 3); await X.pass(12); const d = look();
            const during = differ(a, b, not).filter((k) => / shown$|^words$/.test(k) || (a.get(k) || '').split(' ').pop() !== (b.get(k) || '').split(' ').pop()); const lasting = differ(a, d, not);
            if (during.length && !out.during) out.during = during.length; if (lasting.length) { out.lasting = { things: lasting.length, r: +where(t).r.toFixed(3) }; break; }
        }
        return out;
    };
    P.near = async () => {
        await away(); await X.pass(20); const not = await alone('move'); const out = {};
        for (const t of some(24)) {
            const w = where(t); const a = look('move'); await X.to({ 1: { x: w.c[0] - .02, y: w.c[1] + w.r + .04, z: w.c[2] - .09, yaw: 0 } }, 6); await X.pass(14); const d = differ(a, look('move'), not); await away(); await X.pass(14);
            if (d.some((k) => / ?place$/.test(k)) && !out.move) out.move = { things: d.length, r: +w.r.toFixed(3) }; else if (d.length && !out.colour) out.colour = d.length; if (out.move) break;
        }
        return out;
    };
    P.cost = () => { const r = X.drawn.renderer.info.render; return { calls: r.calls, triangles: r.triangles, lights: (() => { let n = 0; X.drawn.scene.traverse((o) => { if (o.isLight && o.visible) n += 1; }); return n; })() }; };
    // ---- a screen: where the things are, for the real mouse of the hidden window
    P.onScreen = () => { const cam = X.drawn.camera; const m = mul(Array.from(cam.projectionMatrix.elements), Array.from(cam.matrixWorldInverse.elements)); const b = X.drawn.renderer.domElement.getBoundingClientRect(); P.list = some(12); return P.list.map((t) => { const c = where(t).c; const q = [0, 1, 3].map((r) => m[r] * c[0] + m[4 + r] * c[1] + m[8 + r] * c[2] + m[12 + r]); return { x: Math.round(b.left + (q[0] / q[2] + 1) / 2 * b.width), y: Math.round(b.top + (1 - q[1] / q[2]) / 2 * b.height), c, in: q[2] > 0 && Math.abs(q[0] / q[2]) < .9 && Math.abs(q[1] / q[2]) < .85 }; }); };
    P.whereNow = (i) => where(P.list[i]).c; P.seen = () => [...look()]; P.hasDrawn = () => !!X.drawn;
}

/** The mouse of the hidden window (events given to the page, never the person's). */
async function mouse(p, x, y, dx, dy) {
    const s = (type, X, Y, more = {}) => p.win.webContents.sendInputEvent({ type, x: Math.round(X), y: Math.round(Y), button: 'left', ...more });
    s('mouseMove', x, y); await wait(120); s('mouseDown', x, y, { clickCount: 1 }); await wait(80);
    for (let i = 1; i <= 8 && (dx || dy); i += 1) { s('mouseMove', x + dx * i / 8, y + dy * i / 8, { modifiers: ['leftButtonDown'] }); await wait(50); }
    const held = p.held ? await p.held() : null; s('mouseUp', x + dx, y + dy, { clickCount: 1 }); await wait(120); return held;
}
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
async function flat(p) {
    const out = { drag: false, click: false }; if (!(await p.run('__probe.hasDrawn()'))) return { none: true };
    const places = await p.run('__probe.onScreen()'); out.things = places.filter((q) => q.in).length;
    const still = await p.run('(async () => { const a = __probe.seen(); await new Promise((r) => setTimeout(r, 900)); const b = new Map(__probe.seen()); const c = a.filter(([k, v]) => b.get(k) !== v).map(([k]) => k); return c; })()');
    for (let i = 0; i < places.length && !(out.drag && out.click); i += 1) {
        const q = (await p.run('__probe.onScreen()'))[i]; if (!q || !q.in) continue;
        if (!out.drag) {
            const a = await p.run(`__probe.whereNow(${i})`); await wait(700); const b = await p.run(`__probe.whereNow(${i})`); const drift = far(a, b); const q2 = (await p.run('__probe.onScreen()'))[i];
            p.held = () => p.run(`__probe.whereNow(${i})`); const c = await mouse(p, q2.x, q2.y, 90, -20); p.held = null; if (far(c, b) > .02 + 2 * drift) out.drag = true;
        }
        if (!out.click) { const was = new Map(await p.run('__probe.seen()')); const q3 = (await p.run('__probe.onScreen()'))[i]; if (q3 && q3.in) { await mouse(p, q3.x, q3.y, 0, 0); p.win.webContents.sendInputEvent({ type: 'mouseMove', x: 3, y: 3 }); await wait(900); const now = await p.run('__probe.seen()'); if (now.some(([k, v]) => was.get(k) !== v && !still.includes(k))) out.click = true; } }
    }
    if (!out.click) for (let i = 0; i < await p.run("document.querySelectorAll('button').length"); i += 1) {   // the page's own buttons are for the mouse too
        const was = new Map(await p.run('__probe.seen()')); await p.run(`document.querySelectorAll('button')[${i}].click()`, true); await wait(1200); const now = await p.run('__probe.seen()');
        if (now.some(([k, v]) => k !== 'words' && was.get(k) !== v && !still.includes(k))) { out.click = 'button'; break; }
    }
    return out;
}

if (ASKED) app.on('window-all-closed', () => { /* quit is ours */ });
const INJECT = `(${probe.toString()})()`;
if (ASKED) app.whenReady().then(async () => {
    for (const dir of process.argv.slice(2).filter((a) => !a.startsWith('--') && !/xr-hands\.js$/.test(a) && a !== '.')) {
        if (!fs.existsSync(path.join(dir, 'index.html'))) { console.log(JSON.stringify({ dir: path.basename(dir), none: true })); continue; }
        const server = await serve(dir); const url = `http://127.0.0.1:${server.address().port}/index.html`; const row = { dir: path.basename(dir) }; const t0 = Date.now();
        const step = async (name, f) => { try { row[name] = await Promise.race([f(), wait(240000).then(() => ({ tooLong: true }))]); } catch (e) { row[name] = { stopped: String((e && e.message) || e).slice(0, 300) }; } };
        await step('flat', async () => { const p = await open(url, 'none', dir); await p.run(INJECT); const c = await p.shot('screen'); const r = { colours: c, ...await flat(p), errors: p.errors, outside: p.outside, says: (await p.run(WORDS)).slice(0, 160) }; p.win.destroy(); return r; });
        let p = null;
        await step('headset', async () => { p = await open(url, 'yes', dir); const got = await press(p, process.env.XR_MODE || ''); if (!got) return { pressed: null, errors: p.errors }; await p.run(INJECT); await wait(600); const r = { pressed: got.asked, features: await p.run('__xr.session.enabledFeatures'), ...await p.run('__probe.ready()') }; await p.shot('hands'); r.cost = await p.run('__probe.cost()'); await p.run('__xr.blind = true'); return r; });
        if (row.headset && row.headset.things) {
            await step('pick', () => p.run('__probe.pick(["near", "far"])')); await step('two', () => p.run('__probe.two()')); await step('poke', () => p.run('__probe.poke()')); await step('near', () => p.run('__probe.near()')); await p.run('__xr.blind = false; __xr.pass(2)'); await p.shot('after').catch(() => 0);
        }
        if (p) { row.errors = [...p.errors, ...await p.run('__xr.errors.slice(0, 3)').catch(() => [])]; p.win.destroy(); }
        await step('controllers', async () => { const q = await open(url, 'controllers', dir); if (!(await press(q, process.env.XR_MODE || ''))) { q.win.destroy(); return { pressed: null }; } await q.run(INJECT); await wait(600); await q.run('__xr.blind = true'); await q.run('__probe.ready()'); const r = { ...await q.run('__probe.pick(["far", "near"])'), errors: q.errors }; q.win.destroy(); return r; });
        for (const w of BrowserWindow.getAllWindows()) w.destroy();
        row.seconds = Math.round((Date.now() - t0) / 1000); server.close(); console.log(JSON.stringify(row));
    }
    app.quit();
});
module.exports = { probe, INJECT };
