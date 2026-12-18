// Removes a folder the rehearsal made, never through a link (review 2026-12-16 L3). Each client's userData/sidecar is a
// junction to the released Open WebUI sidecar OUTSIDE the folder; Node reports a junction as a symbolic link, so a link
// is removed as a link (the junction itself, rmdir when unlink refuses) and its target is never entered.
// The check: shell/test/unit.js, "the rehearsal's cleanup removes a junction, never what it points to".
'use strict';
const fs = require('fs');
const path = require('path');

function removeTree(p) {
    const st = fs.lstatSync(p);
    if (st.isSymbolicLink()) { try { fs.unlinkSync(p); } catch { fs.rmdirSync(p); } return; }
    if (st.isDirectory()) { for (const n of fs.readdirSync(p)) removeTree(path.join(p, n)); fs.rmdirSync(p); return; }
    try { fs.unlinkSync(p); } catch (e) { if (e.code !== 'EPERM') throw e; fs.chmodSync(p, 0o666); fs.unlinkSync(p); }   // a read-only file
}

module.exports = { removeTree };
