'use strict';
// Loaded before the client (run.cjs, electron -r): its windows open off the screen and without the focus, so the pictures can be
// taken while somebody works on this computer. They are shown, not hidden: Chromium does not draw a hidden one.
const Module = require('module'); const load = Module._load; let quiet = null;
Module._load = function (name, ...rest) {
    const got = load.call(this, name, ...rest); if (name !== 'electron' || !got.BrowserWindow) return got;
    if (!quiet) { class Quiet extends got.BrowserWindow { constructor(o = {}) { super({ ...o, show: false }); this.setPosition(-6000, 80); if (o.show !== false) this.showInactive(); } show() { this.showInactive(); } focus() {} } quiet = new Proxy(got, { get: (t, k) => (k === 'BrowserWindow' ? Quiet : t[k]) }); }
    return quiet;
};
