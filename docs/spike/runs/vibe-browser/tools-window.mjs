// VIBE_BROWSER_PLAN, the trial: our own window's verbs as a tool server (stdio), so the agent meets them as it meets Playwright's.
// In the product there would be no server: a plugin asks the client by the runtime's channel, as the tool `run` does.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const on = { type: 'string', description: 'The mark of the element, like e4' };
const obj = (properties, required = []) => ({ type: 'object', additionalProperties: false, properties, required });
export const TOOLS = [
    { name: 'open', description: 'Open the project\'s page in a hidden browser window, as a first visit, and read what a person sees: texts, buttons, links and fields, each with its mark. Every other tool here acts on that page and says what changed after. Only the pages of this project open.', inputSchema: obj({ page: { type: 'string', description: 'A page of the project; index.html if left out' }, width: { type: 'number', description: '390 for a phone, used with a finger; a computer if left out' }, fresh: { type: 'boolean', description: 'false: a reload, what the page kept in the browser stays' } }) },
    { name: 'click', description: 'Click an element with the mouse (on a phone, tap it), like a person. It says so when something else covers it.', inputSchema: obj({ on }, ['on']) },
    { name: 'type', description: 'Write in a field (what it held is replaced), choose in a list by the words of the choice, or set a slider, a date or a colour (#ff8800).', inputSchema: obj({ on, text: { type: 'string' } }, ['on', 'text']) },
    { name: 'drag', description: 'Hold the mouse (on a phone, the finger) down along a way and let go: to draw, to move a thing onto another. Or press at one point of a drawing (a path of one point).', inputSchema: obj({ on: { type: 'string', description: 'The mark of the thing that is moved or drawn on; left out, the points are those of the window, as in the picture of look' }, to: { type: 'string', description: 'The mark of the place where it is let go' }, path: { type: 'array', description: 'Points [x, y] in pixels from the top left corner of on', items: { type: 'array', items: { type: 'number' } } } }) },
    { name: 'press', description: 'Press a key of the keyboard: a letter, Enter, Tab, Escape, Space, ArrowLeft…', inputSchema: obj({ key: { type: 'string' }, hold: { type: 'number', description: 'Seconds to keep it down (a game); at most 5' } }, ['key']) },
    { name: 'scroll', description: 'Turn the mouse wheel.', inputSchema: obj({ by: { type: 'number', description: 'Pixels, down; negative for up' } }, ['by']) },
    { name: 'wait', description: 'Wait, then read what changed.', inputSchema: obj({ seconds: { type: 'number', description: 'At most 30' } }, ['seconds']) },
    { name: 'read', description: 'Read the whole page again, as open does, without opening it anew.', inputSchema: obj({}) },
    { name: 'look', description: 'A picture of the page as it is now. For what words cannot say: a drawing, a game, a layout.', inputSchema: obj({}) },
];
let win = null, n = 0;
const waits = new Map();
function start() {
    if (win) return win.up;
    const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE;
    const child = spawn(process.env.TRIAL_ELECTRON, [path.join(HERE, 'window.cjs')], { env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'], windowsHide: true });
    const note = (d) => fs.appendFileSync(path.join(process.env.TRIAL_OUT, 'window.log'), d);
    child.stdout.on('data', note); child.stderr.on('data', note);
    const up = new Promise((ok) => child.on('message', (m) => { if (m.ready) return ok(); const w = waits.get(m.id); waits.delete(m.id); if (w) w(m); }));
    child.on('exit', () => { for (const w of waits.values()) w({ ok: false, text: 'the window ended' }); waits.clear(); win = null; });
    win = { child, up };
    return up;
}
async function call(name, args) {
    const t0 = Date.now(); const cold = !win;
    await start();
    const a = await new Promise((ok) => { const id = ++n; waits.set(id, ok); win.child.send({ id, do: name, args }); });
    fs.appendFileSync(path.join(process.env.TRIAL_OUT, 'calls.jsonl'), JSON.stringify({ at: Date.now(), name, args, ok: a.ok, ms: Date.now() - t0, cold, chars: (a.text || '').length, picture: !!a.png, text: a.text }) + '\n');
    if (a.png) fs.writeFileSync(path.join(process.env.TRIAL_OUT, `look-${n}.png`), Buffer.from(a.png, 'base64'));
    return { content: [{ type: 'text', text: a.text || '' }, ...(a.png ? [{ type: 'image', mimeType: 'image/png', data: a.png }] : [])], ...(a.ok ? {} : { isError: true }) };
}
const say = (m) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...m }) + '\n');
const lines = readline.createInterface({ input: process.stdin });
lines.on('line', async (l) => {
    let m; try { m = JSON.parse(l); } catch { return; }
    if (m.id == null) return;
    if (m.method === 'initialize') return say({ id: m.id, result: { protocolVersion: m.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'page', version: '0' } } });
    if (m.method === 'tools/list') return say({ id: m.id, result: { tools: TOOLS } });
    if (m.method === 'ping') return say({ id: m.id, result: {} });
    if (m.method === 'tools/call') {
        const known = TOOLS.some((t) => t.name === m.params.name) || (process.env.TRIAL_PROBE && ['probe', 'size'].includes(m.params.name));
        return say({ id: m.id, result: known ? await call(m.params.name, m.params.arguments || {}) : { content: [{ type: 'text', text: 'no such tool' }], isError: true } });
    }
    say({ id: m.id, error: { code: -32601, message: 'not here' } });
});
lines.on('close', () => { if (win) win.child.disconnect(); setTimeout(() => process.exit(0), 300); });
