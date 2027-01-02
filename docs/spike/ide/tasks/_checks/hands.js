// The static half of the checks of a scene used with the hands (LOLVIBE_SKILLS_PLAN ▸ hands, 2027-01-01), written before the runs:
// what a script can read in the page. What the hands really do in it is pictures/xr-hands.js (two hands that move on a stand-in).
const fs = require('fs'); const path = require('path');
const { xrFails } = require('./xr.js');

/** Fails for a page whose scene is used with the hands. `kind`: 'immersive-ar' (on a real table) or 'immersive-vr'. */
function handsFails(dir, kind) {
    const read = (f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return ''; } };
    const all = read('index.html') + fs.readdirSync(dir).filter((f) => /\.(js|mjs)$/i.test(f)).map(read).join('\n');
    const fails = xrFails(dir, kind);
    if (kind === 'immersive-ar' && !/["']hand-tracking["']/.test(all)) fails.push('hand-tracking not asked for');
    // By name: three.js reads every joint by itself once getHand() is called, which proves nothing of the page.
    if (!/["'`](index-finger-tip|thumb-tip|wrist|middle-finger-[\w-]+)["'`]/.test(all)) fails.push('no joint of the hand is read by its name');
    if (!/getController\(|inputSources/.test(all) || !/["']select(start)?["']|gamepad/.test(all)) fails.push('no fallback for controllers');
    if (!/["'](pointerdown|mousedown|click)["']|onpointerdown|onclick\s*=|onmousedown/.test(all.replace(/button\.onclick|addEventListener\(["']click["'],\s*(async\s*)?\(\)\s*=>\s*\{?\s*(enter|start)/gi, ''))) fails.push('nothing for the mouse: on a screen, one can only look');
    return fails;
}
module.exports = { handsFails };
