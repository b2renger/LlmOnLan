// The one extension the bench's Pi runs load (pi-run.js): Pi has no permission system of its own. It keeps every file
// tool inside the task's folder and, when the command line is on, lets it run `node …` and nothing else, with Node's own
// permission mode holding that program to the folder too (no file outside it, no other program started).
// A refused call goes to PI_FENCE_LOG, one JSON line each, so the bench can count them.
import { appendFileSync, existsSync, realpathSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve } from "node:path";

const ROOT = realpathSync(process.cwd());
// The real place of a path that may not exist yet: its nearest existing parent's, then the rest.
const real = (p) => { let a = resolve(ROOT, p); const rest = []; while (!existsSync(a) && dirname(a) !== a) { rest.unshift(a.slice(dirname(a).length)); a = dirname(a); } return resolve(realpathSync(a) + rest.join("")); };
export const inside = (p) => { const r = relative(ROOT, real(p)); return r === "" || (!isAbsolute(r) && r.split(/[\\/]/)[0] !== ".."); };

// `node …`, perhaps after `cd <a folder inside> &&`. What is in quotes is an argument; outside them, nothing that
// starts a second command. The permission switches are ours alone.
export function nodeOnly(command) {
    let c = String(command || "").trim();
    const cd = /^cd\s+("[^"]*"|'[^']*'|[^\s;&|]+)\s*&&\s*/.exec(c);
    if (cd) { if (/[$~*?`]/.test(cd[1]) || !inside(cd[1].replace(/^["']|["']$/g, "").replace(/^\/([a-z])\//i, "$1:/"))) return null; c = c.slice(cd[0].length); }
    if (!/^node(\s|$)/.test(c)) return null;
    if (/--(allow-|permission|no-permission|experimental-permission|env-file)|NODE_OPTIONS/.test(c)) return null;
    const bare = c.replace(/'[^']*'/g, "").replace(/"(?:[^"\\]|\\.)*"/g, (q) => (/[`]|\$\(/.test(q) ? "`" : "")).replace(/\s2>&1\b/g, "");
    return /[;&|<>`\n]|\$\(/.test(bare) ? null : (cd ? cd[0] : "") + c;
}

export default function (pi) {
    const refuse = (event, reason) => {
        if (process.env.PI_FENCE_LOG) appendFileSync(process.env.PI_FENCE_LOG, JSON.stringify({ tool: event.toolName, input: JSON.stringify(event.input).slice(0, 300), reason }) + "\n");
        return { block: true, reason };
    };
    pi.on("tool_call", async (event) => {
        if (event.toolName === "bash") {
            const command = process.env.PI_FENCE_NODE === "1" ? nodeOnly(event.input.command) : null;
            if (!command) return refuse(event, "Only `node …` runs here, one command at a time, inside the project's folder (tests: `node --test --test-isolation=none`).");
            const q = `\\"${ROOT.replace(/\\/g, "\\\\\\\\")}\\"`;
            event.input.command = `export NODE_OPTIONS="--permission --allow-fs-read=${q} --allow-fs-write=${q}"; ${command}`;
            return undefined;
        }
        if (!["read", "write", "edit", "grep", "find", "ls"].includes(event.toolName)) return refuse(event, "This tool is not available here.");
        const p = event.input.path;
        if (p !== undefined && !inside(String(p).replace(/^@/, "").replace(/^~(?=[\\/]|$)/, process.env.USERPROFILE || process.env.HOME || "~"))) return refuse(event, "That path is outside the project's folder: stay inside it.");
        return undefined;
    });
}
