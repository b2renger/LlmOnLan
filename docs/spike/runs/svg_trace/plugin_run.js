// SVG_TRACE_PLAN: the farm's `svg` plugin for real, without a whole farm: its FarmService (plugins/registry.js) started
// as `lol up` starts a plugin (install check, the gate, its vLLM instance, /health), pictures sent through the gate's
// POST /trace as a Trace box sends them, then stopped as `lol down` or the panel's switch stops it.
//   node plugin_run.js <vLLM root, e.g. /home/me/lol-vllm-033> <out folder> [drawing|photo:<picture>]...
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
        for (const job of jobs) {
            const [kind, file] = job.includes(':') && /^(drawing|photo):/.test(job) ? [job.split(':')[0], job.slice(job.indexOf(':') + 1)] : ['drawing', job];
            const type = /\.jpe?g$/i.test(file) ? 'image/jpeg' : /\.webp$/i.test(file) ? 'image/webp' : 'image/png';
            const s0 = Date.now();
            const res = await fetch(`http://127.0.0.1:${c.svg.port}/trace?kind=${kind}`, { method: 'POST', headers: { authorization: 'Bearer e2e-key', 'content-type': type }, body: fs.readFileSync(file) });
            const lines = (await res.text()).trim().split('\n').map((l) => { try { return JSON.parse(l); } catch { return { raw: l }; } });
            const last = lines[lines.length - 1] || {};
            const name = path.basename(file).replace(/\.\w+$/, '');
            if (last.svg) fs.writeFileSync(path.join(out, `${name}-${kind}.svg`), last.svg);
            console.log(`${at()} ${name} (${kind}): HTTP ${res.status}, ${lines.length} lines, ${last.svg ? `SVG ${last.svg.length} chars, ${last.tokens} tokens, ${last.seconds} s` : JSON.stringify(last)}, wall ${((Date.now() - s0) / 1000).toFixed(1)} s`);
        }
    }
    await svc.stop();
    console.log(`${at()} stopped`);
})().catch((e) => { console.error(e); process.exit(1); });
