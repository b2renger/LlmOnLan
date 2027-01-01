// The webxr-quest tasks' static check (LOLVIBE_SKILLS_PLAN step 4): what a script can read in a page written for a headset with
// three.js r187. Whether it opens a session is pictures/xr-check.js (a stand-in for the headset); what a person sees is theirs.
const fs = require('fs'); const path = require('path');
const { threeFails } = require('./three.js');

/** Fails for a page that should open in a headset. `kind`: 'immersive-ar' (with depth) or 'immersive-vr' (with hands). */
function xrFails(dir, kind) {
    const read = (f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return ''; } };
    const all = read('index.html') + fs.readdirSync(dir).filter((f) => /\.(js|mjs)$/i.test(f)).map(read).join('\n');
    const fails = threeFails(dir);
    if (!/\.xr\.enabled\s*=\s*true/.test(all)) fails.push('renderer.xr.enabled is not set');
    if (!/\.xr\.setSession\(/.test(all)) fails.push('no session given to three.js (xr.setSession)');
    if (!/requestSession\(/.test(all) || !all.includes(kind)) fails.push(`no ${kind} session asked for`);
    if (!/setAnimationLoop\(/.test(all)) fails.push('no setAnimationLoop: a headset would draw nothing');
    if (!/local-floor/.test(all)) fails.push('local-floor not asked for: three.js needs it');
    if (!/isSecureContext/.test(all)) fails.push('nothing said when the address is not trusted');
    if (kind === 'immersive-ar') {
        if (!/["']depth-sensing["']/.test(all)) fails.push('no depth-sensing: nothing hides behind real things');
        if (!/usagePreference/.test(all) || !/gpu-optimized/.test(all) || !/dataFormatPreference/.test(all)) fails.push('depth not asked for as three.js draws it (gpu-optimized, and both preferences)');
    } else {
        if (!/["']hand-tracking["']/.test(all)) fails.push('hand-tracking not asked for');
        if (!/getHand\(|getController\(|inputSources/.test(all)) fails.push('no hand and no controller');
        if (!/selectstart|pinch/i.test(all)) fails.push('nothing happens at a pinch');
    }
    return fails;
}
module.exports = { xrFails };
