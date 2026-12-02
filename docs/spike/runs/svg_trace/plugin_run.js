// SVG_TRACE_PLAN: the farm's `svg` plugin for real, without a whole farm: its FarmService (plugins/registry.js) started
// as `lol up` starts a plugin (install check, the gate, its vLLM instance, /health), pictures sent through the gate's
// POST /trace as a Trace box sends them, then stopped as `lol down` or the panel's switch stops it.
//   node plugin_run.js <vLLM root, e.g. /home/me/lol-vllm-033> <out folder> [drawing|photo|stop:<picture>]...
// `stop:` sends a photo and hangs up after 8 s, as the box's Stop does, then reads vLLM's running count (relay 8101).
// HOLD=1: no stop at the end; it prints its pids and waits, for a hard kill of the whole tree from outside.
// The gate binds 127.0.0.1 (this box's firewall is off); its key is a test key. Never production's root: that root is
// the live farm's (a session needs the owner for it).
const fs = require('fs');
const path = require('path');
const FARM = path.join(__dirname, '..', '..', '..', '..', 'farm');
const { defaultConfig } = require(path.join(FARM, 'src', 'config'));
const { makeServices } = require(path.join(FARM, 'src', 'plugins', 'registry'));

const [root, out, ...jobs] = process.argv.slice(2);
if (!root || root.replace(/\/+$/, '') === '/home/' + require('os').userInfo().username + '/lol-vllm') { console.error('Give a trial root, never production\'s.'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });
const c = defaultConfig();
Object.assign(c.svg, { enabled: true });
c.vllm.root = root;
c.proxy.host = '127.0.0.1';
// A trial beside the live farm may take its safety margin, never document reading's 9 GiB (owner, 2026-12-02 14:54);
// guard.sh stops it on a client. The farm's own gate keeps the margin (the owner, 18:01).
c.vllm.marginPct = 0;
const svc = makeServices().find((s) => s.id === 'svg');
const at = () => new Date().toTimeString().slice(0, 8);
const log = { step: (m) => console.log(`${at()} [step] ${m}`), warn: (m) => console.log(`${at()} [warn] ${m}`),
    childPrefix: (p) => (d) => String(d).split(/\r?\n/).filter(Boolean).forEach((l) => console.log(`${at()} [${p}] ${l}`)) };

(async () => {
    const t0 = Date.now();
    const r = await svc.start(c, { log, pluginKey: () => 'e2e-key' }, (m, pct) => console.log(`${at()} [job] ${m}${pct != null ? ` ${Math.round(pct)} %` : ''}`));
    console.log(`${at()} start: ${JSON.stringify(r)} after ${Math.round((Date.now() - t0) / 1000)} s`);
    if (r.ok) {
        const metric = async (name) => { try { const m = await (await fetch(`http://127.0.0.1:${c.svg.vllmPort}/metrics`)).text(); return (m.match(new RegExp(`^vllm:${name}\\{[^}]*\\} (\\S+)`, 'm')) || [])[1]; } catch (e) { return `? ${e.message}`; } };
        const running = () => metric('num_requests_running');
        // The size hook at work: each picture about 1,060 prompt tokens (2048 x 2048, no crops; step 0).
        console.log(`${at()} prompt tokens so far (the warm-up): ${await metric('prompt_tokens_total')}`);
        for (const job of jobs) {
            const [verb, file] = /^(drawing|photo|stop):/.test(job) ? [job.split(':')[0], job.slice(job.indexOf(':') + 1)] : ['drawing', job];
            const kind = verb === 'stop' ? 'photo' : verb;
            const type = /\.jpe?g$/i.test(file) ? 'image/jpeg' : /\.webp$/i.test(file) ? 'image/webp' : 'image/png';
            const s0 = Date.now();
            if (verb === 'stop') {
                const ac = new AbortController();
                const res = await fetch(`http://127.0.0.1:${c.svg.port}/trace?kind=photo`, { method: 'POST', headers: { authorization: 'Bearer e2e-key', 'content-type': type }, body: fs.readFileSync(file), signal: ac.signal });
                const rd = res.body.getReader(); let last = '';
                const t = setTimeout(() => ac.abort(), 8000);
                try { for (;;) { const { done, value } = await rd.read(); if (done) break; last = Buffer.from(value).toString().trim().split('\n').pop(); } } catch { /* aborted */ }
                clearTimeout(t);
                console.log(`${at()} stop: hung up after ${((Date.now() - s0) / 1000).toFixed(1)} s (last line ${last}); vLLM running: ${await running()}`);
                await new Promise((r) => setTimeout(r, 2000));
                console.log(`${at()} stop: 2 s later, vLLM running: ${await running()}`);
                continue;
            }
            const res = await fetch(`http://127.0.0.1:${c.svg.port}/trace?kind=${kind}`, { method: 'POST', headers: { authorization: 'Bearer e2e-key', 'content-type': type }, body: fs.readFileSync(file) });
            const lines = (await res.text()).trim().split('\n').map((l) => { try { return JSON.parse(l); } catch { return { raw: l }; } });
            const last = lines[lines.length - 1] || {};
            const name = path.basename(file).replace(/\.\w+$/, '');
            if (last.svg) fs.writeFileSync(path.join(out, `${name}-${kind}.svg`), last.svg);
            console.log(`${at()} ${name} (${kind}): HTTP ${res.status}, ${lines.length} lines, ${last.svg ? `SVG ${last.svg.length} chars, ${last.tokens} tokens, ${last.seconds} s` : JSON.stringify(last)}, wall ${((Date.now() - s0) / 1000).toFixed(1)} s; prompt tokens so far ${await metric('prompt_tokens_total')}`);
        }
    }
    if (process.env.HOLD === '1' && r.ok) {
        console.log(`${at()} holding: this node ${process.pid}, the gate ${svc.pid}; kill the tree from outside`);
        return new Promise(() => {});
    }
    await svc.stop();
    console.log(`${at()} stopped`);
})().catch((e) => { console.error(e); process.exit(1); });
