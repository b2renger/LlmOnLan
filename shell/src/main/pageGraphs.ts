// A project's page runs a graph of the Computer (COMPUTER_BACKEND_PLAN step 3): POST /lol-computer/run on the project's
// OWN Preview server (studio.ts; never the LAN share), answered line by line (NDJSON): {step} … then {out} or {error}.
// assets/agent-page/lol-computer.mjs is the page's side; computer/published.mjs asks the person, runs the graph, answers.
//
// Who may ask: only the page itself. A browser sends the Origin of the page that asks, so a web site open beside it is
// refused; which project it is comes from the server it was asked at, never from the request. Hanging up is Stop.

import * as crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

export const PAGE_GRAPHS_PATH = '/lol-computer/run';
/** A picture arrives already made small by the page's library (1,536 px), so this is ten times what it needs. */
const MAX_BODY = 12 * 1024 * 1024;
/** The Computer says something at once (it asks the person, or starts): silence means nobody is there. */
const SILENT_MS = 10 * 1000;
/** After the page's own limit (computer/published.mjs RUN_MS, 20 min) and the time a person takes to say yes. */
const MAX_MS = 40 * 60 * 1000;

type Line = { step?: unknown; out?: unknown; error?: unknown };

/** `send` carries {id, project, graph, inputs, camera} to the Computer, then {id, gone: true} when the page hangs up. */
export function pageGraphs(send: (msg: object) => void, silentMs = SILENT_MS, maxMs = MAX_MS) {
    const open = new Map<string, (line: Line) => void>();
    const busy = new Set<string>();   // one at a time for a project: a page in a loop would hold the person's place

    function handle(project: string, req: IncomingMessage, res: ServerResponse): void {
        const no = (status: number, error: string) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', connection: 'close' }).end(JSON.stringify({ error })); };
        if (String(req.headers.origin || '') !== `http://${req.headers.host}`) return no(403, 'Only the project\'s own page can ask.');
        if (!/^application\/json\b/i.test(String(req.headers['content-type'] || ''))) return no(415, 'Send JSON.');
        let got = 0; const parts: Buffer[] = [];
        req.on('data', (c: Buffer) => {
            got += c.length;
            if (got <= MAX_BODY) parts.push(c);
            else if (got > MAX_BODY * 10) req.destroy();   // read to its end and thrown away: cut in the middle, the page could not read why
        });
        req.on('end', () => {
            if (got > MAX_BODY) return no(413, 'That is too big: 12 MB at most.');
            let b: { graph?: unknown; inputs?: unknown; camera?: unknown };
            try { b = JSON.parse(Buffer.concat(parts).toString('utf8')) || {}; } catch { return no(400, 'That is not JSON.'); }
            const inputs: Record<string, string> = {};
            for (const [k, v] of Object.entries(b.inputs && typeof b.inputs === 'object' ? b.inputs as object : {}).slice(0, 24)) inputs[k.slice(0, 80)] = typeof v === 'string' ? v : JSON.stringify(v ?? '');
            res.writeHead(200, { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
            const write = (line: Line) => { if (!res.writableEnded) res.write(`${JSON.stringify(line)}\n`); };
            if (busy.has(project)) { write({ error: 'This page is already waiting for the Computer: one thing at a time.' }); res.end(); return; }
            const id = crypto.randomUUID();
            const end = () => { clearTimeout(silent); clearTimeout(cap); open.delete(id); busy.delete(project); };
            const gone = () => { end(); try { send({ id, gone: true }); } catch { /* the window is closed */ } };
            const fail = (error: string) => { gone(); write({ error }); res.end(); };
            const silent = setTimeout(() => fail('The Computer is not answering: is LlmOnLan open?'), silentMs);
            const cap = setTimeout(() => fail('It took too long, so it was stopped.'), maxMs);
            busy.add(project);
            open.set(id, (line) => {
                clearTimeout(silent);
                if (line.step !== undefined) return write({ step: line.step });
                end();
                write(line.out !== undefined ? { out: line.out } : { error: String(line.error || 'It did not work.') });
                res.end();
            });
            res.on('close', () => { if (open.has(id)) gone(); });
            try { send({ id, project, camera: b.camera === true, graph: String(b.graph || '').slice(0, 120), inputs }); } catch { fail('LlmOnLan\'s window is closed.'); }
        });
    }
    return { handle, said(id: unknown, line: unknown): void { open.get(String(id))?.((line && typeof line === 'object' ? line : {}) as Line); } };
}
