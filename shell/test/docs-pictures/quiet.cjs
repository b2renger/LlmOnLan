'use strict';
// Loaded before the client (run.cjs, electron -r): its windows open off the screen and without the focus, so the pictures can be
// taken while somebody works on this computer. They are shown, not hidden: Chromium does not draw a hidden one.
// The real window, changed, never a class of ours: Electron's getAllWindows() leaves out a window of a class that extends its own.
const Module = require('module'); const load = Module._load; let quiet = null;
function wrap(electron) {
    if (process.env.LOL_HARNESS_NO_GPU === '1') { electron.app.disableHardwareAcceleration(); electron.app.commandLine.appendSwitch('disable-gpu'); }      // the card is somebody else's: as the harness does
    const Real = electron.BrowserWindow;
    function Quiet(o = {}) { const w = new Real({ ...o, show: false }); w.show = () => w.showInactive(); w.focus = () => {}; w.setPosition(-6000, 80); if (o.show !== false) w.showInactive(); return w; }
    Quiet.prototype = Real.prototype; Object.setPrototypeOf(Quiet, Real);
    return new Proxy(electron, { get: (t, k) => (k === 'BrowserWindow' ? Quiet : t[k]) });
}
Module._load = function (name, ...rest) { const got = load.call(this, name, ...rest); return name === 'electron' && got.BrowserWindow ? (quiet ||= wrap(got)) : got; };
