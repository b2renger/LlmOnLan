'use strict';
// Loaded before the client (run.cjs, electron -r): its windows open off the screen and without the focus, so the pictures can be
// taken while somebody works on this computer. They are shown, not hidden: Chromium does not draw a hidden one.
// The real window, changed, never a class of ours: Electron's getAllWindows() leaves out a window of a class that extends its own.
// What the client places by the screen's edges (the Docs' window) is placed on a screen that is not there either.
const Module = require('module'); const load = Module._load; let quiet = null;
function wrap(electron) {
    if (process.env.LOL_HARNESS_NO_GPU === '1') { electron.app.disableHardwareAcceleration(); electron.app.commandLine.appendSwitch('disable-gpu'); }      // the card is somebody else's: as the harness does
    const Real = electron.BrowserWindow;
    function Quiet(o = {}) { const w = new Real({ ...o, show: false }); w.show = () => w.showInactive(); w.focus = () => {}; w.setPosition(o.x < -3000 ? o.x : -6000, o.x < -3000 ? o.y : 80); if (o.show !== false) w.showInactive(); return w; }
    Quiet.prototype = Real.prototype; Object.setPrototypeOf(Quiet, Real);
    const away = { x: -6000, y: 60, width: 1600, height: 1000 }; const screen = { getDisplayMatching: (b) => (b.x < -3000 ? { workArea: away, bounds: away } : electron.screen.getDisplayMatching(b)) };
    return new Proxy(electron, { get: (t, k) => (k === 'BrowserWindow' ? Quiet : k === 'screen' ? new Proxy(t.screen, { get: (s, n) => screen[n] || (typeof s[n] === 'function' ? s[n].bind(s) : s[n]) }) : t[k]) });
}
Module._load = function (name, ...rest) { const got = load.call(this, name, ...rest); return name === 'electron' && got.BrowserWindow ? (quiet ||= wrap(got)) : got; };
