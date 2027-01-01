// A small relay of the bench between the client and the Unreal Editor's own MCP server: it puts a tool's name right in `call_tool`, and nothing else.
//   node unreal_relay.mjs <its port> <the editor's port> [path, default /mcp]     this computer only; prints one line for each name it put right
//   node unreal_relay.mjs --count <run folder> …      what was refused in runs that are done, by kind, and how many names it puts right (or would have)
//   node unreal_relay.mjs --selftest
// Epic's `describe_tools` and `describe_toolsets` give a tool as Toolset.Tool. Its `call_tool` looks a name up with its toolset only when `toolset_name` is
// given too, and refuses a name that still has a dot in it once the toolset is taken off (UE 5.9, ModelContextProtocolToolSearch.cpp). So:
//   1. a tool_name with a dot and no toolset_name: cut at its last dot, the first part is the toolset;
//   2. a tool_name that begins with the toolset_name and still has a dot after it: the same.
// A bare name without a toolset, a toolset put among the arguments, call_tool called through itself, two halves that do not meet: left as they are, and counted.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

/** The arguments of a `call_tool` with the name in its two fields, or null when there is nothing to put right. */
export const right = (a) => {
    const t = a && a.tool_name; const s = (a && a.toolset_name) || '';
    if (typeof t !== 'string' || typeof s !== 'string') return null;
    const left = s && t.toLowerCase().startsWith(`${s.toLowerCase()}.`) ? t.slice(s.length + 1) : s ? '' : t;
    const at = t.lastIndexOf('.');
    return left.includes('.') && at > 0 && at < t.length - 1 ? { ...a, toolset_name: t.slice(0, at), tool_name: t.slice(at + 1) } : null;
};

const KINDS = [['name', /^(error: )?(Tool '|Toolset '|Unknown tool |call_tool cannot|Expected (non-empty|string parameter: toolset))/], ['picture', /^\w*(Capture|Viewport|EditorView)\w*(:| needs)|nullrhi|rendering is not available/],
    ['arguments', /^(error: )?(Function "|Parameter error|Expected )/], ['python', /^(\w+Error|Traceback)/]];
const kind = (said) => (KINDS.find(([, r]) => r.test(said)) || ['other'])[0];

export const count = (folder) => {
    const run = JSON.parse(fs.readFileSync(path.join(folder, 'run.json'), 'utf8')); const o = { calls: run.calls.length, refused: 0, name: 0, arguments: 0, python: 0, picture: 0, other: 0, 'put right': 0, 'put right, refused for its name all the same': 0 };
    for (const c of run.calls) {
        const k = c.bad ? kind(c.said) : ''; if (k) { o.refused++; o[k]++; }
        if (c.tool === 'call_tool' && right(c.args)) { o['put right']++; if (k === 'name') o['put right, refused for its name all the same']++; }
    }
    return o;
};

const [first, ...rest] = process.argv.slice(2);
if (first === '--count') {
    const all = {};
    for (const f of rest) { const o = count(f); console.log(path.basename(f), JSON.stringify(o)); for (const k in o) all[k] = (all[k] || 0) + o[k]; }
    console.log('all', JSON.stringify(all));
} else if (first === '--selftest') {
    const P = 'editor_toolset.toolsets.python_scripting.PythonScriptingTools';
    const same = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) { console.log('NOT AS IT SHOULD BE', JSON.stringify(a), JSON.stringify(b)); process.exit(1); } };
    same(right({ tool_name: `${P}.read_me`, arguments: {} }), { tool_name: 'read_me', arguments: {}, toolset_name: P });
    same(right({ tool_name: `${P}.read_me`, toolset_name: 'editor_toolset.toolsets.python_scripting' }), { tool_name: 'read_me', toolset_name: P });
    for (const a of [{ tool_name: `${P}.read_me`, toolset_name: P }, { tool_name: 'read_me', toolset_name: P }, { tool_name: 'read_me' }, { tool_name: 'call_tool', arguments: { tool_name: `${P}.read_me` } }, { tool_name: 'PythonScriptingTools.read_me', toolset_name: P },
        { tool_name: 'A.' }, { tool_name: '.a' }, { tool_name: 3 }, {}, null, undefined]) same(right(a), null);
    console.log('selftest: good');
} else if (first) {
    const [editor, at = '/mcp'] = rest;
    http.createServer((req, res) => {
        const parts = []; req.on('data', (d) => parts.push(d)); req.on('end', () => {
            let body = Buffer.concat(parts);
            try {
                const m = JSON.parse(body.toString('utf8')); const a = m.method === 'tools/call' && m.params && m.params.name === 'call_tool' && right(m.params.arguments);
                if (a) { console.log(JSON.stringify({ at: new Date().toISOString(), was: [m.params.arguments.toolset_name || '', m.params.arguments.tool_name], is: [a.toolset_name, a.tool_name] })); m.params.arguments = a; body = Buffer.from(JSON.stringify(m)); }
            } catch { /* not a call: as it came */ }
            const headers = { ...req.headers, host: `127.0.0.1:${editor}` }; delete headers['transfer-encoding']; if (body.length || req.method === 'POST') headers['content-length'] = body.length;
            const up = http.request({ host: '127.0.0.1', port: Number(editor), path: req.url === '/mcp' ? at : req.url, method: req.method, headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
            up.on('error', (e) => { if (!res.headersSent) res.writeHead(502); res.end(String(e.message)); }); res.on('close', () => up.destroy()); up.end(body);
        });
    }).listen(Number(first), '127.0.0.1');
}
