'use strict';
// Loaded before the client by run.cjs, unless it is given --front (electron -r): its windows open beside the screen and never take the keyboard,
// for pictures taken while a person works at this computer. The client itself is unchanged.
const Module = require('module');
const load = Module._load;
let electron = null;
Module._load = function (request, ...rest) {
    const real = load.call(this, request, ...rest);
    if (request !== 'electron' || !real || !real.BrowserWindow) return real;
    if (!electron) {
        // Named as Electron's: getAllWindows() goes by the name.
        const Behind = class BrowserWindow extends real.BrowserWindow {
            constructor(o = {}) { super({ ...o, show: false, focusable: false, x: -6000, y: 40 }); if (o.show !== false) this.showInactive(); }
            show() { this.showInactive(); }
            focus() { /* never */ }
        };
        electron = new Proxy({}, { get: (_t, k) => (k === 'BrowserWindow' ? Behind : real[k]), has: (_t, k) => k in real });
    }
    return electron;
};
